import test from 'node:test';
import assert from 'node:assert/strict';
import {createAssuranceAgent} from '../src/lucid-agent.mjs';
import {hashCardBytes} from '../src/concordium.mjs';
import {signBadgeUpdate} from '../client/wallet.mjs';
import {TESTNET_GENESIS} from '../src/network.mjs';
const sender='4qFwn7xcLH1CjaSzsuMf4UZ2PYaVdHyPDiomSx58JpSCBrRw37';
test('badge upgrade preserves registered card and verifies exact new commitment',async()=>{
 const originalId=crypto.randomUUID(),oldJson='{"name":"ProofLens"}',nextJson='{"name":"ProofLens","token":1770}';
 const old={id:originalId,sender,agentUri:`https://prooflens.test/agent-cards/${originalId}.json`,cardJson:oldJson,metadataHash:hashCardBytes(oldJson)};
 const data={cards:{[originalId]:old}};let valid=false,badBytes=false,wrongOwner=false;let latest;
 const persistence={read:k=>data[k],write:(k,v)=>data[k]=v};
 const {app}=await createAssuranceAgent({persistence,publicBaseUrl:'https://prooflens.test',callRegistry:async(name,args)=>{
  if(name==='agent_of')return {owner_account:wrongOwner?'wrong':sender,status:'Active',agent_uri:old.agentUri,metadata_hash_hex:old.metadataHash};
  if(name==='build_agent_badge'){assert.equal(args.token_id,'1770');return {agent_card_json:nextJson,metadata_hash_hex:hashCardBytes(nextJson),token_address:'test-badge'};}
  if(name==='build_set_agent_uri')return {network:'testnet',receive_name:'CIS-8004.setAgentURI',sender,contract_address:{index:12802,subindex:0},suggested_energy:5000,parameter_json:{}};
  if(name==='check_badge')return {badge_valid:valid,agent_uri:latest.agentUri,card_sha256:latest.metadataHash};
 }});
 const post=(path,input)=>app.request(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input)});
 wrongOwner=true;assert.equal((await post('/api/badge/card',{id:originalId,tokenId:'1770',sender})).status,409);wrongOwner=false;
 latest=await(await post('/api/badge/card',{id:originalId,tokenId:'1770',sender})).json();
 assert.notEqual(latest.id,originalId);assert.equal(data.cards[originalId].cardJson,oldJson);
 const previous=globalThis.fetch;globalThis.fetch=async url=>new Response(String(url).endsWith('.b64')?'schema':badBytes?'changed':nextJson);
 try{
  badBytes=true;assert.equal((await post('/api/badge/prepare',{id:latest.id})).status,409);badBytes=false;
  assert.equal((await post('/api/badge/prepare',{id:latest.id})).status,200);
  assert.equal((await(await post('/api/badge/verify',{id:latest.id})).json()).verified,false);
  valid=true;assert.equal((await(await post('/api/badge/verify',{id:latest.id})).json()).verified,true);
 }finally{globalThis.fetch=previous;}
});
test('badge signing refuses wrong contract and wrong entrypoint before sending',async()=>{
 let calls=0;const session={account:sender,provider:{getSelectedChain:async()=>TESTNET_GENESIS,getMostRecentlySelectedAccount:async()=>sender,sendTransaction:async()=>{calls++;return 'a'.repeat(64);}}};
 const transaction={network:'testnet',sender,receive_name:'CIS-8004.setAgentURI',contract_address:{index:12802,subindex:0},suggested_energy:5000,parameter_json:{}};
 await signBadgeUpdate(session,{transaction,schemaBase64:'schema'});assert.equal(calls,1);
 await assert.rejects(signBadgeUpdate(session,{transaction:{...transaction,receive_name:'CIS-8004.register'},schemaBase64:'schema'}),/INVALID/);
 await assert.rejects(signBadgeUpdate(session,{transaction:{...transaction,contract_address:{index:10082,subindex:0}},schemaBase64:'schema'}),/INVALID/);assert.equal(calls,1);
});
