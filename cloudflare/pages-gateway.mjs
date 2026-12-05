// Keep existing immutable on-chain URLs and signing credentials on the original
// Worker. Pages is a fixed-origin front door, never an arbitrary URL proxy.
const upstream = 'https://prooflens.jwu326720.workers.dev';
const dynamic = path => ['/api/','/entrypoints/','/agent-cards/','/.well-known/','/assurance/'].some(prefix=>path.startsWith(prefix));

export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    if(!dynamic(url.pathname))return env.ASSETS.fetch(request);
    const origin=request.headers.get('origin');
    if(!['GET','HEAD'].includes(request.method)&&origin&&origin!==url.origin)
      return Response.json({error:'CROSS_ORIGIN_REQUEST_DENIED'},{status:403,headers:{'Cache-Control':'no-store'}});
    const headers=new Headers(request.headers);
    headers.delete('host');
    headers.delete('cookie');
    headers.delete('referer');
    headers.set('user-agent','ProofLens-Pages-Gateway/1.0');
    if(origin)headers.set('origin',upstream);
    const target=new URL(url.pathname+url.search,upstream);
    const forwarded=new Request(target,{method:request.method,headers,body:['GET','HEAD'].includes(request.method)?undefined:request.body,redirect:'error'});
    return fetch(forwarded);
  }
};
