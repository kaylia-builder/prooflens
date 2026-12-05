import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {generateKeyPairSync} from 'node:crypto';
import {loadRequestStore} from '../cloudflare/d1-persistence.mjs';
let DatabaseSync;
try { ({DatabaseSync}=await import('node:sqlite')); } catch {}
function database(sql){const sqlite=new DatabaseSync(':memory:');sqlite.exec(sql);return {sqlite,prepare(sql){return {bind(...args){return {async first(){return sqlite.prepare(sql).get(...args)||null;},async run(){return {meta:{changes:Number(sqlite.prepare(sql).run(...args).changes)}};}};}};}};}
const contract={topic:'D1 CAS test',minimumSources:1,publishedOnOrAfter:'2026-11-01'};
const privateKey=generateKeyPairSync('ed25519').privateKey.export({type:'pkcs8',format:'pem'}).toString();
const request=body=>new Request('https://example.test/entrypoints/test/invoke',{method:'POST',body:JSON.stringify({input:body})});

test('D1 isolates orders, excludes signing keys, and rejects stale concurrent delivery', {skip:!DatabaseSync}, async()=>{
  const db=database(await readFile('cloudflare/migrations/0001_records.sql','utf8'));
  try {
    const first=await loadRequestStore(db,privateKey,request(contract));const created=first.store.create(contract);await first.commit();
    assert.doesNotMatch(db.sqlite.prepare('SELECT value FROM records').get().value,/PRIVATE KEY|privateKey/);
    const access={orderId:created.orderId,accessToken:created.accessToken};
    const a=await loadRequestStore(db,privateKey,request(access));const b=await loadRequestStore(db,privateKey,request(access));
    const report={title:'Report',summary:'Fixture',sources:[{url:'https://example.com/a',publishedOn:'2026-11-01'}]};
    const accepted=a.store.deliver({...access,report});b.store.deliver({...access,report:{...report,title:'Concurrent report'}});
    await a.commit();await assert.rejects(b.commit(),/PERSISTENCE_CONFLICT/);
    const reloaded=await loadRequestStore(db,privateKey,request(access));assert.deepEqual(reloaded.store.inspect(access).proof,accepted.proof);
    const other=await loadRequestStore(db,privateKey,request(contract));other.store.create(contract);await other.commit();
    assert.equal(db.sqlite.prepare('SELECT count(*) AS count FROM records').get().count,2);
    assert.throws(()=>other.store.inspect(access),/ACCESS_DENIED/);
  }finally{db.sqlite.close();}
});

test('D1 refuses malformed and oversized request bodies before runtime access',async()=>{
  await assert.rejects(loadRequestStore({},privateKey,new Request('https://example.test/api',{method:'POST',body:'{bad'})),/INVALID_JSON/);
  await assert.rejects(loadRequestStore({},privateKey,new Request('https://example.test/api',{method:'POST',body:' '.repeat(100001)})),/REQUEST_TOO_LARGE/);
});
