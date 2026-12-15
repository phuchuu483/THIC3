import type {ReactNode} from 'react';
import type {HomeData,Lesson} from './types';
import {titleName,fmtPercent,icon} from './shared';
import {Ranking,DailyMissions,AwardsPanel,useWallet} from './rewards';
import {ThemeHero} from './theme-art';

type Props={home:HomeData;extras:ReactNode;ranking:ReactNode};
const number=(n:number)=>n.toLocaleString('vi-VN');
const illustrations=['stock','badge-inbound','scanner','badge-racking','badge-stocktake'];

export function LogisticsHome({home:h,extras,ranking}:Props){
  const store=useWallet();
  const wallet=store?.data?.badges?.course===h.course.id?store.data:null;
  const ui=h.ui?.enabled?h.ui:null;
  const flags=ui?.flags??{};
  const has=(name:string)=>!ui||ui.widgets.includes(name);
  const modes=(['training','testing'] as const).filter(mode=>flags[mode]!==false);
  const active=(wallet?.ongoing??[]).filter(a=>modes.includes(a.mode)&&
    h.lessons.some(l=>l.number===a.lesson&&l.pending.includes(a.mode)));
  const pending=(l:Lesson)=>active.find(a=>a.lesson===l.number)?.mode??
    l.pending.find(mode=>mode!=='mock'&&flags[mode]!==false);
  const next=h.lessons.find(l=>l.number===active[0]?.lesson)??h.lessons.find(pending)??
    h.lessons.find(l=>!l.completed)??h.lessons[0];
  const rows=h.lessons.slice(0,3);
  if(next&&!rows.includes(next))rows[2]=next;
  const showLessons=has('lessons');
  function action(l:Lesson,hero=false){
    const resume=pending(l);
    if(!resume&&(l.completed||!modes.length))return l.tested?
      <button className="button" data-action="history" data-lesson={l.number}>Xem lại</button>:null;
    return <button className="button wh-start" data-action="start" data-mode={resume??modes[0]} data-lesson={l.number}>
      {hero&&'▶ '}{resume?(hero?'Tiếp tục học':'Tiếp tục'):l.tested?'Luyện lại':hero?'Bắt đầu học':'Làm bài'}
    </button>;
  }
  const intro=<div className="wh-intro">
    <span>{ui?.greeting||'Chào '+titleName()+'!'}</span>
    <h1>{h.course.name}</h1>
    {showLessons&&next&&<>
      <p>Bài {next.number} · {pending(next)==='testing'?'Kiểm tra':pending(next)==='training'?'Luyện tập':next.count+' câu hỏi'}</p>
      {action(next,true)}
    </>}
  </div>;
  function metric(image:string,label:string,value:string){
    return <div><img src={'/assets/hv-'+image+'.png'} alt=""/><div>{label}<strong>{value}</strong></div></div>;
  }
  return <div className="wh-home">
    {h.ui?.theme?<ThemeHero title={h.course.name} subject="Logistics" theme={h.ui.theme}>{intro}</ThemeHero>:
      <section className="wh-hero">{intro}</section>}
    {has('stats')&&flags.stats!==false&&<section className="wh-stats wh-panel">
      {metric('book','Tiến độ',h.lessons.filter(l=>l.completed).length+'/'+h.lessons.length+' bài')}
      {flags.points!==false&&metric('badge-effort','Điểm hiện có',wallet?number(wallet.points)+' điểm':'…')}
      {flags.wallet!==false&&metric('coins','Quy đổi','10 điểm = 1 xu')}
      {metric('clock','Học hôm nay',wallet?.missions.minutes!=null?wallet.missions.minutes+' phút':'—')}
    </section>}
    <div className="wh-grid">
      {showLessons&&<section className="wh-panel wh-lessons">
        <header><h2>Bài học của tôi</h2><button data-action="course" data-id={h.course.id}>Xem tất cả ›</button></header>
        {!rows.length&&<p>Môn này chưa có bài học đang mở.</p>}
        {rows.map(l=>{
          const session=active.find(a=>a.lesson===l.number);
          const pct=session?.total?100*session.answered/session.total:l.best;
          const label=session?'Đã trả lời':l.tested?'Điểm cao nhất':pending(l)?'Đang làm':'Chưa làm';
          return <article key={l.number}>
            <img alt="" src={ui?.illustration||'/assets/hv-'+illustrations[(l.number-1)%illustrations.length]+'.png'}/>
            <div><b>Bài {l.number} · {l.count} câu</b>
              <small>{label}{session||l.tested?' · '+fmtPercent(pct):''}</small>
              <progress value={pct} max={100} aria-label={label+' bài '+l.number}/>
            </div>
            {action(l)}
          </article>;
        })}
      </section>}
      {flags.ranking!==false&&<section className="wh-panel wh-rank"><Ranking weekly/></section>}
      <div className="wh-pair">
        {flags.daily!==false&&<DailyMissions/>}
        {flags.badges!==false&&<div id="warehouse-badges"><AwardsPanel badgesOnly/></div>}
      </div>
      <section className="wh-panel wh-log"><h2>{icon('history')} Hoạt động gần đây</h2>
        {!wallet?<p>{store?.error||'Đang tải…'}</p>:!wallet.recent?.length?<p>Chưa có lượt làm bài nào.</p>:wallet.recent.map((r,i)=>
          <div key={i}><span>{r.mode==='mock'?'Thi thử':(r.mode==='training'?'Training':'Testing')+' · Bài '+r.lesson}<small>{new Date(r.created).toLocaleString('vi-VN',{timeStyle:'short',dateStyle:'short'})}</small></span>
            {r.amount!=null&&<b>+{number(r.amount)} xu</b>}</div>)}
      </section>
    </div>
    {has('extras')&&extras}
    {ui?.widgets.includes('ranking')&&ranking}
  </div>;
}
