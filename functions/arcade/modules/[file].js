import {createHash} from 'node:crypto';

export async function onRequestGet({request,env,params}){
 const match=/^([a-z0-9-]+)\.js$/.exec(params.file);
 const token=/(?:^|;\s*)study_session=([0-9a-f]{64})(?:;|$)/.exec(request.headers.get('Cookie')||'')?.[1];
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
 if(!match||!token)return new Response(null,{status:401,headers});
 const row=await env.DB.prepare(`SELECT u.id FROM sessions s JOIN users u ON s.user=u.id
  JOIN student_rewards r ON r.owner=u.id JOIN shop_products p ON r.entry='shop:'||p.id
  WHERE s.key=? AND s.expires>? AND u.active=1 AND p.id=? AND p.kind='game'`)
  .bind(createHash('sha256').update(token).digest('hex'),Date.now(),match[1]).first();
 if(!row)return new Response(null,{status:403,headers});
 const asset=await env.ASSETS.fetch(new URL('/arcade/modules/'+params.file,request.url));
 if(!asset.ok||!asset.headers.get('Content-Type')?.includes('javascript'))return new Response(null,{status:404,headers});
 return new Response('export const owner='+Number(row.id)+';\n'+await asset.text(),{headers:{...headers,'Content-Type':'text/javascript; charset=utf-8'}});
}
