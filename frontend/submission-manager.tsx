import {usePageState} from './reload-position';
import {StructuredAnswer,answerText} from './structured-answer';
import { useEffect, useState } from 'react';
import { fmtTime, fmtPercent, icon } from './shared';
import type { AdminCourse, AdminUser, AttemptDataUnion, Mode, ResultLesson } from './types';

type ReadApi = <T>(path:string,method?:string,body?:unknown) => Promise<T>;
type Row = {id:number; percent:number|null; first:string; last:string; username:string; role:string; course:string; mode:Mode; lesson:number|null; ended:number|null; correct:number|null; size:number; started:number};
type Page = {rows:Row[]; lessons:ResultLesson[]; counts:{total:number;done:number}; total:number; page:number; pageSize:number};
const dayFormat=new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'2-digit',year:'numeric'});
const timeFormat=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const fmtDate=(stamp:number)=>dayFormat.format(stamp)+' '+timeFormat.format(stamp);
const modes = { training:'Training', testing:'Testing', mock:'Thi thử' };

const emptyFilters={search:'',owner:'',course:'',lesson:'',mode:'',status:''};
export function SubmissionManager({api,courses,users}:{api:ReadApi; courses:AdminCourse[];users:AdminUser[]}) {
  const [filters,setFilters] = usePageState('submission-manager.filters',emptyFilters);
  const [page,setPage] = usePageState('submission-manager.page',0);
  const [limit,setLimit]=usePageState('submission-manager.limit',10);
  const [checked,setChecked]=useState(new Map<number,number>());
  const [selecting,setSelecting]=useState(false);
  const selectionPath='/admin/submissions/selection?'+new URLSearchParams(filters);
  useEffect(()=>{
    if(!selecting)return;
    let live=true;
    api<[number,number][]>(selectionPath).then(items=>{
      if(live){setChecked(new Map(items));setError('');}
    }).catch(e=>{if(live)setError(e.message);}).finally(()=>{if(live)setSelecting(false);});
    return ()=>{live=false;};
  },[api,selectionPath,selecting]);
  function resetChecks(){
    setSelecting(false);
    setChecked(new Map());
  }
  function toggle(item:Row,on:boolean){
    const next=new Map(checked);
    if(on)next.set(item.id,item.started);
    else next.delete(item.id);
    setChecked(next);
    setMessage('');
  }
  const [deleting,setDeleting]=useState(false);
  const [message,setMessage]=useState('');
  const [list,setList] = useState<Page|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError] = useState('');
  const [selected,setSelected] = usePageState<number|null>('submission-manager.selected',null);
  const [mobileDetail,setMobileDetail] = usePageState('submission-manager.mobileDetail',false);
  const [refresh,setRefresh] = useState(0);
  const row = loading ? undefined : list?.rows.find(item=>item.id===selected) ?? list?.rows[0];
  useEffect(()=>{
    let live=true;
    const timer=window.setTimeout(async()=>{
      try {
        const query=new URLSearchParams({...filters,page:String(page),limit:String(limit)});
        const result=await api<Page>('/admin/submissions?'+query);
        if(live){
          setPage(result.page);
          setList(result);
          setLoading(false);
          setError('');
        }
      } catch(e) {
        if(live){setLoading(false);setList(null);setError(e instanceof Error?e.message:'Chưa tải được danh sách.');}
      }
    },150);
    return ()=>{live=false;clearTimeout(timer);};
  },[api,filters,page,limit,refresh]);
  useEffect(()=>{
    const sync=()=>{if(!document.hidden)setRefresh(n=>n+1);};
    const timer=window.setInterval(sync,15000);
    window.addEventListener('submissions-refresh',sync);
    document.addEventListener('visibilitychange',sync);
    return ()=>{clearInterval(timer);window.removeEventListener('submissions-refresh',sync);document.removeEventListener('visibilitychange',sync);};
  },[]);
  function filter(key:keyof typeof filters,value:string) {
    if(filters[key]===value)return;
    const next={...filters,[key]:value};
    if(key==='course' && value && !next.lesson.startsWith(value+'-'))next.lesson='';
    if(key==='mode' && value && (value==='mock')!==next.lesson.endsWith('-0'))next.lesson='';
    resetChecks();
    setFilters(next);
    changePage(0);
    setMessage('');
  }
  const owner=users.find(u=>String(u.id)===filters.owner);
  const counts=list?.counts;
  const tabs=[
    {key:'',label:'Tất cả',count:counts?.total},
    {key:'active',label:'Đang làm',count:counts && counts.total-counts.done},
    {key:'done',label:'Lịch sử kết quả',count:counts?.done}
  ];
  const lessons=list?.lessons.filter(item=>
    (!filters.course||String(item.id)===filters.course) &&
    (!filters.mode||(filters.mode==='mock')===(item.lesson===null))
  )??[];
  const ownerName=owner && owner.last+' '+owner.first+' ('+owner.username+')';
  async function remove(scope:'all'|'owner'|'one'|'checked',item?:Row){
    if(deleting || (scope==='owner'&&!owner) || (scope==='one'&&!item))return;
    let path='/admin/submissions';
    let body:object={confirm:'all'};
    let prompt='Xóa toàn bộ bài đã nộp, bài đang làm và danh sách ôn sai của TẤT CẢ tài khoản ở mọi môn, kể cả các lượt ngoài bộ lọc?';
    if(scope==='checked'){
      if(!checked.size || selecting)return;
      path=selectionPath;
      body={items:Array.from(checked)};
      prompt='Xóa '+checked.size+' lượt làm bài đã chọn trên các trang? Những câu sai chỉ thuộc các lượt này cũng sẽ được gỡ khỏi danh sách ôn.';
    }else if(item){
      path+='/'+item.id;
      body={started:item.started};
      prompt='Xóa lượt '+modes[item.mode]+' môn '+item.course+(item.lesson?' · Bài '+item.lesson:'')+
        ' của '+item.username+' bắt đầu lúc '+fmtDate(item.started)+'? Các câu sai chỉ thuộc lượt này cũng sẽ được gỡ khỏi danh sách ôn.';
    }else if(scope==='owner'&&owner){
      path='/admin/users/'+owner.id+'/results';
      body={};
      prompt='Xóa mọi bài đã nộp, bài đang làm và danh sách ôn sai của '+ownerName+' ở tất cả các môn? Tiến độ học và thống kê bài làm sẽ được đặt lại.';
    }
    if(!window.confirm(prompt+' Thao tác này không thể hoàn tác.'))return;
    setDeleting(true);
    setMessage('');
    try{
      const result=await api<{deleted:number;mistakes?:number}>(path,'DELETE',body);
      resetChecks();
      if(!item || row?.id===item.id){setSelected(null);setMobileDetail(false);}
      setMessage('Đã xóa '+result.deleted+' lượt làm bài'+(result.mistakes!=null?' và '+result.mistakes+' mục ôn sai':'')+'.');
      setList(null);
      if(!item)setPage(0);
      setRefresh(n=>n+1);
    }catch(e){
      setError(e instanceof Error?e.message:'Chưa xóa được bài làm.');
    }finally{setDeleting(false);}
  }
  function changePage(next:number){
    setLoading(true);
    setPage(next);
    setSelected(null);
    setMobileDetail(false);
  }
  return <section className={'submission-manager'+(mobileDetail&&row?' show-detail':'')}>
    <header className="work-heading">
      <h1>Quản lý bài làm</h1>
      <button className="button quiet" onClick={()=>setRefresh(n=>n+1)}>Làm mới</button>
    </header>
    <section className="submission-controls" aria-label="Lọc bài làm">
      <nav className="submission-tabs" aria-label="Trạng thái bài làm">
        {tabs.map(tab=><button key={tab.key} aria-pressed={filters.status===tab.key}
          onClick={()=>filter('status',tab.key)}>{tab.label} <b>{tab.count??'…'}</b></button>)}
      </nav>
      <div className="submission-filters">
        <label>Tìm kiếm<input type="search" maxLength={200} placeholder="Tên, tài khoản, môn, bài…" value={filters.search}
          onChange={e=>filter('search',e.target.value)}/></label>
        <label>Người dùng<select value={filters.owner} onChange={e=>filter('owner',e.target.value)}>
          <option value="">Tất cả người dùng</option>
          {users.map(u=><option key={u.id} value={u.id}>{u.last} {u.first} ({u.username})</option>)}
        </select></label>
        <label>Môn học<select value={filters.course} onChange={e=>filter('course',e.target.value)}>
          <option value="">Tất cả môn học</option>
          {courses.map(c=><option key={c.id} value={c.id}>{c.majorName} · {c.name}</option>)}
        </select></label>
        <label>Bài<select value={filters.lesson} onChange={e=>filter('lesson',e.target.value)}>
          <option value="">Tất cả bài</option>
          {lessons.map(l=>{
            const key=l.id+'-'+(l.lesson??0);
            return <option key={key} value={key}>{!filters.course&&l.course+' · '}{l.lesson?'Bài '+l.lesson:'Thi thử'}</option>;
          })}
        </select></label>
        <label>Chế độ<select value={filters.mode} onChange={e=>filter('mode',e.target.value)}>
          <option value="">Tất cả chế độ</option>
          {Object.entries(modes).map(([k,v])=><option key={k} value={k}>{v}</option>)}
        </select></label>
      </div>
      <div className="submission-tools">
        <label><select aria-label="Số mục mỗi trang" value={limit} onChange={e=>{setLimit(Number(e.target.value));changePage(0);}}>
          {[10,20,50].map(n=><option key={n}>{n}</option>)}
        </select> mục mỗi trang</label>
        <button className="button quiet" onClick={()=>{resetChecks();setFilters({...emptyFilters,status:filters.status});changePage(0);setMessage('');}}>Xóa bộ lọc</button>
        <details className="submission-delete">
          <summary>{icon('trash')} Xóa theo tài khoản / toàn bộ</summary>
          <div onClick={e=>e.currentTarget.closest("details")?.removeAttribute("open")}>
            <button disabled={!owner||deleting||selecting} onClick={()=>void remove('owner')}>
              {owner?'Xóa lịch sử của '+ownerName:'Chọn người dùng để xóa lịch sử riêng'}
            </button>
            <button disabled={deleting||selecting} onClick={()=>void remove('all')}>Xóa tất cả bài làm của mọi tài khoản</button>
          </div>
        </details>
      </div>
    </section>
    {message && <p role="status">{message}</p>}
    {error && <p role="alert">{error}</p>}
    <div className="submission-columns">
      <section className="submission-list">
        <h2>{filters.status==='done'?'Lịch sử kết quả':'Danh sách bài làm'} {list&&<small>{list.total} lượt</small>}</h2>
        {loading||!list ? <p>{error?'Chưa có dữ liệu.':'Đang tải…'}</p> : !list.total ? <p>Không tìm thấy bài làm.</p> : <>
          <div className="submission-selection">
            <label>
              <input type="checkbox" disabled={selecting||deleting}
                checked={checked.size===list.total && list.rows.every(r=>checked.get(r.id)===r.started)}
                ref={el=>{if(el)el.indeterminate=checked.size>0&&!el.checked;}}
                onChange={e=>{setMessage('');if(e.target.checked)setSelecting(true);else resetChecks();}}/>
              {selecting?'Đang chọn…':'Chọn tất cả theo bộ lọc ('+list.total+')'}
            </label>
            {checked.size>0 && <>
              <button className="button quiet" disabled={deleting||selecting} onClick={resetChecks}>Bỏ chọn</button>
              <button className="button delete-checked" disabled={deleting||selecting} onClick={()=>void remove('checked')}>
                {icon('trash')} Xóa đã chọn ({checked.size})
              </button>
            </>}
          </div>
          {list.rows.map(item=><div key={item.id} className="submission-entry">
            <label className="submission-check">
              <input type="checkbox" checked={checked.get(item.id)===item.started} disabled={deleting||selecting}
                aria-label={'Chọn bài làm #'+item.id+' của '+item.username} onChange={e=>toggle(item,e.target.checked)}/>
            </label>
            <button className="submission-row" aria-pressed={row?.id===item.id}
              onClick={()=>{setSelected(item.id);setMobileDetail(true);}}>
              <span className="attempt-person">
                {icon('user')}
                <span><strong>{item.last} {item.first}</strong><small>{item.username} · {item.role==='admin'?'Quản trị viên':'Học viên'}</small></span>
                <span className={'pill '+(item.ended===null?'amber':'green')}>{item.ended===null?'Đang làm':'Đã nộp'}</span>
              </span>
              <span className="attempt-course">{icon('book')}<span>{item.course}</span></span>
              <span className="attempt-meta">
                <b>{modes[item.mode]}{item.lesson?' · Bài '+item.lesson:''}</b>
                <span>{item.ended===null?'Bắt đầu':'Nộp lúc'} <time>{fmtDate(item.ended??item.started)}</time></span>
              </span>
              {item.ended!==null && <span className="attempt-result">
                <strong>{item.correct}/{item.size} đúng</strong>
                <progress aria-label="Tỷ lệ trả lời đúng" max={100} value={item.percent??0}/>
                <b>{fmtPercent(item.percent)}</b>
                <span title="Thời gian làm bài">{icon('clock')} {fmtTime(Math.round((item.ended-item.started)/1000))}</span>
              </span>}
            </button>
            <button className="icon-button" disabled={deleting||selecting} aria-label={'Xóa bài làm của '+item.username}
              title="Xóa lượt làm" onClick={()=>void remove('one',item)}>{icon('trash')}</button>
          </div>)}
          {list.total>list.pageSize && <div className="submission-pager">
            <button className="button" disabled={!list.page} onClick={()=>changePage(list.page-1)}>Trước</button>
            Trang {list.page+1}/{Math.ceil(list.total/list.pageSize)}
            <button className="button" disabled={(list.page+1)*list.pageSize>=list.total} onClick={()=>changePage(list.page+1)}>Sau</button>
          </div>}
        </>}
      </section>
      <section className="submission-detail">
        <button className="button submission-back" onClick={()=>setMobileDetail(false)}>{icon('left')}Danh sách bài làm</button>
        <h2>Chi tiết bài làm</h2>
        {row?<SubmissionDetail key={row.id} row={row} api={api} refresh={refresh}/>:<p>Chọn một lượt làm để xem chi tiết.</p>}
      </section>
    </div>
  </section>;
}

