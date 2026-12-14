import { createHmac,timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { connect } from 'node:http2';
import { PKPass } from 'passkit-generator';

export function installAppleWallet({app,origin,customer,db,get,all,run,card,env=process.env}) {
  const {APPLE_PASS_TYPE:type,APPLE_TEAM_ID:team,APPLE_CERT_FILE:certFile,APPLE_KEY_FILE:keyFile,
    APPLE_WWDR_FILE:wwdrFile,APPLE_AUTH_SECRET:secret,APPLE_KEY_PASSPHRASE:passphrase} = env;
  if (!origin || !type || !team || !certFile || !keyFile || !wwdrFile || !secret) return {enabled:false,changed() {}};
  if (secret.length<32 || !/^pass\.[\w.-]+$/.test(type) || !/^[A-Z0-9]{10}$/.test(team)) throw new Error('Invalid Apple Wallet identifiers or authentication secret.');
  const signerCert = readFileSync(certFile);
  const signerKey = readFileSync(keyFile);
  const wwdr = readFileSync(wwdrFile);
  const assets = Object.fromEntries(['icon.png','icon@2x.png','icon@3x.png'].map(name => [
    name,readFileSync(new URL('./wallet-assets/'+name,import.meta.url))
  ]));
  db.exec(`
    CREATE TABLE IF NOT EXISTS apple_wallet_passes(
      serial TEXT PRIMARY KEY, customer INTEGER UNIQUE NOT NULL REFERENCES users, updated INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS apple_wallet_devices(
      serial TEXT NOT NULL REFERENCES apple_wallet_passes, device TEXT NOT NULL, token TEXT NOT NULL,
      sent INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(serial,device)
    );
  `);
  const authenticationToken = serial => createHmac('sha256',secret).update(serial).digest('hex');
  const location = () => {
    if (!env.APPLE_SHOP_LATITUDE || !env.APPLE_SHOP_LONGITUDE) return null;
    const latitude = Number(env.APPLE_SHOP_LATITUDE);
    const longitude = Number(env.APPLE_SHOP_LONGITUDE);
    if (Math.abs(latitude)>90 || Math.abs(longitude)>180 || !Number.isFinite(latitude+longitude)) return null;
    return {latitude,longitude,relevantText:'بن و بندق'};
  };
  function sendPass(res,serial,id) {
    const member = card(id);
    const coordinates = member.appleLocation && location();
    const pass = new PKPass(assets,{signerCert,signerKey,wwdr,signerKeyPassphrase:passphrase},{
      formatVersion:1,passTypeIdentifier:type,teamIdentifier:team,serialNumber:serial,
      organizationName:'BON W BONDOG',description:'بطاقة ولاء بن و بندق',logoText:'بن و بندق',
      backgroundColor:'rgb(16, 29, 47)',foregroundColor:'rgb(248, 243, 233)',labelColor:'rgb(231, 185, 112)',
      webServiceURL:origin,authenticationToken:authenticationToken(serial),
      storeCard:{},...(coordinates ? {locations:[coordinates]} : {})
    });
    pass.type = 'storeCard';
    pass.primaryFields.push({key:'name',label:'العضوية',value:member.name});
    pass.secondaryFields.push({key:'points',label:'النقاط',value:member.points},{key:'stamps',label:'الأختام',value:member.count});
    pass.backFields.push({key:'membership',label:'رقم العضوية',value:member.code});
    pass.setBarcodes({format:'PKBarcodeFormatQR',message:member.code,messageEncoding:'utf-8',altText:member.code});
    res.set('Cache-Control','no-store').attachment('bondog-membership.pkpass').type(pass.mimeType).send(pass.getAsBuffer());
  }
  function changed(id) {
    run(`UPDATE apple_wallet_passes SET updated=MAX(?,(SELECT COALESCE(MAX(updated),0)+1 FROM apple_wallet_passes))
      WHERE customer=?`,Date.now(),id);
  }
  app.get('/api/membership/apple-wallet',customer,(req,res) => {
    const serial = card(req.user.id).code.slice(4);
    run(`INSERT INTO apple_wallet_passes SELECT ?,?,MAX(?,COALESCE(MAX(updated),0)+1) FROM apple_wallet_passes WHERE true
      ON CONFLICT(serial) DO NOTHING`,serial,req.user.id,Date.now());
    sendPass(res,serial,req.user.id);
  });
  function authenticate(req,res,next) {
    const {passType,serial} = req.params;
    if (passType !== type || !/^[a-f0-9]{32}$/.test(serial)) return res.sendStatus(404);
    const supplied = req.get('Authorization') ?? '';
    const expected = 'ApplePass '+authenticationToken(serial);
    if (supplied.length !== expected.length || Buffer.byteLength(supplied) !== Buffer.byteLength(expected) ||
      !timingSafeEqual(Buffer.from(supplied),Buffer.from(expected))) return res.sendStatus(401);
    req.pass = get('SELECT * FROM apple_wallet_passes WHERE serial=?',serial);
    if (!req.pass) return res.sendStatus(404);
    res.set('Cache-Control','no-store');
    next();
  }
  const registration = '/v1/devices/:device/registrations/:passType/:serial';
  const validDevice = value => /^[a-zA-Z0-9_-]{16,128}$/.test(value);
  app.post(registration,authenticate,(req,res) => {
    const {device,serial} = req.params;
    const token = req.body?.pushToken;
    if (!validDevice(device) || typeof token !== 'string' || !/^[a-f0-9]{32,256}$/i.test(token)) return res.sendStatus(400);
    const previous = get('SELECT token FROM apple_wallet_devices WHERE serial=? AND device=?',serial,device);
    run(`INSERT INTO apple_wallet_devices VALUES (?,?,?,?)
      ON CONFLICT(serial,device) DO UPDATE SET token=excluded.token`,serial,device,token,req.pass.updated);
    res.sendStatus(previous ? 200 : 201);
  });
  app.delete(registration,authenticate,(req,res) => {
    run('DELETE FROM apple_wallet_devices WHERE serial=? AND device=?',req.params.serial,req.params.device);
    res.sendStatus(200);
  });
  app.get('/v1/devices/:device/registrations/:passType',(req,res) => {
    const {device,passType} = req.params;
    if (passType !== type || !validDevice(device)) return res.sendStatus(404);
    const since = Number(req.query.passesUpdatedSince ?? 0);
    if (!Number.isSafeInteger(since) || since<0) return res.sendStatus(400);
    const changed = all(`SELECT p.serial,p.updated FROM apple_wallet_passes p JOIN apple_wallet_devices d USING(serial)
      WHERE d.device=? AND p.updated>? ORDER BY p.updated DESC`,device,since);
    res.set('Cache-Control','no-store');
    if (!changed.length) return res.sendStatus(204);
    res.json({serialNumbers:changed.map(pass => pass.serial),lastUpdated:String(changed[0].updated)});
  });
  app.get('/v1/passes/:passType/:serial',authenticate,(req,res) => sendPass(res,req.pass.serial,req.pass.customer));
  app.post('/v1/log',(req,res) => res.sendStatus(200));

  let sending = false;
  const timer = setInterval(async () => {
    if (!db.isOpen) return clearInterval(timer);
    if (sending) return;
    const pending = all(`SELECT d.*,p.updated FROM apple_wallet_devices d JOIN apple_wallet_passes p USING(serial)
      WHERE d.sent<p.updated ORDER BY d.sent LIMIT 20`);
    if (!pending.length) return;
    sending = true;
    let client;
    try {
      client = connect('https://api.push.apple.com',{cert:signerCert,key:signerKey,passphrase});
      client.on('error',() => client.destroy());
      client.setTimeout(10000,() => client.destroy());
      await Promise.all(pending.map(async device => {
        const response = await new Promise(resolve => {
          const stream = client.request({':method':'POST',':path':'/3/device/'+device.token,
            'apns-topic':type,'apns-push-type':'background','apns-priority':'5'});
          let status;
          let body = '';
          stream.on('response',headers => {status=headers[':status'];});
          stream.setEncoding('utf8');
          stream.on('data',chunk => {body+=chunk;});
          stream.on('close',() => resolve({status,body}));
          stream.on('error',() => resolve({}));
          stream.end('{}');
        });
        if (!db.isOpen) return;
        if (response.status === 200) run('UPDATE apple_wallet_devices SET sent=? WHERE serial=? AND device=? AND token=?',device.updated,device.serial,device.device,device.token);
        if (response.status === 410 || (response.status === 400 && response.body.includes('BadDeviceToken'))) {
          run('DELETE FROM apple_wallet_devices WHERE serial=? AND device=? AND token=?',device.serial,device.device,device.token);
        }
      }));
    } catch {
      console.warn('Apple Wallet pass updates are pending.');
    } finally {
      client?.destroy();
      sending = false;
    }
  },60000);
  timer.unref();
  return {enabled:true,locationEnabled:!!location(),changed};
}
