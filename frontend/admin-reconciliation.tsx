import {useEffect,useState} from 'react';
import type {RewardApi} from './user-rewards';

const fields={attempts:'Lượt làm',submitted:'Đã nộp',coins:'Xu',points:'Điểm',xp:'EXP đã ghi',rewards:'Giao dịch thưởng',days:'Ngày học'};
const plans={pending:'Chờ xử lý',d1:'Ưu tiên D1',local:'Ưu tiên máy trường',separate:'Giữ riêng',exclude:'Loại khỏi kế hoạch chuyển'};
const kinds={unknown:'Chưa phân loại',real:'Tài khoản thật',test:'Tài khoản thử'};
const reasons={ready:'Đủ điều kiện thử',identity:'Chưa khớp định danh',unreviewed:'Chưa có quyết định',stale:'Cần xác minh lại',decision:'Chưa chọn nguồn cho tài khoản thật',ambiguous:'Cần phân biệt các bài trùng giờ'};
const sides={d1:'D1',local:'Máy trường',both:'Hai nguồn'};
const status={same:'Khớp kết quả',different:'Lệch kết quả',local:'Chỉ máy trường',d1:'Chỉ D1',ambiguous:'Trùng mốc thời gian'};
type Plan=keyof typeof plans;
type Kind=keyof typeof kinds;
type Metrics=Record<keyof typeof fields,number|null>;
type Attempt={aid:number;subject:string|null;course:number;mode:string;lesson:number|null;started:number;ended:number|null;correct:number|null;total:number};
type Entry={seq:number;admin:number;stamp:number;kind:Kind;plan:Plan;note:string};
type Account={id:string;uid:number;username:string|null;created:number;role:string;version:string;side:keyof typeof sides;identity:string;eligibility:keyof typeof reasons;
 d1:Metrics|null;local:Metrics|null;conflict:boolean;diff:number;stale:boolean;kind:Kind;plan:Plan;history:Entry[];
 attempts:{d1:Attempt|null;local:Attempt|null;status:keyof typeof status}[]};