function SubmissionDetail({row,api,refresh}:{row:Row;api:ReadApi;refresh:number}) {
  const [data,setData]=useState<AttemptDataUnion|null>(null);
  const [error,setError]=useState('');
  const [index,setIndex]=usePageState('detail:'+row.id,0);
  useEffect(()=>{
    let live=true;
    api<AttemptDataUnion>('/admin/submissions/'+row.id).then(result=>{if(live){setData(result);setError('');}}).catch(e=>{if(live)setError(e.message);});
    return ()=>{live=false;};
  },[api,row.id,row.ended,refresh]);
  if(error || !data) return <p role="status">{error || 'Đang tải chi tiết…'}</p>;
  const safeIndex=Math.min(index,data.questions.length-1);
  const q=data.questions[safeIndex], choice=data.answers[safeIndex], done=data.ended!==null;
  const answered=data.answers.filter(answer=>answer!=null).length;
  const blank=data.size-answered;
  const percent=done?data.percent:(data.size?100*answered/data.size:0);
  return <>
    <div className="submission-owner">
      {icon('user')}
      <div><strong>{row.last} {row.first}</strong><small>{row.username} · {row.role==='admin'?'Quản trị viên':'Học viên'}</small></div>
      <span className={'pill '+(done?'green':'amber')}>{done?'Đã nộp':'Đang làm'}</span>
    </div>
    <div className="submission-subject">
      {icon('book')}<div><b>{row.course}</b><small>{modes[row.mode]}{row.lesson?' · Bài '+row.lesson:''}</small></div>
    </div>
    <dl className="submission-timing">
      <div><dt>Bắt đầu</dt><dd>{fmtDate(data.started)}</dd></div>
      {done && <div><dt>Đã nộp</dt><dd>{fmtDate(data.ended)}</dd></div>}
    </dl>
    <div className="submission-score">
      <div className="submission-summary">
        <div><small>{done?'Câu trả lời đúng':'Đã trả lời'}</small>
          <strong>{done?data.correct:answered}<span> / {data.size}</span></strong>
        </div>
        <b>{fmtPercent(percent)}</b>
      </div>
      <progress aria-label={done?'Tỷ lệ trả lời đúng':'Tiến độ trả lời'} max={100} value={percent}/>
      <div className="submission-breakdown">
        {done && <span className="incorrect">{data.wrong-blank} sai</span>}
        <span>{blank} {done?'bỏ trống':'chưa trả lời'}</span>
        {done && <span className="elapsed">{icon('clock')} Thời gian <b>{fmtTime(data.duration)}</b></span>}
      </div>
    </div>
    <h3>{done?'Kết quả từng câu':'Tiến độ từng câu'}</h3>
    <div className="submission-questions">{data.questions.map((question,i)=>{
      const answered=data.answers[i]!=null;
      const status=done?(answered && data.answers[i]===question.answer?'Đúng':answered?'Sai':'Bỏ trống'):(answered?'Đã chọn':'Chưa chọn');
      return <button key={i} data-status={status} aria-label={'Câu '+(i+1)+' · '+status} aria-pressed={safeIndex===i} onClick={()=>setIndex(i)}>{i+1} {done?(status==='Đúng'?'✓':answered?'×':'–'):answered?'•':'–'}</button>;
    })}</div>
    {q && <article className="submission-answer"><h3>Câu {safeIndex+1}</h3><p>{q.body}</p>{q.image && <img className="question-image" src={q.image} alt="Hình minh họa câu hỏi"/>}
      {q.interaction ? <StructuredAnswer key={q.id} q={q} selected={choice} correct={done?q.answer:undefined} locked/> : <ol type="A">{q.options.map((option,i)=><li key={i}>{option}{i===choice?' ✓ Đã chọn':''}</li>)}</ol>}<p><b>Đã chọn</b> {choice==null?'Chưa trả lời':answerText(q,choice)}</p>
      {done && !q.interaction && q.answer!==undefined && <p><b>Đáp án đúng</b> {answerText(q,q.answer)}</p>}{done && q.explanation && <p><b>Diễn giải</b> {q.explanation}</p>}</article>}
  </>;
}
