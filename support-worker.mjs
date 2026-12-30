import {DurableObject} from 'cloudflare:workers';
import {supportStore} from './support-chat.mjs';
export class SupportInbox extends DurableObject {
 constructor(ctx,env){
  super(ctx,env);
  this.store=supportStore((sql,...args)=>ctx.storage.sql.exec(sql,...args).toArray());
 }
 async fetch(request){
  const input=await request.json();
  const result=this.ctx.storage.transactionSync(()=>this.store.handle(input));
  if(result.created)await this.ctx.storage.setAlarm(this.store.next());
  return Response.json(result);
 }
 async alarm(){
  this.store.clean(Date.now());
  const next=this.store.next();
  if(next)await this.ctx.storage.setAlarm(next);
 }
}
export default {fetch(){return new Response(null,{status:404})}};
