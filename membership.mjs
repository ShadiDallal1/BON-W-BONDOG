import { randomBytes } from 'node:crypto';
import QRCode from 'qrcode';
import { installOffers } from './offers.mjs';
import { installAppleWallet } from './apple-wallet.mjs';
import { installGoogleWallet } from './google-wallet.mjs';
import { installBrowserPush } from './browser-push.mjs';
import { publicWebsite } from './sharing.mjs';

const day = 86400000;
const defaults = {label:'', required:5, days:30};
const memberCode = /^BWB:[a-f0-9]{32}$/;

export function installMembership({app,db,get,all,run,atomic,save,customer,staff,fail,adminPhone,issueReward,origin,env}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS memberships(
      customer INTEGER PRIMARY KEY REFERENCES users, code TEXT NOT NULL UNIQUE,
      marketing INTEGER NOT NULL DEFAULT 0, consent_updated INTEGER,
      apple_location INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS stamp_eligible(purchase INTEGER PRIMARY KEY REFERENCES purchases);
    CREATE TABLE IF NOT EXISTS member_purchases(
      purchase INTEGER PRIMARY KEY REFERENCES purchases, customer INTEGER NOT NULL REFERENCES users
    );
    CREATE TABLE IF NOT EXISTS stamp_rewards(
      code TEXT PRIMARY KEY, customer INTEGER NOT NULL REFERENCES users, label TEXT NOT NULL,
      issued INTEGER NOT NULL, expires INTEGER NOT NULL, redeemed INTEGER, employee INTEGER REFERENCES users
    );
    CREATE TABLE IF NOT EXISTS stamps(
      purchase INTEGER PRIMARY KEY REFERENCES purchases, customer INTEGER NOT NULL REFERENCES users,
      created INTEGER NOT NULL, reward TEXT REFERENCES stamp_rewards
    );
    CREATE INDEX IF NOT EXISTS stamps_customer ON stamps(customer, reward);
    CREATE INDEX IF NOT EXISTS stamp_rewards_customer ON stamp_rewards(customer, expires);
    INSERT INTO memberships(customer,code)
      SELECT id,'BWB:'||lower(hex(randomblob(16))) FROM users WHERE role='customer'
      ON CONFLICT(customer) DO NOTHING;
  `);
  const rules = () => {
    const row = get("SELECT data FROM settings WHERE key='stamp-rules'");
    return row ? JSON.parse(row.data) : defaults;
  };
  const administrator = (req,res,next) => adminPhone && req.user.phone === adminPhone
    ? next() : fail(403,'إعدادات الأختام متاحة للمسؤول.');
  const membership = id => {
    run('INSERT INTO memberships(customer,code) VALUES (?,?) ON CONFLICT(customer) DO NOTHING',
      id,'BWB:'+randomBytes(16).toString('hex'));
    return get('SELECT * FROM memberships WHERE customer=?',id);
  };
  const balance = id => get('SELECT COUNT(*) AS count FROM stamps WHERE customer=? AND reward IS NULL',id).count;
  const stampRewards = id => all('SELECT code,label,issued,expires FROM stamp_rewards WHERE customer=? AND redeemed IS NULL AND expires>? ORDER BY expires',id,Date.now());
  const offers = installOffers({app,db,get,all,run,atomic,customer,staff,administrator,fail,membership});
  const card = id => {
    const {code,apple_location,marketing} = membership(id);
    const {name,points} = get('SELECT name,points FROM users WHERE id=?',id);
    return {code,appleLocation:!!apple_location,marketing:!!marketing,name,points,count:balance(id)};
  };
  const context = {app,db,get,all,run,atomic,customer,fail,card,origin:publicWebsite(origin),env};
  const apple = installAppleWallet(context);
  const google = installGoogleWallet(context);
  const push = installBrowserPush(context);
  offers.setWalletUpdates(google.changed);
  push.start(offers.pickOffer);

  app.get('/api/membership',customer,async (req,res) => {
    const member = membership(req.user.id);
    const code = member.code;
    const pointsReward = atomic(() => issueReward(req.user.id));
    res.json({
      name:req.user.name, points:req.user.points, code,
      image:await QRCode.toDataURL(code,{width:320,margin:4}),
      count:balance(req.user.id), rules:rules(), rewards:stampRewards(req.user.id),
      pointsReward:pointsReward ? {discount:pointsReward.discount} : null,
      marketing:!!member.marketing,appleLocation:!!member.apple_location,
      wallets:{apple:apple.enabled,appleLocation:!!apple.locationEnabled,google:google.enabled},pushKey:push.publicKey
    });
  });
  app.put('/api/membership/preferences',customer,(req,res) => {
    const {marketing,appleLocation} = req.body ?? {};
    if (typeof marketing !== 'boolean' || (appleLocation !== undefined && typeof appleLocation !== 'boolean')) fail(400,'اختر تفضيل العروض.');
    membership(req.user.id);
    atomic(() => {
      run('UPDATE memberships SET marketing=?,consent_updated=?,apple_location=COALESCE(?,apple_location) WHERE customer=?',Number(marketing),Date.now(),
        appleLocation === undefined ? null : Number(appleLocation),req.user.id);
      apple.changed(req.user.id);
      google.changed(req.user.id);
    });
    res.json({marketing,appleLocation:!!membership(req.user.id).apple_location});
  });
  app.get('/api/staff/membership',staff,(req,res) => {
    res.json({rules:rules(), canConfigure:!!adminPhone && req.user.phone === adminPhone});
  });
  app.put('/api/staff/membership/rules',staff,administrator,(req,res) => {
    const {label,required,days} = req.body ?? {};
    if (typeof label !== 'string' || label.length > 100 || !Number.isInteger(required) || required < 1 || required > 50 ||
        !Number.isInteger(days) || days < 1 || days > 365) fail(400,'أدخل اسم المكافأة وعدد الأختام ومدة صلاحية صحيحة.');
    const updated = {label:label.trim(),required,days};
    save('stamp-rules',updated);
    res.json(updated);
  });
  app.post('/api/staff/membership/lookup',staff,(req,res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    if (!memberCode.test(code)) fail(400,'أدخل رمز عضوية صالحًا.');
    const account = get('SELECT u.id,u.name,u.points FROM memberships m JOIN users u ON u.id=m.customer WHERE m.code=?',code);
    if (!account) fail(404,'العضوية غير موجودة.');
    res.json({...account,count:balance(account.id),rewards:stampRewards(account.id),
      history:all('SELECT purchase,created FROM stamps WHERE customer=? ORDER BY purchase DESC LIMIT 50',account.id)});
  });
  app.post('/api/staff/membership/redeem',staff,(req,res) => {
    const {code,member} = req.body ?? {};
    if (typeof code !== 'string' || !/^[a-f0-9]{32}$/.test(code) || typeof member !== 'string' || !memberCode.test(member)) fail(400,'رمز المكافأة غير صالح.');
    const time = Date.now();
    const result = run(`UPDATE stamp_rewards SET redeemed=?,employee=? WHERE code=? AND expires>? AND redeemed IS NULL
      AND customer=(SELECT customer FROM memberships WHERE code=?)`,time,req.user.id,code,time,member);
    if (!result.changes) fail(409,'المكافأة غير متاحة لهذه العضوية.');
    res.json({redeemed:time});
  });
  app.get('/api/staff/membership/analytics',staff,(req,res) => {
    const days = Number(req.query.days ?? 18);
    if (!Number.isInteger(days) || days < 1 || days > 365) fail(400,'اختر مدة بين 1 و365 يومًا.');
    const counts = get(`WITH per_customer AS (
      SELECT u.id,COUNT(p.id) AS visits,MAX(p.claimed) AS latest
      FROM users u LEFT JOIN purchases p ON p.customer=u.id AND p.claimed IS NOT NULL
      WHERE u.role='customer' GROUP BY u.id
    ) SELECT COUNT(*) AS customers,
      COUNT(CASE WHEN latest>=? THEN 1 END) AS active,
      COUNT(CASE WHEN visits>1 THEN 1 END) AS "returning",
      COUNT(CASE WHEN latest<? THEN 1 END) AS inactive,
      COUNT(CASE WHEN visits>0 THEN 1 END) AS purchased,
      COALESCE(SUM(visits),0) AS purchases FROM per_customer`,Date.now()-days*day,Date.now()-days*day);
    res.json({...counts, stamps:get('SELECT COUNT(*) AS count FROM stamps').count,
      earned:get('SELECT COUNT(*) AS count FROM stamp_rewards').count,
      redeemed:get('SELECT COUNT(redeemed) AS count FROM stamp_rewards').count});
  });

  return {
    enroll(id) {
      membership(id);
    },
    assignPurchase(purchase,code) {
      if (code === undefined) return;
      if (typeof code !== 'string' || !memberCode.test(code)) fail(400,'أدخل رمز عضوية صالحًا.');
      const member = get('SELECT customer FROM memberships WHERE code=?',code);
      if (!member) fail(404,'العضوية غير موجودة.');
      run('INSERT INTO member_purchases VALUES (?,?)',purchase,member.customer);
    },
    checkPurchase(purchase,id) {
      const assigned = get('SELECT customer FROM member_purchases WHERE purchase=?',purchase);
      if (assigned && assigned.customer !== id) fail(403,'رمز الشراء مرتبط بعضوية أخرى.');
    },
    changed(id) {
      apple.changed(id);
      google.changed(id);
    },
    purchaseNotice(id,purchase,stamped,pointsReward) {
      const {required} = rules();
      const stampReward = stamped && get('SELECT reward FROM stamps WHERE purchase=?',purchase)?.reward;
      if (stampReward) push.notify(id,'reward',stampReward);
      else if (pointsReward) push.notify(id,'reward',pointsReward);
      else if (stamped && balance(id) === required-1) push.notify(id,'close',purchase);
      else push.notify(id,'purchase',purchase);
    },
    markEligible(id, selected) {
      if (selected === true && rules().label) run('INSERT INTO stamp_eligible VALUES (?)',id);
    },
    stamp(purchase,id,time) {
      const {label,required,days} = rules();
      if (!label || !get('SELECT purchase FROM stamp_eligible WHERE purchase=?',purchase)) return false;
      run('INSERT INTO stamps(purchase,customer,created) VALUES (?,?,?)',purchase,id,time);
      let count = balance(id);
      while (count >= required) {
        const code = randomBytes(16).toString('hex');
        run('INSERT INTO stamp_rewards(code,customer,label,issued,expires) VALUES (?,?,?,?,?)',code,id,label,time,time+days*day);
        run(`UPDATE stamps SET reward=? WHERE purchase IN (
          SELECT purchase FROM stamps WHERE customer=? AND reward IS NULL ORDER BY purchase LIMIT ?
        )`,code,id,required);
        count -= required;
      }
      return true;
    }
  };
}
