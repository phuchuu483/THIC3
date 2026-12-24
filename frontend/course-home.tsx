import {ChristmasShelf} from './christmas';
import {Companion} from './companion';
import {thumbnail} from './thumbnails';
import {festival} from './festival';
import {Harbor} from './harbor';
import {CourseLogo} from './course-logo';
import {useContext,useState,type ReactNode} from 'react';
import {PhoneStudy} from './phone';
import type {HomeData,Lesson} from './types';
import {titleName,fmtPercent,icon} from './shared';
import {Ranking,DailyMissions,MissionList,AwardsPanel,Ic3RewardBlock,useWallet} from './rewards';
import {ThemeHero} from './theme-art';
import {Ic3Art,type Ic3Image} from './ic3-art';
import {sparkTopics} from './ic3-roadmap';

type Props={home:HomeData;extras:ReactNode;ranking:ReactNode;ic3:boolean};
const number=(n:number)=>n.toLocaleString('vi-VN');
const warehouseTopics=['Tổng quan về kho','Nhập và xuất kho','Kiểm kê hàng hóa'];
export function CourseHome({home:h,extras,ranking,ic3}:Props){
  const store=useWallet();
  const phone=useContext(PhoneStudy);
  const [showTheme,setShowTheme]=useState(true);
  const theme=h.ui?.theme;
  const subject=ic3?'Tin học quốc tế':'Logistics';
  function topic(l:Lesson){
    const topics=ic3
      ? (/IC3 Spark Level 3/i.test(h.course.name)&&h.course.size===42?sparkTopics:[])
      : (/quản trị kho hàng/i.test(h.course.name)?warehouseTopics:[]);
    return topics[l.number-1]||l.count+' câu hỏi';
  }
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
  const rows=h.lessons.slice(0,ic3&&festival(h.ui?.theme?.scene)?6:5);
  if(next&&!rows.includes(next))rows[rows.length-1]=next;
  const showLessons=has('lessons');
  function action(l:Lesson,hero=false){
    const resume=pending(l);
    if(!resume&&(l.completed||!modes.length))return l.tested?
      <button className="button" data-action="history" data-lesson={l.number}>Xem lại</button>:null;
    return <button className="button wh-start" data-resume={resume?true:undefined} data-action="start" data-mode={resume??modes[0]} data-lesson={l.number}>
      {hero&&(ic3?'▶ ':'▶︎ ')}{resume?(hero?'Tiếp tục học':'Tiếp tục'):l.tested?'Luyện lại':hero?'Bắt đầu học':'Làm bài'}
    </button>;
  }
  if(phone&&!ic3){
    const done=h.lessons.filter(l=>l.completed).length;
    const total=h.lessons.length;
    const visible=h.lessons.slice(0,3);
    if(next&&!visible.includes(next))visible[2]=next;
    return <div className="port-mobile" data-show-theme={showTheme}>
      <section className="port-hero">
        {theme&&(showTheme?<ThemeHero theme={theme} title={h.course.name} subject={subject}>{false}</ThemeHero>:<Companion theme={theme}/>)}
        <div><strong>{ui?.greeting||'Chào '+titleName()+'!'}</strong>
          <h1>{h.course.name}</h1>
          {showLessons&&next?<><p>Bài {next.number} · {topic(next)}</p>{action(next,true)}</>:
            <button data-action="course" data-id={h.course.id}>Học tập ›</button>}
        </div>
        {theme&&<button className="port-theme" onClick={()=>setShowTheme(v=>!v)}>{showTheme?'Cảng biển':'Xem chủ đề'}</button>}
      </section>
      {has('stats')&&flags.stats!==false&&<section className="port-metrics" aria-label="Thống kê">
        {flags.points!==false&&<div><img src={thumbnail('/assets/hv-badge-effort.png')} alt=""/><b>{wallet?number(wallet.points):'…'} điểm</b></div>}
        <div><img src="/assets/streak-flame.png" alt=""/><b>{wallet?.streak.current??'…'} ngày</b></div>
        <div><img src={thumbnail('/assets/hv-clock.png')} alt=""/><b>{wallet?.missions.minutes??'…'} phút</b></div>
      </section>}
      {showLessons&&<section className="port-path">
        <header><h2>{icon('book')} Hành trình học tập</h2><button data-action="course" data-id={h.course.id}>Xem tất cả ›</button></header>
        {total?<><span>Đã hoàn thành <b>{done}/{total} bài</b></span>
          <div className="port-meter"><progress aria-label="Tiến độ khóa học" value={done} max={total}/>{fmtPercent(100*done/total)}</div></>:<p>Chưa có bài học đang mở.</p>}
        {visible.map(l=>{
          const session=active.find(a=>a.lesson===l.number);
          const count=session?.total||l.count;
          const answered=session?.answered??(flags.training!==false?l.practiceAnswered:undefined);
          return <button key={l.number} data-action="course" data-id={h.course.id} data-port-lesson={l.number}
            data-mode={pending(l)} aria-current={next===l&&!l.completed?'step':undefined}>
            {ui?.illustration?<img alt="" src={ui.illustration}/>:<span className="port-icon" style={{backgroundPosition:['50% 10%','100% 10%','0 90%','50% 90%','100% 90%'][(l.number-1)%5]}}/>}
            <span><b>Bài {l.number} · {topic(l)}</b>
            {l.completed?<small>✓ Hoàn thành</small>:answered==null&&l.tested?<span>Điểm cao nhất {fmtPercent(l.best)}</span>:
              <span className="port-meter"><progress aria-label={'Tiến độ bài '+l.number} max={count||1} value={answered??0}/>{answered??0}/{count} câu</span>}
            </span>{icon('right')}
          </button>;
        })}
      </section>}
      {flags.ranking!==false&&<Ranking weekly compact/>}
      <details className="ph-more"><summary>Tiện ích học tập</summary>
        {flags.daily!==false&&<DailyMissions compact/>}
        {flags.badges!==false&&<AwardsPanel badgesOnly ic3={false}/>}
        {has('extras')&&extras}
      </details>
    </div>;
  }
  if(phone&&ic3){
    const tasks=wallet?.missions.items;
    return <div className="ph-home">
      <h1>{ui?.greeting||'Chào '+titleName()+'!'} 👋</h1>
      <section className="ph-hero">
        {theme?<ThemeHero theme={theme} title={h.course.name} subject={subject}>{false}</ThemeHero>:<Ic3Art name="banner"/>}
        <div><h2>{h.course.name}</h2>
          {showLessons&&next&&<><p>Bài {next.number} · {topic(next)}</p>{action(next,true)}</>}
          {(!next||!showLessons)&&<button data-action="course" data-id={h.course.id}>Xem lộ trình</button>}
        </div>
      </section>
      {has('stats')&&flags.stats!==false&&<section className="ph-metrics" aria-label="Thống kê" id="warehouse-stats">
        {flags.wallet!==false&&<div><img src={thumbnail('/assets/hv-coins.png')} alt=""/>{wallet?number(wallet.balance):'…'} xu</div>}
        <div><img src="/assets/streak-flame.png" alt=""/>{wallet?.streak.current??'…'} ngày</div>
        {flags.points!==false&&<div><Ic3Art name="medal"/>{wallet?number(wallet.points):'…'} điểm</div>}
      </section>}
      {flags.daily!==false&&<section className="ph-tasks">
        <h2>Nhiệm vụ hôm nay <MissionList/></h2>
        {tasks?[...tasks].sort((a,b)=>Number(b.id==='minutes')-Number(a.id==='minutes')).slice(0,3).map(m=>
          <div key={m.id} data-done={m.current>=m.target}>
            <span aria-label={m.current>=m.target?'Đã hoàn thành':'Chưa hoàn thành'}>{m.current>=m.target&&icon('check')}</span>
            {m.title}<b><img src={thumbnail('/assets/hv-coins.png')} alt="xu"/>+{m.reward}</b>
          </div>):<p>{store?.error||'Đang tải…'}</p>}
      </section>}
      {flags.ranking!==false&&<Ranking weekly ic3 compact/>}
      <details className="ph-more"><summary>Tiện ích học tập</summary>
        {flags.games!==false&&<button className="button" data-action="rewards-shop" data-games="true">{icon('game')} Trò chơi</button>}
        {flags.wallet!==false&&<div className="ic3-rewards"><Ic3RewardBlock part="exchange"/></div>}
        {flags.badges!==false&&<AwardsPanel badgesOnly ic3/>}
        {has('extras')&&extras}
      </details>
    </div>;
  }
  const intro=<div className="wh-intro">
    <span>{ui?.greeting||'Chào '+titleName()+'!'}</span>
    <h1><CourseLogo course={h.course}/>{h.course.name}</h1>
    {ic3&&showLessons&&!next&&<button className="button wh-start" data-action="levels" data-id={h.course.id}>Chọn khóa học</button>}
    {showLessons&&next&&<>
      <p>Bài {next.number} · {topic(next)}</p>
      {action(next,true)}
    </>}
  </div>;
  function metric(image:string,label:string,value:string,art?:Ic3Image){
    return <div data-metric={image}>{ic3&&art?<Ic3Art name={art}/>:<img src={thumbnail('/assets/hv-'+image+'.png')} alt=""/>}
      <div>{label}<strong data-long={value.length>14}>{value}</strong></div></div>;
  }
  const products=(wallet?.products??[]).filter(p=>p.active&&!p.archived&&(p.kind!=='game'||flags.games!==false))
    .sort((a,b)=>Number(b.kind==='game')-Number(a.kind==='game')).slice(0,4);
  const attempts=number(h.stats.attempts??h.stats.count)+' lần';
  const christmas=ic3&&theme?.scene===6;
  const shopLink=<button data-action="rewards-shop">Vào cửa hàng →</button>;
  return <div data-show-theme={showTheme} className={ic3?'course-home ic3-home':'course-home wh-home'}>
    <div className="course-cover">
      {theme&&showTheme?<ThemeHero title={h.course.name} subject={subject} theme={theme}>{intro}</ThemeHero>:
        <section className={ic3?'ic3-hero':'wh-hero'}><Companion theme={theme??null}>{ic3?<Ic3Art name="banner"/>:<Harbor/>}</Companion>{intro}</section>}
      {theme&&<button className="course-theme" aria-pressed={showTheme} onClick={()=>setShowTheme(v=>!v)}>
        {showTheme?(ic3?'Giao diện IC3':'Cảng biển'):'Xem chủ đề'}
      </button>}
    </div>
    {has('stats')&&flags.stats!==false&&<section id="warehouse-stats" className="wh-stats wh-panel">
      {flags.wallet!==false&&metric('coins','Số xu hiện có',wallet?number(wallet.balance)+' xu':'…')}
      {metric('book','Tiến độ',ic3&&!h.lessons.length?'Chưa có bài':h.lessons.filter(l=>l.completed).length+'/'+h.lessons.length+' bài','book')}
      {flags.points!==false&&metric('badge-effort','Tổng điểm',wallet?number(wallet.points)+' điểm':'…','medal')}
      {metric('badge-streak','Chuỗi học',wallet?wallet.streak.current+' ngày':'…')}
      {metric('clock','Học hôm nay',wallet?.missions.minutes!=null?wallet.missions.minutes+' phút':'—','clock')}
    </section>}
    <div className={ic3?'ic3-dashboard':'wh-grid'}>
      {ic3&&<div className="ic3-main">
        {showLessons&&<section className="wh-panel wh-lessons">
          <header><h2>{icon('book')} Bài học trong khóa</h2><button data-action="course" data-id={h.course.id}>Xem tất cả →</button></header>
          {!rows.length&&<div className="ic3-empty">
            <Ic3Art name="folder"/><div><b>Môn này chưa có bài học đang mở.</b>
            <p>Bạn có thể chọn cấp độ khác để tiếp tục học.</p></div>
          </div>}
          <div className="ic3-cards">{rows.map(l=>{
            const session=active.find(a=>a.lesson===l.number);
            const practice=flags.training!==false?l.practiceAnswered:undefined;
            const pct=practice!=null?100*practice/l.count:session?.total?100*session.answered/session.total:l.best;
            return <article key={l.number} data-lesson-art={(l.number-1)%6} title={topic(l)}>
              <div><strong>{l.number}</strong>{l.completed&&icon('check')}</div>
              <b>Bài {l.number}</b>
              <small>{practice!=null?practice+'/'+l.count+' câu đã làm':l.count+' câu · '+(pending(l)?'Đang làm':l.completed||l.tested?'Đã làm':'Chưa làm')}</small>
              <div className="ic3-meter"><progress value={pct} max={100} aria-label={(practice!=null?'Tiến độ bài tập':session?'Tiến độ':'Điểm cao nhất')+' bài '+l.number}/><span>{fmtPercent(pct)}</span></div>
              {action(l)}
            </article>;
          })}</div>
        </section>}
        <div className="ic3-pair">
          {!christmas&&flags.points!==false&&flags.wallet!==false&&<section className="wh-panel ic3-exchange">
            <h2><img alt="" src={thumbnail('/assets/hv-coins.png')}/>Điểm → Xu</h2>
            <p>Nhận điểm khi làm bài kiểm tra và thi thử. Đổi điểm tại cửa hàng để mở khóa vật phẩm.</p>
            <strong>10 điểm = 1 xu</strong>
            <button data-action="rewards-shop">Đổi điểm tại cửa hàng →</button>
          </section>}
          {flags.daily!==false&&<DailyMissions compact christmas={christmas}/>}
        </div>
        {!christmas&&flags.wallet!==false&&<section className="wh-panel ic3-shop">
          <header><h2>{icon('store')} {flags.games===false?'Vật phẩm':'Trò chơi và vật phẩm'}</h2>{shopLink}</header>
          <div className="ic3-products">
            <Companion theme={theme??null}><img loading="lazy" decoding="async" src={thumbnail('/assets/hv-shop-cat.png')} alt=""/></Companion>
            {products.map(p=><button key={p.id} data-action="rewards-shop" data-games={p.kind==='game'&&!p.category}>
              <img alt="" loading="lazy" decoding="async" src={thumbnail(p.image)}/><b>{p.title}</b>
              <strong>{p.owned?'Đã sở hữu':!p.stock?'Hết hàng':number(p.price)+' xu'}</strong>
            </button>)}
            {!products.length&&<p>{wallet?'Chưa có vật phẩm được mở bán.':'Đang tải cửa hàng…'}</p>}
          </div>
        </section>}
      </div>}
      {!ic3&&showLessons&&<section className="wh-panel wh-lessons">
        <header><h2>{icon("book")} Hành trình học tập</h2><button data-action="course" data-id={h.course.id}>Xem tất cả ›</button></header>
        {!rows.length&&<p>Môn này chưa có bài học đang mở.</p>}
        <div className="port-cards">{rows.map(l=>{
          const session=active.find(a=>a.lesson===l.number);
          const answered=session?.answered??(flags.training!==false?l.practiceAnswered:undefined);
          const total=session?.total||l.count;
          const pct=answered!=null&&total?100*answered/total:l.best;
          const label=session?'Đã trả lời':l.tested?'Điểm cao nhất':pending(l)?'Đang làm':'Chưa làm';
          return <article key={l.number} aria-current={l===next&&(!l.completed||pending(l))?"step":undefined} data-complete={l.completed} title={'Bài '+l.number+' · '+topic(l)}>
            <span className="port-number" aria-hidden="true">{l.completed?"✓":""}</span>
            {ui?.illustration?<img alt="" src={ui.illustration}/>:
              <div className="wh-item" data-art={(l.number-1)%5} aria-hidden="true"/>}
            <div className="wh-progress">
              <b>Bài {l.number}</b>
              <small>{answered!=null?answered+'/'+total+' câu đã làm':l.tested?'Điểm cao nhất':pending(l)?'Đang làm':('0/'+total+' câu đã làm')}</small>
              <div title={label}><progress value={pct} max={100} aria-label={label+' bài '+l.number}/>{fmtPercent(pct)}</div>
            </div>
            {action(l)}
          </article>;
        })}</div>
      </section>}
      {!ic3&&flags.ranking!==false&&<section className="wh-panel wh-rank"><Ranking weekly/></section>}
      {ic3&&<div className="ic3-side">
      {flags.ranking!==false&&<section className="wh-panel wh-rank"><Ranking weekly ic3/></section>}
      {ic3&&flags.badges!==false&&<div id="warehouse-badges"><AwardsPanel badgesOnly ic3/></div>}
      {ic3&&<section className="wh-panel wh-log">
        <header><h2>{icon('history')} Hoạt động gần đây</h2>
          <button data-action="course" data-mode="history" data-id={h.course.id}>Lịch sử →</button></header>
        <p>Số lần làm bài · {attempts}</p>
        {wallet?.recent?.slice(0,4).map((r,i)=><div key={i}>
          <span>{icon('task')}<span>{r.mode==='mock'?'Thi thử':(r.mode==='training'?'Luyện tập bài ':'Kiểm tra bài ')+r.lesson}
          <small>{new Date(r.created).toLocaleString('vi-VN',{dateStyle:'short',timeStyle:'short'})}</small></span></span>
          {r.amount!=null&&<b>+{number(r.amount)} xu</b>}</div>)}
      </section>}
      </div>}
    </div>
    {!ic3&&<div className="wh-bottom">
        {flags.daily!==false&&<DailyMissions compact/>}
        {flags.badges!==false&&<div id="warehouse-badges"><AwardsPanel badgesOnly ic3={ic3}/></div>}
      <section className="wh-panel wh-log"><h2>{icon('history')} Hoạt động gần đây</h2>
        {!wallet?<p>{store?.error||'Đang tải…'}</p>:!wallet.recent?.length?<p>Chưa có lượt làm bài nào.</p>:wallet.recent.slice(0,2).map((r,i)=>
          <div key={i} title={new Date(r.created).toLocaleString('vi-VN')}><span>{icon('task')}{r.mode==='mock'?'Hoàn thành thi thử':(r.mode==='training'?'Luyện tập bài ':'Hoàn thành bài ')+r.lesson}</span>
            {r.amount!=null&&<b>+{number(r.amount)} xu</b>}</div>)}
      </section>
    </div>}
    {has('extras')&&extras}
    {christmas&&flags.wallet!==false&&<ChristmasShelf items={products} loading={!wallet}
      points={flags.points!==false} games={flags.games!==false} portrait={<Companion theme={theme}/>}/>}
    {ui?.widgets.includes('ranking')&&ranking}
    {!ic3&&!(theme&&showTheme)&&<div className="ocean-shore" aria-hidden="true">
      <svg className="ocean-school" viewBox="0 0 192 60" focusable="false">
        <defs>
          <g id="ocean-fish">
            <path fill="#ffd051" d="M0 12Q16 -6 36 10L48 3L46 12L48 21L36 14Q16 30 0 12"/>
            <path fill="#087cad" d="M12 4Q8 12 12 20L16 21Q12 12 16 3ZM22 3Q17 12 22 21L26 20Q21 12 26 4ZM31 7L34 9V15L31 17Z"/>
            <circle cx="6" cy="11" r="1.8" fill="#062645"/>
          </g>
        </defs>
        <use href="#ocean-fish" x="3" y="16"/>
        <use href="#ocean-fish" transform="translate(61 3) scale(.8)"/>
        <use href="#ocean-fish" transform="translate(80 33) scale(.9)"/>
        <use href="#ocean-fish" transform="translate(133 20) scale(.65)"/>
      </svg>
      <i/><i/><i/>
    </div>}
  </div>;
}
