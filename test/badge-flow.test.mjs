import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseHTML} from 'linkedom';
import {initBadgeFlow} from '../client/badge-flow.mjs';
const sourceId='8350ebbc-ff90-46b7-a51c-bb9e7110b72c',draftId='af5fe399-2bea-4601-b68b-54ae80f86d77';
const settle=()=>new Promise(resolve=>setImmediate(resolve));
async function fixture({saved,rejectSignature=false}={}){
 const {document,window}=parseHTML(await readFile('public/assurance/badge.html','utf8'));
 const values=new Map(saved?[['prooflens-badge-session-v2',JSON.stringify(saved)]]:[]),timers=new Map(),navigations=[],calls=[];let count=0,valid=false,offline=false,signatureCalls=0,verifyError=false;
 const wallet={account:'testnet-account',provider:{on(){}}};
 const controller=initBadgeFlow({document,window,storage:{getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)},
  location:{search:`?card=${sourceId}&token=1770`},navigator:{get onLine(){return !offline;}},
  walletApi:{connectTestnetWallet:async()=>wallet,assertTestnetSession:async()=>{},signBadgeUpdate:async()=>{signatureCalls++;if(rejectSignature)throw Error('User rejected');return 'a'.repeat(64);}},
  fetcher:async(path,options)=>{calls.push(path);if(path==='/api/badge/verify'&&verifyError)throw Error('Service unavailable');
   const body=JSON.parse(options.body);if(path==='/api/badge/card')return Response.json({id:draftId,agentUri:'https://prooflens.test/new-card.json'});
   if(path==='/api/badge/prepare')return Response.json({transaction:{}});
   if(path==='/api/badge/verify'){assert.equal(body.id,draftId);return Response.json({verified:valid,verdict:{token_id:1770,agent_uri:'https://prooflens.test/new-card.json',issues:[]}});}
   throw Error('Unexpected request');},
  setTimer:(fn,delay)=>{const id=++count;timers.set(id,{fn,delay});return id;},clearTimer:id=>timers.delete(id),navigate:url=>navigations.push(url)});
 return {document,window,controller,timers,navigations,calls,values,get signatureCalls(){return signatureCalls;},set valid(v){valid=v;},set verifyError(v){verifyError=v;},set offline(v){offline=v;},async run(delay){const found=[...timers].find(([,t])=>t.delay===delay);assert.ok(found,`timer ${delay} exists`);timers.delete(found[0]);found[1].fn();await settle();}};
}
test('wallet connection prepares automatically; only official verification starts success countdown and redirect',async()=>{
 const f=await fixture(),$=id=>f.document.getElementById(id);
 try{
  await $('connect').onclick();assert.equal($('wallet-summary').hidden,false);assert.equal($('connect').hidden,true);assert.equal($('sign').hidden,false);assert.equal(f.signatureCalls,0);
  assert.deepEqual(f.calls,['/api/badge/card','/api/badge/prepare']);assert.equal($('success-panel').hidden,true);assert.equal(f.navigations.length,0);
  await $('sign').onclick();await settle();assert.equal(f.signatureCalls,1);assert.equal($('success-panel').hidden,true);assert.equal(f.navigations.length,0);
  assert.equal(JSON.parse(f.values.get('prooflens-badge-session-v2')).transactionHash,'a'.repeat(64));
  f.valid=true;await f.run(2000);assert.equal($('stage-title').textContent,'Badge confirmed');assert.equal($('success-panel').hidden,false);
  for(let i=0;i<5;i++)await f.run(1000);assert.deepEqual(f.navigations,[`/?badgeCard=${draftId}#top`]);
 }finally{f.controller.dispose();}
});
test('wallet cancellation never verifies or redirects; saved pending update resumes without another signature',async()=>{
 const rejected=await fixture({rejectSignature:true});try{await rejected.document.getElementById('connect').onclick();await rejected.document.getElementById('sign').onclick();assert.match(rejected.document.getElementById('status').textContent,/rejected/);assert.equal(rejected.calls.includes('/api/badge/verify'),false);assert.equal(rejected.navigations.length,0);}finally{rejected.controller.dispose();}
 const resumed=await fixture({saved:{sourceId,tokenId:'1770',draftId,transactionHash:'a'.repeat(64)}});
 try{await settle();assert.deepEqual(resumed.calls,['/api/badge/verify']);assert.equal(resumed.signatureCalls,0);resumed.verifyError=true;await resumed.run(2000);assert.equal(resumed.document.getElementById('success-panel').hidden,true);assert.equal(resumed.navigations.length,0);
  resumed.valid=true;resumed.verifyError=false;await resumed.run(2000);resumed.document.getElementById('stay').onclick();assert.equal(resumed.timers.size,0);assert.equal(resumed.navigations.length,0);
 }finally{resumed.controller.dispose();}
});
test('offline state pauses confirmation and cannot display a new success',async()=>{
 const f=await fixture();try{await f.document.getElementById('connect').onclick();await f.document.getElementById('sign').onclick();await settle();f.offline=true;f.window.dispatchEvent(new f.window.Event('offline'));assert.equal(f.timers.size,0);assert.equal(f.document.getElementById('success-panel').hidden,true);assert.equal(f.document.getElementById('verify').disabled,true);assert.equal(f.navigations.length,0);}finally{f.controller.dispose();}
});

