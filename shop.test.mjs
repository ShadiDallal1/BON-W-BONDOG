import assert from 'node:assert/strict';
import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';
import { questions as defaultQuestions, products as defaultProducts, recommendationProducts } from './catalog.mjs';
import test from 'node:test';
import { makeApp } from './server.mjs';
import { publicWebsite } from './sharing.mjs';
import { mkdtemp,rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

test('shop experience, staff authorization, and one-time loyalty transactions',async t => {
  const {app,db} = await makeApp({file:':memory:',origin:'http://shop.example',adminPhone:'+970599000001',adminPassword:'test-password-2026'});
  const server = app.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    db.close();
  });
  const base = 'http://127.0.0.1:'+server.address().port;
  function client() {
    let cookie = '';
    return async (path,status,method='GET',data) => {
      const response = await fetch(base+'/api'+path,{method,headers:{
        cookie,...(method === 'GET' ? {} : {'Content-Type':'application/json'})
      },... (method === 'GET' ? {} : {body:JSON.stringify(data ?? {})})});
      const session = response.headers.get('set-cookie');
      if (session) {
        assert.match(session,/HttpOnly|Max-Age=0|Expires=/i);
        cookie = session.split(';')[0];
      }
      const result = await response.json();
      assert.equal(response.status,status,JSON.stringify(result).slice(0,250));
      return result;
    };
  }
  const publicClient = client();
  const staff = client();
  const customer = client();
  const other = client();
  const catalog = await publicClient('/catalog',200);
  assert.equal(catalog.questions.length,7);
  assert.deepEqual(catalog.questions.find(q => q.key === 'milk').options,['With milk','Without milk']);
  assert.deepEqual(catalog.questions.find(q => q.key === 'temperature').options,['Hot','Iced']);
  assert.deepEqual(catalog.questions.find(q => q.key === 'flavor').options,['Chocolate','Caramel','Nutty','Classic coffee flavor']);
  const allowedNames = new Set(recommendationProducts.map(product => product.name));
  assert.equal(allowedNames.size,16);
  assert.ok(allowedNames.has('آيس كوفي'));
  assert.ok(allowedNames.has('Iced Coffee Diet'));
  assert.ok(allowedNames.has('كابتشينو (أفوخ)'));
  assert.deepEqual(catalog.products.filter(product => product.category === 'Coffee').map(product => product.name).sort(),[...allowedNames].sort());
  assert.equal(recommendationProducts.find(product=>product.name==='قهوة بن وبندق')?.image,'/product-images/bn-bondoq-coffee.png');
  assert.ok(catalog.products.filter(product=>product.category==='Coffee').every(product=>product.image.startsWith('/product-images/')));
  assert.ok(catalog.products.some(product => product.category === 'Nuts'));
  const caramel = {strength:'Medium',sweetness:'Medium sweet',milk:'With milk',temperature:'Hot',flavor:'Caramel',intensity:'Balanced',body:'Creamy'};
  await publicClient('/recommend',400,'POST',{answers:{}});
  const picks = await publicClient('/recommend',200,'POST',{answers:caramel});
  assert.equal(picks.length,3);
  assert.ok(picks.slice(1).length > 0);
  assert.ok(picks.every(pick => allowedNames.has(pick.product.name)));
  assert.ok(picks.every(pick => pick.product.category === 'Coffee'));
  const temperatureCases = [
    {temperature:'Hot',answers:{strength:'Medium',sweetness:'Not sweet',milk:'Without milk',temperature:'Hot',flavor:'Classic coffee flavor',intensity:'Mild',body:'Light'}},
    {temperature:'Hot',answers:{strength:'Medium',sweetness:'Very sweet',milk:'With milk',temperature:'Hot',flavor:'Chocolate',intensity:'Balanced',body:'Creamy'}},
    {temperature:'Iced',answers:{strength:'Strong',sweetness:'Not sweet',milk:'Without milk',temperature:'Iced',flavor:'Classic coffee flavor',intensity:'Intense',body:'Light'}},
    {temperature:'Iced',answers:{strength:'Medium',sweetness:'Slightly sweet',milk:'With milk',temperature:'Iced',flavor:'Classic coffee flavor',intensity:'Balanced',body:'Creamy'}}
  ];
  for (const scenario of temperatureCases) {
    const recommendations = await publicClient('/recommend',200,'POST',{answers:scenario.answers});
    assert.ok(recommendations.length > 0);
    assert.ok(recommendations.every(({product}) => [].concat(product.attributes.temperature).includes(scenario.temperature)));
  }
  await publicClient('/recommend',400,'POST',{answers:{...caramel,milk:'Either is fine'}});
  await publicClient('/recommend',400,'POST',{answers:{...caramel,temperature:'Both'}});
  await publicClient('/recommend',400,'POST',{answers:{...caramel,flavor:'Fruity'}});
  const espresso = {...caramel,strength:'Strong',sweetness:'Not sweet',milk:'Without milk',temperature:'Hot',flavor:'Classic coffee flavor',intensity:'Intense',body:'Light'};
  const espressoPicks = await publicClient('/recommend',200,'POST',{answers:espresso});
  assert.ok(espressoPicks.some(pick => pick.product.name === 'Espresso'));
  assert.ok(espressoPicks.length > 1);
  assert.ok(espressoPicks.slice(1).every(pick => allowedNames.has(pick.product.name)));

  const staffFields = {phone:'+970599000001',password:'test-password-2026'};
  await staff('/login',401,'POST',staffFields);
  await staff('/login',200,'POST',{...staffFields,staff:true});
  for (const [key,retired] of [['milk','Either is fine'],['temperature','Both'],['flavor','Fruity'],['flavor','\u0646\u0643\u0647\u0629 \u0627\u0644\u0641\u0648\u0627\u0643\u0647']]) {
    const questions = catalog.questions.map(q => q.key === key ? {...q,options:[...q.options,retired]} : q);
    await staff('/staff/questions',400,'PUT',{questions});
  }
  const profile = await customer('/register',200,'POST',{name:'Test Customer',phone:'+970599000002',password:'test-user-password'});
  assert.match(db.prepare('SELECT code FROM memberships WHERE customer=?').get(profile.id).code,/^BWB:/);
  await other('/register',200,'POST',{name:'Other Customer',phone:'+970599000003',password:'test-user-password'});
  await customer('/staff/overview',403);
  await publicClient('/membership',401);
  await customer('/staff/membership',403);
  const member = await customer('/membership',200);
  assert.equal(member.name,'Test Customer');
  assert.match(member.code,/^BWB:[a-f0-9]{32}$/);
  assert.match(member.image,/^data:image\/png;base64,/);
  assert.notEqual((await other('/membership',200)).code,member.code);
  assert.equal((await customer('/membership',200)).code,member.code);
  await staff('/staff/membership/lookup',400,'POST',{code:'https://shop.example/'});
  assert.equal((await staff('/staff/membership/lookup',200,'POST',{code:member.code})).id,profile.id);
  await customer('/staff/membership/rules',403,'PUT',{label:'Test reward',required:2,days:30});
  await staff('/staff/membership/rules',200,'PUT',{label:'Test reward',required:2,days:30});
  assert.equal((await publicClient('/share',200)).url,null);
  await publicClient('/staff/purchases',403,'POST',{amount:100});
  const home = await staff('/staff/home-qr',200);
  assert.equal(home.url,'http://shop.example/');
  assert.match(home.image,/^data:image\/png;base64,/);

  const created = await staff('/staff/purchases',201,'POST',{amount:1000,stamp:true,member:member.code});
  assert.match(created.image,/^data:image\/png;base64,/);
  const url = new URL(created.url);
  assert.equal(url.pathname,'/claim');
  const key = url.searchParams.get('token');
  await publicClient('/claim',401,'POST',{token:key});
  await other('/claim',403,'POST',{token:key});
  const earned = await customer('/claim',200,'POST',{token:key});
  assert.equal(earned.earned,100);
  assert.equal(earned.stamped,true);
  await other('/claim',409,'POST',{token:key});
  const loyalty = await customer('/loyalty',200);
  assert.equal(loyalty.account.points,100);
  assert.equal(loyalty.reward.discount,10);
  assert.equal(loyalty.transactions.length,1);
  assert.equal((await other('/loyalty',200)).account.points,0);
  assert.equal((await customer('/membership',200)).count,1);

  const expired = await staff('/staff/purchases',201,'POST',{amount:20});
  db.prepare('UPDATE purchases SET expires=1 WHERE id=?').run(expired.id);
  await customer('/claim',410,'POST',{token:new URL(expired.url).searchParams.get('token')});
  const activity = await staff('/staff/overview',200);
  assert.deepEqual(activity.purchases.map(p=>p.status),['Expired','Claimed']);
  assert.equal(activity.purchases[1].customer,profile.id);

  await staff('/staff/rules',200,'PUT',{spend:5,threshold:4,discount:15,expiryMinutes:10,currency:'ILS'});
  await customer('/staff/redeem',403,'POST',{id:loyalty.reward.id});
  const redeemed = await staff('/staff/redeem',200,'POST',{id:loyalty.reward.id});
  assert.equal(redeemed.account.points,0);
  assert.equal(redeemed.redeemed[0].discount,10);
  await staff('/staff/redeem',409,'POST',{id:loyalty.reward.id});
  const purchase = await staff('/staff/purchases',201,'POST',{amount:20,stamp:true});
  assert.equal(purchase.points,4);
  const claim = await customer('/claim',200,'POST',{token:new URL(purchase.url).searchParams.get('token')});
  assert.equal(claim.reward.discount,15);
  const stamped = await customer('/membership',200);
  assert.equal(stamped.count,0);
  assert.equal(stamped.rewards.length,1);
  assert.equal(stamped.points,4);
  const stampReward = stamped.rewards[0].code;
  await customer('/staff/membership/redeem',403,'POST',{code:stampReward,member:member.code});
  await staff('/staff/membership/redeem',409,'POST',{code:stampReward,member:(await other('/membership',200)).code});
  await staff('/staff/membership/redeem',200,'POST',{code:stampReward,member:member.code});
  await staff('/staff/membership/redeem',409,'POST',{code:stampReward,member:member.code});
  assert.equal((await customer('/membership',200)).points,4);
  assert.equal((await staff('/staff/membership/analytics',200)).inactive,0);
  db.prepare('UPDATE purchases SET claimed=? WHERE customer=?').run(Date.now()-20*86400000,profile.id);
  const stats = await staff('/staff/membership/analytics?days=18',200);
  assert.equal(stats.inactive,1);
  assert.equal(stats.returning,1);
  assert.equal(stats.stamps,2);
  assert.equal(stats.redeemed,1);
  const campaign = {kind:'return',title:'Return offer',body:'Test only',starts:Date.now()-1000,expires:Date.now()+86400000,inactiveDays:18};
  await customer('/staff/campaigns',403,'POST',campaign);
  await staff('/staff/campaigns',201,'POST',campaign);
  assert.equal((await customer('/membership/offers',200,'POST')).offers.length,0);
  await customer('/membership/preferences',400,'PUT',{marketing:'yes'});
  await customer('/membership/preferences',200,'PUT',{marketing:true});
  assert.equal((await customer('/membership/offers',200,'POST')).offers.length,1);
  await customer('/membership/offers',200,'POST');
  assert.equal((await staff('/staff/campaigns',200))[0].views,1);
  await customer('/membership/birthday',400,'PUT',{birthday:'02-30'});
  await customer('/membership/birthday',200,'PUT',{birthday:'02-29'});
  assert.equal((await customer('/membership/offers',200,'POST')).birthday,'02-29');
  await staff('/staff/campaigns',201,'POST',{...campaign,kind:'nearby',lat:1,lon:1,radius:100});
  assert.equal(await customer('/membership/nearby',200,'POST',{lat:2,lon:2}),null);
  assert.equal((await customer('/membership/nearby',200,'POST',{lat:1,lon:1})).title,campaign.title);
  assert.equal(await customer('/membership/nearby',200,'POST',{lat:1,lon:1}),null);
  await customer('/membership/preferences',200,'PUT',{marketing:false});
  await customer('/membership/nearby',403,'POST',{lat:1,lon:1});
  assert.equal((await customer('/membership/offers',200,'POST')).offers.length,0);

  const sample = catalog.products[0];
  await staff('/staff/product/0',200,'PUT',{...sample,name:'Test Coffee'});
  const updated = await publicClient('/catalog',200);
  const newProduct = updated.products.find(p=>p.name==='Test Coffee');
  assert.ok(newProduct);
  await staff('/staff/product/'+newProduct.id,200,'PUT',{...newProduct,price:22});
  assert.equal((await publicClient('/catalog',200)).products.find(p=>p.id===newProduct.id).price,22);
  await staff('/staff/product/'+newProduct.id,200,'DELETE');
  await staff('/staff/questions',200,'PUT',{questions:catalog.questions.map((q,i)=>i===0 ? {...q,label:'Preferred strength?'} : q)});
  assert.equal((await publicClient('/catalog',200)).questions[0].label,'Preferred strength?');
  await customer('/logout',200,'POST');
  await customer('/loyalty',401);
});

