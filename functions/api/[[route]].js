import {chatEvents} from '../../cloud/events.mjs';
import {supportPath,supportRequest} from '../../support-chat.mjs';
import {onRequestPost as issueChat,flush25} from '../../lms25.mjs';
import {onRequestPost as adminChat} from '../../admin27.mjs';
import {authorize,exchange,reconcileCloud} from '../../storage/exchange.mjs';
import {hybridCloud} from '../../storage/hybrid-cloud.mjs';
import {draftsCloud} from '../../storage/continuity.mjs';
import {agentPass,sessionHash,sessionCookie} from '../../storage/agent-pass.mjs';
import {walletExchange} from '../../storage/wallet-sync.mjs';
import {stationRead} from '../../classroom.mjs';
import {directRead} from '../../cloud/reads.mjs';
import {mediaRoute} from '../../cloud/media.mjs';
import {fastApi} from '../../cloud/fast-api.mjs';
import {pushChat,deliverExams,cloudDelivery,mailReady,pushReady} from '../../admin-delivery.mjs';
import {interactionReport,liveReport,onlineStudentsQuery} from '../../cloud/live-presence.mjs';
import { createHash } from 'node:crypto';
import { createApi, fail } from '../../api.mjs';
import { withDatabase,ensureProfiles } from '../../cloud/database.mjs';
import { saveProgress } from '../../cloud/attempt-progress.mjs';

async function bodyOf(request,limit=100000) {
 if (!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||'')) fail(415,'Yêu cầu cần dữ liệu JSON.');
 const reader=request.body?.getReader(), chunks=[];
 let size=0;
 if (reader) for (;;) {
  const {value,done}=await reader.read();
  if (done) break;
  size+=value.byteLength;
  if (size>limit) { await reader.cancel(); fail(413,'Dữ liệu quá lớn.'); }
  chunks.push(value);
 }
 try {
  const data=JSON.parse(await new Blob(chunks).text());
  if (!data || typeof data!=='object' || Array.isArray(data)) throw Error();
  return data;
 } catch { fail(400,'Dữ liệu không hợp lệ.'); }
}

