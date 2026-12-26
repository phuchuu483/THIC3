import {thumbnail} from './thumbnails';
import {WarehouseDocks,warehouseCourse} from './warehouse-docks';
import {Voyage} from './voyage';
import {CourseLogo} from './course-logo';
import {ThemeHero} from './theme-art';
import {useContext,type ReactNode} from 'react';
import {PhoneStudy} from './phone';
import {Ic3Roadmap} from './ic3-roadmap';
import {usePageState} from './reload-position';

import type { Course, HomeData, Lesson } from './types';
import { state, icon, fmtPercent } from './shared';

export function isIc3Course(course?: {name:string;majorName?:string}) {
  return /\bic3\b|tin học quốc tế|\bthqt\b/i.test([course?.name,course?.majorName].join(' '));
}
const levelSuffix=/^(.+?)\s+(?:Level|LV)\s*(\d+)$/i;
export const levelOf=(course:Course)=>levelSuffix.exec(course.name)?.[2];
export const familyOf=(course:Course)=>levelSuffix.exec(course.name)?.[1];
export function courseFamilies(courses:Course[]){
 const groups=new Map<string,Course[]>();
 for(const course of courses){
  const family=familyOf(course);
  if(!family)continue;
  if(!groups.has(family))groups.set(family,[]);
  groups.get(family)!.push(course);
 }
 for(const group of groups.values())group.sort((a,b)=>Number(levelOf(a))-Number(levelOf(b)));
 return groups;
}
export const logistics = (course?: {name:string;majorName?:string}) => /logistics?|logictics|kho vận|kho hàng/i.test([course?.majorName,course?.name].join(' '));
const majorTitle = (course: Course) => /^logictics$/i.test(course.majorName) ? 'Logistics' : course.majorName;
function Banner({title,course,caption}:{title:string;course:Course;caption:string}) {
  if(state.home?.course.id===course.id && state.home.ui?.theme) return <ThemeHero title={title} caption={caption} subject={course.majorName+" "+course.name} theme={state.home.ui.theme}/>;
  return <header className="hv-course-banner"><div><p>{caption}</p><h1>{title}</h1></div>
    <img alt="" fetchPriority="high" decoding="async" src={thumbnail(logistics(course)?(title==='Training & Testing'?'/assets/hv-list-logistics.webp':'/assets/hv-catalog-logistics.webp'):'/assets/hv-ic3.webp')} /></header>;
}
function CourseStats({items}:{items:[string,number,string][]}) {
  return <div className="hv-summary">{items.map(([label,value,image])=><div className="tile" key={label}><img loading="lazy" decoding="async" src={thumbnail('/assets/hv-'+image+'.png')} alt=""/><div><strong>{value}</strong><span>{label}</span></div></div>)}</div>;
}
function Progress({done,total}:{done:number;total:number}) {
  const pct=total?Math.round(done*100/total):0;
  return <section className="tile hv-panel hv-progress"><h2>{icon('chart')} Tiến độ khóa học</h2>
    <div><strong className="hv-ring" style={{backgroundImage:'conic-gradient(#407b3e '+pct+'%,#e5e8da 0)'}}><span>{pct}%</span></strong>
    <p><b>{done} / {total}</b><br/>bài đã hoàn thành</p></div><progress value={pct} max={100} aria-label="Tiến độ khóa học" /></section>;
}
export function Catalog({details,levels}:{details:HomeData[];levels:boolean}) {
  const [catalogTab,setCatalogTab]=usePageState('course-pages.catalogTab','subjects');
  const course=state.courses.find(c=>c.id===state.course?.id);
  if(!course) return <div className="tile empty">Chưa có môn học được cấp quyền.</div>;
  const subjects=state.courses.filter(c=>c.major===course.major);
  const families=courseFamilies(subjects);
  const family=familyOf(course);
  const group=family?families.get(family):undefined;
  const cards=levels && group?group:subjects.filter(c=>!familyOf(c));
  const lessons=details.flatMap(h=>h.lessons);
  const majors=Array.from(new Map(state.courses.map(c=>[c.major,c])).values());
  return <div className="hv-course-page"><Banner title={majorTitle(course)} caption="Khóa học" course={course}/>
    <CourseStats items={[['Môn học',subjects.length,'book'],['Bài học',lessons.length,'charts'],['Bài hoàn thành',lessons.filter(l=>l.completed).length,'clock']]}/>
    <div className="hv-course-body"><div className="hv-course-main"><div className="hv-tabs"><button className="button" aria-pressed={catalogTab==='subjects'} onClick={()=>setCatalogTab('subjects')}>Danh sách môn học</button><button className="button" aria-pressed={catalogTab==='roadmap'} onClick={()=>setCatalogTab('roadmap')}>Lộ trình học</button>
      {isIc3Course(course)&&<><button className="button" disabled>Dự án &amp; Thực hành · Chưa hỗ trợ</button><button className="button" aria-pressed={catalogTab==='results'} onClick={()=>setCatalogTab('results')}>Đánh giá &amp; Chứng nhận</button><button className="button" disabled>Tài liệu · Chưa hỗ trợ</button></>}</div><section className="tile hv-panel">
      {majors.length>1 && <nav className="hv-tabs" aria-label="Chọn ngành">{majors.map(m=><button key={m.major} className="button" aria-pressed={m.major===course.major} data-action="catalog" data-id={m.id}>{majorTitle(m)}</button>)}</nav>}
      {catalogTab==='results'?<><h2>Đánh giá &amp; Chứng nhận</h2>{details.map(h=><article key={h.course.id} className="hv-road"><h3><CourseLogo course={h.course}/>{h.course.name}</h3><p>{h.lessons.filter(l=>l.completed).length}/{h.lessons.length} bài hoàn thành</p><button className="button" data-action="course" data-id={h.course.id}>Xem bài và kết quả</button></article>)}</>:catalogTab==='roadmap' ? <><h2>Lộ trình học</h2>{details.map(h=><details className="hv-road" key={h.course.id}><summary><CourseLogo course={h.course}/>{h.course.name} · {h.lessons.length} bài</summary><ol>{h.lessons.map(l=><li key={l.number}>Bài {l.number} · {l.count} câu{l.completed?' · Hoàn thành':''}</li>)}</ol><button className="button" data-action="course" data-id={h.course.id}>Danh sách bài Training</button></details>)}</> : <>
      <h2>{icon('book')} {levels && family?family+' · Chọn level':'Các môn học trong khóa học'}</h2>
      {levels && <button className="button" data-action="catalog" data-id={course.id}>← Danh sách môn học</button>}
      <div className="hv-subject-grid">
        {!levels && [...families].map(([name,group])=><article key={name} className="hv-subject"><img alt="" loading="lazy" decoding="async" src={thumbnail(logistics(group[0])?'/assets/hv-warehouse-cover.webp':'/assets/hv-lab.webp')}/><div><h3><CourseLogo course={group[0]}/>{name}</h3><p>{group.map(s=>'Level '+levelOf(s)).join(' · ')}</p><button className="button primary" data-action="levels" data-id={group[0].id}>Chọn level</button></div></article>)}
        {cards.map(c=>{const h=details.find(item=>item.course.id===c.id);const done=h?.lessons.filter(l=>l.completed).length??0;
          return <article key={c.id} className="hv-subject"><img alt="" loading="lazy" decoding="async" src={thumbnail(logistics(c)?'/assets/hv-warehouse-cover.webp':'/assets/hv-lab.webp')}/><div>
            <h3><CourseLogo course={c}/>{c.name}</h3>{isIc3Course(c)&&<span className="ic3-subject-state">{done && done===h?.lessons.length?'Hoàn thành':h?.lessons.some(l=>l.pending.length||l.tested||l.completed)?'Đang học':'Chưa bắt đầu'}</span>}<progress aria-label={'Tiến độ '+c.name} value={done} max={h?.lessons.length||1}/><p>{done}/{h?.lessons.length??0} bài hoàn thành</p>
            <button className="button primary" data-action="course" data-id={c.id}>{h?.lessons.some(l=>l.tested||l.pending.length||l.completed)?'Tiếp tục học':'Vào học'}</button></div></article>;})}
      </div></>}</section></div><Progress done={lessons.filter(l=>l.completed).length} total={lessons.length}/></div></div>;
}
export function ExerciseList({coursePicker}:{coursePicker?:ReactNode}) {
  const phone=useContext(PhoneStudy);
  const h=state.home;
  const c=state.courses.find(item=>item.id===h?.course.id);
  const flags=h?.ui?.enabled?h.ui.flags:{};
  const modes=(['training','testing'] as const).filter(m=>flags[m]!==false);
  const tab=state.lessonMode==='history'?'history':state.lessonMode&&state.lessonMode!=='overview'&&modes.includes(state.lessonMode)?state.lessonMode:modes[0]??'history';
  const [search,setSearch]=usePageState('course-pages.search','');
  if(!h||!c)return null;
  const title=tab==='training'?'Training':tab==='testing'?'Testing':'Lịch sử Testing';
  const matches=(l:Lesson)=>('bài '+l.number).includes(search.trim().toLocaleLowerCase('vi'));
  const rows=h.lessons.filter(matches);
  if(isIc3Course(c))return <Ic3Roadmap home={h} coursePicker={coursePicker}/>;
  if(!phone&&logistics(c)&&warehouseCourse(c.name)&&(!state.lessonMode||state.lessonMode==='overview'))
    return <WarehouseDocks title={c.name} modes={modes}/>;
  if(logistics(c))return <Voyage key={c.id} home={h} modes={modes} tab={tab} search={search} setSearch={setSearch} levels={!!levelOf(c)}/>;
  return <div className="hv-course-page"><Banner title="Training &amp; Testing" caption={majorTitle(c)+' › '+c.name} course={c}/>
    <CourseStats items={[['Bài học',h.lessons.length,'book'],['Câu hỏi',h.bank,'charts'],['Lượt làm bài',h.stats.count,'clock']]}/>
    <div className="hv-course-body"><div className="hv-course-main"><div className="hv-tabs" aria-label="Loại bài">
      {modes.map(m=><button key={m} className="button" aria-pressed={tab===m} data-action="lesson-tab" data-mode={m}>{m==='training'?'Training':'Testing'}</button>)}
      <button className="button" aria-pressed={tab==='history'} data-action="lesson-tab" data-mode="history">Lịch sử Testing</button></div>
      <section className="tile hv-panel"><header className="hv-list-head"><h2>{icon('clipboard')} {title}</h2>
      <input type="search" aria-label="Tìm bài" placeholder="Tìm bài theo số" value={search} onChange={e=>setSearch(e.target.value)}/></header>
      <ul className="hv-rows">{rows.map(l=><li key={l.number}><img alt="" loading="lazy" decoding="async" src={thumbnail(h.ui?.enabled&&h.ui.illustration?h.ui.illustration:logistics(c)?'/assets/hv-stock.png':'/assets/hv-computer.png')}/>
        <div><h3>{title} · Bài {l.number}</h3><p>{c.name}</p><small>{l.count} câu</small></div>
        <div className="hv-row-end">{tab==='testing'&&l.tested&&<small>Điểm cao nhất {fmtPercent(l.best)}</small>}
        {tab==='training'&&<button className="button quiet" data-action="lesson-notes" data-lesson={l.number}>{icon('edit')} Ghi chú</button>}
        {tab==='history'?<button className="button" data-action="history" data-lesson={l.number}>Xem lịch sử</button>:<button className="button primary" data-action="start" data-mode={tab} data-lesson={l.number}>{l.pending.includes(tab)?'Tiếp tục':tab==='training'?'Làm bài':'Testing'}</button>}</div></li>)}</ul>
      {!rows.length&&<p>{h.lessons.length?'Không tìm thấy bài phù hợp.':'Môn này chưa có bài Training đang mở.'}</p>}</section></div>
      <aside className="hv-course-main"><Progress done={h.lessons.filter(l=>l.completed).length} total={h.lessons.length}/>
        <button className="button" data-action={levelOf(c)?'levels':'catalog'} data-id={c.id}>← {levelOf(c)?'Chọn level':'Danh sách môn học'}</button>
        <button className="button" data-action="student-home">Trang môn học</button></aside></div></div>;
}