test('public sharing uses the configured HTTPS URL and serves both QR formats',async t => {
  for (const url of ['http://shop.example.org','https://localhost','https://127.0.0.1','https://[::1]',
    'https://shop.example.org/claim?token=secret','https://user:pass@shop.example.org']) assert.equal(publicWebsite(url),null);
  const {app,db} = await makeApp({file:':memory:',origin:'https://shop.example.org'});
  const server = app.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    db.close();
  });
  const base = 'http://127.0.0.1:'+server.address().port;
  assert.deepEqual(await (await fetch(base+'/healthz')).json(),{ok:true});
  assert.deepEqual(await (await fetch(base+'/api/share')).json(),{url:'https://shop.example.org/'});
  const png = await fetch(base+'/api/share/qr/png?download=1');
  assert.equal(png.status,200);
  assert.match(png.headers.get('content-disposition'),/bon-w-bondog-website\.png/);
  const bytes = Buffer.from(await png.arrayBuffer());
  assert.equal(bytes.subarray(1,4).toString(),'PNG');
  assert.ok(bytes.readUInt32BE(16)>=900);
  const svg = await fetch(base+'/api/share/qr/svg');
  assert.equal(svg.status,200);
  assert.match(await svg.text(),/^<svg[\s\S]+viewBox="0 0 \d+ \d+"/);
});

