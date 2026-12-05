import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { Hono } from 'hono';
import { mountWorkbench } from '../src/workbench-static.mjs';
import { setupPwa } from '../client/pwa.mjs';

test('PWA routes expose manifest, root worker and correctly sized PNG icons', async () => {
  const app = new Hono(); mountWorkbench(app);
  const manifestResponse = await app.request('/manifest.webmanifest');
  assert.match(manifestResponse.headers.get('content-type'), /manifest\+json/);
  const manifest = await manifestResponse.json();
  assert.equal(manifest.scope, '/'); assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) {
    const response = await app.request(icon.src); assert.equal(response.status,200);
    const png = Buffer.from(await response.arrayBuffer());
    assert.equal(png.readUInt32BE(16), Number(icon.sizes.split('x')[0]));
    assert.equal(png.readUInt32BE(20), Number(icon.sizes.split('x')[1]));
  }
  const worker = await app.request('/sw.js');
  assert.match(worker.headers.get('content-type'), /javascript/);
  assert.equal(worker.headers.get('cache-control'),'no-cache');
  assert.doesNotMatch(await worker.text(), /__CACHE_VERSION__/);
});

test('worker caches only public offline assets and never intercepts APIs, proofs or writes', async () => {
  const handlers={}, deleted=[], added=[];
  const fallback = new Response('offline notice');
  const cache={addAll:async files=>added.push(...files),match:async()=>fallback};
  const caches={open:async()=>cache,keys:async()=>['other-app','prooflens-offline-old'],delete:async name=>deleted.push(name)};
  vm.runInNewContext(await readFile('public/assurance/sw.js','utf8'), {
    self:{location:{origin:'https://prooflens.test'},addEventListener:(type,fn)=>handlers[type]=fn},
    caches,URL,Response,fetch:async()=>{throw new Error('offline');},
  });
  await new Promise((resolve,reject)=>handlers.install({waitUntil:p=>p.then(resolve,reject)}));
  assert.equal(added.length,5); assert.ok(added.every(path=>path.startsWith('/workbench/')));
  await new Promise((resolve,reject)=>handlers.activate({waitUntil:p=>p.then(resolve,reject)}));
  assert.deepEqual(deleted,['prooflens-offline-old']);
  for (const [path,method] of [['/api/config','GET'],['/api/anchor/verify','POST'],['/entrypoints/inspect-order/invoke','POST'],['/cards/example','GET'],['/workbench/app.js','GET']]) {
    let intercepted=false;
    handlers.fetch({request:{url:`https://prooflens.test${path}`,method,mode:'cors'},respondWith:()=>intercepted=true});
    assert.equal(intercepted,false,`${method} ${path} remains network-only`);
  }
  let result;
  handlers.fetch({request:{url:'https://prooflens.test/?source=pwa',method:'GET',mode:'navigate'},respondWith:p=>result=p});
  assert.equal(await (await result).text(),'offline notice');
});

test('install flow uses a user gesture, waits for real installation, and provides menu fallback', async () => {
  const handlers={}, button={hidden:false,addEventListener:(type,fn)=>button[type]=fn},status={hidden:true};
  const window={addEventListener:(type,fn)=>handlers[type]=fn,matchMedia:()=>({matches:false}),isSecureContext:true};
  const registrations=[];
  setupPwa({window,navigator:{serviceWorker:{register:async(...args)=>registrations.push(args)}},
    document:{getElementById:id=>id==='install-app'?button:status},localizeText:(el,text)=>el.textContent=text});
  assert.deepEqual(registrations,[['/sw.js',{scope:'/',updateViaCache:'none'}]]);
  await button.click(); assert.match(status.textContent,/浏览器菜单/);
  let prompts=0;
  handlers.beforeinstallprompt({preventDefault(){},prompt:async()=>prompts++,userChoice:Promise.resolve({outcome:'accepted'})});
  assert.equal(prompts,0); await button.click(); assert.equal(prompts,1);
  assert.equal(button.hidden,false); assert.match(status.textContent,/正在等待/);
  handlers.appinstalled(); assert.equal(button.hidden,true); assert.match(status.textContent,/应用已安装/);
});
