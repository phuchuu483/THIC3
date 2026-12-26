import {Companion} from './companion';
import {skin} from './festival';
import {CourseLogo} from './course-logo';
import {PhoneStudy} from './phone';
import {useContext,useState,useRef, type ReactNode} from 'react';
import {Ic3Art} from './ic3-art';
import {usePageState} from './reload-position';
import {useWallet} from './rewards';
import {fmtPercent,icon,state} from './shared';
import type {HomeData,Lesson} from './types';

export const sparkTopics=['Kiến thức máy tính','Công dân số và ứng dụng','Dữ liệu và an toàn trên Internet','Giao tiếp và cộng tác'];
export const summaries=[
  ['Bàn phím và chuột đưa thông tin vào máy tính. Màn hình và loa giúp em nhận kết quả.',
   'Khi máy chạy chậm, hãy lưu tệp đang làm rồi đóng những ứng dụng không cần thiết.',
   'Thử phân loại tai nghe, máy in và micro thành thiết bị nhập hoặc xuất.'],
  ['Dấu chân số là những thông tin em để lại khi dùng Internet, chẳng hạn như bình luận và ảnh đã đăng.',
   'Hãy xin phép trước khi đăng ảnh của bạn. Khi dùng tài liệu của người khác, ghi rõ tác giả và nguồn.',
   'Trước khi chia sẻ một bức ảnh lớp, em cần hỏi ý kiến ai?'],
  ['Đặt tên tệp dễ nhận biết và lưu vào thư mục theo chủ đề để tìm lại nhanh hơn.',
   'Giữ một bản sao dự phòng cho tài liệu quan trọng. Chỉ chia sẻ quyền chỉnh sửa khi người nhận cần sửa tệp.',
   'Hãy tạo thư mục cho một môn học và đặt tên cho hai phiên bản của cùng một bài làm.'],
  ['Chọn cách liên lạc phù hợp. Tin nhắn tiện cho trao đổi nhanh, còn email phù hợp khi cần gửi tài liệu kèm lời giải thích.',
   'Khi làm việc nhóm, hãy phân công rõ ràng và dùng nhận xét để góp ý trước khi thay đổi bài của bạn.',
   'Viết một tiêu đề email để nhóm biết em đang gửi bản trình bày nào.']
];
const illustrations=['computer','security','folder','laptop'] as const;
const sparkArt=[...illustrations,'clipboard','medal','book','clock'] as const;

function TestingMeter({lesson}:{lesson:Lesson}){
  const score=lesson.best??0;
  return <span className="road-meter practice-meter" data-full={score>=90}>
    <progress max={100} value={score} aria-label={'Điểm Testing cao nhất bài '+lesson.number}/>
    <span>{fmtPercent(score)}</span>
  </span>;
}

function LessonArt({number,scene}:{number:number;scene?:number|string}){
  const index=(number-1)%5;
  if(skin(scene))return <span aria-hidden className="ph-fest-art" style={{backgroundPosition:['100% 66.667%','0% 100%','33.333% 100%','66.667% 100%','100% 100%'][index]}}/>;
  return <Ic3Art name={sparkArt[(number-1)%sparkArt.length]}/>;
}

