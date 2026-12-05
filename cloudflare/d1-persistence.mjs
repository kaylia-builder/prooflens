import { createAssuranceStore } from '../src/assurance.mjs';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function loadRequestStore(db, privateKey, request) {
  const path = new URL(request.url).pathname;
  let input;
  if (request.method === 'POST') {
    if (Number(request.headers.get('content-length')) > 100000) throw new Error('REQUEST_TOO_LARGE');
    // Bound unknown/chunked bodies before parsing or passing to the runtime.
    const reader = request.clone().body?.getReader();
    let size = 0; const chunks = [];
    if (reader) while (true) {
      const {value,done}=await reader.read(); if(done) break;
      size+=value.byteLength; if(size>100000){reader.cancel().catch(()=>{});throw new Error('REQUEST_TOO_LARGE');}
      chunks.push(value);
    }
    const bytes=new Uint8Array(size);let offset=0;for(const part of chunks){bytes.set(part,offset);offset+=part.length;}
    try { input=JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new Error('INVALID_JSON'); }
  }
  const body=input?.input || input;
  const orderId=body?.orderId;
  const filename=/^\/agent-cards\/([^/]+)\.json$/.exec(path)?.[1];
  const cardId=body?.id || filename;
  const selected={orders:uuid.test(orderId||'')?orderId:undefined,
    anchors:uuid.test(orderId||'')?orderId:undefined,cards:uuid.test(cardId||'')?cardId:undefined};
  const originals=new Map(), values={cards:{},anchors:{}};
  let order;
  await Promise.all(Object.entries(selected).map(async ([kind,id])=>{
    if(!id) return;
    const row=await db.prepare('SELECT value, revision FROM records WHERE kind = ? AND id = ?').bind(kind,id).first();
    originals.set(`${kind}:${id}`,row);
    if(row){const value=JSON.parse(row.value);if(kind==='orders')order=value;else values[kind][id]=value;}
  }));
  let nextOrder, dirty=new Map();
  const store=createAssuranceStore({maxOrders:1,snapshot:{version:1,privateKey,orders:order?[[order.id,order]]:[]},
    persist(snapshot){
      // Signing keys remain in Worker secrets, never in D1 or responses.
      if(snapshot.orders.length!==1)throw new Error('ORDER_PERSISTENCE_INVALID');
      nextOrder=snapshot.orders[0][1];
    }});
  const persistence={read:kind=>values[kind] || {},write(kind,records){
    for(const [id,value] of Object.entries(records)){
      if(!uuid.test(id))throw new Error('RECORD_ID_INVALID');
      if(JSON.stringify(value)!==JSON.stringify(values[kind]?.[id]))dirty.set(`${kind}:${id}`,{kind,id,value});
    }
  }};
  return {store,persistence,async commit(){
    if(nextOrder)dirty.set(`orders:${nextOrder.id}`,{kind:'orders',id:nextOrder.id,value:nextOrder});
    if(!dirty.size)return;
    // Every request updates one record. Compare-and-swap prevents lost rework or stale evidence.
    if(dirty.size!==1)throw new Error('MULTI_RECORD_WRITE_REFUSED');
    const {kind,id,value}=dirty.values().next().value;
    const serialized=JSON.stringify(value);
    if(serialized.length>250000)throw new Error('RECORD_CAPACITY_REACHED');
    const old=originals.get(`${kind}:${id}`);
    const statement=old ? db.prepare("UPDATE records SET value = ?, revision = revision + 1, updated_at = CURRENT_TIMESTAMP WHERE kind = ? AND id = ? AND revision = ?")
      .bind(serialized,kind,id,old.revision)
      : db.prepare("INSERT INTO records(kind,id,value) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM records WHERE kind = ?) < ? ON CONFLICT(kind,id) DO NOTHING")
        .bind(kind,id,serialized,kind,kind==='orders'?500:kind==='cards'?100:500);
    const result=await statement.run();
    if(result.meta.changes!==1)throw new Error('PERSISTENCE_CONFLICT_OR_CAPACITY');
  }};
}
