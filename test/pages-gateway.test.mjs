import test from 'node:test';
import assert from 'node:assert/strict';
import gateway from '../cloudflare/pages-gateway.mjs';

test('Pages gateway rejects cross-origin writes and forwards only to its fixed backend',async()=>{
 const original=globalThis.fetch;const forwarded=[];let assets=0;
 try{
  globalThis.fetch=async request=>{forwarded.push(request);return Response.json({ok:true});};
  const env={ASSETS:{fetch:async()=>{assets++;return new Response('static');}}};
  const denied=await gateway.fetch(new Request('https://prooflens-agents.pages.dev/api/registration/card',{method:'POST',headers:{origin:'https://untrusted.example'}}),env);
  assert.equal(denied.status,403);assert.equal(forwarded.length,0);
  await gateway.fetch(new Request('https://prooflens-agents.pages.dev/entrypoints/inspect-order/invoke',{method:'POST',headers:{origin:'https://prooflens-agents.pages.dev',cookie:'private-cookie',referer:'https://prooflens-agents.pages.dev/'}}),env);
  const sent=forwarded[0];assert.equal(sent.url,'https://prooflens.jwu326720.workers.dev/entrypoints/inspect-order/invoke');
  assert.equal(sent.headers.get('origin'),'https://prooflens.jwu326720.workers.dev');assert.equal(sent.headers.has('cookie'),false);assert.equal(sent.headers.has('referer'),false);assert.equal(sent.redirect,'error');
  await gateway.fetch(new Request('https://prooflens-agents.pages.dev/agent-cards/fixture.json?next=https://evil.example'),env);
  assert.equal(new URL(forwarded[1].url).origin,'https://prooflens.jwu326720.workers.dev');
  await gateway.fetch(new Request('https://prooflens-agents.pages.dev/workbench/app.js'),env);assert.equal(assets,1);assert.equal(forwarded.length,2);
 }finally{globalThis.fetch=original;}
});
