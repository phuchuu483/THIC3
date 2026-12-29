import * as React from "react";
type Data={online:number;rooms:number;p95:number;errors:number;ram:number;redis:boolean;outbox:number;counts:Record<string,number>;guardian:null|{rules:number;revision:number;groups:{title:string;action:string}[]};reviews:{id:string;from:string;text:string}[];users:{user:string;name:string;active:boolean}[]};
async function post(route:string,body:object){
 const r=await fetch('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error(String(r.status));
 return r.json();
}
function problem(e:unknown){
 const status=e instanceof Error?e.message:'';
 return status==='409'?'Dữ liệu đã thay đổi. Hãy tải lại.':status==='403'||status==='401'?'Kiểm tra phiên đăng nhập và quyền truy cập.':status==='404'?'Chức năng đang tắt.':status==='503'?'Lumi Chat chưa sẵn sàng. Vui lòng thử lại sau.':'Chưa xác nhận kết quả. Hãy tải lại trước khi thử tiếp.';
}
export function LumiOpen({peer}:{peer:number}){
 const [busy,set]=React.useState(false);
 async function open(){
  set(true);
  try{
   const {ticket}=await post('lumi25',{peer});
   if(typeof ticket!=='string'||ticket.length>3072)throw Error();
   const f=document.createElement('form'),i=document.createElement('input');
   f.method='post';f.action='https://lumi-school27.mkhoi3241.workers.dev/v1/lms-entry';
   i.type='hidden';i.name='ticket';i.value=ticket;f.append(i);document.body.append(f);
   try{f.submit()}finally{f.remove()}
  }catch(e){alert(problem(e)+' Bạn vẫn có thể dùng nút Nhắn tin trong Lumi.')}finally{set(false)}
 }
 return <button type="button" className="lu-main" disabled={busy} onClick={open}>{busy?'Đang mở…':'Lumi Chat'}</button>;
}
const labels:Record<string,string>={ALLOW:'Duyệt',BLOCK:'Chặn',WARN:'Cảnh báo',REVIEW:'Giữ duyệt',SUPPORT:'Hỗ trợ',lock:'Khóa chat',unlock:'Mở khóa'};
export function LumiAdmin(){
 const [d,set]=React.useState<Data|null>(null),[busy,wait]=React.useState(false),[err,error]=React.useState(''),[q,search]=React.useState('');
 async function run(op='summary',target?:string){
  if(busy||target&&!confirm(labels[op]+' · '+target+'?'))return;
  wait(true);error('');
  try{if(target)await post('lumi-admin27',{op,target});set(await post('lumi-admin27',{op:'summary'}))}
  catch(e){set(null);error(problem(e))}finally{wait(false)}
 }
 const action=(op:string,id:string)=><button type="button" disabled={busy} onClick={()=>run(op,id)}>{labels[op]}</button>;
 return <section className="lumi27"><header><b>Lumi Chat · Thử nghiệm</b><button type="button" disabled={busy} onClick={()=>run()}>{busy?'Đang tải…':d?'Làm mới':'Mở quản lý chat'}</button></header>
 {err&&<p role="alert">{err}</p>}
 {d&&<><p>Redis {d.redis?'hoạt động':'mất kết nối'} · Guardian {d.guardian?'v'+d.guardian.revision:'chưa phản hồi'} · {d.outbox} tài khoản chờ thu hồi quyền</p>
 <div className="lc-grid">{Object.entries({'Trực tuyến':d.online,'Phòng':d.rooms,'P95 máy chủ':Math.round(d.p95)+' ms','Lỗi gửi':d.errors,'Chờ duyệt':d.counts.REVIEW||0,'Đã chặn':d.counts.BLOCK||0,'Thu hồi':d.counts.RECALLED||0,'Mẫu đã duyệt':d.guardian?.rules??'—'}).map(([k,v])=><div key={k}>{k}<strong>{v}</strong></div>)}</div>
 <h3>Tin LMS chờ duyệt</h3><small>Hiển thị tin LMS trong 50 tin đầu hàng đợi Chat. Duyệt sẽ cho phép người nhận xem tin.</small>
 {!d.reviews.length&&<p>Không có tin LMS trong danh sách hiện tại.</p>}
 {d.reviews.map(m=><article key={m.id}><b>{m.from} · #{m.id}</b><p>{m.text}</p>{action('ALLOW',String(m.id))}{action('BLOCK',String(m.id))}</article>)}
 <details><summary>Tài khoản LMS đã mở chat ({d.users.length})</summary><input type="search" aria-label="Tìm học sinh" placeholder="Tên hoặc mã học sinh" value={q} onChange={e=>search(e.target.value)}/>
 {d.users.filter(u=>(u.name+' '+u.user).toLowerCase().includes(q.toLowerCase())).map(u=><div className="lc-row" key={u.user}>{u.name} · {u.user}{action(u.active?'lock':'unlock',u.user)}</div>)}</details>
 <details><summary>Chính sách Guardian · Chỉ xem</summary>{d.guardian?.groups.map(g=><div key={g.title} className="lc-row">{g.title}<b>{labels[g.action]||g.action}</b></div>)}</details>
 <button type="button" onClick={()=>{set(null);search('')}} disabled={busy}>Đóng bảng</button></>}
 </section>
}
