import {points,scoreTone} from './submission-score';
import {thumbnail} from './thumbnails';
import {softIcon} from './admin-icons';
import {usePageState} from './reload-position';
import {StructuredAnswer,answerText} from './structured-answer';
import {DeviceChoices,hasDeviceChoices,QuestionImage} from './device-choices';
import {downloadResults} from './submission-export';
import { useEffect, useRef, useState } from 'react';
import { fmtTime, icon } from './shared';
import type { AdminCourse, AdminUser, AttemptDataUnion, Mode, ResultLesson } from './types';

type ReadApi = <T>(path:string,method?:string,body?:unknown) => Promise<T>;
type Row = {room?:string|null;id:number;user:number;answered:number; percent:number|null; first:string; last:string; username:string; role:string; course:string; mode:Mode; lesson:number|null; ended:number|null; correct:number|null; size:number; started:number};
type Student=Pick<Row,'id'|'user'|'first'|'last'|'username'|'role'|'started'|'room'>;
type Change=Student & {lesson:number|null;previous:number|null;previousId:number;course:string};
type HistoryItem=Pick<Row,'id'|'user'|'course'|'lesson'|'mode'|'started'|'ended'|'size'> & {courseId:number;turn:number;reported:number|null;answered:number|null};
const lessonName=(lesson:number|null)=>lesson===null?'—':'Bài '+lesson;
function since(start:number){
  const seconds=Math.max(0,Math.floor((Date.now()-start)/1000));
  return seconds<60?seconds+' giây trước':Math.floor(seconds/60)+' phút trước';
}
type Page = {changes:Change[];rows:Row[]; lessons:(ResultLesson & {minSize:number;maxSize:number})[];
  withClasses:boolean;facets:{mode:Mode;room:string|null;amount:number}[]; counts:{total:number;done:number}; total:number; page:number; pageSize:number};
const dayFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric'});
const timeFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const fmtDate=(stamp:number)=>dayFormat.format(stamp)+' '+timeFormat.format(stamp);
const modes = { training:'Training', testing:'Testing' };

const classLabel=(student:Student)=>student.room===undefined?'':student.room?'Lớp '+student.room:'Chưa có lớp';
function Score({course,correct,size}:{course:string;correct:number;size:number}){
  const value=points(correct);
  return <strong className="attempt-points" data-tone={scoreTone(course,value)}>Điểm {value}/{points(size)}</strong>;
}

const emptyFilters={room:'',search:'',course:'',lesson:'',mode:'',status:'active',from:'',to:'',sort:'time',direction:'desc'};
type ManagerProps={api:ReadApi;courses:AdminCourse[];users:AdminUser[]};
export function SubmissionManager({api,courses,users}:ManagerProps) {
  const openCourses=courses.filter(c=>c.active);
  if(!openCourses.length)return <section className="submission-manager monitor"><p className="tile" role="status">Chưa có môn học nào đang mở.</p></section>;
  // Never restore filters or a pinned attempt from a previously available course set.
  const scope='submission-manager.v6.'+openCourses.map(c=>c.id).join('-');
  return <CourseSubmissions key={scope} scope={scope} api={api} courses={openCourses} users={users}/>;
}