test('additive membership migrations preserve legacy accounts and shop data across restarts',async t => {
  const dir = await mkdtemp(join(tmpdir(),'bondog-migration-'));
  t.after(() => rm(dir,{recursive:true,force:true}));
  const file = join(dir,'legacy.sqlite');
  const legacy = await makeApp({file,adminPhone:'',adminPassword:''});
  legacy.db.exec(`
    DROP TABLE campaign_views; DROP TABLE campaigns; DROP TABLE birthdays;
    DROP TABLE stamps; DROP TABLE stamp_rewards; DROP TABLE stamp_eligible; DROP TABLE member_purchases; DROP TABLE memberships;
    INSERT INTO users (id,phone,name,password,role,points) VALUES (123,'1234567','Legacy member','fixture','customer',27);
  `);
  const snapshot = db => ['users','products','settings','purchases','rewards','ledger'].map(table =>
    db.prepare('SELECT * FROM '+table+' ORDER BY rowid').all());
  const before = snapshot(legacy.db);
  legacy.db.close();
  let memberCode;
  for (let i=0;i<2;i++) {
    const {db} = await makeApp({file,adminPhone:'',adminPassword:''});
    try {
      assert.deepEqual(snapshot(db),before);
      const {code} = db.prepare('SELECT code FROM memberships WHERE customer=123').get();
      assert.match(code,/^BWB:[a-f0-9]{32}$/);
      memberCode ??= code;
      assert.equal(code,memberCode);
    } finally { db.close(); }
  }
});