test('workbench return link rechecks the server and never trusts URL success alone',async()=>{
 const previous={document:globalThis.document,location:globalThis.location,localStorage:globalThis.localStorage,fetch:globalThis.fetch};
 try{for(const verified of [false,true]){
  const {document}=parseHTML(await readFile('public/assurance/index.html','utf8'));
  Object.assign(globalThis,{document,location:{search:`?badgeCard=${draftId}`},localStorage:{getItem:()=>null,setItem(){}},fetch:async path=>Response.json(path==='/api/config'?{publicKey:'fixture',persistent:true,persistenceBackend:'d1',publicBaseUrl:'https://prooflens.test'}:path==='/api/badge/verify'?{verified,verdict:{token_id:1770,agent_uri:'https://prooflens.test/new-card.json'}}:{cis8004_contract:{index:12802,subindex:0}})});
  await import(`../client/app.mjs?badge-return=${verified}-${Date.now()}`);
  for(let i=0;i<20&&!document.getElementById('registration-status').textContent;i++)await settle();
  if(verified){assert.equal(document.getElementById('registration-tag').textContent,'Badge confirmed');assert.equal(document.getElementById('token-id').value,'1770');assert.equal(document.getElementById('badge-welcome').classList.contains('confirmed'),true);assert.equal(document.getElementById('registration-actions').hidden,true);assert.equal(document.getElementById('badge-next').textContent,'Start your first order');}
  else{assert.notEqual(document.getElementById('registration-tag').textContent,'Badge confirmed');assert.match(document.getElementById('registration-status').textContent,/not verified/i);assert.equal(document.getElementById('badge-next').hidden,true);assert.equal(document.getElementById('registration-actions').hidden,false);}
  await settle();
 }}finally{Object.assign(globalThis,previous);}
});

test('remembered Card rechecks without blocking orders and stale state never becomes confirmed',async()=>{
 const previous={document:globalThis.document,location:globalThis.location,localStorage:globalThis.localStorage,fetch:globalThis.fetch};
 const {document}=parseHTML(await readFile('public/assurance/index.html','utf8'));
 let finishCheck;const pending=new Promise(resolve=>{finishCheck=resolve;});
 try{
  Object.assign(globalThis,{document,location:{search:''},localStorage:{getItem:k=>k==='prooflens-badge-card-v1'?draftId:null,setItem(){}},fetch:async path=>{
   if(path==='/api/badge/verify')return pending;
   return Response.json(path==='/api/config'?{publicKey:'fixture',persistent:true,publicBaseUrl:'https://prooflens.test'}:{cis8004_contract:{index:12802,subindex:0}});
  }});
  await import(`../client/app.mjs?badge-saved=${Date.now()}`);await settle();
  assert.equal(document.getElementById('create-order').disabled,false);
  assert.equal(document.getElementById('badge-welcome').hidden,false);
  assert.equal(document.getElementById('badge-next').hidden,true);
  assert.notEqual(document.getElementById('registration-tag').textContent,'Badge confirmed');
  finishCheck(Response.json({verified:false}));await settle();
  assert.equal(document.getElementById('badge-welcome').classList.contains('confirmed'),false);
  assert.equal(document.getElementById('registration-actions').hidden,false);
  assert.equal(document.getElementById('create-order').disabled,false);
 }finally{Object.assign(globalThis,previous);}
});
