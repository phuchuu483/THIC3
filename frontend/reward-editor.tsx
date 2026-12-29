import {useEffect,useRef,useState} from 'react'
import type {AdminUser,RewardRule} from './types'
import type {CatalogRow} from './shop-manager'
import type {Api} from './studio-model'
import {channels,Conditions,objectives,periods,when} from './reward-conditions'

const blank:RewardRule={channel:'claim',event:'',start:0,end:0,limit:0,hidden:false,match:'all',course:0,period:'month',metric:'points',top:0,training:0,testing:0,score:0,streak:0,issued:0,settled:false}
type History={issued:number;courses:{id:number;name:string}[];issues:{owner:number|null;stamp:number;channel:RewardRule['channel']}[];requests:{owner:number;stamp:number}[]}
const localTime=(ms:number)=>ms?new Date(ms+25200000).toISOString().slice(0,16):''
export function RewardEditor({item,api,users,close,saved,approve}:{item:CatalogRow;api:Api;users:AdminUser[];close:()=>void;saved:()=>void;approve:(owner:number)=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 const [r,set]=useState(item.rule??blank),[info,load]=useState<History>(),[error,report]=useState(''),[busy,lock]=useState(false)
 const path='/admin/reward-access/'+item.id
 useEffect(()=>{
  const el=ref.current!
  el.showModal()
  let live=true
  api<History>(path).then(data=>{if(live)load(data)}).catch(e=>{if(live)report(e.message)})
  return ()=>{live=false;el.close()}
 },[path,api])
 const name=(id:number|null)=>users.find(u=>u.id===id)?.username??(id?'#'+id:'Tài khoản đã xóa')
 const patch=(v:Partial<RewardRule>)=>set({...r,...v})
 const canHide=['code','admin','auto','locked'].includes(r.channel)
 async function save(rule:RewardRule|null){
  if(busy||!info)return
  if((!rule||info.requests.length)&&!confirm((rule?'Lưu lại sẽ xóa các yêu cầu chờ duyệt.':'Khôi phục cách nhận mặc định và xóa yêu cầu chờ duyệt.')+' Tiếp tục?'))return
  lock(true);report('')
  try{await api(path,'PUT',{version:item.version,rule});saved()}
  catch(e){report(e instanceof Error?e.message:'Không thể lưu.');lock(false)}
 }
 function number(k:'limit'|'top'|keyof typeof objectives,label:string){
  return <label key={k}>{label}<input type="number" min="1" max={k==='score'?100:k==='limit'?2147483647:k==='streak'?36500:100000} placeholder="Không áp dụng" value={r[k]||''} onChange={e=>patch({[k]:Number(e.target.value)})}/></label>
 }
 return <dialog className="goods-editor reward-editor" ref={ref} aria-labelledby="access-title" onCancel={e=>{e.preventDefault();if(!busy)close()}}>
  <form onSubmit={e=>{e.preventDefault();void save(r)}}>
   <header className="dialog-head"><h2 id="access-title">Điều kiện · {item.title}</h2><button type="button" aria-label="Đóng" disabled={busy} className="icon-button" onClick={close}>×</button></header>
   {!!info?.requests.length&&<section><h3>Chờ duyệt ({info.requests.length})</h3>
    {info.requests.map(q=><div className="reward-request" key={q.owner}>{name(q.owner)} · {when(q.stamp)}
     <button type="button" className="button" disabled={busy} onClick={()=>approve(q.owner)}>Duyệt tặng</button>
     <button type="button" className="button" disabled={busy} onClick={async()=>{
      lock(true)
      try{load(await api<History>(path,'POST',{owner:q.owner,stamp:q.stamp}))}
      catch(e){report(e instanceof Error?e.message:'Không thể từ chối.')}finally{lock(false)}
     }}>Từ chối</button></div>)}</section>}
   <fieldset disabled={busy}><legend>Phát hành</legend>
    <label>Hình thức nhận<select value={r.channel} onChange={e=>patch({channel:e.target.value as RewardRule['channel'],hidden:false})}>
     {Object.entries(channels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label>Tên sự kiện<input maxLength={80} value={r.event} placeholder="Ví dụ · Tết Lumi" onChange={e=>patch({event:e.target.value})}/></label>
    {(['start','end'] as const).map(k=><label key={k}>{k==='start'?'Bắt đầu':'Kết thúc'} (giờ Việt Nam)<input type="datetime-local" required={k==='end'&&r.channel==='auto'} defaultValue={localTime(r[k])} onChange={e=>patch({[k]:e.target.value?Date.parse(e.target.value+'+07:00'):0})}/></label>)}
    {number('limit','Tổng số suất')}
    <small>Đã trao {info?.issued??r.issued} suất theo điều kiện · Kho còn {item.stock}. Mỗi người sở hữu một bản. Lượt đã trao vẫn được tính sau khi thu hồi hoặc sửa điều kiện.</small>
    {canHide&&<label className="access-check"><input type="checkbox" checked={r.hidden} onChange={e=>patch({hidden:e.target.checked})}/>Ẩn trong cửa hàng</label>}
    <small className="access-wide">Chỉ cho phép hình thức đã chọn. Giá đổi xu và kho được sửa ở mục Chỉnh sửa. Skin vẫn cần các bậc trước.</small>
   </fieldset>
   <fieldset disabled={busy}><legend>Điều kiện học tập</legend>
    <label>Cách kết hợp<select value={r.match} onChange={e=>patch({match:e.target.value as RewardRule['match']})}><option value="all">Tất cả điều kiện</option><option value="any">Ít nhất một điều kiện</option></select></label>
    <label>Phạm vi<select value={r.course} onChange={e=>patch({course:Number(e.target.value)})}><option value={0}>Toàn trường</option>{info?.courses.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    {number('top','Top bảng xếp hạng')}
    <label>Xếp theo<select value={r.metric} onChange={e=>patch({metric:e.target.value as RewardRule['metric']})}><option value="points">Điểm</option><option value="coins">Xu</option></select></label>
    <label>Chu kỳ<select value={r.period} onChange={e=>patch({period:e.target.value as RewardRule['period']})}>{Object.entries(periods).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
    {(Object.keys(objectives) as (keyof typeof objectives)[]).map(k=>number(k,objectives[k]))}
    <small className="access-wide">Để trống mốc không dùng. Số bài đã nộp và điểm Testing cao nhất tính từ lúc bắt đầu. Chuỗi dài nhất tính trên toàn tài khoản. Thời gian và số suất luôn bắt buộc khi đã đặt.</small>
    {r.channel==='auto'&&<small className="access-wide">Cần Top tuần hoặc tháng. Chốt ngay trước giờ kết thúc, ưu tiên hạng cao. Hệ thống trao khi mở ví hoặc danh mục quản trị lần tiếp theo.</small>}
   </fieldset>
   <Conditions rule={{...r,issued:info?.issued??r.issued}}/>
   <details><summary>Lịch sử trao theo điều kiện · 50 lượt gần nhất</summary>{info?.issues.map((q,i)=><p key={i}>{name(q.owner)} · {channels[q.channel]} · {when(q.stamp)}</p>)}</details>
   {error&&<p role="alert">{error}</p>}
   <footer>{item.rule&&<button className="button" type="button" disabled={busy||!info} onClick={()=>save(null)}>Khôi phục mặc định</button>}<button className="button primary" disabled={busy||!info}>Lưu điều kiện</button></footer>
  </form>
 </dialog>
}
