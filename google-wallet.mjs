import {createPrivateKey,sign} from 'node:crypto';
import {readFileSync} from 'node:fs';

const oauth = 'https://oauth2.googleapis.com/token';
const wallet = 'https://walletobjects.googleapis.com/walletobjects/v1';
const scope = 'https://www.googleapis.com/auth/wallet_object.issuer';
const encoded = value => Buffer.from(JSON.stringify(value)).toString('base64url');

export function installGoogleWallet({app,origin,customer,fail,card,db,get,all,run,env=process.env}) {
  const {GOOGLE_WALLET_ISSUER:issuer,GOOGLE_WALLET_CLASS:className,GOOGLE_WALLET_KEY_FILE:keyFile} = env;
  if (!origin || !issuer || !className || !keyFile) return {enabled:false,changed() {}};
  if (!/^\d+$/.test(issuer) || !/^[a-zA-Z0-9_-]+$/.test(className)) throw new Error('Invalid Google Wallet issuer or class suffix.');
  const credentials = JSON.parse(readFileSync(keyFile,'utf8'));
  const {client_email:email,private_key:key} = credentials;
  const privateKey = createPrivateKey(key);
  const classId = issuer+'.'+className;
  const objectId = membership => issuer+'.'+membership.code.slice(4);
  let access;
  let classReady;

  db.exec(`CREATE TABLE IF NOT EXISTS google_wallet_objects(
    customer INTEGER PRIMARY KEY REFERENCES users, updated INTEGER NOT NULL, synced INTEGER NOT NULL, retry INTEGER NOT NULL DEFAULT 0
  )`);

  function jwt(payload) {
    const envelope = encoded({alg:'RS256',typ:'JWT'})+'.'+encoded(payload);
    return envelope+'.'+sign('RSA-SHA256',Buffer.from(envelope),privateKey).toString('base64url');
  }
  async function accessToken() {
    if (access?.expires > Date.now()) return access.token;
    const iat = Math.floor(Date.now()/1000);
    const assertion = jwt({iss:email,scope,aud:oauth,iat,exp:iat+3600});
    const response = await fetch(oauth,{method:'POST',body:new URLSearchParams({
      grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion
    }),signal:AbortSignal.timeout(8000)});
    if (!response.ok) throw new Error('Google Wallet OAuth failed ('+response.status+').');
    const data = await response.json();
    access = {token:data.access_token,expires:Date.now()+Math.max(0,data.expires_in-60)*1000};
    return access.token;
  }
  async function call(path,method='GET',body) {
    return fetch(wallet+path,{method,headers:{
      Authorization:'Bearer '+await accessToken(),'Content-Type':'application/json'
    }, body:body && JSON.stringify(body),signal:AbortSignal.timeout(8000)});
  }
  async function ensureClass() {
    const existing = await call('/loyaltyClass/'+classId);
    if (existing.ok) return;
    if (existing.status !== 404) throw new Error('Could not read Google loyalty class ('+existing.status+').');
    const created = await call('/loyaltyClass','POST',{
      id:classId,issuerName:'BON W BONDOG',programName:'بن و بندق',reviewStatus:'UNDER_REVIEW',
      programLogo:{sourceUri:{uri:new URL('brand-profile.jpg',origin).href},
        contentDescription:{defaultValue:{language:'ar',value:'بن و بندق'}}},
      hexBackgroundColor:'#101d2f'
    });
    if (!created.ok && created.status !== 409) throw new Error('Could not create Google loyalty class ('+created.status+').');
  }
  async function sync(id,create) {
    const snapshot = get('SELECT updated FROM google_wallet_objects WHERE customer=?',id);
    const member = card(id);
    const object = {
      id:objectId(member),classId,state:'ACTIVE',accountId:member.code,accountName:member.name,
      barcode:{type:'QR_CODE',value:member.code},
      loyaltyPoints:{label:'النقاط',balance:{int:member.points}},
      secondaryLoyaltyPoints:{label:'الأختام',balance:{int:member.count}},
      messages:member.marketing ? all(`SELECT c.id,c.title,c.body,c.expires FROM campaigns c
        JOIN campaign_views v ON v.campaign=c.id WHERE v.customer=? AND c.expires>? AND c.stopped IS NULL
        ORDER BY v.viewed DESC LIMIT 5`,id,Date.now()).map(offer => ({
        id:'offer-'+offer.id,header:offer.title,body:offer.body,messageType:'TEXT',
        displayInterval:{end:{date:new Date(offer.expires).toISOString()}}
      })) : []
    };
    const updated = await call('/loyaltyObject/'+object.id,'PATCH',object);
    if (updated.status === 404 && create) {
      const inserted = await call('/loyaltyObject','POST',object);
      if (inserted.status === 409) return sync(id,false);
      if (!inserted.ok) throw new Error('Could not create Google loyalty object ('+inserted.status+').');
    } else if (!updated.ok) throw new Error('Could not update Google loyalty object ('+updated.status+').');
    if (snapshot) run('UPDATE google_wallet_objects SET synced=? WHERE customer=? AND updated=?',snapshot.updated,id,snapshot.updated);
    return object.id;
  }
  let queue = Promise.resolve();
  function enqueue(job) {
    const task = queue.then(job);
    queue = task.catch(() => {});
    return task;
  }
  const retry = setInterval(() => {
    if (!db.isOpen) return clearInterval(retry);
    if (get('SELECT 1 FROM google_wallet_objects WHERE updated>synced AND retry<=? LIMIT 1',Date.now())) enqueue(async () => {
      const pending = all('SELECT customer FROM google_wallet_objects WHERE updated>synced AND retry<=? ORDER BY updated LIMIT 5',Date.now());
      for (const {customer} of pending) {
        try { await sync(customer,false); }
        catch (error) {
          run('UPDATE google_wallet_objects SET retry=? WHERE customer=?',Date.now()+300000,customer);
          console.warn(error.message);
        }
      }
    }).catch(error => console.warn(error.message));
  },60000);
  retry.unref();
  app.post('/api/membership/google-wallet',customer,async (req,res) => {
    try {
      classReady ??= ensureClass().catch(error => {classReady = undefined;throw error;});
      await classReady;
      const id = req.user.id;
      const object = await enqueue(async () => {
        run(`INSERT INTO google_wallet_objects(customer,updated,synced) VALUES (?,1,0)
          ON CONFLICT(customer) DO UPDATE SET updated=updated+1`,id);
        return sync(id,true);
      });
      res.json({url:'https://pay.google.com/gp/v/save/'+jwt({
        iss:email,aud:'google',typ:'savetowallet',iat:Math.floor(Date.now()/1000),
        origins:[new URL(origin).host],payload:{loyaltyObjects:[{id:object}]}
      })});
    } catch (error) {
      console.warn(error.message);
      fail(503,'تعذّر تجهيز بطاقة Google Wallet حاليًا.');
    }
  });
  return {enabled:true,changed(id) {
    run('UPDATE google_wallet_objects SET updated=updated+1 WHERE customer=?',id);
  }};
}
