import {generateRequestDetails,sendNotification} from 'web-push';

const hour = 3600000;
const allowedHosts = /^(?:fcm\.googleapis\.com|(?:[a-z0-9-]+\.)?push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com|(?:[a-z0-9-]+\.)?push\.apple\.com)$/;

function validSubscription(value) {
  try {
    const {endpoint,keys} = value;
    const url = new URL(endpoint);
    return endpoint.length<=2500 && url.protocol==='https:' && !url.port && !url.username && !url.password &&
      allowedHosts.test(url.hostname) && typeof keys.p256dh==='string' && /^[\w-]{87}$/.test(keys.p256dh) &&
      typeof keys.auth==='string' && /^[\w-]{22}$/.test(keys.auth);
  } catch {
    return false;
  }
}

export function installBrowserPush({app,db,get,all,run,atomic,customer,fail,env=process.env}) {
  const {VAPID_SUBJECT:subject,VAPID_PUBLIC_KEY:publicKey,VAPID_PRIVATE_KEY:privateKey} = env;
  if (!subject || !publicKey || !privateKey) return {publicKey:null,notify() {},start() {}};
  const options = {vapidDetails:{subject,publicKey,privateKey},TTL:3600,timeout:5000};
  db.exec(`
    CREATE TABLE IF NOT EXISTS push_subscriptions(
      endpoint TEXT PRIMARY KEY, customer INTEGER NOT NULL REFERENCES users, p256dh TEXT NOT NULL, auth TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS push_events(
      id INTEGER PRIMARY KEY, customer INTEGER NOT NULL REFERENCES users, kind TEXT NOT NULL, event TEXT NOT NULL,
      created INTEGER NOT NULL, UNIQUE(customer,kind,event)
    );
    CREATE TABLE IF NOT EXISTS push_deliveries(
      event INTEGER NOT NULL REFERENCES push_events, endpoint TEXT NOT NULL REFERENCES push_subscriptions ON DELETE CASCADE,
      next_try INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, sent INTEGER, PRIMARY KEY(event,endpoint)
    );
  `);
  app.put('/api/membership/push',customer,(req,res) => {
    if (!validSubscription(req.body)) fail(400,'اشتراك الإشعارات غير صالح.');
    const {endpoint,keys} = req.body;
    try { generateRequestDetails({endpoint,keys},'{}',options); }
    catch { fail(400,'اشتراك الإشعارات غير صالح.'); }
    atomic(() => {
      run('DELETE FROM push_subscriptions WHERE endpoint=? AND customer<>?',endpoint,req.user.id);
      if (get('SELECT COUNT(*) AS count FROM push_subscriptions WHERE customer=?',req.user.id).count>=5 &&
        !get('SELECT 1 FROM push_subscriptions WHERE endpoint=?',endpoint)) fail(409,'أزل اشتراكًا سابقًا قبل إضافة جهاز جديد.');
      run(`INSERT INTO push_subscriptions VALUES (?,?,?,?)
        ON CONFLICT(endpoint) DO UPDATE SET p256dh=excluded.p256dh,auth=excluded.auth`,endpoint,req.user.id,keys.p256dh,keys.auth);
      notify(req.user.id,'welcome','first');
    });
    res.json({ok:true});
  });
  app.delete('/api/membership/push',customer,(req,res) => {
    const endpoint = req.body?.endpoint;
    if (typeof endpoint === 'string') run('DELETE FROM push_subscriptions WHERE customer=? AND endpoint=?',req.user.id,endpoint);
    else run('DELETE FROM push_subscriptions WHERE customer=?',req.user.id);
    res.json({ok:true});
  });
  function notify(id,kind,event) {
    const subscriptions = all('SELECT endpoint FROM push_subscriptions WHERE customer=?',id);
    if (!subscriptions.length) return;
    const time = Date.now();
    const promotion = kind === 'offer';
    const last = get(`SELECT created FROM push_events WHERE customer=? AND (kind='offer')=?
      AND created>? ORDER BY created DESC LIMIT 1`,id,Number(promotion),time-(promotion ? hour*24 : hour/12));
    if (last && !['reward','expiry'].includes(kind)) return;
    const inserted = run('INSERT INTO push_events(customer,kind,event,created) VALUES (?,?,?,?) ON CONFLICT DO NOTHING',id,kind,String(event),time);
    if (!inserted.changes) return;
    for (const {endpoint} of subscriptions) run('INSERT INTO push_deliveries(event,endpoint,next_try) VALUES (?,?,?)',inserted.lastInsertRowid,endpoint,time);
  }
  const messages = {
    welcome:'أهلًا بك في برنامج ولاء بن و بندق.',
    purchase:'تم تأكيد شراء. افتح بطاقة الولاء لمراجعة رصيدك.',
    close:'اقتربت من مكافأة. افتح بطاقة الولاء للتفاصيل.',
    reward:'لديك مكافأة جديدة في بطاقة الولاء.',
    expiry:'لديك مكافأة تقترب من انتهاء صلاحيتها.',
    offer:'توفّر عرض جديد في بطاقة الولاء.'
  };
  function start(pickOffer) {
    let busy = false;
    const timer = setInterval(async () => {
      if (!db.isOpen) return clearInterval(timer);
      if (busy) return;
      busy = true;
      try {
        const time = Date.now();
        atomic(() => {
          run('DELETE FROM push_deliveries WHERE event IN (SELECT id FROM push_events WHERE created<?)',time-48*hour);
          run("DELETE FROM push_events WHERE kind IN ('purchase','offer','close') AND created<?",time-30*24*hour);
          for (const {customer,code} of all(`SELECT r.customer,r.code FROM stamp_rewards r
            WHERE redeemed IS NULL AND expires>? AND expires<=? AND EXISTS (
              SELECT 1 FROM push_subscriptions s WHERE s.customer=r.customer
            )`,time,time+48*hour)) notify(customer,'expiry',code);
          for (const {customer} of all(`SELECT DISTINCT s.customer FROM push_subscriptions s
            JOIN memberships m ON m.customer=s.customer WHERE m.marketing=1`)) {
            const offer = pickOffer(customer,time);
            if (offer) notify(customer,'offer',offer.id);
          }
        });
        const pending = all(`SELECT d.event,d.attempts,s.endpoint,s.p256dh,s.auth,e.kind,e.customer
          FROM push_deliveries d JOIN push_events e ON e.id=d.event JOIN push_subscriptions s USING(endpoint)
          WHERE d.sent IS NULL AND d.next_try<=? AND s.customer=e.customer LIMIT 30`,time);
        for (const item of pending) {
          const allowed = get(`SELECT 1 FROM push_subscriptions s LEFT JOIN memberships m ON m.customer=s.customer
            WHERE s.endpoint=? AND s.customer=? AND (?!='offer' OR m.marketing=1)`,item.endpoint,item.customer,item.kind);
          if (!allowed) {
            run('DELETE FROM push_deliveries WHERE event=? AND endpoint=?',item.event,item.endpoint);
            continue;
          }
          const {endpoint,p256dh,auth} = item;
          try {
            await sendNotification({endpoint,keys:{p256dh,auth}},JSON.stringify({
              body:messages[item.kind],tag:'bondog-'+item.event
            }),options);
            if (db.isOpen) run('UPDATE push_deliveries SET sent=? WHERE event=? AND endpoint=?',Date.now(),item.event,endpoint);
          } catch (error) {
            if (!db.isOpen) return;
            if ([404,410].includes(error.statusCode)) run('DELETE FROM push_subscriptions WHERE endpoint=? AND customer=?',endpoint,item.customer);
            else run('UPDATE push_deliveries SET attempts=attempts+1,next_try=? WHERE event=? AND endpoint=?',
              Date.now()+Math.min(24,2**item.attempts)*hour,item.event,endpoint);
          }
        }
      } catch (error) {
        console.warn('Web Push worker:',error.message);
      } finally {
        busy = false;
      }
    },60000);
    timer.unref();
  }
  return {publicKey,notify,start};
}
