import {createHash} from 'node:crypto';
import {supportLogin} from '../../support-chat.mjs';

export async function onRequest({request,env}) {
 const url=new URL(request.url);
 const token=/(?:^|;\s*)study_session=([0-9a-f]{64})(?:;|$)/.exec(request.headers.get('Cookie')||'')?.[1];
 const user=token && await env.DB.prepare(
  'SELECT u.role FROM sessions s JOIN users u ON u.id=s.user WHERE s.key=? AND s.expires>? AND u.active=1'
 ).bind(createHash('sha256').update(token).digest('hex'),Date.now()).first();
 if (user?.role!=='admin') return new Response(null,{status:303,headers:{Location:new URL(user?'/study':supportLogin(url),url).href,'Cache-Control':'no-store'}});
 const page=await env.ASSETS.fetch(new Request(new URL('/',url),{method:request.method==='HEAD'?'HEAD':'GET'}));
 const headers=new Headers(page.headers);
 headers.set('Cache-Control','no-store');
 return new Response(page.body,{headers,status:page.status});
}
