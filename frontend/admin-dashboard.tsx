import {MediaPicker} from './media-picker';
import {WalletManager} from './admin-wallets';
import {Reconciliation} from './admin-reconciliation';
import {RecoveryPanel} from './admin-recovery';
import {currentBuild} from './updates';
import {softIcon} from './admin-icons';
import {useContext,useEffect, useState} from 'react';
import {PinQueue} from './account-lookup';
import {usePendingNotes} from './training-notes';
import type {Station} from './stations';
import {fmtPercent, fullName, state} from './shared';
import type {AdminData, Mode, Thread} from './types';
import type {RewardApi} from './user-rewards';

type Overview = {
  today:number;
  daily:{day:number;total:number}[];
  recent:{id:number;first:string;last:string;username:string;course:string;room:string|null;lesson:number|null;mode:Mode;answered:number;size:number;percent:number|null;ended:number}[];
};
const zone = 'Asia/Ho_Chi_Minh';
const time = new Intl.DateTimeFormat('vi-VN',{timeZone:zone,hour:'2-digit',minute:'2-digit'});
const date = new Intl.DateTimeFormat('en-GB',{timeZone:zone,day:'2-digit',month:'2-digit'});
const fullDate = new Intl.DateTimeFormat('vi-VN',{timeZone:zone});
const activityEvents = ['submissions-refresh'];
const messageEvents = ['dashboard-chat-refresh','chat-unread-refresh'];

function usePanel<T>(api:RewardApi,path:string,events:string[],interval=0) {
  const [value,setValue]=useState<T>();
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    if(!path)return;
    let version=0;
    let timer:number;
    async function load(){
      const request=++version;
      try {
        const result=await api<T>(path);
        if(request===version){setValue(result);setFailed(false);}
      } catch {if(request===version)setFailed(true);}
    }
    function schedule(){
      clearTimeout(timer);
      if(!document.hidden)timer=window.setTimeout(load,200);
    }
    const triggers=[...events,'focus'];
    triggers.forEach(name=>window.addEventListener(name,schedule));
    document.addEventListener('visibilitychange',schedule);
    void load();
    const poll=interval?window.setInterval(schedule,interval):undefined;
    return ()=>{
      clearInterval(poll);
      version++;
      clearTimeout(timer);
      triggers.forEach(name=>window.removeEventListener(name,schedule));
      document.removeEventListener('visibilitychange',schedule);
    };
  },[api,path,events,interval]);
  return {value,placeholder:failed
    ? <button className="dash-empty" onClick={()=>window.dispatchEvent(new Event(events[0]))}>Không tải được dữ liệu · Thử lại</button>
    : <p className="dash-empty">Đang tải…</p>,failed};
}

function Activity({data,days}:{data:Overview;days:number}){
  const totals=new Map(data.daily.map(d=>[d.day,d.total]));
  const points=Array.from({length:days},(_,i)=>{
    const day=data.today-days+1+i;
    return {label:date.format(day*86400000),n:totals.get(day)??0,x:i*100/(days-1)};
  });
  const step=Math.max(1,Math.ceil(Math.max(...points.map(p=>p.n))/4));
  const y=(n:number)=>100-25*n/step;
  const line=points.reduce((path,p,i)=>{
    if(!i)return 'M0 '+y(p.n);
    const prev=points[i-1],mid=(prev.x+p.x)/2;
    return path+` C${mid} ${y(prev.n)} ${mid} ${y(p.n)} ${p.x} ${y(p.n)}`;
  },'');
  return <div className="dash-plot" role="img" aria-label={points.map(p=>p.label+': '+p.n+' bài nộp').join(', ')}>
    {[0,1,2,3,4].map(i=><span className="dash-gridline" key={i} style={{bottom:i*25+'%'}}><span>{i*step}</span></span>)}
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="dash-area" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#786bff" stopOpacity=".68"/><stop offset="1" stopColor="#786bff" stopOpacity=".07"/>
      </linearGradient></defs>
      <path d={line+" L100 100 L0 100 Z"} fill="url(#dash-area)" stroke="none"/>
      <path d={line} fill="none" stroke="#5845ee" strokeWidth="2.5" vectorEffect="non-scaling-stroke"/>
    </svg>
    {points.map((p,i)=><div className="dash-day" key={i} style={{left:p.x+'%',width:100/days+'%'}} title={p.label+' · '+p.n+' bài nộp'}>
      <i style={{bottom:25*p.n/step+'%'}}>{days===7&&<em>{p.n}</em>}</i>
      {(i===days-1 || (i%Math.ceil(days/7)===0 && i<days-Math.ceil(days/7))) && <span>{p.label}</span>}
    </div>)}
  </div>;
}

