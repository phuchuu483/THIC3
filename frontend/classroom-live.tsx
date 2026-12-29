import {useEffect,useState} from 'react';
import {icon} from './shared';
import {Overlay,type PlayApi} from './play';
import type {Station} from './stations';

type Preview={key:string;state:'waiting'|'sharing'|'paused'|'stopped';image:string|null;sequence:number};
const path='/admin/stations';
function Stream({id,instance,name,api}:{id:string;instance:string;name:string;api:PlayApi}){
 const [frame,setFrame]=useState<Preview>(),[message,show]=useState('');
 useEffect(()=>{
  let done=false,key='',timer=0,sequence=0;
  const send=(action:string)=>api<Preview>(path+'/view','POST',{action,id,instance,key,sequence});
  const stop=()=>{if(key)void send('stop').catch(()=>{})};
  async function read(){
   try{
    const next=await send(key?'read':'request');
    key=next.key;
    if(done){stop();return}
    sequence=next.sequence;
    setFrame(previous=>next.sequence&&previous?.sequence===next.sequence?previous:next);
    if(next.state!=='stopped')timer=window.setTimeout(read,next.state==='sharing'?350:1000);
   }catch(e){if(!done){setFrame(undefined);show((e as Error).message)}}
  }
  void read();
  return ()=>{done=true;clearTimeout(timer);stop()};
 },[id,instance,api]);
 if(frame?.image)return <><img alt={'Cửa sổ Lumi trên '+name} src={'data:image/jpeg;base64,'+frame.image}/><span className="lv-onair">● Trực tiếp</span></>;
 return <span role="status">{message||(frame?.state==='stopped'?'Đã từ chối hoặc dừng chia sẻ.':frame?.state==='paused'?'Tạm dừng hiển thị ngoài trang học.':
  frame?.state==='sharing'?'Đang chờ hình ảnh mới…':'Đang chờ học sinh đồng ý chia sẻ…')}</span>;
}

export function ClassroomLive({api,targets,rows,close,reload}:{api:PlayApi;targets:Station[];rows:Station[];close:()=>void;reload:()=>Promise<void>}){
 const [zoom,focus]=useState(''),[selected,select]=useState<string[]>([]),[notice,edit]=useState(''),[feedback,report]=useState(''),[busy,wait]=useState(false);
 const [page,go]=useState(0);
 const pages=Math.ceil(targets.length/6);
 const visible=targets.slice(page*6,page*6+6);
 const online=targets.flatMap(t=>rows.filter(r=>r.id===t.id&&r.instance&&r.instance===t.instance));
 const chosen=online.filter(r=>selected.includes(r.id));
 useEffect(()=>{
  const hide=()=>{if(document.hidden)close()};
  document.addEventListener('visibilitychange',hide);
  return ()=>document.removeEventListener('visibilitychange',hide);
 },[close]);
 async function command(action:'return'|'notice'|'allowExit'|'denyExit'|'pause'|'open'|'blank',group:Station[]){
  if(!group.length||busy)return;
  const recipients=group.length===1?group[0].name:group.length+' máy';
  if(action!=='notice'&&!confirm(({pause:'Khóa Lumi (giờ thi vẫn chạy)',open:'Mở khóa Lumi',blank:'Che màn hình Lumi (giờ thi vẫn chạy)',return:'Đưa về Lumi và đóng khung game',allowExit:'Cho phép thoát Agent',denyExit:'Thu hồi quyền thoát Agent'}[action])+' • '+recipients+'?'))return;
  wait(true);report('');
  try{
   const machines=group.map(({id,instance})=>({id,instance}));
   if(action!=='allowExit'&&action!=='denyExit'){
    await api(path+'/instruct','POST',{action,targets:machines,text:notice});
    if(action==='notice')edit('');
    else await reload();
   }else{
    await api(path+'/access','POST',{action,targets:machines});
    await reload();
   }
   report('Đã gửi yêu cầu tới '+recipients+'.');
  }catch(e){report((e as Error).message)}
  finally{wait(false)}
 }
 return <Overlay full close={close}><div className="lp-live">
  <header><div><h2>{icon('monitor')} Phòng máy trực tiếp</h2><small>{online.length}/{targets.length} máy kết nối · Chỉ xem Lumi khi học sinh đồng ý</small></div>
   {zoom&&<button onClick={()=>focus('')}>← Lưới máy</button>}
   <button className="lplay-go" onClick={close}>Dừng xem</button>
  </header>
  <div className="lv-tools">
   <button onClick={()=>select(chosen.length===online.length?[]:online.map(r=>r.id))}>{chosen.length===online.length?'Bỏ chọn':'Chọn tất cả'} ({online.length})</button>
   <strong>{chosen.length} máy đã chọn</strong>
   <input maxLength={240} aria-label="Thông báo cho học sinh" placeholder="Nhập thông báo cho học sinh" value={notice} onChange={e=>edit(e.target.value)}/>
   <button className="lplay-go" disabled={busy||!chosen.length||!notice.trim()} onClick={()=>command('notice',chosen)}>Gửi thông báo</button>
   <button disabled={busy||!chosen.length} onClick={()=>command('return',chosen)}>Về Lumi</button>
   <button disabled={busy||!chosen.length} onClick={()=>command('pause',chosen)}>Khóa Lumi</button>
   <button disabled={busy||!chosen.length} onClick={()=>command('open',chosen)}>Mở khóa</button>
   <button disabled={busy||!online.length} onClick={()=>command('blank',online)}>Blank All ({online.length})</button>
   <button disabled={busy||!online.length} onClick={()=>command('open',online)}>Mở khóa tất cả</button>
   <button disabled={busy||!chosen.length} onClick={()=>command('allowExit',chosen)}>Cho phép thoát</button>
   <button disabled={busy||!chosen.length} onClick={()=>command('denyExit',chosen)}>Thu hồi quyền thoát</button>
  </div>
  <div className="lv-info"><span role="status">{feedback||'Chọn máy để quản lý. Nhấn vào hình để phóng to.'}</span>
  {pages>1&&!zoom&&<div><button disabled={!page} onClick={()=>go(page-1)}>← Trước</button> {page+1} / {pages} <button disabled={page+1===pages} onClick={()=>go(page+1)}>Tiếp →</button></div>}</div>
  <section className="lv-cameras" data-single={!!zoom||visible.length===1}>
   {visible.map(t=>{
    const r=online.find(x=>x.id===t.id);
    return <article key={t.id} hidden={!!zoom&&zoom!==t.id}>
     <div><label><input type="checkbox" disabled={!r} checked={!!r&&selected.includes(t.id)} onChange={e=>select(e.target.checked?[...selected,t.id]:selected.filter(id=>id!==t.id))}/>{t.name}</label>
     <small>{!r?'Máy đã ngắt kết nối':r.departures?'Rời '+r.departures.total+' lần · '+new Date(r.departures.latest).toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):r.exitAllowed?'Được thoát':r.host?'Đang chơi':'Trong Agent'}</small></div>
     <button className="lv-picture" aria-label={(zoom?'Thu nhỏ ':'Phóng to ')+t.name} disabled={visible.length===1} onClick={()=>focus(zoom?'':t.id)}>
      {r?.instance?<Stream id={r.id} instance={r.instance} name={r.name} api={api}/>:<span>Phiên kết nối đã kết thúc.</span>}
     </button>
    </article>
   })}
  </section>
 </div></Overlay>;
}
