import {DurableObject} from 'cloudflare:workers';
import {scheduledSupport} from './support-chat.mjs';
export class SupportInbox extends DurableObject {
 constructor(ctx,env){
  super(ctx,env);
  this.store=scheduledSupport(ctx.storage);
 }
 async fetch(request){
  const input=await request.json();
  return Response.json(await this.store.handle(input));
 }
 async alarm(){
  await this.store.alarm();
 }
}
export default {fetch(){return new Response(null,{status:404})}};
