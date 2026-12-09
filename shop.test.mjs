import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { makeApp } from './server.mjs';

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
  assert.ok(catalog.products.some(product => product.category === 'Nuts'));
  const caramel = {strength:'Medium',sweetness:'Medium sweet',milk:'With milk',temperature:'Hot',flavor:'Caramel',intensity:'Balanced',body:'Creamy'};
  await publicClient('/recommend',400,'POST',{answers:{}});
  const picks = await publicClient('/recommend',200,'POST',{answers:caramel});
  assert.equal(picks[0].product.name,'Caramel Latte');
  assert.equal(picks[0].score,100);
  assert.ok(picks.every(pick => pick.product.category === 'Coffee'));

  const staffFields = {phone:'+970599000001',password:'test-password-2026'};
  await staff('/login',401,'POST',staffFields);
  await staff('/login',200,'POST',{...staffFields,staff:true});
  const profile = await customer('/register',200,'POST',{name:'Test Customer',phone:'+970599000002',password:'test-user-password'});
  await other('/register',200,'POST',{name:'Other Customer',phone:'+970599000003',password:'test-user-password'});
  await customer('/staff/overview',403);
  await publicClient('/staff/purchases',403,'POST',{amount:100});
  const home = await staff('/staff/home-qr',200);
  assert.equal(home.url,'http://shop.example/');
  assert.match(home.image,/^data:image\/png;base64,/);

  const created = await staff('/staff/purchases',201,'POST',{amount:100});
  assert.match(created.image,/^data:image\/png;base64,/);
  const url = new URL(created.url);
  assert.equal(url.pathname,'/claim');
  const key = url.searchParams.get('token');
  await publicClient('/claim',401,'POST',{token:key});
  const earned = await customer('/claim',200,'POST',{token:key});
  assert.equal(earned.earned,10);
  await other('/claim',409,'POST',{token:key});
  const loyalty = await customer('/loyalty',200);
  assert.equal(loyalty.account.points,10);
  assert.equal(loyalty.reward.discount,10);
  assert.equal(loyalty.transactions.length,1);
  assert.equal((await other('/loyalty',200)).account.points,0);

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
  const purchase = await staff('/staff/purchases',201,'POST',{amount:20});
  assert.equal(purchase.points,4);
  const claim = await customer('/claim',200,'POST',{token:new URL(purchase.url).searchParams.get('token')});
  assert.equal(claim.reward.discount,15);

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