export async function onRequest(context) {
 const {request,env}=context;
 const headers=new Headers({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
 const url=new URL(request.url), method=request.method;
 try {
  const write=!['GET','HEAD'].includes(method);
  const origin=request.headers.get('Origin');
  if(['/api/lumi-agent','/api/agent-pass','/api/agent-enter'].includes(url.pathname)){
   if(env.LUMI_SYNC_HYBRID!=='1'||url.hostname!=='learning-6os.pages.dev')fail(403,'Không hỗ trợ chuyển phiên.');
   if(url.pathname==='/api/lumi-agent'){
    if(method!=='POST'||origin||!authorize(request.headers.get('Authorization'),env.LUMI_HYBRID_KEY))fail(403,'Không có quyền chuyển phiên.');
    const data=await bodyOf(request,1024);
    if(!['prepare','redeem'].includes(data.action))fail(403,'Sai hướng chuyển phiên.');
    return Response.json(await agentPass(env.DB,data),{headers});
   }
   const device=request.headers.get('X-Lumi-Device');
   if(!/^[a-f0-9]{64}$/.test(device||''))fail(403,'Thiếu mã phiên Agent.');
   if(url.pathname==='/api/agent-pass'){
    const source=sessionHash(request.headers.get('Cookie'));
    if(!source||method!=='POST'||origin!==url.origin)fail(403,'Cần đăng nhập.');
    return Response.json(await agentPass(env.DB,{action:'return',device,source}),{headers});
   }
   if(method!=='GET')fail(405,'Yêu cầu không hợp lệ.');
   const code=request.headers.get('X-Lumi-Transfer');
   let token='';
   if(code!=='guest')try{({token}=await agentPass(env.DB,{action:'enter',device,code}))}catch{}
   headers.set('Set-Cookie',sessionCookie(token,true));
   headers.set('Location','/');
   return new Response(null,{status:303,headers});
  }
  const chatEnabled=env.LUMI27_ENABLED==='1'&&env.LUMI27_LMS_ORIGIN===url.origin&&!!env.LUMI27_PROD_PKCS8;
  const chatAdmin=chatEnabled&&env.LUMI27_ADMIN==='1'&&!!env.LUMI27_CHAT_USER&&!!env.LUMI27_CHAT_PASSWORD;
  if(url.pathname==='/api/lumi25'||url.pathname==='/api/lumi-admin27'){
   const admin=url.pathname==='/api/lumi-admin27';
   if(!(admin?chatAdmin:chatEnabled))return new Response(null,{status:404,headers});
   if(method!=='POST')return new Response(null,{status:405,headers});
   if(origin!==url.origin||request.headers.get('Sec-Fetch-Site')==='cross-site')return new Response(null,{status:403,headers});
   const body=await bodyOf(request,512);
   try{return await (admin?adminChat:issueChat)({env,request,body})}
   catch{return new Response(null,{status:503,headers})}
  }
  if(url.pathname==='/api/lumi-hybrid'||url.pathname==='/api/lumi-drafts'){
   if(method!=='POST'||origin||env.LUMI_SYNC_HYBRID!=='1'||env.LUMI_SYNC_IMPORT!=='1'||
      env.LUMI_HYBRID_KEY===env.LUMI_SYNC_KEY||!authorize(request.headers.get('Authorization'),env.LUMI_HYBRID_KEY))
    fail(403,'Đồng bộ chưa được cấp quyền.');
   if(url.pathname==='/api/lumi-drafts'){
    if(env.LUMI_SYNC_WALLET!=='1')fail(403,'Chưa bật đồng bộ ví.');
    return Response.json(await draftsCloud(env.DB,await bodyOf(request,1000000),withDatabase),{headers});
   }
   return Response.json(await hybridCloud(env.DB,await bodyOf(request)),{headers});
  }
  if(url.pathname==='/api/lumi-wallet'||url.pathname==='/api/lumi-sync'){
   if(method!=='POST'||origin||!authorize(request.headers.get('Authorization'),env.LUMI_SYNC_KEY))
    fail(403,'Đồng bộ chưa được cấp quyền.');
   try{
    if(url.pathname==='/api/lumi-wallet'){
     if(env.LUMI_SYNC_IMPORT!=='1'||env.LUMI_SYNC_WALLET!=='1')fail(403,'Chưa bật đồng bộ ví.');
     return Response.json(await walletExchange(env.DB,await bodyOf(request,1000000),withDatabase),{headers});
    }
    const result=await exchange(env.DB,await bodyOf(request,1000000));
    if(env.LUMI_SYNC_IMPORT==='1')await reconcileCloud(env.DB);
    return Response.json(result,{headers});
   }
   catch(e){if(e.status)throw e;fail(503,'Chưa thể đối soát dữ liệu đồng bộ.')}
  }
  if (write && ((origin && origin!==url.origin)||request.headers.get('Sec-Fetch-Site')==='cross-site')) fail(403,'Yêu cầu ngoài website bị từ chối.');
  const cookie=request.headers.get('Cookie')||'';
  const token=/(?:^|;\s*)study_session=([0-9a-f]{64})(?:;|$)/.exec(cookie)?.[1];
  if(supportPath(url.pathname)){
   const admin=url.pathname==='/api/admin/support'&&token&&await env.DB.prepare("SELECT 1 FROM sessions s JOIN users u ON u.id=s.user WHERE s.key=? AND s.expires>? AND u.active=1 AND u.role='admin'").bind(createHash('sha256').update(token).digest('hex'),Date.now()).first();
   const result=await supportRequest({path:url.pathname,method,cookie,admin,secure:true,ip:request.headers.get('CF-Connecting-IP')||'unknown',
    body:write?await bodyOf(request,8192):{},fail,
    dispatch:async input=>{
     if(!env.SUPPORT)fail(503,'Kênh hỗ trợ chưa được cấu hình.');
     const stub=env.SUPPORT.get(env.SUPPORT.idFromName('inbox'));
     const response=await stub.fetch('https://internal/',{method:'POST',body:JSON.stringify(input)});
     if(!response.ok)fail(503,'Kênh hỗ trợ tạm gián đoạn.');
     return response.json();
    },
    notify:message=>context.waitUntil(pushChat(cloudDelivery(env.DB),env,message))});
   if(result.cookie)headers.set('Set-Cookie',result.cookie);
   return Response.json(result.data,{headers});
  }
  if(method==='GET'&&(url.pathname==='/api/station/policy'||url.pathname==='/api/admin/stations')){
   const admin=url.pathname==='/api/admin/stations';
   const time=Date.now();
   if(admin&&(!token||!await env.DB.prepare("SELECT 1 FROM sessions s JOIN users u ON s.user=u.id WHERE s.key=? AND s.expires>? AND u.active=1 AND u.role='admin'").bind(createHash('sha256').update(token).digest('hex'),time).first()))fail(403,'Chỉ dành cho quản trị viên.');
   await ensureProfiles(env.DB);
   const value=await stationRead({fail,rows:async(sql,...args)=>(await env.DB.prepare(sql).bind(...args).all()).results,
    write:(sql,...args)=>env.DB.prepare(sql).bind(...args).run()},time,request.headers.get('Authorization'),admin,request.headers.get('X-Lumi-Instance'));
   return Response.json(admin&&url.searchParams.has('room')?{rows:value,pending:[]}:value,{headers});
  }
  if (!token && url.pathname!=='/api/login' && url.pathname!=='/api/password-recovery') {
   if (url.pathname==='/api/session' && method==='GET') return Response.json({user:null},{headers});
   fail(401,'Bạn cần đăng nhập.');
  }
  if (token && (url.pathname.startsWith('/api/ui-image/') || url.pathname.startsWith('/api/admin/ui/assets'))) {
   const response=await mediaRoute(env,request,token,bodyOf,new Headers(headers));
   if (response) return response;
  }
  if ((url.pathname==='/api/admin/online-students' && method==='GET') || (url.pathname==='/api/session/activity' && method==='POST')){
   const key=createHash('sha256').update(token).digest('hex'),time=Date.now();
   const user=await env.DB.prepare('SELECT u.role FROM sessions s JOIN users u ON u.id=s.user WHERE s.key=? AND s.expires>? AND u.active=1').bind(key,time).first();
   if(!user) fail(401,'Phiên đăng nhập đã kết thúc.');
   if(method==='GET'){
    if(user.role!=='admin') fail(403,'Trang này dành cho Admin.');
    const [sql,...args]=onlineStudentsQuery(time);
    return Response.json((await env.DB.prepare(sql).bind(...args).all()).results,{headers});
   }
   const report=await bodyOf(request);
   const statement=liveReport(key,report,time);
   if(!statement) fail(400,'Trạng thái không hợp lệ.');
   const [sql,...args]=statement;
   const pulse=env.DB.prepare(sql).bind(...args);
   const activity=interactionReport(key,report,time);
   if(activity){
    await ensureProfiles(env.DB);
    const [update,...params]=activity;
    await env.DB.batch([pulse,env.DB.prepare(update).bind(...params)]);
   }else await pulse.run();
   return Response.json({},{headers});
  }
  if (url.pathname==='/api/session/active' && method==='GET') {
   const key=createHash('sha256').update(token).digest('hex');
   const session=await env.DB.prepare('SELECT 1 FROM sessions s JOIN users u ON u.id=s.user WHERE s.key=? AND s.expires>? AND u.active=1').bind(key,Date.now()).first();
   if (!session) fail(401,'Phiên đăng nhập đã kết thúc.');
   return Response.json({active:true},{headers});
  }
  if (url.pathname==='/api/chat/events' && method==='GET') {
   const key=createHash('sha256').update(token).digest('hex');
   return chatEvents(env.DB,key,request);
  }
  const key=token && createHash('sha256').update(token).digest('hex');
  if(method==='GET' && key){
   if(url.pathname==='/api/ranking'&&url.searchParams.has('levels'))await ensureProfiles(env.DB);
   const value=await directRead(env.DB,key,url,fail);
   if(value!==undefined){
    if(url.pathname==='/api/session' && value.user && (mailReady(env)||pushReady(env)))
     context.waitUntil(deliverExams(cloudDelivery(env.DB),env));
    return Response.json(value,{headers});
   }
  }
  const data=write ? await bodyOf(request) : {};
  const progress=method==='PATCH' && /^\/api\/attempts\/(\d+)$/.exec(url.pathname);
  if (progress && data.compact) {
   const saved=await saveProgress(env.DB,Number(progress[1]),createHash('sha256').update(token).digest('hex'),data);
   if (saved) return Response.json(saved,{headers});
  }
  const req={method,headers:{cookie,'x-lumi-pilot':request.headers.get('X-Lumi-Pilot'),'x-lumi-station':request.headers.get('X-Lumi-Station'),'user-agent':request.headers.get('User-Agent')||''},socket:{remoteAddress:request.headers.get('CF-Connecting-IP')}};
  let message,checkMail=false;
  if(url.pathname.endsWith('/password-recovery'))await ensureProfiles(env.DB);
  if(url.pathname==='/api/honors'||url.pathname==='/api/student-rewards'||url.pathname.startsWith('/api/attempts')||url.pathname==='/api/community'||url.pathname==='/api/login'||url.pathname==='/api/profile'||url.pathname==='/api/frame-map'||url.pathname==='/api/admin/frames')await ensureProfiles(env.DB);
  if(url.pathname==='/api/play'||url.pathname==='/api/admin/shop-policy')await ensureProfiles(env.DB);
  const direct=await fastApi(env,req,url,data,key,headers);
  // Never load all class messages and photos into a study/exam snapshot.
  if(!direct && url.pathname==='/api/community')fail(503,'Lớp đang bận. Hãy thử lại sau vài giây.');
  const value=direct ? direct.value : await withDatabase(env.DB,adapter=>{
   message=undefined;
   const {api,userOf,expireAll}=createApi({...adapter,env,secureCookie:true,queuePush(id){message=id;},notifyChat(owner,event){if(event==='submission')checkMail=true;}});
   const user=userOf(req);
   if (user?.role==='admin' && /^\/api\/admin\/(?:users\/\d+\/)?results$/.test(url.pathname) && method==='GET') expireAll();
   return api(req,{setHeader:(name,value)=>headers.set(name,value)},url,user,data);
  },{expectWrite:method==='POST' && url.pathname==='/api/attempts'});
  const delivery=cloudDelivery(env.DB);
  if(chatEnabled&&write&&(/^\/api\/(login|logout|profile|admin\/users|admin\/password-recovery|admin\/chats)(\/|$)/.test(url.pathname)
    ||url.pathname==='/api/attempts'||(url.pathname==='/api/community'&&['remove','block','config','assign','mute','move','room'].includes(data.action))))
   context.waitUntil(flush25(env).catch(()=>console.warn('Lumi Chat revocation pending')));
  if(chatEnabled&&method==='GET'&&url.pathname==='/api/community'&&value?.people)
   value.lumi27=value.cfg?chatAdmin:!value.muted;
  if(message)context.waitUntil(pushChat(delivery,env,message));
  if((mailReady(env)||pushReady(env))&&(checkMail||url.pathname==='/api/admin/alerts'||url.pathname==='/api/session'))
   context.waitUntil(deliverExams(delivery,env));
  if(url.pathname.startsWith('/api/ui-image/')){ headers.set('Content-Type','image/png');return new Response(Uint8Array.from(atob(value.png),c=>c.charCodeAt(0)),{headers}); }
  return Response.json(value,{headers});
 } catch (error) {
  if (!error.status) console.error(error.name,error.message);
  return Response.json({error:error.status?error.message:'Có lỗi trên máy chủ. Vui lòng thử lại.'},{status:error.status||500,headers});
 }
}
