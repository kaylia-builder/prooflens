import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {verifyAssuranceProof} from '../src/assurance.mjs';
import {registryCall} from '../src/concordium.mjs';
import {sha256} from '../src/receipt.mjs';

const base='https://prooflens-agents.pages.dev';
async function call(path,input){
 const r=await fetch(base+path,input===undefined?{}:{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input)});
 assert.equal(r.status,200);return r.json();
}
const invoke=async(key,input)=>(await call(`/entrypoints/${key}/invoke`,{input})).output;
const config=await call('/api/config');
const order=await invoke('agree-contract',{topic:'Agent commerce research',minimumSources:3,publishedOnOrAfter:'2026-11-01'});
// Management credentials remain only in process memory, never in the public export.
const access={orderId:order.orderId,accessToken:order.accessToken};
const stages=[{title:'Agree on delivery',proof:order.proof}];
let result=await invoke('deliver-report',{...access,report:{title:'Initial research report',summary:'This demo delivery contains one outdated source so the acceptance check can detect the mismatch.',sources:[{url:'https://example.com/research/1',publishedOn:'2026-10-31'}]}});
assert.equal(result.proof.payload.state,'REWORK_AVAILABLE');
stages.push({title:'Reject the incomplete delivery',proof:result.proof});
result=await invoke('request-rework',access);
assert.equal(result.proof.payload.state,'REWORK_REQUESTED');
stages.push({title:'Request one rework',proof:result.proof});
result=await invoke('deliver-report',{...access,report:{title:'Revised research report',summary:'The seller supplied the required sources with declared publication dates in the agreed range.',sources:[1,2,3].map(n=>({url:`https://example.com/research/${n}`,publishedOn:'2026-11-01'}))}});
assert.equal(result.proof.payload.state,'ACCEPTED');
stages.push({title:'Accept the revised delivery',proof:result.proof});
for(const stage of stages)assert.equal(verifyAssuranceProof(stage.proof,config.publicKey),true);
assert.deepEqual((await invoke('inspect-order',access)).proof,result.proof);
const tampered=structuredClone(result.proof);tampered.payload.contract.minimumSources=1;
assert.equal(verifyAssuranceProof(tampered,config.publicKey),false);
const manifest=(await call('/api/anchor/prepare',access)).manifest;
assert.equal(manifest.proofHash,sha256(result.proof));
const badge=await registryCall('check_badge',{id:'JyP9YJYNJTC6BPuSRY5yV'});
assert.equal(badge.badge_valid,true);assert.deepEqual(badge.issues,[]);
const data={recordedAt:new Date().toISOString(),base,mode:'REAL_PUBLIC_API_RUN_READ_ONLY_REPLAY',publicKey:config.publicKey,stages,finalProofHash:manifest.proofHash,signatureVerified:true,tamperingRejected:true,restorationVerified:true,badge,
 historicalAnchor:{separateOrder:true,orderId:'3358e406-c2ac-4a3c-ae2b-67444fa173d7',proofHash:'98072ff8c1bcfeaffbde79f9d012cca13e57aa08ec8d2f8a2fb22eba59ad66cf',transactionHash:'047d487df4a5e1b060e1f34c851de0cfbafcc3d6afba0790159317135be088f1',explorerUrl:'https://testnet.ccdscan.io/?dcount=1&dentity=transaction&dhash=047d487df4a5e1b060e1f34c851de0cfbafcc3d6afba0790159317135be088f1'},
 boundaries:{seller:'DETERMINISTIC_FIXTURE',validation:'DECLARED_METADATA_ONLY',payment:'NOT_CONNECTED',identity:'CONCORDIUM_TESTNET_IDENTITY',newDemoOrderAnchored:false}};
const json=JSON.stringify(data,null,2);
assert.equal(json.includes('accessToken'),false);assert.equal(json.includes('PRIVATE KEY'),false);
await mkdir('docs/evidence',{recursive:true});
await writeFile('docs/evidence/public-demo.json',json+'\n');
await writeFile('docs/evidence/accepted-proof.json',JSON.stringify(result.proof,null,2)+'\n');
console.log(`PASS: public workflow, all signatures, tamper rejection, restoration, manifest and official Badge. Exported ${stages.length} public snapshots without management credentials.`);
