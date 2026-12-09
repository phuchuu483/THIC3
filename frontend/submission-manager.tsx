import {StructuredAnswer,answerText} from './structured-answer';
import { useEffect, useState } from 'react';
import { fmtDate, icon } from './shared';
import type { AdminCourse, AttemptDataUnion, Mode } from './types';

type ReadApi = <T>(path:string,method?:string,body?:unknown) => Promise<T>;
type Row = {id:number; first:string; last:string; username:string; role:string; course:string; mode:Mode; lesson:number|null; ended:number|null; correct:number|null; size:number; started:number};
type Page = {rows:Row[]; total:number; page:number; pageSize:number};
const modes = { training:'Training', testing:'Testing', mock:'Thi thử' };

export function SubmissionManager({api,courses}:{api:ReadApi; courses:AdminCourse[]}) {
  const [filters,setFilters] = useState({search:'',course:'',mode:'',status:''});
  const [page,setPage] = useState(0);
  const [limit,setLimit]=useState(10);
  const [deleting,setDeleting]=useState(false);
  const [message,setMessage]=useState('');
  const [list,setList] = useState<Page|null>(null);
  const [error,setError] = useState('');
  const [selected,setSelected] = useState<number|null>(null);
  const [mobileDetail,setMobileDetail] = useState(false);
  const [refresh,setRefresh] = useState(0);
  const row = list?.rows.find(item=>item.id===selected) ?? list?.rows[0];
  useEffect(()=>{
    let live=true;
    const timer=window.setTimeout(async()=>{
      try {
        const query=new URLSearchParams({...filters,page:String(page),limit:String(limit)});
        const result=await api<Page>('/admin/submissions?'+query);
        if(live) {setPage(result.page);setList(result);setError('');}
      } catch(e) {if(live) setError(e instanceof Error?e.message:'Chưa tải được danh sách.');}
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
    setFilters({...filters,[key]:value});setPage(0);setList(null);setSelected(null);setMobileDetail(false);
  }
  async function remove(item?:Row) {
    const prompt=item?'Xóa lượt '+modes[item.mode]+' của '+item.username+' bắt đầu '+fmtDate(item.started)+'?':
      'Xóa tất cả bài làm của mọi tài khoản, kể cả bài đang làm và danh sách ôn sai, trên toàn bộ các trang và bộ lọc?';
    if(deleting || !window.confirm(prompt))return;
    setDeleting(true);setMessage('');
    try{
      const result=await api<{deleted:number}>('/admin/submissions'+(item?'/'+item.id:''),'DELETE',item?{started:item.started}:{confirm:'all'});
      if(!item || selected===item.id){setSelected(null);setMobileDetail(false);}
      setMessage('Đã xóa '+result.deleted+' bài làm.');setRefresh(n=>n+1);
    }catch(e){setError(e instanceof Error?e.message:'Chưa xóa được bài làm.');}
    finally{setDeleting(false);}
  }
  return <section className={'submission-manager'+(mobileDetail?' show-detail':'')}>
    <h1>Quản lý bài làm</h1>
    <div className="submission-filters">
      <input type="search" aria-label="Tìm tên hoặc tài khoản" placeholder="Tìm tên hoặc tài khoản…" value={filters.search} onChange={e=>filter('search',e.target.value)}/>
      <select aria-label="Môn học" value={filters.course} onChange={e=>filter('course',e.target.value)}><option value="">Tất cả môn học</option>{courses.map(c=><option key={c.id} value={c.id}>{c.majorName} · {c.name}</option>)}</select>
      <select aria-label="Chế độ" value={filters.mode} onChange={e=>filter('mode',e.target.value)}><option value="">Tất cả chế độ</option>{Object.entries(modes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
      <select aria-label="Trạng thái" value={filters.status} onChange={e=>filter('status',e.target.value)}><option value="">Tất cả trạng thái</option><option value="active">Đang làm</option><option value="done">Đã nộp</option></select>
      <button className="button quiet" onClick={()=>setRefresh(n=>n+1)}>Làm mới</button>
    </div>
    <div className="submission-tools"><label><select aria-label="Số mục mỗi trang" value={limit} onChange={e=>{setLimit(Number(e.target.value));setPage(0);}}>{[10,20,50].map(n=><option key={n}>{n}</option>)}</select> mục mỗi trang</label>
      <button className="button danger" disabled={deleting} onClick={()=>void remove()}>Xóa tất cả bài làm</button></div>
    {message && <p role="status">{message}</p>}
    {error && <p role="alert">{error}</p>}
    <div className="submission-columns"><section className="submission-list"><h2>Danh sách bài làm</h2>
      {!list ? <p>{error?'Chưa có dữ liệu.':'Đang tải…'}</p> : !list.total ? <p>Không tìm thấy bài làm.</p> : <>
        <div className="submission-grid submission-labels"><b>Người làm bài</b><b>Bài làm</b><b>Kết quả</b></div>
        {list.rows.map(item=><div key={item.id} className="submission-entry"><button className="submission-grid submission-row" aria-pressed={row?.id===item.id} onClick={()=>{setSelected(item.id);setMobileDetail(true);}}>
          <span><b>{item.last} {item.first}</b><small>{item.username}{item.role==='admin'?' · Admin':''}</small></span>
          <span><b>{item.course}</b><small>{modes[item.mode]}{item.lesson && ' · Bài '+item.lesson}</small><small>{fmtDate(item.started)}</small></span>
          <span>{item.ended!==null && <b>{item.correct}/{item.size}</b>}<small>{item.ended===null?'Đang làm':'Đã nộp'}</small></span>
        </button><button className="icon-button" disabled={deleting} aria-label={'Xóa bài làm của '+item.username} title="Xóa bài làm" onClick={()=>void remove(item)}>{icon('trash')}</button></div>)}
        {list.total>list.pageSize && <div className="submission-pager"><button className="button" disabled={!list.page} onClick={()=>setPage(list.page-1)}>Trước</button>Trang {list.page+1}/{Math.ceil(list.total/list.pageSize)}<button className="button" disabled={(list.page+1)*list.pageSize>=list.total} onClick={()=>setPage(list.page+1)}>Sau</button></div>}
      </>}
    </section><section className="submission-detail">
      <button className="button submission-back" onClick={()=>setMobileDetail(false)}>{icon('left')}Danh sách bài làm</button>
      <h2>Chi tiết bài làm</h2>{row ? <SubmissionDetail key={row.id} row={row} api={api} refresh={refresh}/> : <p>Chọn một lượt làm để xem chi tiết.</p>}
    </section></div>
  </section>;
}

function SubmissionDetail({row,api,refresh}:{row:Row;api:ReadApi;refresh:number}) {
  const [data,setData]=useState<AttemptDataUnion|null>(null);
  const [error,setError]=useState('');
  const [index,setIndex]=useState(0);
  useEffect(()=>{
    let live=true;
    api<AttemptDataUnion>('/admin/submissions/'+row.id).then(result=>{if(live){setData(result);setError('');}}).catch(e=>{if(live)setError(e.message);});
    return ()=>{live=false;};
  },[api,row.id,row.ended,refresh]);
  if(error || !data) return <p role="status">{error || 'Đang tải chi tiết…'}</p>;
  const q=data.questions[index], choice=data.answers[index], done=data.ended!==null;
  return <>
    <div className="submission-owner">{icon('user')}<div><strong>{row.last} {row.first}</strong><small>{row.username}{row.role==='admin'?' · Admin':''} · {row.course} · {modes[row.mode]}</small></div></div>
    <p>Bắt đầu {fmtDate(data.started)}{data.ended!==null && <> · Đã nộp {fmtDate(data.ended)}</>}</p>
    <div className="submission-score"><strong>{done?data.correct+'/'+data.size:'Đang làm'}</strong>
      <span>{done?data.correct+' đúng · '+data.wrong+' sai':data.answers.filter(v=>v!==null).length+'/'+data.size+' câu đã trả lời'}</span>
      {done && <progress aria-label="Tỷ lệ trả lời đúng" max={100} value={data.percent??0}/>}</div>
    <h3>{done?'Kết quả từng câu':'Tiến độ từng câu'}</h3>
    <div className="submission-questions">{data.questions.map((question,i)=>{
      const answered=data.answers[i]!=null;
      const status=done?(answered && data.answers[i]===question.answer?'Đúng':answered?'Sai':'Bỏ trống'):(answered?'Đã chọn':'Chưa chọn');
      return <button key={i} data-status={status} aria-label={'Câu '+(i+1)+' · '+status} aria-pressed={index===i} onClick={()=>setIndex(i)}>{i+1} {done?(status==='Đúng'?'✓':answered?'×':'–'):answered?'•':'–'}</button>;
    })}</div>
    {q && <article className="submission-answer"><h3>Câu {index+1}</h3><p>{q.body}</p>{q.image && <img className="question-image" src={q.image} alt="Hình minh họa câu hỏi"/>}
      {q.interaction ? <StructuredAnswer key={q.id} q={q} selected={choice} correct={done?q.answer:undefined} locked/> : <ol type="A">{q.options.map((option,i)=><li key={i}>{option}{i===choice?' ✓ Đã chọn':''}</li>)}</ol>}<p><b>Đã chọn</b> {choice==null?'Chưa trả lời':answerText(q,choice)}</p>
      {done && !q.interaction && q.answer!==undefined && <p><b>Đáp án đúng</b> {answerText(q,q.answer)}</p>}{done && q.explanation && <p><b>Diễn giải</b> {q.explanation}</p>}</article>}
  </>;
}
