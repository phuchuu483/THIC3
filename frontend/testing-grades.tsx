import {useEffect,useState} from 'react';
import type {Api} from './studio-model';
import type {AdminCourse} from './types';
import {softIcon} from './admin-icons';

type Score={lesson:number;correct:number;total:number;id:number;ended:number};
type Student={id:number;name:string;username:string;room:string|null;average:number|null;auto:string|null;effective:string;mode:'auto'|'manual';grade:string|null;revision:number|null;scores:Score[]};
type List={lessons:number[];people:Student[]};
type Review={id:number;author:string|null;stamp:number;comment:string;grade:string|null;average:number|null};
type Miss={lesson:number;number:number|null;topic:string;body:string;image?:string;correct:string;common?:string;total:number;wrong:number;blank:number;explanation?:string};
type Detail={history:Review[];mistakes:Miss[]};
const path='/admin/testing-grades';
const pct=(v:number|null)=>v===null?'—':v.toLocaleString('vi-VN',{maximumFractionDigits:2})+'%';
const percent=(s:Score)=>s.correct*100/s.total;
const label=(m:Miss)=>'Bài '+m.lesson+(m.number?' · Câu '+m.number:'');
const error=(e:unknown)=>e instanceof Error?e.message:'Không tải được bảng điểm.';
const bands=['S','A','B','C','D'];
const selection=(review?:Review)=>review?.grade??'';
function Mark({grade}:{grade:string|null}){
 return <b className="tg-mark" data-grade={grade}>{grade||'—'}</b>;
}
function commentFor(p:Student,misses:Miss[]){
 if(!p.scores.length)return 'Em hãy làm bài Testing đầu tiên để thầy cô theo dõi tiến bộ của em nhé!';
 const best=p.scores.reduce((a,b)=>percent(a)>percent(b)?a:b);
 const start='Em trả lời đúng '+best.correct+'/'+best.total+' câu ở bài '+best.lesson+'. ';
 const m=misses[0];
 if(!m)return start+'Em đã trả lời đúng tất cả các câu đã làm. Hãy tiếp tục phát huy nhé!';
 return start+'Em hãy ôn lại phần '+m.topic.toLowerCase()+' và thử làm lại '+(m.number?'câu '+m.number+' của ':'')+'bài '+m.lesson+' nhé!';
}

