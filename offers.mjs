const day = 86400000;
const week = 7 * day;
const kinds = ['promotion','birthday','return','nearby'];
const localDate = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Hebron',year:'numeric',month:'2-digit',day:'2-digit'});

function distanceMeters(a,b) {
  const radians = degrees => degrees*Math.PI/180;
  const lat = radians(b.lat-a.lat);
  const lon = radians(b.lon-a.lon);
  const h = Math.sin(lat/2)**2+Math.cos(radians(a.lat))*Math.cos(radians(b.lat))*Math.sin(lon/2)**2;
  return 12742000*Math.asin(Math.sqrt(Math.min(1,h)));
}

export function installOffers({app,db,get,all,run,atomic,customer,staff,administrator,fail,membership}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS birthdays(customer INTEGER PRIMARY KEY REFERENCES users, date TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS campaigns(
      id INTEGER PRIMARY KEY, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL,
      starts INTEGER NOT NULL, expires INTEGER NOT NULL, inactive_days INTEGER,
      latitude REAL, longitude REAL, radius INTEGER, stopped INTEGER
    );
    CREATE TABLE IF NOT EXISTS campaign_views(
      campaign INTEGER NOT NULL REFERENCES campaigns, customer INTEGER NOT NULL REFERENCES users,
      viewed INTEGER NOT NULL, PRIMARY KEY(campaign,customer)
    );
  `);
  const coord = (value,min,max) => Number.isFinite(value) && value >= min && value <= max;
  const latest = id => get('SELECT MAX(claimed) AS last FROM purchases WHERE customer=?',id).last;
  const birthdayFor = id => get('SELECT date FROM birthdays WHERE customer=?',id)?.date ?? '';
  let notifyWallet = () => {};
  function pickOffer(id,time) {
    const birthday = birthdayFor(id);
    const shown = get('SELECT COUNT(*) AS count FROM campaign_views WHERE customer=? AND viewed>?',id,time-week).count;
    if (shown >= 2) return null;
    const last = latest(id);
    const today = localDate.format(time).slice(5);
    const available = all(`SELECT id,kind,title,body,expires,inactive_days FROM campaigns c
      WHERE starts<=? AND expires>? AND stopped IS NULL AND kind!='nearby'
      AND NOT EXISTS (SELECT 1 FROM campaign_views v WHERE v.campaign=c.id AND v.customer=?) ORDER BY starts,id`,time,time,id);
    const selected = available.find(c => c.kind === 'promotion' ||
      (c.kind === 'birthday' && today === birthday) || (c.kind === 'return' && last !== null && last<=time-c.inactive_days*day));
    if (!selected) return null;
    run('INSERT INTO campaign_views VALUES (?,?,?)',selected.id,id,time);
    notifyWallet(id);
    return selected;
  }
  app.post('/api/membership/offers',customer,(req,res) => {
    const id = req.user.id;
    const time = Date.now();
    const consent = !!membership(id).marketing;
    if (consent) atomic(() => pickOffer(id,time));
    const offers = consent ? all(`SELECT c.id,c.title,c.body,c.expires,c.kind FROM campaigns c
      JOIN campaign_views v ON v.campaign=c.id WHERE v.customer=? AND c.expires>? AND c.stopped IS NULL ORDER BY v.viewed DESC`,id,time) : [];
    const nearby = consent && !!get("SELECT 1 FROM campaigns WHERE kind='nearby' AND starts<=? AND expires>? AND stopped IS NULL",time,time);
    res.json({birthday:birthdayFor(id),offers,nearby});
  });
  app.put('/api/membership/birthday',customer,(req,res) => {
    const {birthday} = req.body ?? {};
    if (birthday === '') run('DELETE FROM birthdays WHERE customer=?',req.user.id);
    else {
      if (typeof birthday !== 'string' || !/^\d{2}-\d{2}$/.test(birthday)) fail(400,'أدخل شهرًا ويومًا صحيحين.');
      const date = new Date('2000-'+birthday+'T00:00:00Z');
      if (!Number.isFinite(+date) || date.toISOString().slice(5,10) !== birthday) fail(400,'أدخل شهرًا ويومًا صحيحين.');
      run('INSERT INTO birthdays VALUES (?,?) ON CONFLICT(customer) DO UPDATE SET date=excluded.date',req.user.id,birthday);
    }
    res.json({birthday});
  });
  app.post('/api/membership/nearby',customer,(req,res) => {
    const {lat,lon} = req.body ?? {};
    if (!coord(lat,-90,90) || !coord(lon,-180,180)) fail(400,'الموقع غير صالح.');
    const id = req.user.id;
    const time = Date.now();
    const offer = atomic(() => {
      if (!membership(id).marketing) fail(403,'فعّل الموافقة على العروض أولاً.');
      const count = get('SELECT COUNT(*) AS count FROM campaign_views WHERE customer=? AND viewed>?',id,time-week).count;
      if (count >= 2) return null;
      const candidate = all(`SELECT * FROM campaigns c WHERE kind='nearby' AND starts<=? AND expires>?
        AND stopped IS NULL AND NOT EXISTS (SELECT 1 FROM campaign_views v WHERE v.campaign=c.id AND v.customer=?) ORDER BY starts,id`,time,time,id)
        .find(c => distanceMeters({lat,lon},{lat:c.latitude,lon:c.longitude}) <= c.radius);
      if (!candidate) return null;
      run('INSERT INTO campaign_views VALUES (?,?,?)',candidate.id,id,time);
      notifyWallet(id);
      return {id:candidate.id,title:candidate.title,body:candidate.body,expires:candidate.expires};
    });
    res.json(offer);
  });
  app.get('/api/staff/campaigns',staff,administrator,(req,res) => {
    res.json(all(`SELECT c.*, (SELECT COUNT(*) FROM campaign_views v WHERE v.campaign=c.id) AS views
      FROM campaigns c ORDER BY id DESC LIMIT 100`));
  });
  app.post('/api/staff/campaigns',staff,administrator,(req,res) => {
    const {kind,title,body,starts,expires,inactiveDays,lat,lon,radius} = req.body ?? {};
    if (!kinds.includes(kind) || typeof title !== 'string' || !title.trim() || title.length>100 ||
        typeof body !== 'string' || !body.trim() || body.length>500 || !Number.isSafeInteger(starts) ||
        !Number.isSafeInteger(expires) || expires <= Math.max(starts,Date.now())) fail(400,'أدخل معلومات حملة صالحة.');
    if (kind === 'return' && (!Number.isInteger(inactiveDays) || inactiveDays<1 || inactiveDays>365)) fail(400,'أدخل مدة غياب بين يوم و365 يومًا.');
    if (kind === 'nearby' && (!coord(lat,-90,90) || !coord(lon,-180,180) || !Number.isInteger(radius) || radius<25 || radius>10000)) fail(400,'أدخل إحداثيات ونطاقًا بين 25 و10000 متر.');
    const result = run(`INSERT INTO campaigns(kind,title,body,starts,expires,inactive_days,latitude,longitude,radius)
      VALUES (?,?,?,?,?,?,?,?,?)`,kind,title.trim(),body.trim(),starts,expires,
      kind==='return' ? inactiveDays : null,kind==='nearby' ? lat : null,kind==='nearby' ? lon : null,kind==='nearby' ? radius : null);
    res.status(201).json({id:Number(result.lastInsertRowid)});
  });
  app.post('/api/staff/campaigns/:id/stop',staff,administrator,(req,res) => {
    const id = Number(req.params.id);
    atomic(() => {
      if (!Number.isSafeInteger(id) || !run('UPDATE campaigns SET stopped=? WHERE id=? AND stopped IS NULL',Date.now(),id).changes) fail(404,'الحملة غير متاحة.');
      for (const {customer} of all('SELECT customer FROM campaign_views WHERE campaign=?',id)) notifyWallet(customer);
    });
    res.json({ok:true});
  });
  return {pickOffer,setWalletUpdates(callback) {notifyWallet = callback;}};
}
