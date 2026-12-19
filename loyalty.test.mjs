import assert from 'node:assert/strict';
import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';
import { makeApp } from './server.mjs';
import test from 'node:test';

test('visitor loyalty codes persist in SQLite, prevent replay, and merge into an account',async t=>{
  const {app,db}=await makeApp({file:':memory:',origin:'https://shop.example',adminPhone:'+970599000001',adminPassword:'test-password-2026'});
  const server=app.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));db.close();});
  const base='http://127.0.0.1:'+server.address().port;
  function client(){
    const cookies=new Map();
    return async(path,status,method='GET',body)=>{
      const response=await fetch(base+'/api'+path,{method,headers:{
        ...(cookies.size?{cookie:[...cookies].map(([name,value])=>name+'='+value).join('; ')}:{}),
        ...(method==='GET'?{}:{'Content-Type':'application/json'})
      },...(method==='GET'?{}:{body:JSON.stringify(body??{})})});
      for(const value of response.headers.getSetCookie()){
        const pair=/^([^=;]+)=([^;]*)/.exec(value);
        if(pair){if(pair[2])cookies.set(pair[1],pair[2]);else cookies.delete(pair[1]);}
      }
      const result=await response.json();
      assert.equal(response.status,status,JSON.stringify(result));
      return result;
    };
  }
  const visitor=client();
  const first=await visitor('/loyalty-page',200);
  assert.equal(first.guest,true);
  assert.equal(first.account.points,0);
  await visitor('/loyalty',401);
  await visitor('/claim',401,'POST',{token:'a'.repeat(64)});
  for(let index=1;index<=10;index++){
    const code='BON-'+String(index).padStart(3,'0');
    const result=await visitor('/loyalty/demo-code',200,'POST',{code});
    assert.equal(result.earned,10);
    assert.equal(result.points,index*10);
    await visitor('/loyalty/demo-code',409,'POST',{code});
  }
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM demo_code_claims WHERE guest IS NOT NULL').get().count,10);
  assert.equal(db.prepare('SELECT SUM(points) AS points FROM demo_code_claims WHERE guest IS NOT NULL').get().points,100);
  const guestProfile=await visitor('/loyalty-page',200);
  assert.equal(guestProfile.account.points,100);
  assert.equal('codes' in guestProfile,false);
  assert.ok(guestProfile.transactions.every(item=>item.demo_code===1));

  const account=await visitor('/register',200,'POST',{name:'Visitor Member',phone:'+970599000002',password:'test-user-password'});
  assert.equal(account.role,'customer');
  await visitor('/logout',200,'POST');
  assert.equal(await visitor('/session',200),null);
  const signedBackIn=await visitor('/login',200,'POST',{phone:'+970599000002',password:'test-user-password'});
  assert.equal(signedBackIn.id,account.id);
  assert.equal((await visitor('/session',200)).id,account.id);
  const linked=await visitor('/loyalty-page',200);
  assert.equal(linked.guest,false);
  assert.equal(linked.account.points,100);
  assert.equal(linked.transactions.filter(item=>item.demo_code).length,10);
  assert.equal('codes' in linked,false);
  assert.ok(linked.transactions.filter(item=>item.demo_code).every(item=>item.demo_code===1));
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM demo_code_claims WHERE customer=? AND guest IS NULL').get(account.id).count,10);
  assert.equal(db.prepare('SELECT points FROM users WHERE id=?').get(account.id).points,100);
  await visitor('/loyalty/demo-code',409,'POST',{code:'BON-001'});

  const another=client();
  const second=await another('/register',200,'POST',{name:'Second Member',phone:'+970599000003',password:'test-user-password'});
  const earned=await another('/loyalty/demo-code',200,'POST',{code:'BON-001'});
  assert.equal(earned.earned,10);
  const secondDashboard=await another('/loyalty-page',200);
  assert.equal(secondDashboard.account.points,10);
  assert.equal(db.prepare('SELECT points FROM users WHERE id=?').get(second.id).points,10);

  const returningVisitor=client();
  await returningVisitor('/loyalty-page',200);
  await returningVisitor('/loyalty/demo-code',200,'POST',{code:'BON-002'});
  await returningVisitor('/login',200,'POST',{phone:'+970599000003',password:'test-user-password'});
  const afterLogin=await returningVisitor('/loyalty-page',200);
  assert.equal(afterLogin.guest,false);
  assert.equal(afterLogin.account.points,20);
  assert.equal(afterLogin.transactions.filter(item=>item.demo_code).length,2);
  assert.equal(db.prepare('SELECT points FROM users WHERE id=?').get(second.id).points,20);
});


