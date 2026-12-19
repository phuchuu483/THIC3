import {thumbnail} from './thumbnails';
import {softIcon} from './admin-icons';
import {usePageState} from './reload-position';
import {StructuredAnswer,answerText} from './structured-answer';
import {downloadResults} from './submission-export';
import { useEffect, useRef, useState } from 'react';
import { fmtTime, fmtPercent, icon } from './shared';
import type { AdminCourse, AdminUser, AttemptDataUnion, Mode, ResultLesson } from './types';

type ReadApi = <T>(path:string,method?:string,body?:unknown) => Promise<T>;
type Row = {id:number;user:number;answered:number; percent:number|null; first:string; last:string; username:string; role:string; course:string; mode:Mode; lesson:number|null; ended:number|null; correct:number|null; size:number; started:number};
type Page = {rows:Row[]; lessons:ResultLesson[]; counts:{total:number;done:number}; total:number; page:number; pageSize:number};
const dayFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric'});
const timeFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const fmtDate=(stamp:number)=>dayFormat.format(stamp)+' '+timeFormat.format(stamp);
const modes = { training:'Training', testing:'Testing', mock:'Thi thử' };

const emptyFilters={search:'',owner:'',course:'',lesson:'',mode:'',status:'',from:'',to:'',sort:'time',direction:'desc'};
export function SubmissionManager({api,courses,users}:{api:ReadApi; courses:AdminCourse[];users:AdminUser[]}) {
  const [filters,setFilters] = usePageState('submission-manager.filters.v2',emptyFilters);
  const [dates,setDates]=useState(Boolean(filters.from||filters.to));
  const [exporting,setExporting]=useState(false);
  const [expanded,setExpanded]=useState(false);
  const invalid=!!(filters.from&&filters.to&&filters.from>filters.to);
  const [page,setPage] = usePageState('submission-manager.page',0);
  const [limit,setLimit]=usePageState('submission-manager.limit',6);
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
  const matched=list?.rows.find(item=>item.id===selected);
  const row = loading ? undefined : matched ?? list?.rows[0];
  const person=(item:Row)=>users.find(u=>u.id===item.user)?.avatar||(item.role==='admin'?'/assets/admin-profile-avatar.png':'/assets/hv-avatar.png');
  useEffect(()=>{
    if(!loading && selected!==null && !matched){
      setExpanded(false);setMobileDetail(false);setSelected(null);
    }
  },[loading,selected,matched]);
  async function exportList(){
    if(exporting||invalid)return;
    setExporting(true);
    try{
      const result=await api<Row[]>('/admin/submissions?'+new URLSearchParams({...filters,export:'1'}));
      downloadResults([
        ['Mã lượt','Họ và tên','Tài khoản','Môn học','Bài','Chế độ','Trạng thái','Bắt đầu (VN)','Nộp bài (VN)','Thời gian (s)','Số câu','Đã trả lời','Đúng','Sai','Trống','Điểm (%)'],
        ...result.map(r=>[r.id,r.last+' '+r.first,r.username,r.course,r.lesson,modes[r.mode],r.ended?'Đã nộp':'Đang làm',fmtDate(r.started),
          r.ended?fmtDate(r.ended):null,r.ended?Math.round((r.ended-r.started)/1000):null,r.size,r.answered,r.correct,
          r.correct===null?null:r.answered-r.correct,r.size-r.answered,r.percent])
      ]);
      setMessage('Đã xuất '+result.length+' lượt theo bộ lọc.');
    }catch(e){setError(e instanceof Error?e.message:'Không xuất được Excel.');}
    finally{setExporting(false);}
  }
  useEffect(()=>{
    let live=true;
    if(invalid){setList(null);setLoading(false);setError('Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.');return;}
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
    const sync=()=>{if(!document.hidden&&!loading&&!deleting)setRefresh(n=>n+1);};
    const timer=window.setInterval(sync,5000);
    window.addEventListener('submissions-refresh',sync);
    document.addEventListener('visibilitychange',sync);
    return ()=>{clearInterval(timer);window.removeEventListener('submissions-refresh',sync);document.removeEventListener('visibilitychange',sync);};
  },[loading,deleting]);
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
    {key:'',label:'Tất cả bài làm',count:counts?.total},
    {key:'active',label:'Đang làm',count:counts && counts.total-counts.done},
    {key:'done',label:'Đã nộp',count:counts?.done}
  ];
  const lessons=list?.lessons.filter(item=>
    (!filters.course||String(item.id)===filters.course) &&
    (!filters.mode||(filters.mode==='mock')===(item.lesson===null))
  )??[];
  const ownerName=owner && owner.last+' '+owner.first+' ('+owner.username+')';
  async function remove(scope:'all'|'owner'|'one'|'checked',item?:Row){
    if(invalid || deleting || (scope==='owner'&&!owner) || (scope==='one'&&!item))return;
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
    setExpanded(false);
    setLoading(true);
    setPage(next);
    setSelected(null);
    setMobileDetail(false);
  }
  const pages=list?Math.ceil(list.total/list.pageSize):0;
  const start=page*limit;
  const paginate=Array.from(new Set([0,page-1,page,page+1,pages-1])).filter(n=>n>=0&&n<pages).sort((a,b)=>a-b);
  const open=(item:Row)=>{setSelected(item.id);setMobileDetail(true);};
  const icons=['clipboard','edit','check'] as const;
  return <section className={'submission-manager'+(mobileDetail&&row?' show-detail':'')}>
    <nav className="online-summary exam-tabs" aria-label="Trạng thái bài làm">
      {tabs.map((tab,i)=><button key={tab.key} aria-pressed={filters.status===tab.key} onClick={()=>filter('status',tab.key)}>
        <span className="live-icon">{softIcon(icons[i])}</span>
        <span>{tab.label}<strong>{tab.count??'…'}</strong></span>
        {filters.status===tab.key&&<i>{icon('check')}</i>}
      </button>)}
    </nav>
    <section className="submission-controls tile" aria-label="Lọc bài làm">
      <div className="exam-filters">
        <label>{icon('search')}<input type="search" aria-label="Tìm kiếm bài làm" maxLength={200} placeholder="Tên, tài khoản, môn, bài…" value={filters.search}
          onChange={e=>filter('search',e.target.value)}/></label>
        <select aria-label="Người dùng" value={filters.owner} onChange={e=>filter('owner',e.target.value)}>
          <option value="">Người dùng</option>
          {users.map(u=><option key={u.id} value={u.id}>{u.last} {u.first} ({u.username})</option>)}
        </select>
        <select aria-label="Môn học" value={filters.course} onChange={e=>filter('course',e.target.value)}>
          <option value="">Môn học</option>
          {courses.map(c=><option key={c.id} value={c.id}>{c.majorName} · {c.name}</option>)}
        </select>
        <select aria-label="Bài" value={filters.lesson} onChange={e=>filter('lesson',e.target.value)}>
          <option value="">Bài</option>
          {lessons.map(l=>{
            const key=l.id+'-'+(l.lesson??0);
            return <option key={key} value={key}>{!filters.course&&l.course+' · '}{l.lesson?'Bài '+l.lesson:'Thi thử'}</option>;
          })}
        </select>
        <select aria-label="Chế độ" value={filters.mode} onChange={e=>filter('mode',e.target.value)}>
          <option value="">Chế độ</option>
          {Object.entries(modes).map(([k,v])=><option key={k} value={k}>{v}</option>)}
        </select>
        <button className="button" aria-expanded={dates} onClick={()=>setDates(!dates)}>{icon('calendar')}Ngày{(filters.from||filters.to)&&' •'}</button>
        <button className="icon-button" aria-label="Xóa bộ lọc" title="Xóa bộ lọc" onClick={()=>{
          resetChecks();setFilters({...emptyFilters});changePage(0);setDates(false);setMessage('');
        }}>{icon('resetFilter')}</button>
        <button className="button" onClick={()=>setRefresh(n=>n+1)}>{icon('history')} Làm mới</button>
      </div>
      {dates&&<div className="exam-dates">
        <strong>Ngày bắt đầu làm bài (giờ Việt Nam)</strong>
        <label>Từ <input type="date" value={filters.from} max={filters.to} onChange={e=>filter('from',e.target.value)}/></label>
        <label>Đến <input type="date" value={filters.to} min={filters.from} onChange={e=>filter('to',e.target.value)}/></label>
      </div>}
    </section>
    {message && <p role="status">{message}</p>}
    {error && <p role="alert">{error}</p>}
    <div className="submission-columns">
      <section className="submission-list tile">
        <div className="exam-heading">
          <h2>{softIcon('clipboard')}Danh sách bài làm {list&&<small>{list.total} lượt</small>}</h2>
          <div className="exam-actions">
            <select aria-label="Sắp xếp theo" value={filters.sort} onChange={e=>filter('sort',e.target.value)}>
              <option value="time">Bắt đầu</option><option value="score">Điểm</option><option value="progress">Tiến độ</option>
            </select>
            <button className="icon-button" title={filters.direction==='desc'?'Giảm dần':'Tăng dần'} aria-label="Đảo thứ tự" onClick={()=>filter('direction',filters.direction==='desc'?'asc':'desc')}>{filters.direction==='desc'?'↓':'↑'}</button>
            <button className="button" title="Xuất tất cả lượt theo bộ lọc" disabled={exporting||!list?.total||loading||invalid} onClick={()=>void exportList()}>{icon('download')}{exporting?'Đang xuất…':'Excel'}</button>
            <details className="submission-delete">
              <summary>{icon('trash')} Xóa nhiều {icon('chevron')}</summary>
              <div onClick={e=>e.currentTarget.closest('details')?.removeAttribute('open')}>
                <button disabled={!checked.size||deleting||selecting} onClick={()=>void remove('checked')}>Xóa đã chọn ({checked.size})</button>
                <button disabled={!owner||deleting||selecting||invalid} onClick={()=>void remove('owner')}>
                  {owner?'Xóa mọi bài của '+ownerName:'Chọn người dùng để xóa lịch sử riêng'}
                </button>
                <button disabled={deleting||selecting||invalid} onClick={()=>void remove('all')}>Xóa tất cả bài làm của mọi tài khoản</button>
              </div>
            </details>
          </div>
        </div>
        {loading||!list ? <p>{error?'Chưa có dữ liệu.':'Đang tải…'}</p> : !list.total ? <p className="online-empty">Không tìm thấy bài làm.</p> : <>
          {(selecting||checked.size>0)&&<div className="exam-selection">
            <strong>{selecting?'Đang chọn…':'Đã chọn '+checked.size+' lượt trên các trang'}</strong>
            <button className="button" disabled={deleting} onClick={resetChecks}>Bỏ chọn</button>
            <button className="button danger" disabled={deleting||selecting} onClick={()=>void remove('checked')}>Xóa đã chọn</button>
          </div>}
          <div className="submission-grid exam-labels">
            <input type="checkbox" disabled={selecting||deleting} title={'Chọn tất cả theo bộ lọc ('+list.total+')'} aria-label={'Chọn tất cả theo bộ lọc ('+list.total+')'}
              checked={selecting || (checked.size===list.total && list.rows.every(r=>checked.get(r.id)===r.started))}
              ref={el=>{if(el)el.indeterminate=checked.size>0&&!el.checked;}}
              onChange={e=>{setMessage('');if(e.target.checked)setSelecting(true);else resetChecks();}}/>
            <span>Người dùng</span><span>Môn học / Bài</span><span>Tiến độ</span><span>Trạng thái</span>
          </div>
          <div className="exam-rows" key={page}>
          {list.rows.map(item=><div key={item.id} className="submission-grid exam-entry" data-selected={row?.id===item.id}>
            <input type="checkbox" checked={checked.get(item.id)===item.started} disabled={deleting||selecting}
              aria-label={'Chọn bài làm #'+item.id+' của '+item.username} onChange={e=>toggle(item,e.target.checked)}/>
            <button className="exam-row" aria-pressed={row?.id===item.id} onClick={()=>open(item)}>
              <span className="live-person">
                <img loading="lazy" decoding="async" src={thumbnail(person(item))} alt=""/>
                <span><strong>{item.last} {item.first}</strong><small>{item.username}</small></span>
              </span>
              <span><strong>{item.course}</strong><small>{modes[item.mode]}{item.lesson?' · Bài '+item.lesson:''}</small></span>
              <span className="exam-progress">{item.answered}/{item.size}<progress aria-label="Đã trả lời" value={item.answered} max={item.size}/></span>
              <span className="exam-status"><span className={'pill '+(item.ended===null?'amber':'green')}>{item.ended===null?'Đang làm':'Đã nộp'}</span>{item.ended!==null&&<small>{fmtPercent(item.percent)}</small>}</span>
            </button>
            <button className="icon-button" disabled={deleting||selecting} aria-label={'Xóa bài làm của '+item.username}
              title="Xóa lượt làm" onClick={()=>void remove('one',item)}>{icon('trash')}</button>
          </div>)}
          </div>
          <div className="online-pager">
            <small>{start+1}–{Math.min(start+limit,list.total)} trong {list.total} lượt</small>
            <select aria-label="Số mục mỗi trang" value={limit} onChange={e=>{setLimit(Number(e.target.value));changePage(0);}}>
              {[6,10,20,50].map(n=><option key={n} value={n}>{n} / trang</option>)}
            </select>
            <button className="icon-button" aria-label="Trang trước" disabled={!page} onClick={()=>changePage(page-1)}>{icon('left')}</button>
            {paginate.map((n,i)=><span key={n}>{i>0&&n-paginate[i-1]>1&&'… '}<button className="button" aria-current={page===n?'page':undefined} onClick={()=>{if(n!==page)changePage(n);}}>{n+1}</button></span>)}
            <button className="icon-button" aria-label="Trang sau" disabled={page+1>=pages} onClick={()=>changePage(page+1)}>{icon('right')}</button>
          </div>
        </>}
      </section>
      <section className="submission-detail tile">
        <button className="button submission-back" onClick={()=>setMobileDetail(false)}>{icon('left')}Danh sách bài làm</button>
        <div className="exam-heading">
          <h2>{softIcon('eye')}Chi tiết bài làm</h2>
          {row&&<button className="icon-button" aria-label="Phóng to" title="Phóng to" onClick={()=>{setSelected(row.id);setExpanded(true);}}>{icon('expand')}</button>}
        </div>
        {row?<SubmissionDetail key={row.id} row={row} api={api} refresh={refresh} avatar={person(row)} expanded={expanded}
          expand={()=>{setSelected(row.id);setExpanded(true);}} close={()=>setExpanded(false)}/>:<p>Chọn một lượt làm để xem chi tiết.</p>}
      </section>
    </div>
  </section>;
}

