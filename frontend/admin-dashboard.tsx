import {MediaPicker} from './media-picker';
import {WalletManager} from './admin-wallets';
import {Reconciliation} from './admin-reconciliation';
import {RecoveryPanel} from './admin-recovery';
import {currentBuild} from './updates';
import {softIcon} from './admin-icons';
import {useEffect, useState} from 'react';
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

function usePanel<T>(api:RewardApi,path:string,events:string[]) {
  const [value,setValue]=useState<T>();
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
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
    return ()=>{
      version++;
      clearTimeout(timer);
      triggers.forEach(name=>window.removeEventListener(name,schedule));
      document.removeEventListener('visibilitychange',schedule);
    };
  },[api,path,events]);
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
  const stats=[
    ['courses','book','Môn học',data.courses.length],['questions','question','Câu hỏi',data.questionCount??data.questions.length],
    ['users','group','Tài khoản',data.users.length],['online','signal','Đang online',state.presence.online]
  ] as const;
  const teacher=['127.0.0.1','localhost'].includes(location.hostname);
  if(teacher&&review)return <Reconciliation api={api} back={()=>setReview(false)}/>;
  return <section className="dashboard" aria-label="Trang chủ quản trị">
    <div className="dash-stats">{stats.map(([tab,symbol,label,count])=>
      <button key={tab} data-action="admin-tab" data-tab={tab}>
        {softIcon(symbol)}
        <span>{label}<strong data-presence={tab==='online'?'online':undefined}>{count}</strong></span>
      </button>)}</div>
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
    <section className="dash-panel">
      <div className="dash-head"><h2>{softIcon('layers')}Thao tác nhanh</h2><MediaPicker api={api}/></div>
      <div className="dash-actions">{shortcuts.map(([tab,symbol,label])=>
        <button key={tab} data-tab={tab} data-action={tab==='submissions'?'admin-tab':'dashboard-add'}>
          {softIcon(symbol)}{label}
        </button>)}</div>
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
