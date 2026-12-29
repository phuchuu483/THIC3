import {createHash,randomBytes,createPrivateKey,createPublicKey,verify,timingSafeEqual} from 'node:crypto';
import {Buffer} from 'node:buffer';
import {onRequestPost,flush25} from '../lms25.mjs';

const contract={issuer:'lumi-lms-preview',audience:'lumi-chat-preview-24',
 revoke:'lumi-chat-revoke-25',origin:'https://lumi-standalone11.mkhoi3241.workers.dev'};
const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow',
 'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'; style-src 'unsafe-inline'; form-action 'self' "+contract.origin};
const deny=status=>new Response(null,{status,headers});
const hash=s=>createHash('sha256').update(s).digest();
const page=content=>new Response(`<!doctype html><html lang="vi"><meta charset=utf-8>
<meta name=viewport content="width=device-width,initial-scale=1"><title>Lumi Chat · Thử nghiệm</title>
<style>*{box-sizing:border-box}body{margin:0;background:#eef6ee;color:#173d31;font:17px/1.55 system-ui}
main{width:min(92%,460px);margin:10vh auto;padding:clamp(18px,5vw,36px);background:#fffdf7;border:1px solid #cadfd1;border-radius:24px;box-shadow:0 12px 48px #20563912}
small{font-weight:bold;color:#276c53}h1{font-size:28px;margin:.4em 0}input,button{display:block;font:inherit;width:100%;padding:12px;border-radius:12px;border:1px solid #aacabb;margin:10px 0}
button{background:#146043;color:white;font-weight:bold;cursor:pointer}a{color:#146043}</style>
<main><small>✦ LUMI · PHÒNG THỬ NGHIỆM</small><h1>Lumi Chat 2.7</h1>${content}</main></html>`,
 {headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
async function handle(request,env){
 const {origin,pathname}=new URL(request.url);
 if(origin!=='https://lumi-chat27-pilot.phuchuu0120.workers.dev'||!env.PILOT_MINH||!env.PILOT_AN||!env.LUMI24_PREVIEW_PKCS8||!(Number(env.PILOT_UNTIL)>Date.now()))return deny(404);
 if(request.method==='GET'&&pathname==='/')return page(`<p>Chỉ dùng mã thử. Không nhập mật khẩu LMS hoặc thông tin học sinh.</p>
 <form method="post" action="/enter"><label>Mã tham gia<input required type="password" name="code" autocomplete="off" maxlength="24"></label><button>Vào phòng thử</button></form>`);
 if(request.method!=='POST'||request.headers.get('Origin')!==origin)return deny(403);
 if(pathname==='/enter'){
  if(!(Number(request.headers.get('Content-Length'))>0&&Number(request.headers.get('Content-Length'))<128)
   ||!request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded'))return deny(400);
  const code=hash(new URLSearchParams(await request.text()).get('code')||'');
  const id=timingSafeEqual(code,hash(env.PILOT_MINH))?27062001:timingSafeEqual(code,hash(env.PILOT_AN))?27062002:0;
  if(!id)return deny(403);
  const token=randomBytes(32).toString('hex');
  await env.PILOT.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(hash(token).toString('hex'),id,Date.now()+900000).run();
  const html=page(`<p>Bạn là <b>Demo ${id===27062001?'Minh':'An'}</b> · Lớp Demo27</p>
   <form method="post" action="/check"><button>Kiểm tra vé đăng nhập</button></form>
   ${env.CHAT_ACCEPTED==='1'?'<form method="post" action="/open"><button>Mở Lumi Chat</button></form>':'<p>Đang chờ máy chủ Chat xác nhận kết nối.</p>'}
   <form method="post" action="/logout"><button>Đăng xuất</button></form>`);
  html.headers.set('Set-Cookie','study_session='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=900');
  return html;
 }
 if(pathname!=='/check'&&pathname!=='/logout'&&(pathname!=='/open'||env.CHAT_ACCEPTED!=='1'))return deny(404);
 const cookie=request.headers.get('Cookie')||'';
 const token=/(?:^|;\s*)study_session=([0-9a-f]{64})(?:;|$)/.exec(cookie)?.[1];
 if(!token)return deny(401);
 const row=await env.PILOT.prepare('SELECT user FROM sessions WHERE key=? AND expires>?').bind(hash(token).toString('hex'),Date.now()).first();
 if(![27062001,27062002].includes(row?.user))return deny(403);
 if(pathname==='/logout'){
  if(env.CHAT_ACCEPTED==='1'){
   // The DELETE trigger queues revocation for the scheduled worker.
   await env.PILOT.prepare('DELETE FROM sessions WHERE key=?').bind(hash(token).toString('hex')).run();
  }else{
   // No ticket left the closed pilot. Expire locally without queueing an external call.
   await env.PILOT.prepare('UPDATE sessions SET expires=0 WHERE key=?').bind(hash(token).toString('hex')).run();
  }
  return new Response(null,{status:303,headers:{...headers,Location:origin+'/',
    'Set-Cookie':'study_session=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0'}});
 }
 const peer=row.user===27062001?27062002:27062001;
 const config={DB:env.PILOT,LUMI27_ENABLED:'1',LUMI27_LMS_ORIGIN:origin,LUMI27_PROD_PKCS8:env.LUMI24_PREVIEW_PKCS8};
 const req=new Request(request.url,{method:'POST',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'}});
 const response=await onRequestPost({env:config,request:req,body:{peer}},contract);
 if(!response.ok)return deny(response.status);
 const {ticket}=await response.json();
 const [head,payload,sig]=ticket.split('.');
 const key=createPublicKey(createPrivateKey({key:Buffer.from(env.LUMI24_PREVIEW_PKCS8,'base64'),format:'der',type:'pkcs8'}));
 const claims=JSON.parse(Buffer.from(payload,'base64url'));
 if(!verify(null,Buffer.from(head+'.'+payload),key,Buffer.from(sig,'base64url'))||
   claims.sub!==String(row.user)||claims.iss!==contract.issuer||claims.aud!==contract.audience||claims.exp-claims.iat!==45)return deny(503);
 if(pathname==='/check')return page('<p>Vé hợp lệ · 45 giây. Đã kiểm tra nội bộ, chưa gửi sang Chat.</p><form method="post" action="/logout"><button>Đăng xuất</button></form>');
 return page(`<form method="post" action="${contract.origin}/v1/lms-entry"><input type="hidden" name="ticket" value="${ticket}"><button>Tiếp tục sang Chat thử nghiệm</button></form>`);
}
export default {
 async fetch(request,env){try{return await handle(request,env)}catch{return deny(503)}},
 async scheduled(event,env,ctx){
  if(env.CHAT_ACCEPTED==='1')
   ctx.waitUntil(flush25({DB:env.PILOT,LUMI27_ENABLED:'1',LUMI27_PROD_PKCS8:env.LUMI24_PREVIEW_PKCS8},contract));
 }
};