export function TestingGrades({api,courses}:{api:Api;courses:AdminCourse[]}){
 const levels=courses.filter(c=>/IC3.*Spark.*Level\s*[123]\b/i.test(c.name)).sort((a,b)=>a.name.localeCompare(b.name));
 const [course,setCourse]=useState(levels[0]?.id),[room,setRoom]=useState('*'),[chosen,choose]=useState(0);
 const [list,setList]=useState<List>(),[detail,setDetail]=useState<Detail>(),[problem,warn]=useState('');
 const [grade,rate]=useState(''),[comment,write]=useState(''),[saving,lock]=useState(false),[version,reload]=useState(0);
 const [saved,notify]=useState(false),[more,expand]=useState(false);
 const people=list?.people??[];
 const rooms=[...new Set(people.map(p=>p.room||''))].sort((a,b)=>b&&a?a.localeCompare(b,'vi',{numeric:true}):b?1:-1);
 const rows=people.filter(p=>room==='*'||(p.room||'')===room);
 const p=rows.find(r=>r.id===chosen)??rows[0];
 const last=detail?.history[0];
 const dirty=!!detail&&(grade!==selection(last)||comment!==(last?.comment||''));
 function change(action:()=>void){
  if(saving||dirty&&!confirm('Bỏ thay đổi chưa lưu của học sinh này?'))return;
  notify(false);warn('');setDetail(undefined);action();
 }
 useEffect(()=>{
  if(!course)return;
  let active=true;
  api<List>(path,'POST',{course,action:'list'}).then(data=>{
   if(!active)return;
   data.people.sort((a,b)=>Number(b.average!==null)-Number(a.average!==null)||a.name.localeCompare(b.name,'vi'));
   setList(data);
  }).catch(e=>{if(active)warn(error(e))});
  return ()=>{active=false};
 },[course,version,api]);
 useEffect(()=>{
  if(!p)return;
  let active=true;
  expand(false);
  api<Detail>(path,'POST',{course,student:p.id,action:'detail'}).then(d=>{
   if(!active)return;
   setDetail(d);rate(selection(d.history[0]));write(d.history[0]?.comment||'');
  }).catch(e=>{if(active)warn(error(e))});
  return ()=>{active=false};
 },[p,course,room,api]);
 async function save(){
  if(!p||!dirty||saving)return;
  lock(true);warn('');
  try{
   await api(path,'POST',{course,student:p.id,action:'save',grade:grade||null,comment,revision:p.revision,attempts:p.scores.map(s=>s.id)});
   notify(true);choose(p.id);setDetail(undefined);setList(undefined);reload(x=>x+1);
  }catch(e){warn(error(e))}finally{lock(false)}
 }
 const hint=p&&detail?commentFor(p,detail.mistakes):'';
 const lessons=[...new Set([...(list?.lessons??[]),...(p?.scores.map(s=>s.lesson)??[])])].sort((a,b)=>a-b);
 if(!course)return <p>Chưa có môn IC3 Spark.</p>;
 return <section className="tg">
  <div className="tg-bar">
   <label>Môn học<select value={course} disabled={saving} onChange={e=>change(()=>{setCourse(Number(e.target.value));setList(undefined);setRoom('*');choose(0)})}>
    {levels.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
   <label>Lớp<select value={room} disabled={saving||!list} onChange={e=>change(()=>{setRoom(e.target.value);choose(0)})}>
    <option value="*">Tất cả lớp</option>{rooms.map(r=><option key={r} value={r}>{r||'Chưa xếp lớp'}</option>)}</select></label>
   <button disabled={saving} onClick={()=>change(()=>{setList(undefined);reload(x=>x+1)})}>Làm mới</button>
  </div>
  {problem&&<p role="alert">{problem}</p>}
  {!list?!problem&&<p role="status">Đang tải bảng điểm…</p>:<div className="tg-board">
   <section className="tg-card">
    <div className="tg-flex"><h2>{softIcon('group')}{room==='*'?'Tất cả lớp':room?'Lớp '+room:'Chưa xếp lớp'}</h2><small>{rows.length} học sinh</small></div>
    <div className="tg-row"><span>Học sinh</span><span>TB</span><span>Loại</span></div>
    <div className="tg-list">{rows.map(r=><button className="tg-row" key={r.id} disabled={saving} aria-pressed={p===r} onClick={()=>{if(p!==r)change(()=>choose(r.id))}}>
     <span>{r.name||r.username}<small>{r.room||'Chưa xếp lớp'} · {r.username}{r.grade?' · GV xếp loại':r.revision?' · Đã đánh giá':''}</small></span>
     <span>{pct(r.average)}</span><Mark grade={r.effective}/>
    </button>)}</div>
    <h3>Thang xếp loại</h3>
    <div className="tg-scale">{['Đúng 100% mọi bài Testing','Từ 90%','75 đến dưới 90%','60 đến dưới 75%','Dưới 60%'].map((t,i)=><span key={t}><Mark grade={bands[i]}/>{t}</span>)}</div>
    <small>Trung bình các bài Testing đã nộp, lấy lần gần nhất của từng bài. Bài chưa làm không tính điểm.</small>
   </section>
   {!p?<p>Chưa có học sinh trong lớp này.</p>:<section className="tg-card">
    <div className="tg-flex tg-hero">
     <div><small>{p.room?'Lớp '+p.room:'Chưa xếp lớp'} · {p.scores.length}/{lessons.length} bài Testing</small>
      <h2>{p.name||p.username}</h2>Trung bình <b>{pct(p.average)}</b></div>
     <img alt="" src="/assets/admin-cat-analyst.jpg"/>
     <div><Mark grade={p.effective}/><small>{p.mode==='manual'?'Giáo viên':'Tự động'}</small></div>
    </div>
    <div className="tg-scores">{lessons.map(n=>{
     const s=p.scores.find(r=>r.lesson===n);
     return <div key={n}>Bài {n}<strong>{s?pct(percent(s)):'—'}</strong>
      <progress max={100} value={s?percent(s):0} aria-label={'Bài '+n}/>
      <small>{s?s.correct+'/'+s.total+' đúng':'Chưa làm'}</small></div>
    })}</div>
    {!detail?!problem&&<p>Đang tải nhận xét…</p>:<>
     <div className="tg-flex"><h2>{softIcon('question')}Câu hay sai</h2><small>Tất cả lần Testing đã nộp</small></div>
     {!detail.mistakes.length&&<p>{p.scores.length?'Không có câu sai hay bỏ trống.':'Chưa có bài Testing để thống kê.'}</p>}
     {detail.mistakes.slice(0,more?undefined:3).map((m,i)=><details key={i}>
      <summary><b>{label(m)}</b> · {m.topic} <strong>{m.wrong?'Sai '+m.wrong+'/'+m.total+' lần':''}{m.blank?' · Bỏ trống '+m.blank+' lần':''}</strong></summary>
      <p><b>{m.body}</b></p>{m.image&&<img src={m.image} alt="Hình minh họa câu hỏi"/>}
      {m.common&&<p>Hay chọn sai · {m.common}</p>}<p><b>Đáp án đúng · {m.correct}</b></p>{m.explanation&&<p>{m.explanation}</p>}
     </details>)}
     {detail.mistakes.length>3&&<button className="tg-link" aria-expanded={more} onClick={()=>expand(!more)}>{more?'Thu gọn':'Xem tất cả ('+detail.mistakes.length+')'}</button>}
     <div className="tg-flex tg-rating"><h2>{softIcon('book')}Đánh giá của giáo viên</h2>
      <select aria-label="Xếp loại" disabled={saving} value={grade} onChange={e=>rate(e.target.value)}>
       <option value="">Tự động</option>{bands.map(g=><option key={g} value={g}>Thủ công · {g}</option>)}
      </select>
     </div>
     <div className="tg-hint"><div className="tg-flex"><b>Nhận xét tự động</b>
      <button className="tg-link" disabled={saving||comment.includes(hint)||comment.length+hint.length+1>500} onClick={()=>write((comment.trim()+' '+hint).trim())}>Dùng nhận xét này ↓</button></div>{hint}</div>
     <label>Giáo viên nhận xét<textarea value={comment} disabled={saving} rows={3} maxLength={500} onChange={e=>write(e.target.value)} placeholder="Viết nhận xét và nội dung em cần ôn thêm…"/></label>
     <div className="tg-flex"><small role="status">{dirty?'Chưa lưu thay đổi':saved?'Đã lưu đánh giá':last?'Đã đánh giá':'Chưa có đánh giá'} · {comment.length}/500</small>
      <button className="tg-save" disabled={!dirty||saving} onClick={save}>{saving?'Đang lưu…':'Lưu đánh giá'}</button></div>
     {last&&<details><summary>Lịch sử đánh giá ({detail.history.length})</summary>
      {detail.history.map(h=><p key={h.id}><small>{new Date(h.stamp).toLocaleString('vi-VN')} · {h.author||'Giáo viên'} · TB {pct(h.average)} · {h.grade?'Giáo viên xếp loại '+h.grade:'Tự động'}</small>{h.comment}</p>)}</details>}
    </>}
   </section>}
  </div>}
 </section>
}