export function Ic3Roadmap({home,coursePicker}:{home:HomeData;coursePicker?:ReactNode}){
  const phone=useContext(PhoneStudy);
  const [folded,fold]=useState(false);
  const {course,lessons}=home;
  const flags=home.ui?.enabled?home.ui.flags:{};
  const wallet=useWallet()?.data;
  const modes=(['training','testing'] as const).filter(m=>flags[m]!==false);
  const ongoing=wallet?.badges?.course===course.id?wallet.ongoing??[]:[];
  const pending=(l:Lesson)=>modes.some(m=>l.pending.includes(m));
  const saved=state.roadmapSelection;
  const [selected,select]=usePageState('roadmap.lesson',
    saved&&saved.user===state.user?.id&&saved.course===course.id?saved.lesson:undefined);
  const [query,search]=usePageState('roadmap.query','');
  const reader=useRef<HTMLDialogElement>(null);
  const detail=useRef<HTMLElement>(null);
  const path=useRef<HTMLElement>(null);
  const sparkPractice=/^IC3 Spark Level [123]$/i.test(course.name);
  const spark=/^IC3 Spark Level 3$/i.test(course.name)&&course.size===42;
  const showTesting=sparkPractice&&flags.testing!==false;
  const topic=(l:Lesson)=>spark?sparkTopics[l.number-1]:undefined;
  const label=(l:Lesson)=>'Bài '+l.number+(topic(l)?' · '+topic(l):'');
  const visible=lessons.filter(l=>label(l).toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi')));
  const current=visible.find(l=>l.number===selected)??visible.find(l=>!l.lockedBy&&pending(l))??visible.find(l=>!l.lockedBy&&!l.completed)??visible[0];
  const hasNext=current&&lessons.some(l=>l.number>current.number);
  const done=lessons.filter(l=>l.completed).length;
  const total=lessons.length;
  const time=(course.testing_seconds??90)*(current?.count??0);
  const duration=[time>=60?Math.floor(time/60)+' phút':'',time%60?time%60+' giây':''].filter(Boolean).join(' ');
  const summary=current&&spark?summaries[current.number-1]:undefined;
  function choose(l:Lesson){
    select(l.number);
    if(state.user)state.roadmapSelection={user:state.user.id,course:course.id,lesson:l.number};
    if(detail.current&&path.current&&detail.current.offsetTop>path.current.offsetTop+10){
      detail.current.focus({preventScroll:true});
      detail.current.scrollIntoView({block:'start'});
    }
  }
  const lessonReader=current&&(<dialog ref={reader} className="settings-dialog road-reader" aria-labelledby="reader-title">
            <div><header><h2 id="reader-title">{label(current)}</h2><button aria-label="Đóng bài học" onClick={()=>reader.current?.close()}>{icon('cross')}</button></header>
              <section>
                {summary?<><h3>Kiến thức cần nhớ</h3><p>{summary[0]}</p><p>{summary[1]}</p><h3>Thử sức</h3><p>{summary[2]}</p></>:
                  <><h3>{course.name}</h3><p>{current.count} câu hỏi · {current.completed?'Đã hoàn thành':'Chưa hoàn thành'}</p></>}
                {flags.training!==false&&<button className="button" data-action="lesson-notes" data-lesson={current.number} onClick={()=>reader.current?.close()}>{icon('edit')} Ghi chú bài học</button>}
              </section>
            </div>
          </dialog>);
  const christmas=skin(home.ui?.theme?.scene)==='christmas';
  const shelf=!!coursePicker&&!skin(home.ui?.theme?.scene);
  if(phone)return <div className="ph-study study-hub">
    {!christmas&&coursePicker}
    <section className="ph-progress">
      {home.ui?.theme&&<span className="ph-mascot"><Companion theme={home.ui.theme}/></span>}
      <h1>Lộ trình học <small>{home.bank} câu hỏi</small></h1>
      <p>Hoàn thành {done}/{total} bài</p>
      {total>0&&<div><progress max={total} value={done} aria-label="Tiến độ khóa học"/>{fmtPercent(done*100/total)}</div>}
    </section>
    {(total>7||query)&&<input type="search" placeholder="Tìm bài học" aria-label="Tìm bài học" value={query} onChange={e=>{search(e.target.value);fold(false)}}/>}
    {visible.map(l=>{
      const open=current===l&&!folded;
      const active=ongoing.find(a=>a.lesson===l.number&&l.pending.includes(a.mode)&&flags[a.mode]!==false);
      const count=active?.answered;
      const pct=showTesting?(l.best??0):l.completed?100:count!=null&&l.count?count*100/l.count:l.best;
      return <article key={l.number} className="ph-lesson" data-open={open} data-complete={l.completed}>
        <button className="ph-summary" data-lesson={l.number} aria-expanded={open} onClick={()=>{
          fold(open);
          if(!open)choose(l);
        }}>
          <LessonArt number={l.number} scene={home.ui?.theme?.scene}/>
          <span><b>Bài {l.number} {l.completed&&icon('check')}</b>
            {topic(l)&&<span>{topic(l)}</span>}
            <small>{l.lockedBy?'Cần trên 70% Testing ở Bài '+l.lockedBy:showTesting?'Điểm Testing cao nhất':l.completed?'Đã hoàn thành':count||pending(l)?(count??0)+'/'+l.count+' câu':l.tested?'Đã kiểm tra':l.practiceScore!=null?'Đã luyện tập':'Chưa học'}</small>
          </span>{icon('chevron')}
        </button>
        <div className="ph-meter"><progress aria-label={'Tiến độ bài '+l.number} value={pct} max="100"/>{fmtPercent(pct)}</div>
        {open&&<div className="ph-actions">
          <button onClick={()=>reader.current?.showModal()}>{icon('book')}Ghi chú</button>
          {modes.map(mode=><button key={mode} disabled={!!l.lockedBy} data-action="start" data-mode={mode} data-lesson={l.number}>
            {mode==='training'?<>{icon('task')}Training</>:<>{icon('clipboard')}Testing</>}
          </button>)}
          <button data-action="history" data-lesson={l.number}>{icon('history')}Lịch sử làm bài</button>
        </div>}
      </article>;
    })}
    {!visible.length&&<p>{total?'Không tìm thấy bài phù hợp.':'Khóa học này chưa có bài học đang mở.'}</p>}
    {lessonReader}
  </div>;
  return <div className="study-hub" data-noel-road={christmas||undefined} data-shelf={shelf||undefined}>
    {christmas?<header className="snow-course">
      <div><h1>{course.name}</h1><strong>{total} bài học · {home.bank} câu hỏi</strong></div>
      <Companion theme={home.ui?.theme}/>
    </header>:shelf?coursePicker:<header className="hub-hero"><h1><CourseLogo course={course}/>{course.name}</h1></header>}
    <div className={'roadmap'+(sparkPractice?' spark-road':'')}>
      <section ref={path} className="road-path" aria-label="Lộ trình học">
        <header><h2>Lộ trình học</h2>{sparkPractice&&!christmas?<b>{home.bank} câu hỏi</b>:<b>{done}/{total} bài</b>}</header>
        {sparkPractice&&!christmas&&total>0&&<strong className="road-total">Đã hoàn thành {done}/{total} bài</strong>}
        {total>0&&<div className="road-meter"><progress max={total} value={done} aria-label="Bài đã hoàn thành"/>{fmtPercent(done*100/total)}</div>}
        {total>0&&<input type="search" value={query} onChange={e=>search(e.target.value)} placeholder="Tìm bài học" aria-label="Tìm bài học"/>}
        {showTesting&&!christmas&&total>0&&<h3>Tiến độ {shelf?'kiểm tra':'Testing'}</h3>}
        <ol>{visible.map(l=>{
          const active=ongoing.find(a=>a.lesson===l.number&&l.pending.includes(a.mode)&&flags[a.mode]!==false);
          const progress=active?.total?100*active.answered/active.total:null;
          return <li key={l.number}>
            <button className="road-step" data-lesson={l.number} aria-pressed={current===l} aria-controls="road-detail" onClick={()=>choose(l)}>
              <span className="road-dot" data-done={l.completed}>{l.lockedBy?icon('locked'):l.completed?icon('check'):l.number}</span>
              <span className="road-card" data-lesson-art={(l.number-1)%6} data-done={l.completed}>
                <Ic3Art name={sparkPractice?sparkArt[(l.number-1)%sparkArt.length]:illustrations[(l.number-1)%illustrations.length]}/>
                {showTesting?<span>
                  <span className="road-count"><b>Bài {l.number}</b><span>{l.lockedBy?'Chưa mở':l.count+' câu'}</span></span>
                  <TestingMeter lesson={l}/>
                </span>:<span><b>{label(l)}</b>
                  {progress!==null?<span className="road-meter"><progress max={100} value={progress} aria-label="Tiến độ lượt đang làm"/>{fmtPercent(progress)}</span>:
                    <small>{icon(l.completed?'check':'clock')}{l.completed?'Đã hoàn thành':pending(l)?'Đang làm':l.tested?'Điểm cao nhất '+fmtPercent(l.best):l.practiceScore!=null?'Đã luyện tập':'Chưa học'}</small>}
                </span>}
              </span>
            </button>
          </li>;
        })}</ol>
        {!visible.length&&<p>{total?'Không tìm thấy bài phù hợp.':'Khóa học này chưa có bài học đang mở.'}</p>}
      </section>
      <section className="road-detail" id="road-detail" ref={detail} tabIndex={-1} aria-label="Chi tiết bài học">
        <button className="road-return" onClick={()=>path.current?.scrollIntoView({block:'start'})}>{icon('left')} Lộ trình học</button>
        {christmas?<header className="snow-lesson" aria-live="polite">
          <h2>{current?label(current)+(!topic(current)&&current.firstSlot?' · Câu '+current.firstSlot+'–'+current.lastSlot:''):total?'Tìm bài học':'Chưa có bài học'}</h2>
          {current&&<b>{current.count} câu hỏi</b>}
        </header>:<div className="road-banner" aria-live="polite"><Companion theme={home.ui?.theme??null}><Ic3Art name="banner"/></Companion>
          <div>{current&&<b>{shelf?course.name:<>Bài {current.number}</>}</b>}
            <h2>{shelf&&current&&<>Bài {current.number} · </>}{current?topic(current)??(sparkPractice&&current.firstSlot?'Câu '+current.firstSlot+'–'+current.lastSlot:current.count+' câu hỏi'):total?'Tìm bài học':'Chọn khóa học khác'}</h2>
            {sparkPractice&&current&&<span className="road-range">
              {topic(current)&&current.firstSlot?'Câu '+current.firstSlot+'–'+current.lastSlot+' · ':''}{current.count} câu hỏi
            </span>}
          </div>
        </div>}
        {current&&<>
          <button className="road-action" onClick={()=>reader.current?.showModal()}>
            <Ic3Art name="book"/><b>Ghi chú</b><span>{current.completed?'Xem lại':'Xem ghi chú'} {icon('right')}</span>
          </button>
          {modes.map(mode=>{
            const training=mode==='training';
            const session=ongoing.find(a=>a.lesson===current.number&&a.mode===mode);
            const resume=current.pending.includes(mode);
            const repeat=training?current.practiceScore!=null:current.tested;
            return <button key={mode} disabled={!!current.lockedBy} className="road-action" data-mode={mode} data-action="start" data-lesson={current.number}>
              {training?<span className="road-symbol">{icon('edit')}</span>:<Ic3Art name="clipboard"/>}
              <b>{shelf?(training?'Luyện tập':'Kiểm tra'):(training?'Training':'Testing')}<small>{training&&sparkPractice?(current.practiceAnswered??0)+'/'+current.count+' câu đã làm':
                resume&&session?session.answered+'/'+session.total+' câu':current.count+' câu'+(!training&&duration?' · '+duration:'')}</small>
                {!training&&showTesting&&<TestingMeter lesson={current}/>}</b>
              <span className={training||resume?'road-primary':'road-outline'}>{icon(current.lockedBy?'locked':'fullscreen')}{current.lockedBy?'Chưa mở':resume?'Tiếp tục':repeat?'Làm lại':'Bắt đầu'}</span>
            </button>;
          })}
          <button className="road-action" data-action="history" data-lesson={current.number}>
            {shelf?<Ic3Art name="clock"/>:<span className="road-symbol">{icon('history')}</span>}<b>Lịch sử làm bài<small>{current.tested?'Cao nhất '+fmtPercent(current.best):'Testing'}</small></b><span>Xem chi tiết {icon('right')}</span>
          </button>
          {sparkPractice&&flags.testing!==false&&<div className="road-goal"><Ic3Art name="medal"/>{current.lockedBy?'Đạt trên 70% Testing ở Bài '+current.lockedBy+' để học tiếp.':(hasNext?'Đạt trên 70% Testing để mở bài tiếp theo. ':'')+'Đạt từ 90% Testing để hoàn thành bài học.'}</div>}
          {lessonReader}
        </>}
      </section>
    </div>
  </div>;
}