function Timer({data}:{data:AttemptDataUnion}){
  const [elapsed,setElapsed]=useState(0);
  useEffect(()=>{
    setElapsed(0);
    if(data.ended!==null)return;
    const start=Date.now();
    const timer=setInterval(()=>setElapsed(Date.now()-start),1000);
    return ()=>clearInterval(timer);
  },[data]);
  const now=data.serverTime+elapsed;
  const taken=data.duration??Math.max(0,Math.floor((Math.min(data.deadline??now,now)-data.started)/1000));
  return <dl className="submission-timing">
    <div><dt>{icon('clock')} Bắt đầu</dt><dd>{fmtDate(data.started)}</dd></div>
    {data.ended!==null&&<div><dt>Đã nộp</dt><dd>{fmtDate(data.ended)}</dd></div>}
    <div><dt>Đã làm</dt><dd>{fmtTime(taken)}</dd></div>
    {data.ended===null&&<div><dt>Còn lại</dt><dd>{data.deadline?fmtTime(Math.max(0,Math.ceil((data.deadline-now)/1000))):'Không giới hạn'}</dd></div>}
  </dl>;
}

function SubmissionDetail({row,api,refresh,avatar,expanded,expand,close}:{
  row:Row;api:ReadApi;refresh:number;avatar:string;expanded:boolean;expand:()=>void;close:()=>void
}){
  const [data,setData]=useState<AttemptDataUnion|null>(null);
  const [error,setError]=useState('');
  const [index,setIndex]=usePageState('detail:'+row.id,0);
  const dialog=useRef<HTMLDialogElement>(null);
  const answer=useRef<HTMLElement>(null);
  useEffect(()=>{
    let live=true;
    api<AttemptDataUnion>('/admin/submissions/'+row.id).then(result=>{
      if(live){setData(result);setError('');}
    }).catch(e=>{if(live)setError(e.message);});
    return ()=>{live=false;};
  },[api,row.id,row.ended,refresh]);
  useEffect(()=>{
    if(expanded&&dialog.current&&!dialog.current.open)dialog.current.showModal();
  },[expanded,!!data,error]);
  if(error || !data) return <p role="status">{error || 'Đang tải chi tiết…'}</p>;
  const safeIndex=Math.min(index,data.questions.length-1);
  const q=data.questions[safeIndex], choice=data.answers[safeIndex], done=data.ended!==null;
  const answered=data.answers.filter(a=>a!=null).length;
  const blank=data.size-answered;
  const percent=done?data.percent:(data.size?100*answered/data.size:0);
  const summary=<>
    <div className="live-person">
      <img src={thumbnail(avatar)} alt=""/>
      <div><strong>{row.last} {row.first}</strong><small>{row.username} · {row.role==='admin'?'Quản trị viên':'Học sinh'}</small></div>
      <span className={'pill '+(done?'green':'amber')}>{done?'Đã nộp':'Đang làm'}</span>
    </div>
    <div className="submission-subject">
      {icon('book')}<div><b>{row.course}</b><small>{modes[row.mode]}{row.lesson?' · Bài '+row.lesson:''}</small></div>
    </div>
    <Timer data={data}/>
    <div className="submission-score">
      <div><strong>{done?'Điểm':'Đã trả lời'}</strong><b>{done?fmtPercent(percent):answered+' / '+data.size+' · '+fmtPercent(percent)}</b></div>
      <progress aria-label={done?'Tỷ lệ trả lời đúng':'Tiến độ trả lời'} max={100} value={percent}/>
    </div>
    <h3>Câu hỏi</h3>
    <div className="submission-questions">{data.questions.map((question,i)=>{
      const filled=data.answers[i]!=null;
      const status=done?(filled&&data.answers[i]===question.answer?'Đúng':filled?'Sai':'Bỏ trống'):(filled?'Đã chọn':'Chưa chọn');
      return <button key={i} data-status={status} aria-label={'Câu '+(i+1)+' · '+status} aria-pressed={expanded&&safeIndex===i}
        onClick={()=>{
          setIndex(i);
          if(!expanded)expand();
          else answer.current?.scrollIntoView({block:'nearest'});
        }}>{i+1}</button>;
    })}</div>
    <div className="exam-legend">
      <span>{done?data.correct+' đúng':answered+' đã trả lời'}</span>
      {done&&<span className="incorrect">{data.wrong-blank} sai</span>}
      <span>{blank} {done?'bỏ trống':'chưa trả lời'}</span>
    </div>
  </>;
  const dismiss=()=>dialog.current?.close();
  return <>
    {!expanded&&<>{summary}<button className="button primary exam-open" onClick={expand}>{icon('eye')} Xem chi tiết bài làm</button></>}
    {expanded&&<dialog ref={dialog} className="exam-dialog" aria-label="Chi tiết bài làm" onClose={close}>
      <div className="dialog-head"><h2>{softIcon('eye')}Chi tiết bài làm</h2><button className="icon-button" aria-label="Thu nhỏ" onClick={dismiss}>{icon('cross')}</button></div>
      <div className="exam-full">
        <aside>{summary}</aside>
        {q&&<article ref={answer} className="submission-answer">
          <div className="exam-heading"><h3>Câu {safeIndex+1} / {data.size}</h3>
            <div className="exam-actions">
              <button className="icon-button" aria-label="Câu trước" disabled={!safeIndex} onClick={()=>setIndex(safeIndex-1)}>{icon('left')}</button>
              <button className="icon-button" aria-label="Câu sau" disabled={safeIndex+1>=data.size} onClick={()=>setIndex(safeIndex+1)}>{icon('right')}</button>
            </div>
          </div>
          <p>{q.body}</p>{q.image&&<img className="question-image" loading="lazy" decoding="async" src={q.image} alt="Hình minh họa câu hỏi"/>}
          {q.interaction?<StructuredAnswer key={q.id} q={q} selected={choice} correct={done?q.answer:undefined} locked/>:
           <ol type="A">{q.options.map((option,i)=><li key={i} className={i===choice?'picked':''}>{option}{i===choice?' ✓ Đã chọn':''}</li>)}</ol>}
          <p><b>Đã chọn</b> {choice==null?'Chưa trả lời':answerText(q,choice)}</p>
          {done&&!q.interaction&&q.answer!==undefined&&<p><b>Đáp án đúng</b> {answerText(q,q.answer)}</p>}
          {done&&q.explanation&&<p><b>Diễn giải</b> {q.explanation}</p>}
        </article>}
      </div>
    </dialog>}
  </>;
}