const shortcuts=[
  ['courses','book','Thêm môn học'],['questions','question','Thêm câu hỏi'],
  ['users','addUser','Tạo tài khoản'],['submissions','search','Xem bài làm']
] as const;

const machineEvents=['dashboard-machines-refresh'];
const studentEvents=['dashboard-students-refresh','submissions-refresh'];
function GradeSummary({api,data}:{api:RewardApi;data:AdminData}){
 const levels=data.courses.filter(c=>/IC3.*Spark.*Level\s*[123]\b/i.test(c.name)).sort((a,b)=>a.name.localeCompare(b.name));
 const [selected,select]=useState(0),[room,filter]=useState('*');
 const course=levels.find(c=>c.id===selected)?.id??levels[0]?.id;
 type Row={room:string|null;effective:string;average:number|null};
 const [people,set]=useState<Row[]>(),[error,fail]=useState(false),[revision,reload]=useState(0);
 useEffect(()=>{
  if(!course)return;
  let live=true;
  fail(false);
  api<{people:Row[]}>('/admin/testing-grades','POST',{course,action:'list'}).then(result=>{
   if(live)set(result.people);
  }).catch(()=>{if(live)fail(true)});
  return ()=>{live=false};
 },[api,course,revision]);
 useEffect(()=>{
  const refresh=()=>reload(n=>n+1);
  window.addEventListener('submissions-refresh',refresh);
  return ()=>window.removeEventListener('submissions-refresh',refresh);
 },[]);
 if(!course)return null;
 const rooms=[...new Set(people?.map(r=>r.room||''))].sort((a,b)=>a.localeCompare(b,'vi',{numeric:true}));
 const shown=people?.filter(r=>room==='*'||(r.room||'')===room);
 return <section className="dash-panel dash-grades">
  <div className="dash-head"><h2>{softIcon('medal')}Xếp loại Testing</h2>
   <button data-action="admin-tab" data-tab="grades" data-course={course} data-room={room}>Bảng điểm ›</button>
  </div>
  <div className="dash-grade-tools">
   <select aria-label="Môn Testing" value={course} onChange={e=>{select(+e.target.value);filter('*');set(undefined)}}>
    {levels.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
   </select>
   <select aria-label="Lớp" value={room} onChange={e=>filter(e.target.value)}>
    <option value="*">Tất cả lớp</option>
    {rooms.map(r=><option key={r} value={r}>{r?'Lớp '+r:'Chưa xếp lớp'}</option>)}
   </select>
  </div>
  {error?<button onClick={()=>reload(n=>n+1)}>Không tải được xếp loại · Thử lại</button>:!shown?<small>Đang tải…</small>:<>
   <small>{shown.length} học sinh · {shown.filter(r=>r.average===null).length} chưa có điểm</small>
   {['S','A','B','C','D'].map(g=>{
    const count=shown.filter(r=>r.effective===g).length;
    return <div key={g} className="dash-band"><b className="tg-mark" data-grade={g}>{g}</b>
     <progress aria-label={'Loại '+g} value={count} max={shown.length||1}/><strong>{count}</strong></div>
   })}
  </>}
 </section>;
}

type StorageRow={finished:string;database:string;media:string;telegram:string;copied?:number;used?:number;limit?:number;postgres?:string;pgTables?:number;pgBytes?:number};
function StorageHistory({api}:{api:RewardApi}){
 const [opened,setOpened]=useState(false);
 const [sync,setSync]=useState<{waiting:number;pending:number;conflicts:number;lastSent:number|null;wallets:number;walletErrors:number}>();
 const [rows,setRows]=useState<StorageRow[]>([]);
 const [message,setMessage]=useState('');
 async function load(){
  setMessage('Đang đọc nhật ký…');
  try{
   const [result,counts]=await Promise.all([api<StorageRow[]>('/admin/storage/history'),api<NonNullable<typeof sync>>('/admin/storage/sync')]);
   setSync(counts);
   setRows(result);setMessage(result.length?'':'Chưa có lượt chạy hằng ngày.');
  }catch{setMessage('Chưa đọc được nhật ký trên máy giáo viên.')}
 }
 const labels:Record<string,string>={verified:'Đã kiểm tra',sent:'Đã gửi',failed:'Có lỗi',off:'Đang tắt'};
 return <details className="dash-panel" style={{gridColumn:'1 / -1'}} onToggle={e=>{setOpened(e.currentTarget.open);if(e.currentTarget.open)void load()}}>
  <summary style={{cursor:'pointer',fontWeight:700}}>Đồng bộ bài làm và sao lưu</summary>
  {sync&&<article style={{paddingBlock:12}}>
   <strong>Hàng đợi tại trường</strong>
   <div>Ví đã ghép · {sync.wallets}　 Ví cần kiểm tra · {sync.walletErrors}</div>
   <div>Chờ gửi · {sync.waiting}　 Chờ đối chiếu · {sync.pending}　 Cần kiểm tra · {sync.conflicts}</div>
   <small>{sync.lastSent?'Host nhận bài gần nhất lúc '+new Date(sync.lastSent).toLocaleString('vi-VN'):'Chưa có xác nhận nhận bài từ host.'}</small>
  </article>}
  {opened&&sync&&<RecoveryPanel api={api}/>}
  {sync&&<WalletManager api={api} refresh={load}/>}
  <strong>Sao lưu · 7 lượt gần nhất</strong>
  <p>Trạng thái tệp trên laptop. Kiểm tra riêng tiến trình tải lên trong Google Drive.</p>
  <button type="button" onClick={load}>Làm mới</button>
  <p role="status">{message}</p>
  {rows.map(r=><article key={r.finished} style={{paddingBlock:12,borderTop:'1px solid #aac3da'}}>
   <strong>{new Date(r.finished).toLocaleString('vi-VN')}</strong>
   <div>Tài nguyên · {labels[r.media]} {r.copied!=null&&'('+r.copied+' tệp mới)'}</div>
   <div>SQLite · {labels[r.database]} · Telegram · {labels[r.telegram]}</div>
   {r.postgres&&<div>Neon thử nghiệm · {r.postgres==='verified'
    ?<>Đã khôi phục thử · {r.pgBytes?.toLocaleString('vi-VN')} byte · {r.pgTables===0?'Chưa có bảng ứng dụng':r.pgTables+' bảng'}</>
    :labels[r.postgres]}</div>}
   {r.limit&&r.used&&<label>Kho sao lưu · {(r.used/1e6).toFixed(1)} / {r.limit/1e6} MB <progress value={r.used} max={r.limit}/></label>}
  </article>)}
 </details>;
}
export function AdminDashboard({data,api}:{data:AdminData;api:RewardApi}){
  const [review,setReview]=useState(false);
  const [days,setDays]=useState(7);
  const activity=usePanel<Overview>(api,'/admin/dashboard',activityEvents);
  const inbox=usePanel<Thread[]>(api,'/admin/chats',messageEvents);
  const chats=inbox.value?.filter(t=>t.sent!=null).slice(0,3);
  const overview=activity.value;
  const teacher=['127.0.0.1','localhost'].includes(location.hostname);
  const pins=useContext(PinQueue);
  const notes=usePendingNotes(api);
  const machines=usePanel<{rows:Station[];release?:{latest:string|null}}>(api,teacher?'/admin/stations?room=1':'',machineEvents,20000);
  const live=usePanel<{id:number;online:number;attempt:number|null}[]>(api,'/admin/online-students',studentEvents,30000);
  const connected=machines.failed?undefined:machines.value?.rows.filter(m=>m.online);
  const latest=machines.value?.release?.latest;
  const updates=connected?.filter(m=>m.agentUpdate&&(m.agentUpdate.failed||latest&&m.agentUpdate.running<latest)).length;
  const online=live.failed?undefined:live.value?.filter(r=>r.online);
  const todo=(notes??0)+(pins?.count??0)+(updates??0);
  const stats=[
    ['users','group','Học sinh',data.users.filter(u=>u.role==='user').length],
    ['online','signal','Trực tuyến',online?new Set(online.map(r=>r.id)).size:'—'],
    ...(teacher?[['stations','house','Máy kết nối',connected?.length??'—'] as const]:[]),
    ['submissions','clipboard','Đang làm bài',online?new Set(online.filter(r=>r.attempt!=null).map(r=>r.id)).size:'—'],
    ['todo','bell','Cần xử lý',notes==null||pins?.failed||teacher&&!connected?'—':todo]
  ] as const;
  if(teacher&&review)return <Reconciliation api={api} back={()=>setReview(false)}/>;
  return <section className="dashboard" aria-label="Trang chủ quản trị">
    <div className="dash-stats">{stats.map(([tab,symbol,label,count])=>
      <button key={tab} data-action={tab==='todo'?undefined:'admin-tab'} data-tab={tab}
        onClick={tab==='todo'?()=>document.getElementById('dash-todo')?.focus():undefined}>
        {softIcon(symbol)}
        <span>{label}<strong>{count}</strong></span>
      </button>)}</div>
    <div className="dash-quick">
      {state.user?.examRooms&&<button data-action="admin-tab" data-tab="rooms" data-target="create">{softIcon('calendar')}Tạo ca thi</button>}
      {teacher&&<button data-action="admin-tab" data-tab="stations">{softIcon('eye')}Phòng máy &amp; trình chiếu</button>}
      <button data-action="compose-group-notice">{softIcon('bell')}Gửi thông báo</button>
      <button data-action="admin-tab" data-tab="courses">{softIcon('book')}{data.courses.length} môn học</button>
      <button data-action="admin-tab" data-tab="questions">{softIcon('question')}{data.questionCount??data.questions.length} câu hỏi</button>
    </div>
    <section className="dash-panel">
      <div className="dash-head"><h2>{softIcon('chart')}Hoạt động học tập</h2>
        <select aria-label="Khoảng thời gian" value={days} onChange={e=>setDays(Number(e.target.value))}>
          {[7,14,30].map(n=><option key={n} value={n}>{n} ngày qua</option>)}
        </select>
      </div>
      {overview && !activity.failed ? <>
        <small>Số bài đã nộp · {overview.daily.reduce((sum,d)=>sum+(d.day>overview.today-days?d.total:0),0)} bài</small>
        <Activity data={overview} days={days}/>
      </> : activity.placeholder}
    </section>
    <section className="dash-panel" id="dash-todo" tabIndex={-1}>
      <div className="dash-head"><h2>{softIcon('bell')}Cần xử lý</h2></div>
      {pins&&<button disabled={!pins.count} onClick={()=>pins.open()}>Yêu cầu cấp PIN <b>{pins.count}</b></button>}
      <button data-action="chat" data-target="notes">Ghi chú chờ trả lời <b>{notes??'—'}</b></button>
      {teacher&&<button data-action="admin-tab" data-tab="stations" data-target="updates">Máy cần cập nhật Agent <b>{updates??'—'}</b></button>}
      {machines.failed&&machines.placeholder}
      {live.failed&&live.placeholder}
    </section>
    <section className="dash-panel">
      <div className="dash-head"><h2>{softIcon('clipboard')}Bài làm gần đây</h2>
        <button data-action="admin-tab" data-tab="submissions">Xem tất cả ›</button>
      </div>
      {!overview||activity.failed ? activity.placeholder : !overview.recent.length ? <p className="dash-empty">Chưa có bài nào được nộp.</p> :
        <div className="dash-list" role="table" aria-label="Bài làm gần đây">
          <div className="dash-row" role="row">
            {['Người nộp','Lớp','Môn học','Bài','Chế độ','Tiến độ','Điểm','Thời gian nộp'].map(label=>
              <span role="columnheader" key={label}>{label}</span>)}
          </div>
          {overview.recent.map(row=>{
            const name=fullName(row)||row.username;
            return <div className="dash-row" role="row" key={row.id}>
              <strong role="cell" title={name}>{name}</strong>
              <span role="cell" aria-label={row.room?'Lớp '+row.room:'Chưa có thông tin lớp'}>{row.room||'—'}</span>
              <span role="cell" title={row.course}>{row.course}</span>
              <span role="cell">{row.lesson==null?'—':'Bài '+row.lesson}</span>
              <span role="cell" className={'monitor-mode '+row.mode}>{row.mode==='training'?'Training':row.mode==='testing'?'Testing':'—'}</span>
              <span role="cell" className="dash-progress">{row.size>0?<>{row.answered}/{row.size}
                <progress aria-label="Số câu đã trả lời" value={row.answered} max={row.size}/></>:'—'}</span>
              <b role="cell">{row.percent==null?'—':fmtPercent(row.percent)}</b>
              <time role="cell">{date.format(row.ended)} {time.format(row.ended)}</time>
            </div>;
          })}
        </div>}
    </section>
    {state.user?.localGrades&&<GradeSummary api={api} data={data}/>}
    <section className="dash-panel dash-inbox">
      <div className="dash-head"><h2>{softIcon('mail')}Hộp thư</h2><button data-action="chat">Mở hộp thư ›</button></div>
      {!chats||inbox.failed ? inbox.placeholder : !chats.length ? <p className="dash-empty">Chưa có tin nhắn.</p> :
        chats.map(t=>{
          const name=fullName(t)||t.username;
          return <button key={t.id} className="dash-thread" data-action="chat-thread" data-id={t.id} data-name={name}>
            <i>{name.slice(0,1)}</i><span><strong>{name}</strong><small>{t.reply?'Bạn: ':''}{t.body}</small></span>
            <time>{fullDate.format(t.sent!)===fullDate.format(Date.now())?time.format(t.sent!):date.format(t.sent!)}</time>
            {t.unread>0 && <b aria-label={t.unread+' tin chưa đọc'}>{t.unread}</b>}
          </button>;
        })}
    </section>
    <section className="dash-panel">
      <div className="dash-head"><h2>{softIcon('layers')}Thao tác nhanh</h2><MediaPicker api={api}/></div>
      <div className="dash-actions">{shortcuts.map(([tab,symbol,label])=>
        <button key={tab} data-tab={tab} data-action={tab==='submissions'?'admin-tab':'dashboard-add'}>
          {softIcon(symbol)}{label}
        </button>)}</div>
    </section>
    {teacher&&<section className="dash-panel rc-entry">
      <div><strong>Đối soát dữ liệu</strong><small>So sánh tài khoản, bài làm và ví giữa D1 và máy trường.</small></div>
      <button type="button" onClick={()=>setReview(true)}>Mở đối soát →</button>
    </section>}
    {teacher&&<StorageHistory api={api}/>}
    <div className="lumi-build"><span>Lumi · Bản {currentBuild}</span>
      <button type="button" onClick={()=>window.dispatchEvent(new Event('lumi-check'))}>Kiểm tra cập nhật</button>
    </div>
  </section>;
}
