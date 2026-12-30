import {useEffect,useState} from 'react';
import type {RewardApi} from './user-rewards';

type Student={id:number;name:string;username:string;checked:number|null;waiting:number;retry:number|null};
type Status={origin:string|null;auto:boolean;automatic:boolean;hybrid?:boolean;wallets?:boolean;continuity?:boolean;last:null|{time:number;sent:number;received:number;wallets:number;error?:boolean;rooms?:number;updated?:boolean;drafts?:{changes:number;conflicts:number}};students:Student[]};
type Preview={token:string;checks:{id:number;reason?:string}[]};
const time=(t:number)=>new Date(t).toLocaleString('vi-VN');
export function WalletManager({api,refresh}:{api:RewardApi;refresh:()=>void}){
 const [data,setData]=useState<Status>();
 const [ids,select]=useState<number[]>([]);
 const [preview,review]=useState<Preview>();
 const [filter,setFilter]=useState('new');
 const [search,setSearch]=useState('');
 const [busy,setBusy]=useState(false);
 const [message,tell]=useState('');
 const call=<T,>(action:string,extra={})=>api<T>('/admin/storage/wallets','POST',{action,origin:data?.origin,...extra});
 async function act(action:string){
  setBusy(true);tell('');
  try{
   if(action==='preview'){
    review(await call<Preview>(action,{ids}));
    return;
   }
   if(action==='confirm'){
    const {paired}=await call<{paired:number}>(action,{ids:eligible,token:preview?.token});
    tell('Đã sao lưu, kiểm tra và ghép '+paired+' ví.');select([]);review(undefined);
    action='status';setFilter('paired');
   }
   setData(await call<Status>(action));
   refresh();
  }catch(e){tell((e as Error).message);review(undefined)}
  finally{setBusy(false)}
 }
 useEffect(()=>{void act('status')},[]);
 const eligible=preview?.checks.filter(c=>!c.reason).map(c=>c.id)??[];
 const selected=(s:Student)=>ids.includes(s.id);
 const visible=(data?.students??[]).filter(s=>preview?selected(s):
  (filter==='new'?s.checked===null:filter==='paired'?s.checked!==null:filter==='error'?!!s.retry:true)
   &&(s.name+' '+s.username+' '+s.id).toLowerCase().includes(search.trim().toLowerCase()));
 const ready=visible.filter(s=>s.checked===null&&!s.waiting);
 const last=data?.last;
 return <section className="wallet-manager" aria-label="Ghép ví học sinh">
  <div className="wm-line"><strong>{data?.hybrid?'Đồng bộ Hybrid · Local + Production':'Quản lý ví học sinh'}</strong>
   <small>{data?.automatic?'Đang tự đồng bộ':'Tự đồng bộ đang tắt'}</small>
  </div>
  <p>{data?.origin|| (data?'Chưa cấu hình ví. Kiểm tra .env.sync, đường dẫn dữ liệu và máy chủ HTTPS trên laptop.':'Đang tải danh sách…')}</p>
  {data?.hybrid&&<p>Học sinh và câu hỏi lấy từ máy chủ web. Điểm học tập đồng bộ hai chiều. Điểm phòng thi gửi sau khi công bố. Lumi Agent hoạt động qua LAN.</p>}
  {data?.continuity&&<p>Đã ghép {data.students.filter(s=>s.checked!==null).length}/{data.students.length} ví. Xu, EXP và vật phẩm lấy theo Production. Bài đang làm được đồng bộ hai chiều.</p>}
  {last?.drafts&&<p>Lượt gần nhất đã cập nhật {last.drafts.changes} lần lưu bài. <strong className={last.drafts.conflicts?'wm-warn':''}>{last.drafts.conflicts} bài cần đối chiếu.</strong></p>}
  {!preview&&<div className="wm-line">
   <button type="button" disabled={busy} onClick={()=>act('status')}>Làm mới trạng thái</button>
   <button type="button" disabled={busy||!data?.origin} onClick={()=>act('run')}>Đồng bộ một lượt</button>
   <button type="button" disabled={busy||(!data?.origin&&!data?.automatic)} onClick={()=>act(data?.automatic?'stop':'start')}>{data?.automatic?'Dừng tự đồng bộ':'Bật tự đồng bộ'}</button>
  </div>}
  <small>{data?.auto?'Tự đồng bộ khi máy chủ khởi động. Nút dừng chỉ áp dụng cho phiên này.':'Tự đồng bộ trong phiên máy chủ này, kể cả khi đóng trình duyệt.'} Không chạy cùng sync:watch.</small>
  {preview&&<p>Lumi sẽ lưu bản sao mã hóa trên laptop trước khi ghép. Nếu sao lưu thất bại, ví sẽ được giữ nguyên.</p>}
  {last&&<p>{time(last.time)} · {last.error?'Đồng bộ gián đoạn. Kiểm tra kết nối, cấu hình và dữ liệu.':<>
   Gửi {last.sent} bài · Nhận {last.received} bài
   {data?.hybrid&&<> · {last.updated?'Đã cập nhật danh mục':'Danh mục không đổi'} · Gửi {last.rooms} điểm phòng thi</>}
   {data?.wallets!==false&&<> · Kiểm tra {last.wallets} ví</>}
  </>}</p>}
  {data?.wallets===false?<span role="status">{message}</span>:<>
  {preview?<p><b>{eligible.length}/{ids.length} ví đủ điều kiện</b> · Chỉ ghép các ví khớp. Sau khi ghép, học sinh dùng xu trên web. Bài nộp ở trường chờ máy chủ xác nhận thưởng.</p>:
  <div className="wm-line">
   <input placeholder="Tìm tên, tài khoản hoặc ID" aria-label="Tìm học sinh" value={search} onChange={e=>setSearch(e.target.value)}/>
   <select aria-label="Trạng thái ví" value={filter} onChange={e=>setFilter(e.target.value)}>
    <option value="new">Chưa ghép</option><option value="paired">Đã ghép</option>
    <option value="error">Cần kiểm tra</option><option value="all">Tất cả</option>
   </select>
   <button type="button" disabled={busy||!ready.length} onClick={()=>select(ready.slice(0,60).map(s=>s.id))}>Chọn {Math.min(60,ready.length)} ví đầu</button>
  </div>}
  <div className="wm-list">
   {!visible.length&&<p>Không có học sinh phù hợp.</p>}
   {visible.map(s=>{
    const check=preview?.checks.find(c=>c.id===s.id);
    const blocked=!!check?.reason||!!s.retry||!!s.waiting;
    return <label key={s.id}>
     {!preview&&<input type="checkbox" checked={selected(s)} disabled={busy||s.checked!==null||!!s.waiting||(!selected(s)&&ids.length>=60)}
      onChange={()=>select(selected(s)?ids.filter(n=>n!==s.id):[...ids,s.id])}/>}
     <span><b>{s.name}</b> · {s.username} <small>#{s.id}</small></span>
     <small className={blocked?'wm-warn':''}>{check?check.reason||'✓ Khớp':s.retry?'Thử lại sau '+time(s.retry):s.waiting?s.waiting+' bài chờ gửi':s.checked===null?'Chưa ghép':s.checked?'Đã kiểm tra '+time(s.checked):'Đã ghép'}</small>
    </label>;
   })}
  </div>
  <div className="wm-line">
   <button type="button" disabled={busy} onClick={()=>preview?review(undefined):select([])}>{preview?'Quay lại':'Bỏ chọn'}</button>
   <button type="button" className="wm-primary" disabled={busy||!data?.origin||!(preview?eligible.length:ids.length)}
    onClick={()=>act(preview?'confirm':'preview')}>{busy?'Đang xử lý…':preview?'Xác nhận ghép '+eligible.length+' ví':'Đối chiếu '+ids.length+' ví'}</button>
   <span role="status">{message}</span>
  </div>
  </>}
 </section>;
}
