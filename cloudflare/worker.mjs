import { createAssuranceAgent } from '../src/lucid-agent.mjs';
import { loadRequestStore } from './d1-persistence.mjs';
import { verifyWebAnchor } from './chain-reader.mjs';

const dynamic = path => path.startsWith('/api/') || path.startsWith('/entrypoints/') || path.startsWith('/agent-cards/') || path.startsWith('/.well-known/') || path.startsWith('/assurance/');
export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    if(!dynamic(url.pathname))return env.ASSETS.fetch(request);
    const origin=request.headers.get('origin');
    if(!['GET','HEAD'].includes(request.method)&&origin&&origin!==url.origin)
      return Response.json({error:'CROSS_ORIGIN_REQUEST_DENIED'},{status:403,headers:{'Cache-Control':'no-store'}});
    if(!env.COORDINATOR_PRIVATE_KEY || !env.DB)
      return Response.json({error:'SERVICE_CONFIGURATION_REQUIRED'},{status:503,headers:{'Cache-Control':'no-store'}});
    try {
      const state=await loadRequestStore(env.DB,env.COORDINATOR_PRIVATE_KEY,request);
      const {app}=await createAssuranceAgent({store:state.store,persistence:state.persistence,
        publicBaseUrl:env.PUBLIC_BASE_URL,persistenceBackend:'d1',verifyAnchor:verifyWebAnchor});
      const response=await app.fetch(request,env);
      if(response.ok)await state.commit();
      return response;
    } catch(error) {
      const code=error.message;
      const known=['REQUEST_TOO_LARGE','INVALID_JSON','RECORD_CAPACITY_REACHED','PERSISTENCE_CONFLICT_OR_CAPACITY'];
      const status=code==='REQUEST_TOO_LARGE'?413:code==='INVALID_JSON'?400:/CONFLICT|CAPACITY/.test(code)?409:503;
      return Response.json({error:known.includes(code)?code:'SERVICE_UNAVAILABLE'},
        {status,headers:{'Cache-Control':'no-store'}});
    }
  }
};
