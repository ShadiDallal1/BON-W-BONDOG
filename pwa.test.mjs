import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const read = name => readFile(new URL(name,import.meta.url));

test('Arabic entry and install manifest contain valid branded mobile icons',async () => {
  const html = (await read('./index.html')).toString();
  assert.match(html,/<html lang="ar" dir="rtl">/);
  assert.match(html,/name="viewport" content="width=device-width, initial-scale=1"/);
  assert.match(html,/rel="manifest" href="\/manifest.webmanifest"/);
  const manifest = JSON.parse(await read('./public/manifest.webmanifest'));
  assert.equal(manifest.dir,'rtl');
  assert.equal(manifest.display,'standalone');
  for (const icon of manifest.icons) {
    const file = await read('./public'+icon.src);
    const [width,height] = icon.sizes.split('x').map(Number);
    assert.equal(file.readUInt32BE(16),width);
    assert.equal(file.readUInt32BE(20),height);
  }
});

test('offline service worker caches public catalog data and leaves loyalty API traffic to the network',async () => {
  const handlers = {};
  const stored = new Map();
  const cache = {
    put:async (request,response) => stored.set(request.url,response),
    match:async request => stored.get(request.url ?? request)
  };
  let online = true;
  runInNewContext((await read('./public/sw.js')).toString(),{
    URL,Response,self:{location:{origin:'https://shop.example.org'},addEventListener:(name,fn) => {handlers[name]=fn;}},
    caches:{open:async () => cache},
    fetch:async () => {
      if (!online) throw new Error('Offline fixture');
      return Response.json({products:[]});
    }
  });
  function request(path,method='GET') {
    let response;
    handlers.fetch({request:{url:'https://shop.example.org'+path,mode:'cors',method},respondWith:value => {response=value;}});
    return response;
  }
  assert.deepEqual(await (await request('/api/catalog')).json(),{products:[]});
  online = false;
  assert.deepEqual(await (await request('/api/catalog')).json(),{products:[]});
  for (const route of ['/api/membership','/api/staff/overview','/api/session','/api/loyalty','/api/loyalty-page','/api/catalog?private=1']) assert.equal(request(route),undefined);
  assert.equal(request('/api/claim','POST'),undefined);
  assert.equal(stored.size,1);
});