test('legacy question settings migrate away from retired neutral answers',async t => {
  const directory = await mkdtemp(join(tmpdir(),'bondog-question-migration-'));
  const file = join(directory,'legacy.sqlite');
  const legacyQuestions = defaultQuestions.map(q => {
    if (q.key === 'milk') return {...q,options:[...q.options,'Either is fine'],neutral:'Either is fine'};
    if (q.key === 'temperature') return {...q,options:[...q.options,'Both'],neutral:'Both'};
    if (q.key === 'flavor') return {...q,options:[...q.options,'Fruity','\u0646\u0643\u0647\u0629 \u0627\u0644\u0641\u0648\u0627\u0643\u0647']};
    return q;
  });
  const legacy = new DatabaseSync(file);
  legacy.exec('CREATE TABLE settings(key TEXT PRIMARY KEY,data TEXT NOT NULL); CREATE TABLE products(id INTEGER PRIMARY KEY,data TEXT NOT NULL)');
  const save = legacy.prepare('INSERT INTO settings(key,data) VALUES (?,?)');
  save.run('rules',JSON.stringify({}));
  save.run('questions',JSON.stringify(legacyQuestions));
  const legacyProducts = [
    ...defaultProducts.filter(product => product.category === 'Nuts'),
    {name:'Iced Coffee '+String.fromCharCode(74,117,115,116),category:'Coffee',price:10,attributes:{}},
    ...['Caramel Latte','House Espresso','Iced Mocha','Flat White','Cold Brew','\u0643\u0627\u0633\u0629 \u0642\u0647\u0648\u0629 \u0628\u0646 \u0648\u0628\u0646\u062f\u0642','\u0643\u0627\u0628\u062a\u0634\u064a\u0646\u0648(\u0623\u0641\u0648\u062e)'].map(name => ({name,category:'Coffee',price:10,attributes:{}}))
  ];
  const addProduct = legacy.prepare('INSERT INTO products(data) VALUES (?)');
  for (const product of legacyProducts) addProduct.run(JSON.stringify(product));
  legacy.close();
  const {app,db} = await makeApp({file,origin:'http://migration.example'});
  const server = app.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    db.close();
    await rm(directory,{recursive:true,force:true});
  });
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/catalog`);
  assert.equal(response.status,200);
  const migrated = await response.json();
  assert.deepEqual(migrated.questions.find(q => q.key === 'milk').options,['With milk','Without milk']);
  assert.equal(migrated.questions.find(q => q.key === 'milk').neutral,'');
  assert.deepEqual(migrated.questions.find(q => q.key === 'temperature').options,['Hot','Iced']);
  assert.equal(migrated.questions.find(q => q.key === 'temperature').neutral,'');
  assert.deepEqual(migrated.questions.find(q => q.key === 'flavor').options,defaultQuestions.find(q => q.key === 'flavor').options);
  assert.deepEqual(migrated.products.filter(product => product.category === 'Coffee').map(product => product.name).sort(),[...recommendationProducts.map(product => product.name)].sort());
  const migratedNuts = db.prepare('SELECT data FROM products').all().map(row => JSON.parse(row.data)).filter(product => product.category === 'Nuts').sort((a,b) => a.name.localeCompare(b.name));
  assert.deepEqual(migratedNuts,defaultProducts.filter(product => product.category === 'Nuts').sort((a,b) => a.name.localeCompare(b.name)));
});
