import {Person,PlaySearch,playClock} from './play-person';
import {icon} from './shared';
import {usePlayPage} from './play-pages';
import {Overlay} from './play';
import {useEffect,useRef,useState} from 'react';
import type {PlayApi,Panel} from './play';
import {ClassroomLive} from './classroom-live';
import {Present} from './present';
type Release={latest:string|null;phase:'idle'|'building'|'published'|'failed'};
export type Station={id:string;name:string;automatic:number|null;owner:number|null;until:number;online:boolean;testing:boolean;host:string|null;instance:string|null;exitAllowed:boolean;screen?:'open'|'pause'|'blank';departures?:{total:number;latest:number}|null;agentUpdate?:{running:string;staged:string|null;failed:boolean;autoRestart?:boolean;restartSupported?:boolean;restartUntil?:number;reason?:string}|null};
const restartReasons:Record<string,string>={
 exam:'Đang thi hoặc chờ thu bài',lesson:'Đang mở bài học hoặc bài làm',presentation:'Đang xem trình chiếu',
 cover:'Màn hình đang bị khóa hoặc che',sharing:'Đang chia sẻ màn hình',game:'Đang chơi',cloud:'Đang học trên Production',
 network:'Chờ kết nối lại',sending:'Đang gửi dữ liệu về máy giáo viên',loading:'Đang tải giao diện',
 hidden:'Cửa sổ đang ẩn',fullscreen:'Trang đang ở chế độ toàn màn hình',busy:'Trang đang bận hoặc có thay đổi chưa lưu',
 media:'Đang phát âm thanh hoặc video',form:'Đang nhập thông tin hoặc còn nội dung chưa lưu',focus:'Con trỏ đang ở ô nhập liệu',
 dialog:'Đang mở hộp thoại',activity:'Học sinh vừa thao tác',download:'Đang tải bản mới',verify:'Đang kiểm tra bản cập nhật',
 handoff:'Chờ xác nhận giữ phiên đăng nhập',launch:'Chưa mở được Agent mới',restarting:'Đang khởi động lại',
 ready:'Đã sẵn sàng',idle:'Chờ Agent kiểm tra điều kiện'
};
function updateLabel(row:Station,latest:string|null){
 const info=row.agentUpdate;
 if(!row.instance)return 'Chờ kết nối';
 if(!info)return 'Chưa báo phiên bản';
 if(info.failed)return 'Cập nhật lỗi · Agent sẽ thử lại';
 const reason=info.restartSupported?restartReasons[info.reason??'']||'Đang kiểm tra':'Bản cũ chưa báo lý do';
 if(info.restartUntil)return 'Đã yêu cầu khởi động lại · '+reason;
 if(!latest)return 'Bản '+info.running;
 if(info.running>=latest)return 'Đang chạy bản mới';
 if(info.staged===latest)return info.autoRestart?'Đã tải · '+reason:'Đã tải · cần mở lại Agent';
 return 'Chờ tải xong';
}
const vnTime=(stamp:number)=>new Date(stamp).toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour12:false});
function DepartureHistory({api,station,initialOpen}:{api:PlayApi;station:Station;initialOpen:boolean}){
 const [page,go]=useState(0),[expanded,set]=useState(initialOpen);
 const [history,show]=useState<{total:number;rows:{stamp:number}[]}>();
 const [error,report]=useState('');
 useEffect(()=>{
  if(!expanded)return;
  let live=true;
  report('');
  api<{total:number;rows:{stamp:number}[]}>(path+'/departures?id='+encodeURIComponent(station.id)+'&page='+page)
   .then(data=>{if(live)show(data)}).catch(e=>{if(live)report(e.message)});
  return ()=>{live=false};
 },[expanded,station.id,station.departures?.total,page,api]);
 return <details className="lp-departures" open={expanded} onToggle={e=>set(e.currentTarget.open)}>
  <summary>Rời Lumi hôm nay · {station.departures?.total??0} lần {station.departures&&' · '+vnTime(station.departures.latest)}</summary>
  <small>30 ngày gần nhất · Giờ Việt Nam. Chuyển ứng dụng hoặc thu nhỏ cửa sổ đều có thể được ghi nhận.</small>
  {error?<p role="alert">{error}</p>:history?<><b>Tổng cộng {history.total} lần</b>
   <ol start={page*20+1}>{history.rows.map(({stamp},i)=><li key={i}>{new Date(stamp).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})} · {vnTime(stamp)}</li>)}</ol>
   {(page>0||history.total>20)&&<div><button disabled={!page} onClick={()=>go(page-1)}>Trước</button> {page+1} / {Math.ceil(history.total/20)} <button disabled={history.total<=(page+1)*20} onClick={()=>go(page+1)}>Tiếp</button></div>}</>:<small>Đang tải…</small>}
 </details>;
}
type Pending={id:string;name:string;ip:string;code:string};
const path='/admin/stations';
const stationViews=[
 ['live','monitor','Trực tiếp'],['activity','clock','Hoạt động học sinh'],
 ['devices','layers','Quản lý thiết bị'],['updates','download','Cập nhật Agent']
] as const;
export function Stations({api,initialView}:{api:PlayApi;initialView?:string}){
 const [view,switchView]=useState(stationViews.find(([key])=>key===initialView)?.[0]??'live');
 const [people,setPeople]=useState<Panel['people']>([]);
 const rosterAt=useRef(0);
 const [loaded,ready]=useState(false);
 const [canView,enableView]=useState(false),[target,watch]=useState<Station[]>();
 const [serverTime,clock]=useState(0);
 const [release,setRelease]=useState<Release>();
 const [publishing,setPublishing]=useState(false);
 const known=useRef(new Set<string>());
 const [rows,list]=useState<Station[]>([]),[secret,show]=useState(''),[busy,wait]=useState(false),[error,report]=useState('');
 const code=useRef<HTMLInputElement>(null);
 const [pending,queue]=useState<Pending[]>([]),[search,find]=useState('');
 const [checked,select]=useState<string[]>([]);
 const existing=(p:Pending)=>rows.find(s=>s.name.toLowerCase()===p.name.toLowerCase());
 const fresh=pending.filter(p=>!existing(p));
 const ids=fresh.filter(p=>checked.includes(p.id)).map(p=>p.id);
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
  try{
   const roster=Date.now()-rosterAt.current>=10000;
   const next=await api<{rows:Station[];pending:Pending[];canView?:boolean;time:number;release?:Release;people?:Panel['people']}>(
    path+'?room=1'+(roster?'&roster=1':''));
   if(n!==seq.current)return;
   if(next.people){setPeople(next.people);rosterAt.current=Date.now()}
   list(next.rows);clock(next.time);enableView(!!next.canView);setRelease(next.release);queue(next.pending);
   ready(true);report(roster&&!next.people?'Máy chủ chưa hỗ trợ danh sách học sinh Phòng máy. Hãy khởi động lại máy chủ Lumi.':'');
  }catch(e){if(n===seq.current)report((e as Error).message)}
 }
 useEffect(()=>{void load();const t=setInterval(()=>{if(!document.hidden)void load()},3000);return ()=>{clearInterval(t);seq.current++}},[]);
 async function publish(){
  if(publishing||release?.phase==='building')return;
  setPublishing(true);
  try{setRelease(await api<Release>(path+'/publish','POST',{}))}
  catch(e){report((e as Error).message)}
  finally{setPublishing(false)}
 }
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
 const [codes,manageCodes]=useState(false);
 const [selected,choose]=useState(''),[modal,open]=useState(''),[room,scope]=useState('');
 const group=(s:Station)=>s.name.includes('·')?s.name.split('·')[0].trim():'Chưa phân phòng';
 const owners=new Map(people.map(p=>[p.id,p]));
 const matches=rows.filter(s=>(!room||group(s)===room)&&(s.name+' '+(owners.get(s.owner??0)?.name??'')).toLowerCase().includes(search.trim().toLowerCase()));
 const liveMachines=matches.filter(r=>r.instance);
 const alerts=matches.filter(r=>r.departures&&serverTime-r.departures.latest<60000).sort((a,b)=>b.departures!.latest-a.departures!.latest);
 const {visible,pager,go}=usePlayPage(matches,'máy',JSON.stringify([room,search]),6);
 useEffect(()=>{
  const index=matches.findIndex(r=>r.instance&&!known.current.has(r.instance));
  known.current=new Set(rows.flatMap(r=>r.instance?[r.instance]:[]));
  if(index>=0&&view==='live'&&!modal&&!target&&!busy){choose(matches[index].id);go(Math.floor(index/6))}
 },[rows]);
 const approvals=usePlayPage(pending,'máy','',4);
 const s=visible.find(r=>r.id===selected)??visible[0];
 const restartUntil=s?.agentUpdate?.restartUntil||0;
 function restart(){
  if(!s?.instance||!s.agentUpdate?.restartSupported)return;
  if(!restartUntil&&!confirm('Khởi động lại Lumi Agent trên '+s.name+' khi an toàn? Lệnh có hiệu lực 2 phút. Windows vẫn chạy.'))return;
  void send(restartUntil?'cancelRestart':'restartAgent',{id:s.id,instance:s.instance});
 }
 const person=owners.get(s?.owner??0);
 const status=(r:Station)=>!r.online?'Ngoại tuyến':r.screen==='pause'?'Đã yêu cầu khóa':r.screen==='blank'?'Đã yêu cầu che':r.testing?'Testing':r.host||owners.get(r.owner??0)?.game?'Đang chơi':'Trực tuyến';
 async function control(action:'pause'|'open'|'blank',machines:Station[]){
   if(action!=='open'&&!confirm((action==='blank'?'Che màn hình':'Khóa thao tác')+' trong Lumi trên '+(machines.length===1?machines[0].name:machines.length+' máy')+'? Thời gian thi vẫn chạy.'))return;
  wait(true);
  try{
   for(let i=0;i<machines.length;i+=60){
    const targets=machines.slice(i,i+60).map(({id,instance})=>({id,instance}));
    await api(path+'/instruct','POST',{action,targets});
   }
  }catch(e){alert((e as Error).message)}
  finally{await load();wait(false)}
 }
 const close=()=>{if(!busy&&!secret)open('')};
 const time=serverTime;
 return <section className="lplay lplay-admin station-admin" data-view="4" data-station-view={view}>
  <div className="pg-tabs" role="group" aria-label="Phòng máy">
   {stationViews.map(([key,symbol,label])=><button type="button" key={key} aria-pressed={view===key}
    onClick={()=>switchView(key)}>{icon(symbol)}{label}{key==='devices'&&!!pending.length?' ('+pending.length+')':''}</button>)}
  </div>
  {error?<p role="alert">{error} <button onClick={()=>void load()}>Thử lại</button></p>:!loaded&&<p role="status">Đang tải Phòng máy…</p>}
  <section className="lp-panel lp-tools">
   {view==='live'&&canView&&<button className="lplay-go" disabled={!liveMachines.length} onClick={()=>watch(liveMachines.slice(0,60))}>{icon("monitor")} Xem trực tiếp ({Math.min(60,liveMachines.length)})</button>}
   {view==='updates'&&release&&<button type="button" disabled={publishing||release.phase==='building'} onClick={publish}>
    {publishing||release.phase==='building'?'Đang tạo bản cập nhật…':'Cập nhật Lumi Agent'}</button>}
   <PlaySearch label="Tìm máy hoặc học sinh" value={search} find={find}/>
   <select aria-label="Phòng" value={room} onChange={e=>scope(e.target.value)}><option value="">Tất cả phòng</option>
    {[...new Set(rows.map(group))].map(r=><option key={r}>{r}</option>)}</select>
   {view==='devices'&&<button className="lplay-go" onClick={()=>open('add')}>+ Đăng ký máy</button>}
   {!!pending.length&&<button onClick={()=>open('pending')}>Chờ duyệt ({pending.length})</button>}
   {view==='devices'&&<>
    <button type="button" disabled={busy||!rows.length} onClick={()=>confirm('Chuyển tất cả máy về chế độ chỉ Lumi?')&&send('lockAll')}>Chỉ Lumi cho tất cả máy</button>
    <button type="button" disabled={busy||!rows.some(s=>s.automatic===0)} onClick={()=>confirm('Cho phép mua vé lại trên tất cả máy tự động đã khóa?')&&send('resumeAll')}>Mở lại máy tự động</button>
   </>}
  </section>
  {view==='updates'&&loaded&&!release&&<p role="status">Chức năng cập nhật Lumi Agent chỉ khả dụng trên máy giáo viên có dịch vụ phát hành.</p>}
  {view==='updates'&&release&&<section className="lp-panel lp-tools">
   <strong role="status">{release.phase==='building'?'Đang đóng gói, ký và kiểm tra…':release.phase==='failed'?'Phát hành thất bại. Kiểm tra máy chủ và khóa ký.':release.latest?'Đã phát hành bản '+release.latest:'Lumi Agent · Chưa phát hành bản cập nhật'}</strong>
   <small>Áp dụng cho tất cả máy, kể cả ngoài bộ lọc. Agent hỗ trợ tự khởi động lại sẽ chờ đến khi học sinh rảnh.</small>
   {!!rows.length&&<details>
    <summary>Trạng thái cập nhật · {rows.length} máy</summary>
    {rows.map(r=><p key={r.id}><b>{r.name}</b> · {updateLabel(r,release.latest)}</p>)}
   </details>}
  </section>}
  {view==='updates'&&release&&s&&<section className="lp-panel lp-tools lp-restart">
   <div><strong>{s.name} · Lumi Agent {s.agentUpdate?.running}</strong>
    <div role="status">{updateLabel(s,release.latest)}</div>
    {restartUntil>0?<small>Chờ đến {vnTime(restartUntil)} · Giữ phiên đăng nhập khi khởi động lại</small>:
     s.agentUpdate&&!s.agentUpdate.restartSupported?<small>Cần mở lại Agent sau khi tải bản hỗ trợ điều khiển từ xa.</small>:null}
   </div>
   <button type="button" disabled={busy||!s.instance||!s.agentUpdate?.restartSupported} onClick={restart}>
    {restartUntil?'Hủy yêu cầu':'Khởi động lại Lumi Agent'}
   </button>
  </section>}
  {canView&&<section className="lp-panel lp-tools station-presentation">
   <b>{s?s.name:'Chưa chọn máy'}{s&&!s.instance?' · Chưa kết nối Agent':''}</b>
   <button type="button" className="lplay-go" disabled={busy||!s?.instance} onClick={()=>s?.instance&&control('pause',[s])}>{icon('locked')} Khóa máy</button>
   <button type="button" disabled={busy||!s?.instance} onClick={()=>s?.instance&&control('open',[s])}>Mở khóa</button>
   <b>{liveMachines.length} máy đang kết nối theo bộ lọc</b>
   <Present machines={liveMachines}/>
   <button disabled={busy||!liveMachines.length} onClick={()=>control('blank',liveMachines)}>Blank All · Che tất cả</button>
   <button disabled={busy||!liveMachines.length} onClick={()=>control('open',liveMachines)}>Mở khóa tất cả</button>
   <small role="status">{!matches.length?'Không có máy phù hợp. Kiểm tra bộ lọc và ô tìm kiếm.':!liveMachines.length?'Mở Lumi Agent trên máy học sinh và kiểm tra kết nối LAN.':!s?.instance?'Chọn một máy đang kết nối để khóa Lumi.':'Chỉ khóa trong Lumi. Tự mở sau 60 phút hoặc khi mất kết nối 15 giây.'}</small>
  </section>}
  {!!alerts.length&&<section role="alert" className="lp-away"><b>Rời Lumi trong phút vừa qua</b>
   {alerts.map(r=><button key={r.id} onClick={()=>{choose(r.id);go(Math.floor(matches.indexOf(r)/6))}}>{r.name} · {vnTime(r.departures!.latest)} · {r.departures!.total} lần hôm nay</button>)}
  </section>}
  <div className="lp-stations">
   <section className="lp-panel"><h2>{icon('monitor')} {room||'Phòng máy'} · {matches.length} máy</h2>
    {loaded&&!matches.length&&<p>Không có máy phù hợp.</p>}
    <div className="lp-grid">{visible.map(r=><button key={r.id} aria-pressed={r.id===s?.id} onClick={()=>choose(r.id)}>
     <span aria-hidden="true" className="lp-pc" data-status={status(r)}>
      <i>{!r.online?'⏻':status(r)==='Đang chơi'?<img src="/assets/play-pad.webp" alt=""/>:null}</i>
     </span>
     <b title={r.name}>{room?r.name.split('·').at(-1)?.trim():r.name}<small data-status={status(r)}>● {status(r)}</small>
      {view==='updates'&&<small>{r.agentUpdate?.running?'Phiên bản '+r.agentUpdate.running:'Chưa báo phiên bản'}</small>}
      {view==='activity'&&<small>{owners.get(r.owner??0)?.name||'Chưa có học sinh'}</small>}
      {r.departures&&<small className="lp-away-count">Rời {r.departures.total} lần · {vnTime(r.departures.latest)}</small>}</b>
    </button>)}</div>{pager}
   </section>
   <aside className="lp-panel">{s?<><h2>{icon('monitor')}<span title={s.name}>{s.name}</span><small data-status={status(s)}>● {status(s)}</small></h2>
    {person?<div className="lp-assigned"><Person id={person.id} name={person.name}/> · {person.room}</div>:<p>Chưa có học sinh</p>}
    <div className="lp-session">
     {person?.game?<><img src="/assets/play-pad.webp" alt=""/> {person.game} · Còn {playClock(person.expires-time)}<progress value={Math.max(0,person.expires-time)} max={Math.max(1,person.expires-person.started)}/></>:s.host?'Lumi + '+s.host:s.testing?'Testing · Chỉ Lumi':'Chưa có phiên chơi'}
     <small>{s.automatic===1?'Tự động':s.automatic===0?'Đã khóa':'Thủ công'}{s.owner?' · Gán đến '+new Date(s.until).toLocaleTimeString('vi'):''}</small>
    </div>
    {canView&&<DepartureHistory key={s.id+view} api={api} station={s} initialOpen={view==='activity'}/>}
    <div className="lp-lock">Chỉ Lumi
     <button role="switch" aria-label="Chỉ Lumi" aria-checked={s.automatic===0||(s.automatic===null&&!s.owner)} disabled={busy}
      onClick={()=>{
       const lock=s.automatic===1||(s.automatic===null&&!!s.owner);
       if(confirm(lock?'Khóa máy và bỏ gán học sinh trên '+s.name+'?':'Bật chế độ tự động trên '+s.name+'?'))void send(lock?'lock':'auto',{id:s.id});
      }}/>
    </div>
    {s.instance&&<div className="lp-manage">
     {canView&&<button type="button" disabled={busy} onClick={()=>watch([s])}>{icon('monitor')} Xem màn hình</button>}
     <button type="button" className="lplay-go" disabled={busy} onClick={()=>{
      if(s.exitAllowed)void send('denyExit',{id:s.id});
      else if(confirm('Cho phép thoát Lumi Agent trên '+s.name+' đến khi đóng ứng dụng hoặc thu hồi quyền?'))void send('allowExit',{id:s.id,instance:s.instance});
     }}>{s.exitAllowed?'Thu hồi quyền thoát':'Cho phép thoát'}</button>
    </div>}
    <div className="lp-manage">
     <button onClick={()=>{manageCodes(false);open(s.id)}}>{icon('user')} Gán thủ công</button>
     <button onClick={()=>{manageCodes(true);open(s.id)}}>{icon('locked')} Quản lý mã</button>
    </div></>:<p>Chưa có máy phù hợp.</p>}</aside>
  </div>
  {target&&<ClassroomLive targets={target} rows={rows} reload={load} api={api} close={()=>watch(undefined)}/>}
  {modal&&<Overlay close={close}><div className="ps-popup">
   {secret?<div role="status"><b>Mã máy chỉ hiển thị một lần</b><small>Nhập riêng trong Lumi Agent. Không gửi cho học sinh.</small>
    <input ref={code} aria-label="Mã máy" readOnly value={secret} onFocus={e=>e.target.select()}/>
    <button type="button" className="lplay-go" onClick={copyCode}>Sao chép 64 ký tự</button>
    <button onClick={()=>{show('');open('')}}>Đã lưu mã</button><small>{copied}</small></div>:modal==='pending'?<>
    <h3>Chờ duyệt · {pending.length}</h3>
    <small>Đối chiếu tên máy, IP và mã hiển thị tại máy học sinh trước khi duyệt lần đầu.</small>
    <div className="lplay-row">
     <button type="button" disabled={busy||!fresh.length} onClick={()=>select(fresh.slice(0,60).map(p=>p.id))}>{fresh.length>60?'Chọn 60 máy mới đầu':'Chọn tất cả máy mới'}</button>
     <button type="button" disabled={busy||!ids.length} onClick={()=>select([])}>Bỏ chọn</button>
     <button type="button" className="lplay-go" disabled={busy||!ids.length} onClick={async()=>{
      if(confirm('Đã đối chiếu tên, IP và mã trên '+ids.length+' máy đã chọn?')&&await send('approveMany',{ids}))select([]);
     }}>Duyệt {ids.length} máy</button>
    </div>
    {approvals.visible.map(p=>{
     const old=existing(p);
     return <div key={p.id} className="lplay-row lplay-box"><label>{!old&&<input type="checkbox" style={{width:'auto'}} checked={ids.includes(p.id)} disabled={busy||ids.length>=60&&!ids.includes(p.id)} onChange={e=>select(e.target.checked?[...ids,p.id]:ids.filter(i=>i!==p.id))}/>} <b>{p.name} · {p.ip}</b></label>
      {old?<button className="lplay-go" disabled={busy||old.online} onClick={()=>{
       const code=prompt('Ghép lại '+p.name+' tại '+p.ip+' sẽ vô hiệu hóa đăng ký cũ và giữ lịch sử. Nhập mã 8 ký tự trên máy học sinh để xác nhận.');
       if(code!==null)void send('rebind',{id:old.id,pendingId:p.id,code:code.trim().toUpperCase()});
      }}>{old.online?'Máy cũ đang online':'Ghép lại máy'}</button>:<><code>{p.code}</code>
      <button className="lplay-go" disabled={busy} onClick={()=>send('approve',{id:p.id})}>Duyệt máy</button></>}</div>;
    })}{approvals.pager}</>:modal==='add'?<>
   <h3>Đăng ký máy</h3>
   <small>Đặt tên theo mẫu Phòng A · Máy 01 để nhóm máy theo phòng. Máy tự động nhận học sinh khi mua vé trong ứng dụng.</small>
   <form className="lplay-row" onSubmit={async e=>{
    e.preventDefault();const form=e.currentTarget;
    if(await send('add',{name:new FormData(form).get('name')}))form.reset()
   }}>
    <input name="name" aria-label="Tên máy" placeholder="VD. Phòng A · Máy 01" required maxLength={48}/>
    <button className="lplay-go" disabled={busy||!!secret}>Đăng ký máy</button>
   </form></>:s&&s.id===modal?<><h3>{s.name}</h3><form className="lplay-row" key={s.owner??0} onSubmit={e=>{
    e.preventDefault();void send('assign',{id:s.id,owner:Number(new FormData(e.currentTarget).get('owner'))}).then(ok=>{if(ok)open('')})
   }}>
    {!codes?<><select aria-label={'Học sinh tại '+s.name} required name="owner" defaultValue={s.owner??''}><option value="">Chọn học sinh</option>
    {people.map(p=><option key={p.id} value={p.id}>{p.name} · {p.room} #{p.id}</option>)}</select>
    <button disabled={busy}>Gán 60 phút</button>
    {s.automatic!==1&&<button type="button" disabled={busy} onClick={()=>send('auto',{id:s.id}).then(ok=>{if(ok)close()})}>Bật tự động</button>}</>:<>
    <button type="button" disabled={busy||!!secret} onClick={()=>confirm('Cấp lại mã cho '+s.name+'? Mã cũ sẽ mất hiệu lực ngay. Hãy kết nối lại Agent và Gateway bằng mã mới.')&&send('rotate',{id:s.id})}>Cấp lại mã</button>
    <button type="button" disabled={busy} onClick={()=>confirm('Thu hồi mã và xóa '+s.name+'?')&&send('remove',{id:s.id})}>Thu hồi mã</button></>}
   </form></>:<p>Máy không còn trong danh sách.</p>}
   {!secret&&<button disabled={busy} onClick={close}>Đóng</button>}
  </div></Overlay>}
 </section>
}
