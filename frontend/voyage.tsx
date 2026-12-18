import {warehouseCourse} from './warehouse-docks';
import {usePageState} from './reload-position';
import {useWallet} from './rewards';
import {fmtPercent,icon} from './shared';
import type {HomeData} from './types';

type Mode='training'|'testing';
type Tab=Mode|'history';
type Props={home:HomeData;modes:Mode[];tab:Tab;search:string;setSearch:(s:string)=>void;levels:boolean};
const labels={training:'Bài tập',testing:'Bài kiểm tra',history:'Lịch sử'};
export const topics=['Tổng quan về kho','Nhập và xuất kho','Kiểm kê hàng hóa'];
const pageSize=5;
const art=(n:number)=>'voy-art voy-art-'+((n-1)%pageSize);

export function Voyage({home:h,modes,tab,search,setSearch,levels}:Props){
 const wallet=useWallet()?.data;
 const sessions=wallet?.badges?.course===h.course.id?wallet.ongoing??[]:[];
 const [choice,choose]=usePageState<number|null>('voyage.lesson',null);
 const query=search.trim().toLocaleLowerCase('vi');
 const rows=h.lessons.filter(l=>('bài '+l.number).includes(query));
 const done=h.lessons.filter(l=>l.completed).length;
 const percent=h.lessons.length?Math.round(100*done/h.lessons.length):0;
 const active=rows.find(l=>l.number===choice)??rows.find(l=>l.pending.includes(tab==='history'?'testing':tab))
   ??rows.find(l=>tab==='history'?l.tested:!l.completed)??rows[0];
 const at=rows.indexOf(active);
 const start=Math.max(0,Math.floor(at/pageSize)*pageSize);
 const group=rows.slice(start,start+pageSize);
 const selected=at-start;
 const session=sessions.find(a=>a.mode===tab&&a.lesson===active?.number&&active.pending.includes(a.mode));
 const answered=session?.answered??(tab==='training'?active?.practiceAnswered:undefined);
 const count=session?.total??active?.count;
 const topic=active&&/quản trị kho hàng/i.test(h.course.name)?topics[active.number-1]:null;
 const pending=active&&tab!=='history'&&active.pending.includes(tab);
 const positions=group.map((_,i)=>({x:50+(i-(group.length-1)/2)*19,y:i%2?58:46}));
 const route=positions.map(({x,y},i)=>i?' Q '+(x-9.5)+' '+(y+22)+' '+x+' '+y:'M '+x+' '+y).join('');
 const tabs:Tab[]=[...modes,'history'];
 return <div className="voyage">
   <header>
    <h1>{icon('book')}{h.course.name}</h1>
    <div className="voy-summary voy-glass">
     <b>✓ {done}/{h.lessons.length} bài hoàn thành</b>
     <progress aria-label="Tiến độ khóa học" max="100" value={percent}/><b>{percent}%</b>
     <span>{icon('clipboard')} {h.bank} câu hỏi</span>
     <span>{h.stats.count} lượt làm bài</span>
    </div>
   </header>
   <nav className="hv-tabs voy-glass" aria-label="Loại bài">
    {tabs.map(t=><button key={t} data-action="lesson-tab" data-mode={t} aria-pressed={t===tab}
      onClick={()=>choose(null)}>{icon(t==='training'?'book':t==='testing'?'clipboard':'history')}{labels[t]}</button>)}
    <input type="search" aria-label="Tìm bài theo số" placeholder="Tìm bài theo số" value={search} onChange={e=>{setSearch(e.target.value);choose(null)}}/>
   </nav>
   {active?<><section className="voy-map" aria-label="Hành trình học tập">
    <div className="voy-water">
     {group.length>1&&<svg className="voy-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d={route} vectorEffect="non-scaling-stroke"/>
     </svg>}
     {group.length===5&&<svg className="voy-line voy-small" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="M18 24 Q34 37 50 24 Q65 37 82 24 C99 53 8 39 34 72 Q50 82 66 72" vectorEffect="non-scaling-stroke"/>
     </svg>}
     {group.map((l,i)=><button key={l.number} className="voy-stop"
       style={{left:positions[i].x+'%',top:positions[i].y+'%'}}
       aria-pressed={l===active} onClick={()=>choose(l.number)}
       aria-label={'Bài '+l.number+(l.completed?', hoàn thành':l.pending.length?', đang học':'')}>
       <span className={art(l.number)} aria-hidden="true"/>
       <strong>Bài {l.number}</strong>
       {l.completed?<em>✓</em>:l===active?<em>{pending?'Đang học':'Đang chọn'}</em>:null}
     </button>)}
     <div aria-hidden="true" className="voy-ship" style={{left:(positions[selected].x+7.5)+'%'}}><span className="voy-art"/></div>
    </div>
    <div className="voy-pages voy-glass">
      <button aria-label="Nhóm bài trước" disabled={!start} onClick={()=>choose(rows[start-pageSize].number)}>‹</button>
      {start+1} – {start+group.length} / {rows.length}
      <button aria-label="Nhóm bài sau" disabled={start+pageSize>=rows.length} onClick={()=>choose(rows[start+pageSize].number)}>›</button>
    </div>
   </section>
   <section className="voy-detail voy-glass" aria-live="polite">
    {h.ui?.enabled&&h.ui.illustration?<img alt="" src={h.ui.illustration}/>:<span className={art(active.number)} aria-hidden="true"/>}
    <div><h2>Bài {active.number}{topic?' · '+topic:''}</h2>
    {answered!=null&&count>0?<><span>{answered}/{count} câu đã làm</span>
      <div><progress aria-label="Tiến độ bài đang chọn" value={answered} max={count}/> {Math.round(100*answered/count)}%</div></>:
      <span>{active.count} câu hỏi {pending?' · Đang làm':active.tested?' · Điểm cao nhất '+fmtPercent(active.best):tab==='history'?' · Chưa kiểm tra':''}</span>}
    </div>
    {tab==='training'&&<button data-action="lesson-notes" data-lesson={active.number}>{icon('edit')} Ghi chú</button>}
    {tab==='history'?<button className="voy-go" data-action="history" data-lesson={active.number}>Xem lịch sử</button>:
      <button className="voy-go" data-action="start" data-mode={tab} data-lesson={active.number}>▶︎ {pending?(tab==='testing'?'Tiếp tục kiểm tra':'Tiếp tục học'):tab==='testing'?'Kiểm tra':active.completed?'Luyện lại':'Làm bài'}</button>}
   </section></>:<p className="voy-glass" role="status">{h.lessons.length?'Không tìm thấy bài phù hợp.':'Môn này chưa có bài tập đang mở.'}</p>}
   <footer>{warehouseCourse(h.course.name)&&<button data-action="lesson-tab" data-mode="overview" onClick={()=>setSearch('')}>← Chọn hoạt động</button>}<button data-action="student-home">← Trang môn học</button>
    <button data-action={levels?'levels':'catalog'} data-id={h.course.id}>{levels?'Chọn level':'Danh sách môn học'}</button></footer>
 </div>;
}
