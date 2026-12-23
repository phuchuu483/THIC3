import {useEffect,useRef,useState} from 'react';
import type {PlayApi,Panel} from './play';
type Station={id:string;name:string;owner:number|null;until:number;online:boolean;testing:boolean;host:string|null};
const path='/admin/stations';
export function Stations({api,people}:{api:PlayApi;people:Panel['people']}){
 const [rows,list]=useState<Station[]>([]),[secret,show]=useState(''),[busy,wait]=useState(false),[error,report]=useState('');
 const code=useRef<HTMLInputElement>(null);
 const [copied,feedback]=useState('');
 async function copyCode(){
  code.current?.select();
  try{
   await navigator.clipboard.writeText(secret);
   feedback('Đã sao chép đủ 64 ký tự. Dán vào Lumi Agent bằng Ctrl + V.');
  }catch{feedback('Đã chọn toàn bộ mã. Nhấn Ctrl + C để sao chép.')}
 }
 const seq=useRef(0);
 async function load(){
  const n=++seq.current;
  try{const next=await api<Station[]>(path);if(n===seq.current){list(next);report('')}}
  catch(e){if(n===seq.current){list([]);report((e as Error).message)}}
 }
 useEffect(()=>{void load();const t=setInterval(load,5000);return ()=>{clearInterval(t);seq.current++}},[]);
 async function send(action:string,more:object={}){
  if(busy)return;
  wait(true);
  try{
   const result=await api<{secret?:string}>(path,'POST',{action,...more});
   if(result.secret){feedback('');show(result.secret)}
   await load();
   return true;
  }catch(e){alert((e as Error).message)}
  finally{wait(false)}
 }
 return <>
  <div className="lplay-box">
   <h3>Phòng máy · Bản thử Windows</h3>
   <small>Mỗi máy gán một học sinh trong 60 phút. Để chơi Poki hoặc CrazyGames, học sinh cần đăng nhập đúng tài khoản trong Lumi Agent Desktop. Ứng dụng chỉ quản lý cửa sổ của mình.</small>
   <form className="lplay-row" onSubmit={async e=>{
    e.preventDefault();const form=e.currentTarget;
    if(await send('add',{name:new FormData(form).get('name')}))form.reset()
   }}>
    <input name="name" aria-label="Tên máy" placeholder="VD. Phòng A · Máy 01" required maxLength={48}/>
    <button className="lplay-go" disabled={busy||!!secret}>Đăng ký máy</button>
    <button type="button" disabled={busy||!rows.length} onClick={()=>confirm('Chuyển tất cả máy về chế độ chỉ Lumi?')&&send('lockAll')}>Chỉ Lumi cho tất cả máy</button>
   </form>
   {secret&&<div role="status"><b>Mã máy chỉ hiển thị một lần</b><small>Nhập riêng trong Lumi Agent. Không gửi cho học sinh.</small>
    <input ref={code} aria-label="Mã máy" readOnly value={secret} onFocus={e=>e.target.select()}/>
    <button type="button" className="lplay-go" onClick={copyCode}>Sao chép 64 ký tự</button>
    <button onClick={()=>show('')}>Đã lưu mã</button><small>{copied}</small></div>}
  </div>
  <p role="status">{error||rows.filter(s=>s.online).length+' / '+rows.length+' máy vừa liên hệ · Quyền do máy chủ cấp'}</p>
  {rows.map(s=><div className="lplay-box" key={s.id}>
   <div className="lplay-row"><b>{s.name}<small>{s.online?'🟢 Đã liên hệ':'⚪ Chưa liên hệ hoặc ngoại tuyến'}</small></b>
   <strong>{s.host?'Lumi + '+s.host:s.testing?'Kiểm tra · Chỉ Lumi':'Chỉ Lumi'}</strong></div>
   <form className="lplay-row" key={s.owner??0} onSubmit={e=>{
    e.preventDefault();void send('assign',{id:s.id,owner:Number(new FormData(e.currentTarget).get('owner'))})
   }}>
    <select aria-label={'Học sinh tại '+s.name} required name="owner" defaultValue={s.owner??''}><option value="">Chọn học sinh</option>
    {people.map(p=><option key={p.id} value={p.id}>{p.name} · {p.room} #{p.id}</option>)}</select>
    <button disabled={busy}>Gán 60 phút</button>
    <button type="button" disabled={busy||!s.owner} onClick={()=>send('lock',{id:s.id})}>Chỉ Lumi</button>
    <button type="button" disabled={busy||!!secret} onClick={()=>confirm('Cấp lại mã cho '+s.name+'? Mã cũ sẽ mất hiệu lực ngay. Hãy kết nối lại Agent và Gateway bằng mã mới.')&&send('rotate',{id:s.id})}>Cấp lại mã</button>
    <button type="button" disabled={busy} onClick={()=>confirm('Thu hồi mã và xóa '+s.name+'?')&&send('remove',{id:s.id})}>Thu hồi mã</button>
   </form>
   {s.owner&&<small>Gán đến {new Date(s.until).toLocaleTimeString('vi')} · Quyền chơi phụ thuộc vào vé Lumi Play và trò chơi đang mở.</small>}
  </div>)}
 </>;
}