type Report={rows:Account[];checked:number;plan:{ready:number;token:string};trial?:{accounts:number;attempts:number;submitted:number;skipped:number;ran:boolean}};
const date=(n:number)=>new Date(n).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
const fmt=(n?:number|null)=>n==null?'—':n.toLocaleString('vi-VN');
function Result({a}:{a:Attempt|null}){
 return a?<span>#{a.aid} · {a.ended==null?'Đang làm':fmt(a.correct)+'/'+a.total}
  {a.ended!=null&&<small>{date(a.ended)}</small>}</span>:<span>—</span>;
}
function Detail({row,rows,busy,save,jump}:{row:Account;rows:Account[];busy:boolean;save:(x:object)=>void;jump:(id:string)=>void}){
 const [kind,classify]=useState<Kind>(row.kind);
 const [plan,choose]=useState<Plan>(row.plan);
 const [note,write]=useState('');
 const [diffOnly,filter]=useState(false);
 const [limit,more]=useState(10);
 const last=row.history[0];
 const visible=row.attempts.filter(a=>!diffOnly||a.status!=='same');
 const available=(p:Plan)=>p==='pending'||p==='separate'||(p==='exclude'?kind==='test':kind==='real'&&row.side==='both');
 const related=rows.filter(r=>r.side!==row.side&&r.side!=='both'&&(r.uid===row.uid||row.username&&r.username?.toLowerCase()===row.username.toLowerCase()));
 return <article className="rc-card">
  <h3>{row.username||'Chưa có tên'} <small>#{row.uid} · {row.role==='admin'?'Quản trị viên':'Học sinh'}</small></h3>
  <small>{sides[row.side]} · Tạo lúc {date(row.created)} (UTC+7)</small>
  <strong className="rc-status">{reasons[row.eligibility]}</strong>
  {row.identity==='collision'&&<div className="rc-warn">Trùng ID hoặc tên nhưng khác thông tin định danh. Hai hồ sơ được giữ riêng.
   {related.map(r=><div key={r.id}>
    <button disabled={busy} onClick={()=>jump(r.id)}>Xem {sides[r.side]} · #{r.uid} {r.username} →</button>
    <small>Khác {[r.uid!==row.uid?'ID':'',r.username!==row.username?'tên đăng nhập':'',r.created!==row.created?'thời điểm tạo':'',r.role!==row.role?'vai trò':''].filter(Boolean).join(', ')}.</small>
   </div>)}</div>}
  {row.stale&&<p className="rc-warn">Dữ liệu đã thay đổi sau lần lưu trước. Hãy xét lại phương án.</p>}
  <div className="rc-grid rc-label"><span>Chỉ số</span><span>D1</span><span>Máy trường</span></div>
  {(Object.keys(fields) as (keyof Metrics)[]).map(k=><div key={k} className={'rc-grid'+(row.d1?.[k]!==row.local?.[k]?' rc-diff':'')}>
   <span>{fields[k]}</span><b>{fmt(row.d1?.[k])}</b><b>{fmt(row.local?.[k])}</b>
  </div>)}
  <small>— Không có bản ghi. EXP đã ghi chỉ tính dữ liệu trong bảng learner_xp.</small>
  <details className="rc-section">
   <summary>Bài làm · {row.diff} mục cần kiểm tra</summary>
   <p>So theo môn, bài, chế độ, thời điểm bắt đầu, kết thúc và số câu đúng. Không so nội dung từng đáp án.</p>
   <label><input type="checkbox" checked={diffOnly} onChange={e=>filter(e.target.checked)}/> Chỉ xem mục cần kiểm tra</label>
   {!!visible.length&&<div className="rc-grid rc-label"><span>Bài làm</span><span>D1</span><span>Máy trường</span></div>}
   {visible.slice(0,limit).map(({d1,local,status:s})=>{
    const a=(d1??local)!;
    return <div key={d1?'d'+d1.aid:'l'+a.aid} className={'rc-grid'+(s==='same'?'':' rc-diff')}>
     <span>{a.subject||'Môn #'+a.course} · {a.lesson?'Bài '+a.lesson:'Toàn môn'}
      <small>{a.mode==='training'?'Training':a.mode==='mock'?'Thi thử':'Testing'} · {date(a.started)}</small><b>{status[s]}</b></span>
     <Result a={d1}/><Result a={local}/>
    </div>;
   })}
   {!visible.length&&<p>Không có bài làm trong danh sách này.</p>}
   {limit<visible.length&&<button onClick={()=>more(limit+20)}>Xem thêm</button>}
  </details>
  <section className="rc-section">
   <h3>Phương án xử lý</h3>
   <div className="rc-choice">
    <label>Phân loại<select disabled={busy} value={kind} onChange={e=>{classify(e.target.value as Kind);choose('pending')}}>
     {Object.entries(kinds).map(([v,s])=><option key={v} value={v}>{s}</option>)}</select></label>
    <label>Phương án<select disabled={busy} value={plan} onChange={e=>choose(e.target.value as Plan)}>
     {(Object.keys(plans) as Plan[]).filter(available).map(v=><option key={v} value={v}>{plans[v]}</option>)}</select></label>
   </div>
   <small>Chỉ ưu tiên một nguồn khi tài khoản thật khớp đủ định danh. Tài khoản thử có thể loại khỏi kế hoạch chuyển.</small>
   <label>Lý do {plan!=='pending'?'(bắt buộc)':''}<textarea maxLength={300} rows={2} disabled={busy} value={note} placeholder="Ghi căn cứ xác minh, không nhập mật khẩu hoặc mã máy." onChange={e=>write(e.target.value)}/></label>
   <div className="rc-bar"><small>Chỉ lưu quyết định trên máy giáo viên. Không sửa ví, bài làm hoặc tài khoản.</small>
    <button className="rc-go" disabled={busy||!available(plan)||plan!=='pending'&&!note.trim()} onClick={()=>save({id:row.id,version:row.version,seq:last?.seq??0,kind,plan,note})}>Lưu phương án</button></div>
  </section>
  {last&&<details className="rc-section"><summary>Lịch sử · {row.history.length} lượt gần nhất</summary>
   {row.history.map(h=><p key={h.seq}><b>{kinds[h.kind]} · {plans[h.plan]}</b><small>{date(h.stamp)} · Admin #{h.admin}</small>{h.note}</p>)}
  </details>}
 </article>;
}

export function Reconciliation({api,back}:{api:RewardApi;back:()=>void}){
 const [report,set]=useState<Report>();
 const [id,select]=useState('');
 const [query,search]=useState('');
 const [filter,change]=useState('all');
 const [busy,wait]=useState(false);
 const [message,tell]=useState('');
 async function load(data?:object,trial=false){
  wait(true);tell(data?'Đang xác minh lại hai nguồn…':'Đang đọc D1 và máy trường…');
  try{
   const result=await api<Report>('/admin/storage/reconcile','POST',trial?{action:'trial',token:report?.plan.token}:data?{action:'save',...data}:{action:'review'});
   set(result);tell(trial?'Đã kiểm tra điều kiện đồng bộ.':data?'Đã lưu phương án trên máy giáo viên.':'Đã đối chiếu hai nguồn.');
   if(data){change('all');search('')}
  }catch(e){tell((e as Error).message)}finally{wait(false)}
 }
 useEffect(()=>{void load()},[]);
 const rows=report?.rows??[];
 const pending=(r:Account)=>r.plan==='pending'||r.kind==='unknown';
 const filters=[['all','Tất cả',rows],['ready','Đủ điều kiện',rows.filter(r=>r.eligibility==='ready')],['conflict','Khác dữ liệu',rows.filter(r=>r.conflict)],['collision','Trùng định danh',rows.filter(r=>r.identity==='collision')],['pending','Chờ xử lý',rows.filter(pending)],['test','Thử nghiệm',rows.filter(r=>r.kind==='test')],['real','Tài khoản thật',rows.filter(r=>r.kind==='real')]] as const;
 const list=(filters.find(f=>f[0]===filter)?.[2]??rows).filter(r=>(r.username+' #'+r.uid).toLowerCase().includes(query.trim().toLowerCase()));
 const row=list.find(r=>r.id===id)??list[0];
 return <section className="rc" aria-label="Đối soát dữ liệu">
  <div className="rc-bar"><button disabled={busy} onClick={back}>← Trang chủ</button>
   <button className="rc-go" disabled={busy} onClick={()=>load()}>Đọc lại hai nguồn</button></div>
  <h2>Đối soát dữ liệu</h2>
  <p>Chỉ đọc · {report?date(report.checked)+' (UTC+7) · ':''}Mỗi cặp khớp tính một dòng. Hồ sơ chưa khớp hiển thị riêng.</p>
  {report&&<strong>D1 · {rows.filter(r=>r.d1).length} tài khoản　 Máy trường · {rows.filter(r=>r.local).length} tài khoản　 Khớp định danh · {rows.filter(r=>r.side==='both').length} cặp</strong>}
  <div role="status" className="rc-status">{message}</div>
  {report&&<>
   <section className="rc-card">
    <div className="rc-bar">
     <strong>Đồng bộ thử PostgreSQL · {report.plan.ready}/{rows.length} hồ sơ đủ điều kiện</strong>
     <button className="rc-go" disabled={busy||!report.plan.ready} onClick={()=>load(undefined,true)}>Chạy thử trên máy</button>
    </div>
    <small>Chỉ dùng tài khoản thật đã xác minh và nguồn đã chọn. Kiểm tra xu, điểm, EXP và kết quả bài làm trong bộ nhớ rồi hoàn tác. Không tải lên Neon từ trang này.</small>
    {report.trial?.ran&&<p role="status">Đã đối chiếu và hoàn tác {report.trial.accounts} hồ sơ, {report.trial.attempts} lượt làm, gồm {report.trial.submitted} bài đã nộp. Bỏ qua {report.trial.skipped} hồ sơ.</p>}
   </section>
   <div className="rc-filters">{filters.map(([v,s,a])=><button key={v} disabled={busy} aria-pressed={filter===v} onClick={()=>change(v)}>{s} <b>{a.length}</b></button>)}</div>
   <div className="rc-body"><aside className="rc-card">
    <input type="search" disabled={busy} aria-label="Tìm tài khoản" placeholder="Tìm tên đăng nhập hoặc ID" value={query} onChange={e=>search(e.target.value)}/>
    <div className="rc-list">{list.map(r=><button key={r.id} disabled={busy} aria-pressed={row?.id===r.id} onClick={()=>select(r.id)}>
     <strong>#{r.uid} · {r.username||'Chưa có tên'}</strong><small>{sides[r.side]} · {kinds[r.kind]}</small>
     <small>{r.stale?'Cần xét lại':plans[r.plan]} · {r.identity==='collision'?'Trùng định danh':r.conflict?'Có khác biệt':'Khớp'}</small>
    </button>)}</div>
    {!list.length&&<p>Không có tài khoản phù hợp.</p>}
   </aside>
   {row&&<Detail key={row.id+':'+report.checked} row={row} rows={rows} busy={busy} jump={v=>{change('all');search('');select(v)}} save={data=>load(data)}/>}
   </div>
  </>}
 </section>;
}
