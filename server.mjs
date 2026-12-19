import express from 'express';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, createHash, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { resolve } from 'node:path';
import QRCode from 'qrcode';
import { products, questions, rank, recommendationProducts } from './catalog.mjs';
import { installMembership } from './membership.mjs';
import { installSharing } from './sharing.mjs';

const derive = promisify(scrypt);
const token = () => randomBytes(32).toString('hex');
const hash = value => createHash('sha256').update(value).digest('hex');
const now = () => Date.now();
const hour = 3600000;
const clean = (value, max) => typeof value === 'string' ? value.trim().slice(0,max) : '';
const integer = (value,min,max) => Number.isSafeInteger(value) && value >= min && value <= max;
const fail = (status,message) => { throw Object.assign(new Error(message), { status }); };
const retiredFlavorAnswers = new Set(['Fruity','\u0646\u0643\u0647\u0629 \u0627\u0644\u0641\u0648\u0627\u0643\u0647','\u0628\u0646\u0643\u0647\u0629 \u0627\u0644\u0641\u0648\u0627\u0643\u0647']);
async function passwordHash(password, salt = randomBytes(16).toString('hex')) {
  const key = await derive(password,salt,64);
  return salt + ':' + key.toString('hex');
}

export async function makeApp({file = process.env.DB_FILE || 'bondog.sqlite', origin = process.env.PUBLIC_BASE_URL || process.env.PUBLIC_ORIGIN,
  adminPhone = process.env.ADMIN_PHONE, adminPassword = process.env.ADMIN_PASSWORD, integrationEnv = process.env} = {}) {
  const app = express();
  app.disable('x-powered-by');
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, phone TEXT UNIQUE NOT NULL, name TEXT NOT NULL, password TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('staff','customer')), points INTEGER NOT NULL DEFAULT 0 CHECK(points>=0));
    CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS purchases(id INTEGER PRIMARY KEY, token TEXT UNIQUE NOT NULL, amount INTEGER NOT NULL, points INTEGER NOT NULL, employee INTEGER NOT NULL REFERENCES users, customer INTEGER REFERENCES users, created INTEGER NOT NULL, expires INTEGER NOT NULL, claimed INTEGER);
    CREATE TABLE IF NOT EXISTS rewards(id TEXT PRIMARY KEY, customer INTEGER NOT NULL REFERENCES users, threshold INTEGER NOT NULL, discount INTEGER NOT NULL, issued INTEGER NOT NULL, redeemed INTEGER, employee INTEGER REFERENCES users);
    CREATE UNIQUE INDEX IF NOT EXISTS pending_reward ON rewards(customer) WHERE redeemed IS NULL;
    CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY, customer INTEGER NOT NULL REFERENCES users, points INTEGER NOT NULL, purchase INTEGER UNIQUE REFERENCES purchases, reward TEXT UNIQUE REFERENCES rewards, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS demo_wallets(id TEXT PRIMARY KEY, created INTEGER NOT NULL, merged_to INTEGER REFERENCES users);
    CREATE TABLE IF NOT EXISTS demo_code_claims(code TEXT NOT NULL CHECK(code IN ('BON-001','BON-002','BON-003','BON-004','BON-005','BON-006','BON-007','BON-008','BON-009','BON-010')), customer INTEGER REFERENCES users, guest TEXT REFERENCES demo_wallets, points INTEGER NOT NULL DEFAULT 10 CHECK(points=10), claimed INTEGER NOT NULL, CHECK((customer IS NULL) != (guest IS NULL)), UNIQUE(code,customer), UNIQUE(code,guest));`);
  const get = (sql,...args) => db.prepare(sql).get(...args);
  const all = (sql,...args) => db.prepare(sql).all(...args);
  if (!all('PRAGMA table_info(ledger)').some(column => column.name === 'demo_code')) db.exec('ALTER TABLE ledger ADD COLUMN demo_code TEXT');
  const run = (sql,...args) => db.prepare(sql).run(...args);
  const atomic = action => {
    db.exec('BEGIN IMMEDIATE');
    try { const result = action(); db.exec('COMMIT'); return result; }
    catch (error) { db.exec('ROLLBACK'); throw error; }
  };
  const setting = key => JSON.parse(get('SELECT data FROM settings WHERE key=?',key).data);
  const save = (key,data) => run('INSERT INTO settings VALUES (?,?) ON CONFLICT(key) DO UPDATE SET data=excluded.data',key,JSON.stringify(data));
  const initialRules = {spend:10, threshold:100, discount:10, expiryMinutes:30, currency:'ILS'};
  atomic(() => {
    if (get('SELECT key FROM settings WHERE key=?','rules')) return;
    save('rules',initialRules);
    save('questions',questions);
    for (const product of products) run('INSERT INTO products(data) VALUES (?)',JSON.stringify(product));
  });
  if(!get('SELECT key FROM settings WHERE key=?','migration_reward_threshold_100'))atomic(()=>{
    const storedRules=setting('rules');
    if(storedRules.threshold===10)save('rules',{...storedRules,threshold:100});
    save('migration_reward_threshold_100',{applied:true});
  });
  if(!get('SELECT key FROM settings WHERE key=?','migration_pending_rewards_threshold_100'))atomic(()=>{
    run('UPDATE rewards SET threshold=100 WHERE redeemed IS NULL AND threshold=10');
    save('migration_pending_rewards_threshold_100',{applied:true});
  });
  const storedQuestions = setting('questions');
  const updatedQuestions = storedQuestions.map(q => {
    if (q.key === 'flavor') {
      const options = q.options.filter(option => !retiredFlavorAnswers.has(option));
      return {...q,options,neutral:retiredFlavorAnswers.has(q.neutral) ? '' : q.neutral};
    }
    if (!['milk','temperature'].includes(q.key)) return q;
    const defaults = questions.find(question => question.key === q.key);
    return {...q,options:defaults.options,neutral:''};
  });
  if (JSON.stringify(storedQuestions) !== JSON.stringify(updatedQuestions)) save('questions',updatedQuestions);
  const normalizeProductName = name => String(name ?? '').normalize('NFKC').trim().toLocaleLowerCase('en');
  const recommendedByName = new Map(recommendationProducts.map(product => [normalizeProductName(product.name),product]));
  const previousCoffeeAliases = new Map([['house espresso','Espresso'],['قهوة بون وبندق','قهوة بن وبندق'],['????????(????)','كابتشينو (أفوخ)'],['كابتشينو أفوخ','كابتشينو (أفوخ)']]);
  const retainedCoffee = new Set();
  atomic(() => {
    for (const row of all('SELECT id,data FROM products ORDER BY id')) {
      const existing = JSON.parse(row.data);
      if (existing.category !== 'Coffee') continue;
      const previousName = normalizeProductName(existing.name);
      const targetName = previousCoffeeAliases.get(previousName) ?? previousName;
      const targetKey = normalizeProductName(targetName);
      const target = recommendedByName.get(targetKey);
      if (!target || retainedCoffee.has(targetKey)) {
        run('DELETE FROM products WHERE id=?',row.id);
        continue;
      }
      run('UPDATE products SET data=? WHERE id=?',JSON.stringify(target),row.id);
      retainedCoffee.add(targetKey);
    }
    for (const product of recommendationProducts) {
      const key = normalizeProductName(product.name);
      if (retainedCoffee.has(key)) continue;
      run('INSERT INTO products(data) VALUES (?)',JSON.stringify(product));
      retainedCoffee.add(key);
    }
  });
  const phoneNumber = value => clean(value,32).replace(/[ ()-]/g,'');
  const validPhone = value => /^\+?\d{7,15}$/.test(value);
  if (adminPhone || adminPassword) {
    const phone = phoneNumber(adminPhone);
    if (!validPhone(phone) || typeof adminPassword !== 'string' || adminPassword.length < 12 || adminPassword.length > 128) throw new Error('Provide a valid ADMIN_PHONE and a 12–128 character ADMIN_PASSWORD.');
    const existing = get('SELECT role FROM users WHERE phone=?',phone);
    if (existing?.role === 'customer') throw new Error('ADMIN_PHONE belongs to an existing customer.');
    if (!existing) {
      const password = await passwordHash(adminPassword);
      run("INSERT INTO users(phone,name,password,role) VALUES (?,?,?,'staff')",phone,'Shop staff',password);
    }
  }

  app.use(express.json({limit:'4mb'}));
  app.use('/api',(req,res,next) => {
    res.set('Cache-Control','no-store');
    if (!['GET','HEAD','OPTIONS'].includes(req.method) && !req.is('application/json')) return next(Object.assign(new Error('Send JSON.'),{status:415}));
    const session = /(?:^|;\s*)bondog=([\da-f]{64})(?:;|$)/.exec(req.headers.cookie ?? '');
    if (session) {
      req.session = hash(session[1]);
      req.user = get('SELECT u.id,u.phone,u.name,u.role,u.points FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.hash=? AND s.expires>?',req.session,now());
    }
    const visitor = /(?:^|;\s*)bondog_guest=([\da-f]{64})(?:;|$)/.exec(req.headers.cookie ?? '');
    req.demoGuest = visitor ? hash(visitor[1]) : undefined;
    next();
  });
  const staff = (req,res,next) => req.user?.role === 'staff' ? next() : fail(403,'Staff access required.');
  const customer = (req,res,next) => req.user?.role === 'customer' ? next() : fail(401,'Sign in to your customer account.');
  function attachGuestCodes(req,res,userId) {
    if (!req.demoGuest) return;
    const guestWallet = get('SELECT merged_to FROM demo_wallets WHERE id=?',req.demoGuest);
    if (!guestWallet || guestWallet.merged_to) {
      res.clearCookie('bondog_guest');
      return;
    }
    const guestClaims = all('SELECT code,points,claimed FROM demo_code_claims WHERE guest=? ORDER BY claimed',req.demoGuest);
    let transferred = 0;
    atomic(() => {
      for (const claim of guestClaims) {
        if (get('SELECT code FROM demo_code_claims WHERE code=? AND customer=?',claim.code,userId)) {
          run('DELETE FROM demo_code_claims WHERE code=? AND guest=?',claim.code,req.demoGuest);
          continue;
        }
        run('UPDATE demo_code_claims SET customer=?,guest=NULL WHERE code=? AND guest=?',userId,claim.code,req.demoGuest);
        run('UPDATE users SET points=points+? WHERE id=?',claim.points,userId);
        run('INSERT INTO ledger(customer,points,demo_code,created) VALUES (?,?,?,?)',userId,claim.points,claim.code,claim.claimed);
        transferred += claim.points;
      }
      run('UPDATE demo_wallets SET merged_to=? WHERE id=?',userId,req.demoGuest);
    });
    if (transferred) {
      membership.changed(userId);
      issueReward(userId);
    }
    res.clearCookie('bondog_guest');
  }
  function signIn(req,res,user) {
    attachGuestCodes(req,res,user.id);
    const key = token();
    if (req.session) run('DELETE FROM sessions WHERE hash=?',req.session);
    run('DELETE FROM sessions WHERE expires<=?',now());
    run('INSERT INTO sessions VALUES (?,?,?)',hash(key),user.id,now()+7*24*hour);
    res.cookie('bondog',key,{httpOnly:true,sameSite:'lax',secure:origin?.startsWith('https://') ?? req.secure,maxAge:7*24*hour});
    res.json({id:user.id,phone:user.phone,name:user.name,role:user.role});
  }
  const attempts = new Map();
  function limitAuth(req,res,next) {
    const time = now();
    if (attempts.size > 1000) for (const [key,entry] of attempts) if (entry.until <= time) attempts.delete(key);
    let entry = attempts.get(req.ip);
    if (!entry || entry.until <= time) {
      entry = {count:0,until:time+900000};
      attempts.set(req.ip,entry);
    }
    if (++entry.count > 30) fail(429,'Too many attempts. Try again in 15 minutes.');
    next();
  }
  app.get('/api/session',(req,res) => res.json(req.user ?? null));
  app.post('/api/register',limitAuth,async (req,res) => {
    const {password} = req.body;
    const phone = phoneNumber(req.body.phone);
    const name = clean(req.body.name,80);
    if (!name || !validPhone(phone) || typeof password !== 'string' || password.length < 8 || password.length > 128) fail(400,'Enter a name, phone number, and password of 8–128 characters.');
    const encoded = await passwordHash(password);
    const id = atomic(() => {
      const created = run("INSERT INTO users(phone,name,password,role) VALUES (?,?,?,'customer') ON CONFLICT(phone) DO NOTHING",phone,name,encoded);
      if (!created.changes) fail(409,'This phone number already has an account.');
      const id = Number(created.lastInsertRowid);
      membership.enroll(id);
      return id;
    });
    signIn(req,res,{id,phone,name,role:'customer'});
  });
  app.post('/api/login',limitAuth,async (req,res) => {
    const {password} = req.body;
    if (typeof password !== 'string' || password.length > 128) fail(401,'Incorrect account details.');
    const user = get('SELECT * FROM users WHERE phone=?',phoneNumber(req.body.phone));
    const expected = user?.password ?? '00000000000000000000000000000000:'+'0'.repeat(128);
    const actual = await passwordHash(password,expected.split(':')[0]);
    if (!timingSafeEqual(Buffer.from(actual),Buffer.from(expected)) || !user ||
      user.role !== (req.body.staff === true ? 'staff' : 'customer')) fail(401,'Incorrect account details.');
    signIn(req,res,user);
  });
  app.post('/api/logout',(req,res) => {
    if (req.session) run('DELETE FROM sessions WHERE hash=?',req.session);
    res.clearCookie('bondog').json(null);
  });

  const catalog = () => all('SELECT * FROM products ORDER BY id').map(({id,data}) => ({...JSON.parse(data),id}));
  app.get('/api/catalog',(req,res) => res.json({products:catalog(),questions:setting('questions'),rules:setting('rules')}));
  app.post('/api/recommend',(req,res) => {
    const questions = setting('questions');
    if (!questions.every(q => q.options.includes(req.body.answers?.[q.key]))) fail(400,'Answer all questions. Refresh the quiz if its options changed.');
    res.json(rank(catalog(),questions,req.body.answers).slice(0,3));
  });
  app.put('/api/staff/questions',staff,(req,res) => {
    const current = setting('questions');
    const updated = req.body.questions;
    if (!Array.isArray(updated) || updated.length !== current.length) fail(400,'Keep all questionnaire topics.');
    const questions = current.map(previous => {
      const q = updated.find(q => q?.key === previous.key);
      const label = clean(q?.label,160);
      const options = Array.isArray(q?.options) ? q.options.map(option => clean(option,80)) : [];
      const neutral = clean(q?.neutral,80);
      if (!label || options.length < 2 || options.length > 12 || options.includes('') || new Set(options).size !== options.length || (neutral && !options.includes(neutral)) || !integer(q.weight,1,10)) fail(400,'Enter valid, unique answers and weights from 1 to 10.');
      if (['milk','temperature'].includes(previous.key) && (neutral || options.length !== previous.options.length || options.some(option => !previous.options.includes(option)))) fail(400,'Enter valid, unique answers and weights from 1 to 10.');
      if (previous.key === 'flavor' && options.some(option => retiredFlavorAnswers.has(option))) fail(400,'Enter valid, unique answers and weights from 1 to 10.');
      return {...previous,label,options,neutral,weight:q.weight};
    });
    for (const p of catalog().filter(p => p.category === 'Coffee')) {
      for (const q of questions) {
        const values = [].concat(p.attributes[q.key] ?? []);
        if (values.some(value => !q.options.includes(value) || value === q.neutral)) fail(400,'Update product characteristics before removing an answer in use. Add replacement answers first if needed.');
      }
    }
    save('questions',questions);
    res.json(questions);
  });
  app.put('/api/staff/product/:id',staff,(req,res) => {
    const id = Number(req.params.id);
    const {category,price} = req.body;
    const name = clean(req.body.name,100);
    const description = clean(req.body.description,400);
    const image = clean(req.body.image,2800000);
    if (!integer(id,0,Number.MAX_SAFE_INTEGER) || !['Coffee','Nuts'].includes(category) || !name || !description ||
        !Number.isFinite(price) || price <= 0 || price > 100000) fail(400,'Enter a category, name, description and valid price.');
    if (image && !/^https:\/\/[^\s]+$/.test(image) && !/^\/product-images\/[a-z0-9._-]+$/i.test(image) && !/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(image)) fail(400,'Use an HTTPS image, a local product image, or upload a JPEG, PNG or WebP.');
    const attributes = {};
    if (category === 'Coffee') for (const q of setting('questions')) {
      const values = [].concat(req.body.attributes?.[q.key] ?? []);
      if (!values.length || (q.key !== 'temperature' && values.length !== 1) || values.some(v => !q.options.includes(v) || v === q.neutral)) fail(400,'Choose a product characteristic for every questionnaire topic.');
      attributes[q.key] = q.key === 'temperature' ? [...new Set(values)] : values[0];
    }
    const data = JSON.stringify({category,name,description,image,price:Math.round(price*100)/100,sizes:clean(req.body.sizes,100),notes:clean(req.body.notes,200),attributes});
    if (id) {
      if (!run('UPDATE products SET data=? WHERE id=?',data,id).changes) fail(404,'Product unavailable.');
    } else run('INSERT INTO products(data) VALUES (?)',data);
    res.json({ok:true});
  });
  app.delete('/api/staff/product/:id',staff,(req,res) => {
    if (!run('DELETE FROM products WHERE id=?',Number(req.params.id)).changes) fail(404,'Product unavailable.');
    res.json({ok:true});
  });
  app.put('/api/staff/rules',staff,(req,res) => {
    const {spend,threshold,discount,expiryMinutes,currency} = req.body;
    if (!integer(spend,1,100000) || !integer(threshold,1,10000) || !integer(discount,1,100) ||
        !integer(expiryMinutes,1,1440) || typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) fail(400,'Enter valid loyalty rules and a three-letter currency code.');
    const rules = {spend,threshold,discount,expiryMinutes,currency};
    save('rules',rules);
    res.json(rules);
  });

  function issueReward(customerId) {
    const {threshold,discount} = setting('rules');
    if (get('SELECT points FROM users WHERE id=?',customerId).points < threshold) return null;
    const current = get('SELECT * FROM rewards WHERE customer=? AND redeemed IS NULL',customerId);
    if (current) return current;
    const id = randomBytes(16).toString('hex');
    run('INSERT INTO rewards(id,customer,threshold,discount,issued) VALUES (?,?,?,?,?)',id,customerId,threshold,discount,now());
    return get('SELECT * FROM rewards WHERE id=?',id);
  }
  function dashboard(id) {
    return {
      account:get('SELECT id,phone,name,points FROM users WHERE id=?',id),
      rules:setting('rules'),
      reward:issueReward(id),
      transactions:all('SELECT points,purchase,reward,CASE WHEN demo_code IS NOT NULL THEN 1 ELSE NULL END AS demo_code,created FROM ledger WHERE customer=? ORDER BY id DESC',id),
      redeemed:all('SELECT id,threshold,discount,issued,redeemed FROM rewards WHERE customer=? AND redeemed IS NOT NULL ORDER BY redeemed DESC',id)
    };
  }
  const membership = installMembership({app,db,get,all,run,atomic,save,customer,staff,fail,
    adminPhone:phoneNumber(adminPhone),issueReward,origin,env:integrationEnv});
  installSharing(app,origin);
  app.get('/api/loyalty',customer,(req,res) => res.json({
    ...atomic(() => dashboard(req.user.id))
  }));
  function demoGuest(req,res) {
    let id = req.demoGuest;
    if (id && get('SELECT merged_to FROM demo_wallets WHERE id=?',id)?.merged_to) {
      id = undefined;
      req.demoGuest = undefined;
    }
    if (!id) {
      const secret = token();
      id = hash(secret);
      res.cookie('bondog_guest',secret,{httpOnly:true,sameSite:'lax',secure:origin?.startsWith('https://') ?? req.secure,maxAge:30*24*hour});
      req.demoGuest = id;
    }
    run('INSERT OR IGNORE INTO demo_wallets(id,created) VALUES (?,?)',id,now());
    return id;
  }
  app.get('/api/loyalty-page',(req,res) => {
    if (req.user?.role === 'customer') {
      const result = atomic(() => dashboard(req.user.id));
      result.guest = false;
      result.marketing = !!get('SELECT marketing FROM memberships WHERE customer=?',req.user.id)?.marketing;
      return res.json(result);
    }
    const guest = demoGuest(req,res);
    const points = get('SELECT COALESCE(SUM(points),0) AS points FROM demo_code_claims WHERE guest=?',guest).points;
    return res.json({
      guest:true,account:{id:null,name:'Visitor',points},rules:setting('rules'),reward:null,redeemed:[],marketing:false,
      transactions:all('SELECT points,1 AS demo_code,claimed AS created FROM demo_code_claims WHERE guest=? ORDER BY claimed DESC',guest)
    });
  });
  app.post('/api/loyalty/demo-code',(req,res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    if (!/^BON-00[1-9]$|^BON-010$/.test(code)) fail(400,'This visitor code is invalid.');
    const time = now();
    if (req.user?.role === 'customer') {
      const result = atomic(() => {
        if (get('SELECT code FROM demo_code_claims WHERE code=? AND customer=?',code,req.user.id)) fail(409,'This code has already been used for this account.');
        run('INSERT INTO demo_code_claims(code,customer,points,claimed) VALUES (?,?,10,?)',code,req.user.id,time);
        run('UPDATE users SET points=points+10 WHERE id=?',req.user.id);
        run('INSERT INTO ledger(customer,points,demo_code,created) VALUES (?,10,?,?)',req.user.id,code,time);
        const reward = issueReward(req.user.id);
        membership.changed(req.user.id);
        return {earned:10,reward};
      });
      return res.json(result);
    }
    const guest = demoGuest(req,res);
    const result = atomic(() => {
      if (get('SELECT code FROM demo_code_claims WHERE code=? AND guest=?',code,guest)) fail(409,'This code has already been used for this visitor wallet.');
      run('INSERT INTO demo_code_claims(code,guest,points,claimed) VALUES (?,?,10,?)',code,guest,time);
      return {earned:10,points:get('SELECT SUM(points) AS points FROM demo_code_claims WHERE guest=?',guest).points};
    });
    res.json(result);
  });
  const base = req => origin || req.protocol+'://'+req.get('host');
  app.get('/api/staff/home-qr',staff,async (req,res) => {
    const url = new URL('/',base(req)).href;
    res.json({url,image:await QRCode.toDataURL(url,{width:320})});
  });
  app.post('/api/staff/purchases',staff,async (req,res) => {
    const {amount} = req.body;
    const cents = Math.round(amount*100);
    if (!Number.isFinite(amount) || !integer(cents,1,100000000) || Math.abs(amount*100-cents)>0.00001) fail(400,'Enter a positive purchase amount with up to two decimal places.');
    const {spend,expiryMinutes} = setting('rules');
    const points = Math.floor(cents/(100*spend));
    if (!points) fail(400,'This purchase is below the minimum spend for one point.');
    const key = token();
    const url = new URL('/claim?token='+key,base(req)).href;
    const image = await QRCode.toDataURL(url,{width:320,errorCorrectionLevel:'M'});
    const created = now();
    const expires = created + expiryMinutes*60000;
    const result = atomic(() => {
      const result = run('INSERT INTO purchases(token,amount,points,employee,created,expires) VALUES (?,?,?,?,?,?)',hash(key),cents,points,req.user.id,created,expires);
      membership.assignPurchase(result.lastInsertRowid,req.body.member);
      membership.markEligible(result.lastInsertRowid,req.body.stamp);
      return result;
    });
    res.status(201).json({id:Number(result.lastInsertRowid),url,image,points,expires});
  });
  app.post('/api/claim',customer,(req,res) => {
    const {token:key} = req.body;
    if (typeof key !== 'string' || !/^[a-f0-9]{64}$/.test(key)) fail(400,'The purchase QR is invalid.');
    const result = atomic(() => {
      const purchase = get('SELECT * FROM purchases WHERE token=?',hash(key));
      if (!purchase) fail(404,'Purchase QR not found.');
      if (purchase.claimed) fail(409,'This purchase QR has already been used.');
      const time = now();
      if (purchase.expires <= time) fail(410,'This purchase QR has expired.');
      membership.checkPurchase(purchase.id,req.user.id);
      run('UPDATE purchases SET customer=?,claimed=? WHERE id=?',req.user.id,time,purchase.id);
      run('UPDATE users SET points=points+? WHERE id=?',purchase.points,req.user.id);
      run('INSERT INTO ledger(customer,points,purchase,created) VALUES (?,?,?,?)',req.user.id,purchase.points,purchase.id,time);
      const stamped = membership.stamp(purchase.id,req.user.id,time);
      membership.changed(req.user.id);
      const priorReward = get('SELECT id FROM rewards WHERE customer=? AND redeemed IS NULL',req.user.id);
      const reward = issueReward(req.user.id);
      membership.purchaseNotice(req.user.id,purchase.id,stamped,priorReward ? null : reward?.id);
      return {earned:purchase.points,reward,...(stamped ? {stamped} : {})};
    });
    res.json(result);
  });
  app.get('/api/staff/overview',staff,(req,res) => {
    const customers = all("SELECT id,phone,name,points FROM users WHERE role='customer' ORDER BY id DESC");
    const purchases = all('SELECT id,amount,points,customer,created,expires,claimed FROM purchases ORDER BY id DESC')
      .map(p => ({...p,status:p.claimed ? 'Claimed' : p.expires <= now() ? 'Expired' : 'Pending'}));
    res.json({customers,purchases,transactions:all('SELECT * FROM ledger ORDER BY id DESC')});
  });
  app.get('/api/staff/customer/:id',staff,(req,res) => {
    const id = Number(req.params.id);
    if (!get("SELECT id FROM users WHERE id=? AND role='customer'",id)) fail(404,'Customer not found.');
    res.json(atomic(() => dashboard(id)));
  });
  app.post('/api/staff/redeem',staff,(req,res) => {
    const result = atomic(() => {
      const reward = get('SELECT * FROM rewards WHERE id=?',clean(req.body.id,64));
      if (!reward) fail(404,'Reward not found.');
      if (reward.redeemed) fail(409,'This reward has already been redeemed.');
      if (reward.threshold < setting('rules').threshold) fail(409,'Reward is not available under the current loyalty rules.');
      const time = now();
      if (!run('UPDATE users SET points=points-? WHERE id=? AND points>=?',reward.threshold,reward.customer,reward.threshold).changes) fail(409,'The customer has insufficient points.');
      run('UPDATE rewards SET redeemed=?,employee=? WHERE id=?',time,req.user.id,reward.id);
      run('INSERT INTO ledger(customer,points,reward,created) VALUES (?,?,?,?)',reward.customer,-reward.threshold,reward.id,time);
      membership.changed(reward.customer);
      return dashboard(reward.customer);
    });
    res.json(result);
  });

  app.use('/api',(req,res) => res.status(404).json({error:'Endpoint not found.'}));
  app.use(express.static(resolve('dist'),{setHeaders:res => {
    res.set('Referrer-Policy','no-referrer');
    res.set('X-Content-Type-Options','nosniff');
    res.set('X-Frame-Options','DENY');
  }}));
  app.get('/{*path}',(req,res) => {
    res.set('Referrer-Policy','no-referrer');
    res.sendFile(resolve('dist/index.html'));
  });
  app.use((error,req,res,next) => {
    if (res.headersSent) return next(error);
    const status = error.status || 500;
    if (status >= 500) console.error(error);
    res.status(status).json({error:status >= 500 ? 'Something went wrong. Please try again.' : error.type === 'entity.parse.failed' ? 'Invalid JSON.' : error.message});
  });
  return {app,db};
}
