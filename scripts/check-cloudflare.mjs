import assert from 'node:assert/strict';
import { verifyAssuranceProof } from '../src/assurance.mjs';
const base=process.env.PROOFLENS_CHECK_URL || 'http://127.0.0.1:8787';
if(new URL(base).protocol!=='https:' && !['127.0.0.1','localhost'].includes(new URL(base).hostname)) throw new Error('HTTPS_REQUIRED');
async function call(path,input){const r=await fetch(base+path,input?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input)}:{});const body=await r.json();assert.equal(r.status,200,JSON.stringify(body));return body;}
const invoke=async(key,input)=>(await call(`/entrypoints/${key}/invoke`,{input})).output;
const config=await call('/api/config');assert.equal(config.persistent,true);
const created=await invoke('agree-contract',{topic:'Workers integration check',minimumSources:2,publishedOnOrAfter:'2026-11-01'});
const access={orderId:created.orderId,accessToken:created.accessToken};
let result=await invoke('deliver-report',{...access,report:{title:'Initial report',summary:'Test fixture',sources:[{url:'https://example.com/old',publishedOn:'2026-10-01'}]}});
assert.equal(result.proof.payload.state,'REWORK_AVAILABLE');
await invoke('request-rework',access);
result=await invoke('deliver-report',{...access,report:{title:'Revised report',summary:'Test fixture',sources:['a','b'].map(x=>({url:`https://example.com/${x}`,publishedOn:'2026-11-01'}))}});
assert.equal(result.proof.payload.state,'ACCEPTED');assert.equal(verifyAssuranceProof(result.proof,config.publicKey),true);
const restored=await invoke('inspect-order',access);assert.deepEqual(restored.proof,result.proof);
const prepared=await call('/api/anchor/prepare',access);assert.match(prepared.manifest.proofHash,/^[a-f0-9]{64}$/);
const denied=await fetch(base+'/entrypoints/inspect-order/invoke',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({input:{...access,accessToken:crypto.randomUUID()}})});assert.equal(denied.ok,false);
const cors=await fetch(base+'/entrypoints/agree-contract/invoke',{method:'POST',headers:{origin:'https://untrusted.example','content-type':'application/json'},body:'{}'});assert.equal(cors.status,403);
console.log('PASS: actual Workers runtime + D1 create / failed delivery / rework / accepted / restored proof / signature / manifest / unauthorized access / cross-origin rejection.');
