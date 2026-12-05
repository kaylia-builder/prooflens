import {connectTestnetWallet,assertTestnetSession,signBadgeUpdate} from './wallet.mjs';
const $=id=>document.getElementById(id);let wallet,draft,prepared,busy=false;
const params=new URLSearchParams(location.search);$('card').value=params.get('card')||'';$('token').value=params.get('token')||'';
try{draft=JSON.parse(localStorage.getItem('prooflens-badge-draft')||'null');}catch{}
const controls=()=>{const offline=navigator.onLine===false;for(const id of ['connect','prepare','sign','verify'])$(id).disabled=busy||offline;
  $('prepare').disabled ||= !wallet;$('sign').disabled ||= !prepared||!wallet;$('verify').disabled ||= !draft;
};
async function call(path,body){const r=await fetch(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});const j=await r.json();if(!r.ok)throw Error(j.error||'Request failed');return j;}
async function action(fn){if(busy||navigator.onLine===false)return;busy=true;controls();$('status').textContent='Working…';try{await fn();}catch(e){$('status').textContent=`Not completed: ${e?.message||'Unlock or approve the wallet connection, then retry.'}`;}finally{busy=false;controls();}}
$('connect').onclick=()=>action(async()=>{wallet=await connectTestnetWallet();for(const name of ['accountChanged','accountDisconnected','chainChanged'])wallet.provider.on(name,()=>{wallet=prepared=undefined;controls();$('status').textContent='Wallet changed. Reconnect before signing.';});$('status').textContent=`Testnet connected: ${wallet.account}`;});
$('prepare').onclick=()=>action(async()=>{prepared=undefined;await assertTestnetSession(wallet);
  draft=await call('/api/badge/card',{id:$('card').value.trim(),tokenId:$('token').value.trim(),sender:wallet.account});
  localStorage.setItem('prooflens-badge-draft',JSON.stringify({id:draft.id}));
  $('new-card').href=draft.agentUri;$('new-card').hidden=false;prepared=await call('/api/badge/prepare',{id:draft.id});
  $('status').textContent='Public card bytes and hash checked. Ready for your wallet to sign CIS-8004.setAgentURI on testnet.';
});
$('sign').onclick=()=>action(async()=>{const hash=await signBadgeUpdate(wallet,prepared);prepared=undefined;
  $('transaction').href=`https://testnet.ccdscan.io/?dcount=1&dentity=transaction&dhash=${hash}`;$('transaction').hidden=false;
  localStorage.setItem('prooflens-badge-transaction',hash);$('status').textContent='Update submitted. Verify the full badge after finalization.';
});
$('verify').onclick=()=>action(async()=>{const r=await call('/api/badge/verify',{id:draft.id});$('status').textContent=r.verified?'Full badge verified by the official testnet checker.':`Not verified yet: ${JSON.stringify(r.verdict.issues||[])}`;$('status').classList.toggle('good',r.verified);});
window.addEventListener('offline',()=>{controls();$('status').textContent='Offline. Reconnect before querying or signing.';});window.addEventListener('online',controls);controls();