function CourseSubmissions({api,courses,users,scope}:ManagerProps & {scope:string}) {
  const defaults={...emptyFilters,course:String(courses[0].id)};
  const [filters,setFilters] = usePageState(scope+'.filters',defaults);
  const [dates,setDates]=useState(Boolean(filters.from||filters.to));
  const [exporting,setExporting]=useState(false);
  const [expanded,setExpanded]=useState(false);
  const invalid=!!(filters.from&&filters.to&&filters.from>filters.to);
  const [page,setPage] = usePageState(scope+'.page',0);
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
  const [pin,setPin]=usePageState<Student|null>(scope+'.pin',null);
  const [mobileDetail,setMobileDetail] = usePageState(scope+'.mobileDetail',false);
  const [refresh,setRefresh] = useState(0);
  const fetching=useRef(false);

  const row=pin?(list?.rows.find(r=>r.id===pin.id)??pin):(loading?undefined:list?.rows[0]);
  const highlighted=list?.rows.find(r=>r.id===row?.id)??list?.rows.find(r=>r.user===row?.user);
  const person=(item:Student)=>users.find(u=>u.id===item.user)?.avatar||(item.role==='admin'?'/assets/admin-profile-avatar.png':'/assets/hv-avatar.png');
  async function exportList(){
    if(exporting||invalid)return;
    setExporting(true);
    try{
      const result=await api<Row[]>('/admin/submissions?'+new URLSearchParams({...filters,export:'1'}));
      downloadResults([
        ['Mã lượt','Họ và tên','Tài khoản',...(list?.withClasses?['Lớp']:[]),'Môn học','Bài','Chế độ','Trạng thái','Bắt đầu (VN)','Nộp bài (VN)','Thời gian (s)','Số câu','Đã trả lời','Đúng','Sai','Trống','Điểm','Điểm tối đa'],
        ...result.map(r=>[r.id,r.last+' '+r.first,r.username,...(list?.withClasses?[classLabel(r)]:[]),r.course,r.lesson,modes[r.mode],r.ended?'Đã nộp':'Đang làm',fmtDate(r.started),
          r.ended?fmtDate(r.ended):null,r.ended?Math.round((r.ended-r.started)/1000):null,r.size,r.answered,r.correct,
          r.correct===null?null:r.answered-r.correct,r.size-r.answered,r.correct===null?null:points(r.correct),points(r.size)])
      ]);
      setMessage('Đã xuất '+result.length+' lượt theo bộ lọc.');
    }catch(e){setError(e instanceof Error?e.message:'Không xuất được Excel.');}
    finally{setExporting(false);}
  }
  useEffect(()=>{
    let live=true;
    if(invalid){setList(null);setLoading(false);setError('Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.');return;}
    const timer=window.setTimeout(async()=>{
      fetching.current=true;
      try {
        const query=new URLSearchParams({...filters,monitor:'1',page:String(page),limit:String(limit)});
        const result=await api<Page>('/admin/submissions?'+query);
        if(live){
          setPage(result.page);
          setList(result);
          setLoading(false);
          setError('');
        }
      } catch(e) {
        if(live){setLoading(false);setList(null);setError(e instanceof Error?e.message:'Chưa tải được danh sách.');}
      }finally{if(live)fetching.current=false;}
    },150);
    return ()=>{live=false;fetching.current=false;clearTimeout(timer);};
  },[api,filters,page,limit,refresh]);
  useEffect(()=>{

    const sync=()=>{if(!document.hidden&&navigator.onLine!==false&&!loading&&!deleting&&!fetching.current)setRefresh(n=>n+1);};
    const timer=window.setInterval(sync,5000);
    window.addEventListener('monitor-progress',sync);
    window.addEventListener('online',sync);
    window.addEventListener('submissions-refresh',sync);
    document.addEventListener('visibilitychange',sync);
    return ()=>{clearInterval(timer);
      window.removeEventListener('monitor-progress',sync);
      window.removeEventListener('online',sync);
      window.removeEventListener('submissions-refresh',sync);document.removeEventListener('visibilitychange',sync);};
  },[loading,deleting]);
  function filter(key:keyof typeof filters,value:string) {
    if(filters[key]===value)return;
    const next={...filters,[key]:value};
    if(key==='course' && value && !next.lesson.startsWith(value+'-'))next.lesson='';
    resetChecks();
    setFilters(next);
    changePage(0);
    setMessage('');
  }
  const [deleteTarget,setDeleteTarget]=useState('');
  const owner=users.find(u=>String(u.id)===deleteTarget);
  const counts=list?.counts;
  const rooms=new Map<string,number>();
  const modeTotals={training:0,testing:0};
  for(const {mode,room,amount} of list?.facets??[]){
    const key=room||'none';
    if(!filters.room||filters.room===key)modeTotals[mode]+=amount;
    if(!filters.mode||filters.mode===mode)rooms.set(key,(rooms.get(key)??0)+amount);
  }
  if(filters.room&&!rooms.has(filters.room))rooms.set(filters.room,0);
  const roomKeys=[...rooms.keys()].sort((a,b)=>a.localeCompare(b,'vi',{numeric:true}));
  const tabs=[

    {key:'active',label:'Đang làm',count:counts && counts.total-counts.done},
    {key:'done',label:'Đã nộp',count:counts?.done}
  ];
  const lessons=list?.lessons.filter(item=>
    String(item.id)===filters.course &&
    item.lesson!==null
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
      if(!item || row?.id===item.id){setPin(null);setMobileDetail(false);}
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
    setPin(null);
    setMobileDetail(false);
  }
  const pages=list?Math.ceil(list.total/list.pageSize):0;
  const start=page*limit;
  const paginate=Array.from(new Set([0,page-1,page,page+1,pages-1])).filter(n=>n>=0&&n<pages).sort((a,b)=>a-b);
  const open=(item:Student)=>{setPin(item);setMobileDetail(true);};
  return <section className={'submission-manager monitor'+(mobileDetail&&row?' show-detail':'')}>
    <section className="submission-controls tile" aria-label="Lọc bài làm">
      <div className="monitor-commands">
        <label>{icon('search')}<input type="search" aria-label="Tìm kiếm bài làm" maxLength={200} placeholder="Tên, tài khoản, môn, bài…" value={filters.search}
          onChange={e=>filter('search',e.target.value)}/></label>
        <button className="button" aria-expanded={dates} onClick={()=>setDates(!dates)}>{icon('calendar')}Ngày{(filters.from||filters.to)&&' •'}</button>
        <button className="button" aria-label="Xóa bộ lọc" title="Xóa bộ lọc" onClick={()=>{
          resetChecks();setFilters({...defaults,status:filters.status});changePage(0);setDates(false);setMessage('');
        }}>{icon('resetFilter')} Xóa bộ lọc</button>
        <button className="button" onClick={()=>setRefresh(n=>n+1)}>{icon('history')} Làm mới</button>
        <button className="button monitor-excel" title="Xuất tất cả lượt theo bộ lọc" disabled={exporting||!list?.total||loading||invalid} onClick={()=>void exportList()}>{icon('download')}{exporting?'Đang xuất…':'Xuất Excel'}</button>
      </div>
      <div className="monitor-tools">
        <select aria-label="Khóa học" value={filters.course} onChange={e=>filter('course',e.target.value)}>
          {courses.map(c=><option key={c.id} value={c.id}>{c.majorName} · {c.name}</option>)}
        </select>
        {(list?.withClasses||filters.room)&&<select aria-label="Lớp" value={filters.room} onChange={e=>filter('room',e.target.value)}>
          <option value="">Tất cả lớp</option>
          {roomKeys.map(k=><option key={k} value={k}>{k==='none'?'Chưa có lớp':'Lớp '+k} ({rooms.get(k)})</option>)}
        </select>}
        <select aria-label="Bài" value={filters.lesson} onChange={e=>filter('lesson',e.target.value)}>
          <option value="">Tất cả bài</option>
          {lessons.map(l=>{
            const key=l.id+'-'+(l.lesson??0);
            return <option key={key} value={key}>{lessonName(l.lesson)} · {l.minSize===l.maxSize?l.minSize:l.minSize+'–'+l.maxSize} câu</option>;
          })}
        </select>
        <select aria-label="Chế độ" value={filters.mode} onChange={e=>filter('mode',e.target.value)}>
          <option value="">Tất cả chế độ</option>
          {Object.entries(modes).map(([k,v])=><option key={k} value={k}>{v} ({modeTotals[k as Mode]})</option>)}
        </select>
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
      <div className="monitor-left">
      <section className="submission-list tile">
        <div className="exam-heading">
          <nav className="monitor-tabs" aria-label="Trạng thái bài làm">
            {tabs.map(tab=><button key={tab.key} aria-pressed={filters.status===tab.key} onClick={()=>filter('status',tab.key)}>
              {tab.label} <b>{tab.count??'…'}</b>
            </button>)}
          </nav>
          <div className="exam-actions">
            <select aria-label="Sắp xếp theo" value={filters.sort} onChange={e=>filter('sort',e.target.value)}>
              <option value="time">Bắt đầu</option><option value="score">Điểm</option><option value="progress">Tiến độ</option>
            </select>
            <button className="icon-button" title={filters.direction==='desc'?'Giảm dần':'Tăng dần'} aria-label="Đảo thứ tự" onClick={()=>filter('direction',filters.direction==='desc'?'asc':'desc')}>{filters.direction==='desc'?'↓':'↑'}</button>

            <details className="submission-delete" onToggle={e=>{if(!e.currentTarget.open)setDeleteTarget('')}}>
              <summary>{icon('trash')} Xóa nhiều {icon('chevron')}</summary>
              <div onClick={e=>{if((e.target as Element).closest('button'))e.currentTarget.closest('details')?.removeAttribute('open')}}>
                <button disabled={!checked.size||deleting||selecting} onClick={()=>void remove('checked')}>Xóa đã chọn ({checked.size})</button>
                <select aria-label="Chọn học sinh để xóa lịch sử" value={deleteTarget} onChange={e=>setDeleteTarget(e.target.value)}>
                  <option value="">Chọn người dùng để xóa lịch sử</option>
                  {users.map(u=><option key={u.id} value={u.id}>{u.last} {u.first} (#{u.id})</option>)}
                </select>
                <button disabled={!owner||deleting||selecting||invalid} onClick={()=>void remove('owner')}>
                  {owner?'Xóa mọi bài của '+ownerName:'Xóa lịch sử riêng'}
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
            <span>Học sinh</span><span>Bài làm</span><span>Chế độ</span><span>Tiến độ</span><span>Thời gian</span>
          </div>
          <div className="exam-rows" key={page}>
          {list.rows.map(item=>{
            const change=list.changes?.find(c=>c.id===item.id);
            return <div key={item.id} className="submission-grid exam-entry" data-selected={highlighted?.id===item.id}>
            <input type="checkbox" checked={checked.get(item.id)===item.started} disabled={deleting||selecting}
              aria-label={'Chọn bài làm #'+item.id+' của '+item.username} onChange={e=>toggle(item,e.target.checked)}/>
            <button className="exam-row" aria-pressed={highlighted?.id===item.id} onClick={()=>open(item)}>
              <span className="live-person">
                <img loading="lazy" decoding="async" src={thumbnail(person(item))} alt=""/>
                <span><strong>{item.last} {item.first}</strong><small>{classLabel(item)&&<b className="monitor-class">{classLabel(item)}</b>}</small></span>
              </span>
              <span><strong>{change&&<span className="monitor-prev">{lessonName(change.previous)} → </span>}{lessonName(item.lesson)}</strong><small>{item.course}</small></span>
              <span className={'monitor-mode '+item.mode}>{modes[item.mode]}</span>
              <span className="exam-progress">{item.answered}/{item.size} <b>{Math.round(100*item.answered/(item.size||1))}%</b><progress aria-label="Đã trả lời" value={item.answered} max={item.size}/></span>
              <span className="monitor-time">{fmtTime(Math.floor(((item.ended??Date.now())-item.started)/1000))}
                {item.ended!==null&&item.correct!==null?<Score course={item.course} correct={item.correct} size={item.size}/>:!filters.status&&<small>Đang làm</small>}</span>
            </button>
            <button className="icon-button" disabled={deleting||selecting} aria-label={'Xóa bài làm của '+item.username}
              title="Xóa lượt làm" onClick={()=>void remove('one',item)}>{icon('trash')}</button>
          </div>;})}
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
        <section className="monitor-changes tile">
          <h2>{icon('history')} Vừa chuyển bài</h2>
          {!list?.changes?.length&&<div className="monitor-empty">{softIcon('folder')} Chưa có lượt chuyển bài trong giờ qua.</div>}
          {list?.changes?.map(c=><button key={c.id} title={c.course+' · Xem bài trước'} onClick={()=>open({...c,id:c.previousId})}>
            <img src={thumbnail(person(c))} alt=""/><span><strong>{c.last} {c.first}</strong><small>{classLabel(c)}</small></span>
            <span>{lessonName(c.previous)} → <b>{lessonName(c.lesson)}</b></span><small>{since(c.started)}</small>
          </button>)}
        </section>
      </div>
      <div className="submission-detail">
        <section className="tile">
        <button className="button submission-back" onClick={()=>setMobileDetail(false)}>{icon('left')}Danh sách bài làm</button>
        <div className="exam-heading">
          <h2><span aria-hidden="true">📌</span> Đang theo dõi</h2>
          {row&&<button className="icon-button" aria-label="Phóng to" title="Phóng to" onClick={()=>{setPin(row);setExpanded(true);}}>{icon('expand')}</button>}
        </div>
        {row?<StudentMonitor key={row.user} defaultFirst={!pin&&filters.status==='done'} pin={setPin} row={row} api={api} refresh={refresh} avatar={person(row)} expanded={expanded}
          expand={()=>setExpanded(true)} close={()=>setExpanded(false)}/>:<p>Chọn một lượt làm để xem chi tiết.</p>}
        </section>

      </div>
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

type DetailProps={api:ReadApi;refresh:number;avatar:string;expanded:boolean;expand:()=>void;close:()=>void};
function StudentMonitor({row,pin,defaultFirst,...props}:DetailProps & {defaultFirst:boolean;row:Student;pin:(student:Student)=>void}){
  const {api,refresh}=props;
  const [history,setHistory]=useState<HistoryItem[]|null>(null);
  const [error,setError]=useState('');
  const user=row.user;
  useEffect(()=>{
    let valid=true;
    api<HistoryItem[]>('/admin/submissions?history=1&owner='+user).then(items=>{
      if(valid){setHistory(items);setError('');}
    }).catch(e=>{if(valid)setError(e.message);});
    return ()=>{valid=false;};
  },[api,user,refresh,row.id]);
  const selected=history?.find(h=>h.id===row.id);
  const courseHistory=history?.filter(h=>h.courseId===selected?.courseId)??[];
  const byLesson=courseHistory.filter(h=>h.lesson===selected?.lesson);
  const attempts=byLesson.filter(h=>h.mode===selected?.mode).sort((a,b)=>a.turn-b.turn);
  const viewed=defaultFirst&&attempts[0]?.ended?attempts[0]:selected;
  useEffect(()=>{
    if(defaultFirst&&viewed&&viewed.id!==row.id)pin({...row,id:viewed.id});
  },[defaultFirst,viewed,row,pin]);
  if(!history)return <p role="status">{error||'Đang tải lịch sử…'}</p>;
  const active=courseHistory.filter(h=>h.ended===null).sort((a,b)=>(b.reported??0)-(a.reported??0))[0];
  const lessonOptions=[...new Set(courseHistory.map(h=>h.lesson))].sort((a,b)=>(a??Infinity)-(b??Infinity));
  const modeOptions=[...new Set(byLesson.map(h=>h.mode))];
  const choose=(id:number)=>pin({...row,id});
  const controls=<>
    <div className="live-person monitor-person">
      <img src={thumbnail(props.avatar)} alt=""/>
      <div><strong>{row.last} {row.first}</strong>
        <small>{classLabel(row)&&<b className="monitor-class">{classLabel(row)}</b>}</small>
      </div>
      {viewed&&<b className="monitor-state" data-done={!!viewed.ended}>{viewed.ended?'Đã nộp':'Chưa nộp'}</b>}
      {active&&active.id!==row.id&&<button className="button" onClick={()=>choose(active.id)}>{active.reported?'Xem trực tiếp':'Xem bài đang làm'}</button>}
    </div>
    {viewed&&<div className="monitor-history">
      <label>Bài<select value={viewed.lesson??''} onChange={e=>{
        const items=courseHistory.filter(h=>String(h.lesson??'')===e.target.value);
        const first=items.find(h=>h.mode===viewed.mode&&h.turn===1)??items.find(h=>h.turn===1);
        if(first)choose(first.id);
      }}>
        {lessonOptions.map(n=><option key={n??''} value={n??''}>{lessonName(n)}</option>)}
      </select></label>
      <label>Chế độ<select value={viewed.mode} onChange={e=>{
        const first=byLesson.find(h=>h.mode===e.target.value&&h.turn===1);
        if(first)choose(first.id);
      }}>
        {modeOptions.map(m=><option key={m} value={m}>{modes[m]}</option>)}
      </select></label>
      <label>Lần làm bài<select value={viewed.id} onChange={e=>choose(Number(e.target.value))}>
        {attempts.map(h=><option key={h.id} value={h.id}>Lần {h.turn}</option>)}
      </select></label>
      <label>Thời gian<select value={viewed.id} onChange={e=>choose(Number(e.target.value))}>
        {attempts.map(h=><option key={h.id} value={h.id}>{fmtDate(h.started)}</option>)}
      </select></label>
    </div>}
    {error&&<p role="alert">{error}</p>}
  </>;
  if(!viewed)return <>{controls}<p>Không tìm thấy lượt làm này.</p>
    {history.length>0&&<button className="button" onClick={()=>choose(history[0].id)}>Xem lượt gần nhất</button>}</>;
  return <SubmissionDetail key={viewed.id} {...props} row={viewed} controls={controls}
    expand={()=>{pin(row);props.expand();}}/>;
}

function SubmissionDetail({row,api,refresh,controls,expanded,expand,close}:DetailProps & {row:HistoryItem;controls:React.ReactNode}){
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
  },[api,row.id,row.ended,row.ended===null?refresh:0]);
  useEffect(()=>{
    if(expanded&&dialog.current&&!dialog.current.open)dialog.current.showModal();
  },[expanded,!!data,error]);
  if(error || !data) return <>{controls}<p role="status">{error || 'Đang tải chi tiết…'}</p></>;
  const safeIndex=Math.min(index,data.questions.length-1);
  const q=data.questions[safeIndex], choice=data.answers[safeIndex], done=data.ended!==null;
  const answered=data.answers.filter(a=>a!=null).length;
  const blank=data.size-answered;
  const percent=data.size?100*answered/data.size:0;
  const summary=<>
    {controls}
    <div className="submission-subject">
      {icon('book')}<div><b>{row.course}</b><small>{modes[row.mode]} · {lessonName(row.lesson)} · Lần {row.turn}</small></div>
      {done&&<Score course={row.course} correct={data.correct} size={data.size}/>}
    </div>
    {expanded&&<Timer data={data}/>}
    <div className="submission-score">
      <div><strong>{answered}/{data.size} câu</strong><b>{Math.round(percent)}%</b></div>
      <progress aria-label="Tiến độ trả lời" max={100} value={percent}/>
    </div>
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
          <p>{q.body}</p>{!q.interaction&&!hasDeviceChoices(q)&&<QuestionImage q={q}/>}
          {hasDeviceChoices(q)?<DeviceChoices q={q} selected={choice} correct={done?q.answer:undefined} locked/>:
           q.interaction?<StructuredAnswer key={q.id} q={q} selected={choice} correct={done?q.answer:undefined} locked/>:
           <ol type="A">{q.options.map((option,i)=><li key={i} className={i===choice?'picked':''}>{option}{i===choice?' ✓ Đã chọn':''}</li>)}</ol>}
          <p><b>Đã chọn</b> {choice==null?'Chưa trả lời':answerText(q,choice)}</p>
          {done&&!q.interaction&&q.answer!==undefined&&<p><b>Đáp án đúng</b> {answerText(q,q.answer)}</p>}
          {done&&q.explanation&&<p><b>Diễn giải</b> {q.explanation}</p>}
        </article>}
      </div>
    </dialog>}
  </>;
}
