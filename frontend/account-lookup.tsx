import {createContext,useEffect,useState,type FormEvent} from 'react';
import type {Api} from './studio-model';
import type {PinRequest,LookupResult} from './types';
import {PinRow} from './pin-dialog';
import {Popup} from './password-recovery';
import {icon} from './shared';

const path='/account-lookup',adminPath='/admin'+path;
const message=(e:unknown)=>e instanceof Error?e.message:'Không kết nối được với máy chủ.';
export function useLookupMode(api:Api){
 const [mode,set]=useState(()=>({enabled:false,studentAgent:!!(window as Window & {chrome?:{webview?:unknown}}).chrome?.webview}));
 useEffect(()=>{
  if(!['localhost','127.0.0.1','[::1]','lumi-demo.localhost'].includes(location.hostname))return;
  let active=true;
  api<{enabled:boolean;studentAgent?:boolean}>(path).then(r=>{
   if(active)set(prev=>({enabled:r.enabled===true,studentAgent:r.studentAgent??prev.studentAgent}));
  }).catch(()=>{});
  return ()=>{active=false};
 },[api]);
 return mode;
}
export function useLookup(api:Api){
 return useLookupMode(api).enabled;
}

export function AccountLookup({api,request,close,selected,contact}:{api:Api;request:boolean;close:()=>void;selected:()=>void;contact:(onRequest:()=>void)=>void}){
 const [step,go]=useState<'name'|'pin'|'result'|'request'|'sent'>(request?'request':'name');
 const [name,setName]=useState(''),[room,setRoom]=useState(''),[busy,lock]=useState(false);
 const [existing,setExisting]=useState(false),[username,setUser]=useState(''),[error,warn]=useState('');
 const [visible,reveal]=useState(false);
 const [passwordLogin,setPasswordLogin]=useState(false);
 const choices=room.length===2?Array.from({length:9},(_,i)=>room+(i+1)):room?[]:['3/1','3/2','4/1','5/1'];
 function changeRoom(value:string){
  const raw=value.trim();
  if(!raw||room.length===2&&raw===room[0])setRoom('');
  else if(/^[1-9]\/?$/.test(raw))setRoom(raw[0]+'/');
  else if(/^[1-9]\/?[1-9]$/.test(raw))setRoom(raw[0]+'/'+raw.at(-1));
  warn('');
 }
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();e.stopPropagation();
  if(busy)return;
  const form=e.currentTarget;
  lock(true);warn('');
  try{
   if(step==='request'){
    await api(path,'POST',{name,room,action:'request'});go('sent');
   }else if(step==='name'){
    const result=await api<{existing:boolean;passwordLogin?:string;teacherRequired?:boolean}>(path,'POST',{name,room,action:'check'});
    if(result.teacherRequired){go('request');return}
    if(result.passwordLogin){
     setPasswordLogin(true);setUser(result.passwordLogin);selected();go('result');return;
    }
    setExisting(result.existing);reveal(false);go('pin');
   }else if(step==='pin'){
    const pin=new FormData(form).getAll('pin').join('');
    if(pin.length!==4)throw Error('Em nhập đủ 4 số nhé.');
    const confirm=new FormData(form).getAll('confirm').join('');
    if(!existing&&pin!==confirm)throw Error('Hai mã PIN chưa khớp. Em nhập lại nhé.');
    const result=await api<LookupResult>(path,'POST',{name,room,action:existing?'verify':'enroll',pin,confirm});
    if(result.existing!==existing||(!existing&&!result.pinSaved)){go('name');throw Error('Thông tin đã thay đổi. Em tra cứu lại nhé.')}
    setName(result.name||name);setUser(result.username);selected();go('result');
   }
  }catch(e){
   warn(message(e));
   const cells=form.querySelectorAll<HTMLInputElement>('.sky-pin-row input');
   cells.forEach(c=>c.value='');cells[0]?.focus();
  }finally{lock(false)}
 }
 return <form id="sky-lookup" className="sky-card lookup-card" onSubmit={submit} autoComplete="off">
  <button type="button" className="lookup-close" disabled={busy} onClick={close}>Đóng ×</button>
  {step!=='request'&&step!=='sent'&&<div className="lookup-steps">{['Họ tên','Mã PIN','Kết quả'].map((v,i)=>
   <span key={v} aria-current={['name','pin','result'][i]===step?'step':undefined}>{i+1}. {v}</span>)}</div>}
  {(step==='name'||step==='request')&&<>
   <div><h2>{step==='name'?'Tìm tài khoản của em':'Xin thầy cô cấp mã PIN'}</h2><p>Em nhập họ tên và lớp của mình nhé!</p></div>
   <label>Họ và tên của em<span className="sky-field"><input autoFocus required maxLength={100} readOnly={busy} value={name} onChange={e=>{setName(e.target.value);warn('')}} placeholder="Ví dụ Nguyễn Minh An"/></span></label>
   <label>Lớp của em<span className="sky-field"><input required inputMode="numeric" pattern="[1-9]/[1-9]" title="Ví dụ 3/1" value={room} readOnly={busy} onChange={e=>changeRoom(e.target.value)} placeholder="Ví dụ 3/1"/></span></label>
   <small>Gõ 3 rồi gõ 1, Lumi sẽ điền 3/1.</small>
   {!!choices.length&&<div className="lookup-choices">{choices.map(c=><button type="button" disabled={busy} key={c} onClick={()=>{setRoom(c);warn('')}}>{c}</button>)}</div>}
  </>}
  {step==='pin'&&<>
   <div><h2>{existing?'Nhập mã PIN':'Tạo mã PIN của em'}</h2><p>{existing?'Nhập mã PIN đã lưu để xem tên tài khoản.':'Em chọn 4 số bí mật rồi nhập lại để lưu vào tài khoản.'}</p></div>
   <PinRow name="pin" label="Mã PIN của em" busy={busy} autoFocus visible={visible}/>
   {!existing&&<PinRow name="confirm" label="Nhập lại mã PIN" busy={busy} visible={visible}/>}
   <label className="lookup-show"><input type="checkbox" checked={visible} onChange={e=>reveal(e.target.checked)}/>Hiện mã PIN</label>
  </>}
  {step==='result'&&<>
   <div role="status" className="lookup-result">
    <div className="lookup-check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 13 5 5 9-13"/></svg></div>
    <h2>Đã tìm thấy tài khoản!</h2><p>{name} · Lớp {room}</p>
   </div>
   <label>Tên tài khoản<span className="sky-field">{icon('user')}<input readOnly value={username}/></span></label>
   <small>{passwordLogin?'Em dùng mật khẩu riêng để đăng nhập và tạo PIN.':(existing?'':'Đã lưu mã PIN! ')+'Em nhập tên tài khoản vào khung Đăng nhập rồi nhập 4 số PIN của mình nhé.'}</small>
  </>}
  {step==='sent'&&<><div role="status"><h2>Đã gửi yêu cầu!</h2><p>Em gặp thầy cô để nhận mã PIN. Yêu cầu có hiệu lực trong 15 phút.</p></div>
   <button type="button" className="sky-submit" onClick={()=>{go('name');warn('')}}>Đã có PIN, tra cứu lại</button></>}
  {error&&<p role="alert">{error}</p>}
  {step!=='result'&&step!=='sent'&&<button className="sky-submit" disabled={busy}>{busy?'Đang xử lý…':step==='name'?'Tiếp tục →':step==='pin'?(existing?'Tìm tài khoản':'Lưu mã PIN'):'Gửi yêu cầu cho thầy cô'}</button>}
  {step==='pin'&&<div className="lookup-nav"><button type="button" disabled={busy} onClick={()=>{go('name');warn('')}}>← Sửa họ tên và lớp</button>
   {existing?<button type="button" disabled={busy} onClick={()=>contact(()=>{go('request');warn('')})}>Liên hệ giáo viên</button>:
   <button type="button" disabled={busy} onClick={()=>{go('request');warn('')}}>Xin thầy cô cấp PIN</button>}</div>}
 </form>;
}

