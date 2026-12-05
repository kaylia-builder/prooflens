export function initBadgeFlow({document,window,storage,location,navigator,walletApi,fetcher=fetch,setTimer=setTimeout,clearTimer=clearTimeout,navigate=url=>location.assign(url)}) {
 const $=id=>document.getElementById(id),params=new URLSearchParams(location.search);
 const key='prooflens-badge-session-v2';let wallet,draft,prepared,session,transactionHash,busy=false,stage='connect',pollTimer,redirectTimer,epoch=0,checking=false,confirmed=false,checks=0;
 $('card').value=params.get('card')||'';$('token').value=params.get('token')||'';
 try{const saved=JSON.parse(storage.getItem(key)||'null');if(saved&&(!params.get('card')||saved.sourceId===params.get('card'))&&(!params.get('token')||saved.tokenId===params.get('token'))){session=saved;draft=saved.draftId?{id:saved.draftId}:undefined;transactionHash=saved.transactionHash;$('card').value||=saved.sourceId;$('token').value||=saved.tokenId;}}catch{}
 const save=()=>{session={sourceId:$('card').value.trim(),tokenId:$('token').value.trim(),draftId:draft?.id,transactionHash};storage.setItem(key,JSON.stringify(session));};
 const controls=()=>{const offline=navigator.onLine===false;for(const id of ['connect','prepare','sign','verify'])$(id).disabled=busy||offline||confirmed;
  $('connect').hidden=!!wallet||stage==='pending'||confirmed;$('connect').textContent=wallet?'Wallet connected':'Connect testnet wallet';
  $('prepare').hidden=stage!=='prepare-error';$('prepare').disabled ||= !wallet;
  $('sign').hidden=!prepared||confirmed;$('sign').disabled ||= !prepared||!wallet;
  $('verify').hidden=!draft||confirmed||stage!=='pending';$('verify').disabled ||= checking;
  $('card').disabled=$('token').disabled=busy||!!wallet||!!transactionHash||confirmed;
  $('wallet-summary').hidden=!wallet;$('connected-account').textContent=wallet?.account||'';
 };
 const render=(next,title,message,error=false)=>{stage=next;$('stage-title').textContent=title;$('status').textContent=message;$('flow-panel').classList.toggle('error',error);
  const index=next==='connect'?0:next==='confirmed'?2:1;
  ['connect','sign','confirm'].forEach((name,i)=>{const el=$(`step-${name}`);el.classList.toggle('done',i<index||confirmed);if(i===index)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');el.querySelector('span').textContent=i<index||confirmed?'✓':String(i+1);});
  $('stage-label').textContent=next==='confirmed'?'Confirmed on testnet':next==='pending'?'Waiting for chain confirmation':`Step ${index+1} of 3`;
  $('stage-icon').textContent=next==='confirmed'?'✓':String(index+1);controls();
 };
 async function call(path,body){if(navigator.onLine===false)throw Error('You are offline. Reconnect to continue.');const r=await fetcher(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});const result=await r.json();if(!r.ok)throw Error(result.error||'Request failed');return result;}
 function cancelTimers(){clearTimer(pollTimer);clearTimer(redirectTimer);epoch++;}
 function showTransaction(){if(!transactionHash)return;$('transaction').href=`https://testnet.ccdscan.io/?dcount=1&dentity=transaction&dhash=${transactionHash}`;$('transaction').hidden=false;}
 function success(result){cancelTimers();confirmed=true;prepared=undefined;$('flow-panel').classList.add('confirmed');$('success-panel').hidden=false;$('registration-details').hidden=true;
  render('confirmed','Badge confirmed','The official testnet checker verified your active Agent, owner, Card URL and hash.');
  const token=result.verdict?.token_id??session?.tokenId??$('token').value;
  $('confirmed-detail').textContent=`Token ID ${token} · Active · Verified by the official checker`;
  const target=`/?badgeCard=${encodeURIComponent(draft.id)}#wallet`;$('return-link').href=target;
  let remaining=5;const tick=()=>{if(navigator.onLine===false)return;$('countdown').textContent=`Returning to your workbench in ${remaining} seconds…`;if(remaining===0){navigate(target);return;}remaining--;redirectTimer=setTimer(tick,1000);};tick();
 }
 async function check(auto=false){if(checking||confirmed||!draft)return;checking=true;controls();const version=epoch;
  try{const result=await call('/api/badge/verify',{id:draft.id});if(version!==epoch)return;if(result.verified===true){success(result);return;}
   render('pending','Waiting for confirmation','Your update is submitted. We’ll check automatically; please keep this page open.');
  }catch(error){if(version!==epoch)return;render('pending','Confirmation not available yet',`Your transaction is saved. ${error.message}`,true);}
  finally{checking=false;controls();}
  if(auto&&!confirmed&&version===epoch&&navigator.onLine!==false&&++checks<40)pollTimer=setTimer(()=>{void check(true);},2000);
  else if(auto&&!confirmed&&checks>=40)render('pending','Confirmation is taking longer','Your transaction is saved. Use “Check confirmation again” when you are ready.');
 }
 async function prepare(){prepared=undefined;render('preparing','Wallet connected','Preparing your new Agent Card automatically…');await walletApi.assertTestnetSession(wallet);const version=epoch;
  const next=await call('/api/badge/card',{id:$('card').value.trim(),tokenId:$('token').value.trim(),sender:wallet.account});if(version!==epoch)return;draft=next;transactionHash=undefined;save();$('new-card').href=draft.agentUri;$('new-card').hidden=false;
  const nextPrepared=await call('/api/badge/prepare',{id:draft.id});if(version!==epoch)return;await walletApi.assertTestnetSession(wallet);if(version!==epoch)return;prepared=nextPrepared;
  render('ready','Ready for your approval','Your wallet is connected and the public Agent Card is checked. Approve the update in your wallet to continue.');
 }
 async function action(fn){if(busy||confirmed||navigator.onLine===false)return;busy=true;controls();try{await fn();}catch(error){render(wallet&&!prepared&&!transactionHash?'prepare-error':stage,prepared?'Approval not completed':'Action not completed',`${error?.message||'Unlock or approve your wallet, then retry.'}`,true);}finally{busy=false;controls();}}
 $('connect').onclick=()=>action(async()=>{render('connect','Connect your wallet','Open your Concordium wallet to unlock and connect.');wallet=await walletApi.connectTestnetWallet();
  const invalidate=()=>{cancelTimers();wallet=prepared=undefined;render(transactionHash?'pending':'connect','Wallet connection changed','Reconnect your testnet wallet before approving an update.');};
  for(const name of ['accountChanged','accountDisconnected','chainChanged'])wallet.provider.on(name,invalidate);
  await prepare();
 });
 $('prepare').onclick=()=>action(prepare);
 $('sign').onclick=()=>action(async()=>{render('ready','Confirm in your wallet','Review CIS-8004.setAgentURI on Testnet. This page will continue automatically after you approve.');
  transactionHash=await walletApi.signBadgeUpdate(wallet,prepared);prepared=undefined;save();showTransaction();checks=0;
  render('pending','Update submitted','Checking the official testnet record automatically…');void check(true);
 });
 $('verify').onclick=()=>{clearTimer(pollTimer);checks=0;void check(true);};
 $('stay').onclick=()=>{clearTimer(redirectTimer);$('countdown').textContent='Automatic return paused. You can return whenever you’re ready.';$('stay').hidden=true;};
 window.addEventListener('offline',()=>{cancelTimers();$('countdown').textContent=confirmed?'Automatic return paused while offline.':'';$('status').textContent='You are offline. Your progress is saved; reconnect to continue.';controls();});
 window.addEventListener('online',()=>{controls();if(transactionHash&&!confirmed){checks=0;void check(true);}});
 showTransaction();controls();if(draft&&transactionHash){render('pending','Checking your saved update','Restoring your transaction and checking the official record…');void check(true);}
 return {dispose(){cancelTimers();}};
}
