import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {createInterface} from 'node:readline';
import test from 'node:test';

const env = {...process.env,RENDER:'true',PORT:'0',HOST:'',PUBLIC_BASE_URL:'',
  RENDER_EXTERNAL_URL:'https://bondog-fixture.onrender.com',BONDOG_RENDER_DEMO:'true',
  DB_FILE:':memory:',ADMIN_PHONE:'',ADMIN_PASSWORD:''};

test('Render startup rejects file-backed SQLite and requires explicit preview mode',() => {
  for (const overrides of [{DB_FILE:'preview.sqlite'},{BONDOG_RENDER_DEMO:''}]) {
    const result = spawnSync(process.execPath,['start.mjs'],{
      env:{...env,...overrides},encoding:'utf8',timeout:5000
    });
    assert.equal(result.status,1);
    assert.match(result.stderr,/requires BONDOG_RENDER_DEMO=true and DB_FILE=:memory:/);
  }
});

test('Render preview starts and uses the platform HTTPS origin for sharing',async t => {
  const server = spawn(process.execPath,['start.mjs'],{env,stdio:['ignore','pipe','pipe']});
  const closed = once(server,'close');
  t.after(async () => {
    server.kill();
    await closed;
  });
  const output = createInterface({input:server.stdout});
  let port;
  for await (const line of output) {
    const listening = /listening on port (\d+)/.exec(line);
    if (listening) {
      port = listening[1];
      break;
    }
  }
  assert.ok(port,'Preview startup did not open a port');
  const base = 'http://127.0.0.1:'+port;
  assert.deepEqual(await (await fetch(base+'/healthz')).json(),{ok:true});
  assert.deepEqual(await (await fetch(base+'/api/share')).json(),{url:env.RENDER_EXTERNAL_URL+'/'});
  for (const format of ['png','svg']) {
    const response = await fetch(base+'/api/share/qr/'+format+'?download=1');
    assert.equal(response.status,200);
    assert.match(response.headers.get('content-disposition'),new RegExp('bon-w-bondog-website\\.'+format));
    await response.arrayBuffer();
  }
});