export type PinQueueState={count:number;rows:PinRequest[];failed:boolean;open:(id?:string)=>void};
export const PinQueue=createContext<PinQueueState|null>(null);
export function PinRequests({api,onQueue}:{api:Api;onQueue:(queue:PinQueueState|null)=>void}){
 const enabled=useLookup(api);
 const [rows,set]=useState<PinRequest[]>([]),[selected,show]=useState<string|null>(null),[busy,lock]=useState(false);
 const [issued,display]=useState(''),[error,warn]=useState(''),[failed,fail]=useState(false);
 useEffect(()=>{
  if(!enabled||busy||issued)return;
  let active=true,running=false;
  async function poll(){
   if(document.hidden||running)return;
   running=true;
   try{const list=await api<PinRequest[]>(adminPath);if(active){
    fail(false);
    set(old=>old.length===list.length&&old.every((r,i)=>r.id===list[i].id&&r.existing===list[i].existing&&r.username===list[i].username&&r.name===list[i].name&&r.room===list[i].room)?old:list);
   }}
   catch{if(active)fail(true)}
   finally{running=false}
  }
  void poll();const timer=setInterval(poll,5000);
  document.addEventListener('visibilitychange',poll);
  return ()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',poll)};
 },[enabled,busy,issued,api]);
 useEffect(()=>{
  onQueue(enabled?{count:rows.length,rows,failed,open:(id=rows[0]?.id)=>{if(id){warn('');show(id)}}}:null);
 },[enabled,rows,failed,onQueue]);
 const row=rows.find(r=>r.id===selected);
 useEffect(()=>{if(selected&&!row)show(null)},[selected,row]);
 function close(){if(!busy){display('');show(null);warn('')}}
 async function decide(approve:boolean){
  if(busy||!row)return;
  lock(true);warn('');
  try{
   const r=await api<{pin:string|null}>(adminPath,'POST',{id:row.id,approve});
   if(r.pin)display(row.username+' · '+r.pin);
   set(items=>items.filter(i=>i.id!==row.id));show(null);
  }catch(e){warn(message(e))}finally{lock(false)}
 }
 if(issued)return <Popup title="Đã cấp lại PIN" close={close}><h3>{issued}</h3><p>Chỉ đọc riêng cho học sinh. Mã chỉ hiện lần này.</p><button onClick={close}>Đóng</button></Popup>;
 if(!rows.length)return null;
 if(!row)return <button className="recovery-reminder lookup-reminder" onClick={()=>show(rows[0].id)}>Yêu cầu cấp PIN ({rows.length})</button>;
 return <Popup title={row.existing?'Yêu cầu cấp lại PIN':'Yêu cầu cấp PIN lần đầu'} close={close}>
  <p><strong>{row.name} · Lớp {row.room}</strong> · {row.username}</p>
  <p>{new Date(row.created).toLocaleString('vi-VN')} · Xác minh trực tiếp với học sinh trước khi cấp mã đăng nhập.</p>
  {error&&<p role="alert">{error}</p>}
  <button disabled={busy} onClick={close}>Để sau</button>
  <div className="recovery-actions"><button disabled={busy} onClick={()=>decide(false)}>Từ chối</button><button disabled={busy} onClick={()=>decide(true)}>Đã xác minh, cấp PIN mới</button></div>
 </Popup>;
}
