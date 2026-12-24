// Dedicated connection per staging runtime. Reconnect only at a new BEGIN.
// The caller must reconcile an unknown commit result, never replay it here.
export function resilientClient(connect){
 let client,opening,closed=false,generation=0;
 function discard(current){
  if(!current||current!==client)return;
  client=undefined;
  void current.end().catch(()=>{});
 }
 async function open(){
  const current=await connect();
  if(closed){await current.end();throw Error('Postgres closed')}
  client=current;
  generation++;
  current.on('error',()=>discard(current));
  current.on('end',()=>discard(current));
  return current;
 }
 return {
  get generation(){return generation},
  get connection(){return client?.connection},
  async query(sql,args){
   if(closed)throw Error('Postgres closed');
   if(!client&&sql==='BEGIN'){
    opening??=open().finally(()=>{opening=undefined});
    await opening;
   }
   const current=client;
   if(!current)throw Object.assign(Error('Postgres disconnected'),{code:'08006'});
   try{return await current.query(sql,args)}
   catch(e){
    if(!/^[0-9A-Z]{5}$/.test(e.code)||/^(08|57P0)/.test(e.code)||sql==='ROLLBACK')discard(current);
    throw e;
   }
  },
  async end(){closed=true;const current=client;client=undefined;await current?.end()}
 };
}
