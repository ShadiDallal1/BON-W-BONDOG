import assert from 'node:assert/strict';
import { createECDH,generateKeyPairSync,randomBytes,verify } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp,rm,writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {generateVAPIDKeys} from 'web-push';
import {makeApp} from './server.mjs';

test('Google Wallet signs save links and Web Push enrollment requires a supported subscription',async t => {
  const directory = await mkdtemp(join(tmpdir(),'bondog-integrations-'));
  const keyFile = join(directory,'google.json');
  const key = generateKeyPairSync('rsa',{modulusLength:2048});
  const email = 'fixture@example.org';
  await writeFile(keyFile,JSON.stringify({client_email:email,private_key:key.privateKey.export({type:'pkcs8',format:'pem'})}));
  const vapid = generateVAPIDKeys();
  const nativeFetch = global.fetch;
  const objects = [];
  function verifyJwt(value) {
    const [header,body,signature] = value.split('.');
    assert.ok(verify('RSA-SHA256',Buffer.from(header+'.'+body),key.publicKey,Buffer.from(signature,'base64url')));
    return JSON.parse(Buffer.from(body,'base64url'));
  }
  t.mock.method(global,'fetch',async (input,options) => {
    if (input === 'https://oauth2.googleapis.com/token') {
      const assertion = verifyJwt(options.body.get('assertion'));
      assert.equal(assertion.iss,email);
      return Response.json({access_token:'fixture',expires_in:3600});
    }
    if (input.startsWith('https://walletobjects.googleapis.com/')) {
      assert.equal(options.headers.Authorization,'Bearer fixture');
      if (options.method==='POST' && input.endsWith('/loyaltyObject')) {
        objects.push(JSON.parse(options.body));
        return Response.json(objects[0]);
      }
      if (options.method==='POST' && input.endsWith('/loyaltyClass')) return Response.json(JSON.parse(options.body));
      return new Response(null,{status:404});
    }
    return nativeFetch(input,options);
  });
  const {app,db} = await makeApp({file:':memory:',origin:'https://shop.example.org',adminPhone:'',adminPassword:'',
    integrationEnv:{GOOGLE_WALLET_ISSUER:'12345',GOOGLE_WALLET_CLASS:'test',GOOGLE_WALLET_KEY_FILE:keyFile,
      VAPID_SUBJECT:'mailto:fixture@example.org',VAPID_PUBLIC_KEY:vapid.publicKey,VAPID_PRIVATE_KEY:vapid.privateKey}});
  const server = app.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    db.close();
    await rm(directory,{recursive:true,force:true});
  });
  const origin = 'http://127.0.0.1:'+server.address().port;
  const registration = await nativeFetch(origin+'/api/register',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({name:'Fixture member',phone:'123456789',password:'fixture-password'})});
  assert.equal(registration.status,200);
  const cookie = registration.headers.get('set-cookie').split(';')[0];
  const request = (path,method='GET',body={}) => nativeFetch(origin+'/api/membership'+path,{
    method,headers:{cookie,'Content-Type':'application/json'},...(method==='GET' ? {} : {body:JSON.stringify(body)})
  });
  const member = await (await request('')).json();
  assert.equal(member.wallets.google,true);
  assert.equal(member.pushKey,vapid.publicKey);
  const response = await request('/google-wallet','POST');
  assert.equal(response.status,200);
  const save = new URL((await response.json()).url);
  assert.equal(save.origin,'https://pay.google.com');
  const claims = verifyJwt(save.pathname.split('/').at(-1));
  assert.equal(claims.typ,'savetowallet');
  assert.equal(claims.payload.loyaltyObjects[0].id,objects[0].id);
  assert.equal(objects[0].barcode.value,member.code);
  assert.equal(objects[0].loyaltyPoints.balance.int,0);
  assert.equal((await request('/push','PUT',{endpoint:'https://localhost/message'})).status,400);
  const receiver = createECDH('prime256v1');
  receiver.generateKeys();
  assert.equal((await request('/push','PUT',{endpoint:'https://fcm.googleapis.com/fcm/send/test-device',
    keys:{p256dh:receiver.getPublicKey().toString('base64url'),auth:randomBytes(16).toString('base64url')}})).status,200);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM push_events WHERE kind='welcome'").get().count,1);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM push_deliveries').get().count,1);
  assert.equal((await request('/push','DELETE')).status,200);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM push_deliveries').get().count,0);
});
