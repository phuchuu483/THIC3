import {useEffect,useState} from 'react';
import type {RewardApi} from './user-rewards';
type Room={now:number;rows:{name:string;stamp:number|null}[]};
type Archive={name:string;source:'local'|'drive'};
const endpoint='/admin/storage/wallets';
export function RecoveryPanel({api}:{api:RewardApi}){
 const [room,setRoom]=useState<Room>();
 const [offline,filter]=useState(false);
 const [error,fail]=useState(false);
 const [files,list]=useState<Archive[]>([]);
 const [index,select]=useState(0);
 const [busy,wait]=useState(false);
 const [message,report]=useState('');
 useEffect(()=>{
  let stop=false,pending=false;
  async function update(){
   if(document.hidden||pending)return;
   pending=true;
   try{
    const next=await api<Room>('/admin/storage/stations');
    if(!stop){setRoom(next);fail(false)}
   }catch{if(!stop)fail(true)}
   finally{pending=false}
  }
  void update();
  const timer=setInterval(update,5000);
  document.addEventListener('visibilitychange',update);
  return ()=>{stop=true;clearInterval(timer);document.removeEventListener('visibilitychange',update)};
 },[api]);
 async function request(action:string){
  if(action==='restore'&&!confirm('Tạo một bản SQLite đã giải mã trong thư mục riêng trên laptop? Dữ liệu đang chạy sẽ được giữ nguyên.'))return;
  wait(true);report('Đang xử lý…');
  try{
   if(action==='archives'){
    const rows=await api<Archive[]>(endpoint,'POST',{action});
    list(rows);select(0);report(rows.length?'':'Không tìm thấy bản sao trên laptop hoặc ổ Drive đang kết nối.');
   }else{
    const result=await api<{target?:string}>(endpoint,'POST',{action,...files[index]});
    report(result.target?'Đã khôi phục ra tệp riêng tại '+result.target:'Đã xác minh mã hóa và tính toàn vẹn của cơ sở dữ liệu.');
   }
  }catch(e){report((e as Error).message)}
  finally{wait(false)}
 }
 const connected=(stamp:number|null)=>!!stamp&&!!room&&stamp>room.now-20000;
 const total=room?.rows.length||0,on=room?.rows.filter(s=>connected(s.stamp)).length||0;
 return <section className="wallet-manager">
  <div className="wm-line"><strong>Phòng máy</strong>
   {error?<span role="alert">Mất kết nối với máy chủ. Trạng thái chưa cập nhật.</span>:room&&<span>{on}/{total} đang kết nối · {total-on} ngoại tuyến</span>}
   <label><input type="checkbox" checked={offline} onChange={e=>filter(e.target.checked)}/> Chỉ xem ngoại tuyến</label>
  </div>
  <small>Cập nhật mỗi 5 giây · Máy không liên hệ trong 20 giây được tính là ngoại tuyến.</small>
  {room&&!error&&<div className="lumi-room-grid">
   {!total?'Chưa có máy đã duyệt.':offline&&total===on?'Tất cả máy đang kết nối.':
    room.rows.filter(s=>!offline||!connected(s.stamp)).map(s=><div key={s.name} className={connected(s.stamp)?'online':''}>
     <b>{s.name}</b><small>{connected(s.stamp)?'● Trực tuyến':s.stamp?'○ Ngoại tuyến':'Chưa liên hệ'}</small>
     {s.stamp&&<small>{new Date(s.stamp).toLocaleString('vi-VN')}</small>}
    </div>)}
  </div>}
  <div className="wm-line"><strong>Khôi phục dữ liệu</strong>
   <button type="button" disabled={busy} onClick={()=>request('archives')}>Tìm bản sao</button>
  </div>
  <small>Chỉ tạo tệp mới trên laptop. Bản khôi phục chứa dữ liệu riêng tư và chưa được mã hóa lại.</small>
  {!!files.length&&<div className="wm-line">
   <select aria-label="Chọn bản sao" disabled={busy} value={index} onChange={e=>{select(Number(e.target.value));report('')}}>
    {files.map((f,i)=><option key={f.source+f.name} value={i}>{f.source==='local'?'Trước khi ghép':'Drive'} · {new Date(f.name.slice(0,11)+f.name.slice(11,19).replaceAll('-',':')+'Z').toLocaleString('vi-VN')} · {f.name.slice(25,31)}</option>)}
   </select>
   <button type="button" disabled={busy} onClick={()=>request('verify')}>Kiểm tra bản sao</button>
   <button type="button" disabled={busy} onClick={()=>request('restore')}>Khôi phục ra tệp mới</button>
  </div>}
  <p role="status">{message}</p>
 </section>;
}
