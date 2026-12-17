import {MediaPicker} from './media-picker';
import {currentBuild} from './updates';
import {softIcon} from './admin-icons';
import {useEffect, useState} from 'react';
import {fmtPercent, fullName, state} from './shared';
import type {AdminData, Thread} from './types';
import type {RewardApi} from './user-rewards';

type Overview = {
  today:number;
  daily:{day:number;total:number}[];
  recent:{id:number;first:string;last:string;username:string;course:string;percent:number|null;ended:number}[];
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

export function AdminDashboard({data,api}:{data:AdminData;api:RewardApi}){
  const [days,setDays]=useState(7);
  const activity=usePanel<Overview>(api,'/admin/dashboard',activityEvents);
  const inbox=usePanel<Thread[]>(api,'/admin/chats',messageEvents);
  const chats=inbox.value?.filter(t=>t.sent!=null).slice(0,3);
  const overview=activity.value;
  const stats=[
    ['courses','book','Môn học',data.courses.length],['questions','question','Câu hỏi',data.questions.length],
    ['users','group','Tài khoản',data.users.length],['online','signal','Đang online',state.presence.online]
  ] as const;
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
        <div className="dash-list">
          <div className="dash-row"><span>Người nộp</span><span>Môn học</span><span>Điểm</span><span>Thời gian nộp</span></div>
          {overview.recent.map(row=>{
            const name=fullName(row)||row.username;
            return <div className="dash-row" key={row.id}>
              <strong title={name}><i>{name.slice(0,1)}</i><span>{name}</span></strong>
              <span title={row.course}>{row.course}</span>
              <b>{row.percent==null?'—':fmtPercent(row.percent)}</b>
              <time>{date.format(row.ended)} {time.format(row.ended)}</time>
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
    <div className="lumi-build"><span>Lumi · Bản {currentBuild}</span>
      <button type="button" onClick={()=>window.dispatchEvent(new Event('lumi-check'))}>Kiểm tra cập nhật</button>
    </div>
  </section>;
}
