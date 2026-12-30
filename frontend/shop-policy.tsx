import {useEffect,useState} from 'react';
import type {Api} from './studio-model';

const fields={
 welcome:['Bài đầu tiên (xu)',10000],first:['Game đầu tiên (%)',30],daily:['Giảm mỗi ngày (%)',30],
 count:['Số món mỗi ngày',100],quota:['Lượt giảm mỗi món/ngày',100000],
 five:['Hoàn thành 5 bài (%)',30],seven:['Chuỗi 7 ngày (%)',30],perfect:['Testing tuyệt đối (%)',30],
 weekly:['Top 3 tuần trước (%)',30],monthly:['Top 1 tháng trước (%)',30],cap:['Lượt dùng ưu đãi thành tích/tuần',20]
} as const;
type Data={cfg:Record<keyof typeof fields,number>&{version:number;enabled:boolean;kinds:string[];tiers:Record<string,number>;start:number;end:number};
 stats:{n:number;median:number;earned:number;spent:number;purchases:number}};
const time=(n:number)=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const minutes=(s:string)=>Number(s.slice(0,2))*60+Number(s.slice(3));
export function ShopPolicy({api,saved}:{api:Api;saved:()=>void}){
 const [data,set]=useState<Data>(),[days,period]=useState(7),[msg,note]=useState(''),[busy,lock]=useState(false);
 const url='/admin/shop-policy?days='+days;
 useEffect(()=>{
  let live=true;
  api<Data>(url).then(d=>{if(live)set(prev=>prev?{...prev,stats:d.stats}:d)}).catch(e=>{if(live)note(e.message)});
  return ()=>{live=false};
 },[url,api]);
 if(!data)return <p role="status">{msg||'Đang tải ưu đãi…'}</p>;
 const {cfg,stats}=data;
 const config=(patch:Partial<Data['cfg']>)=>{note('');set({...data,cfg:{...cfg,...patch}})};
 return <form className="store-policy" onSubmit={async e=>{
  e.preventDefault();if(busy)return;
  lock(true);note('');
  try{
   const result=await api<Data>(url,'POST',{cfg,products:[]});
   set(result);saved();note('Đã lưu ưu đãi cho IC3 và Logistics.');
  }catch(error){note((error as Error).message)}finally{lock(false)}
 }}>
 <fieldset disabled={busy}>
 <section className="tile">
  <div className="store-line"><h2>Kinh tế cửa hàng</h2>
   <select aria-label="Kỳ thống kê" value={days} onChange={e=>period(Number(e.target.value))}><option value="7">7 ngày qua</option><option value="30">30 ngày qua</option></select>
  </div>
  <div className="store-fields">{[['Xu kiếm được',stats.earned],['Chi cửa hàng',stats.purchases],['Chi Lumi Play',stats.spent-stats.purchases],['Trung vị xu/ngày',stats.n?stats.median:'—']].map(([label,value])=><div key={label}><small>{label}</small><strong>{value.toLocaleString('vi-VN')}</strong></div>)}</div>
  <small>{stats.n} ngày có thu nhập cộng gộp theo học sinh. Chỉ tính xu học tập và quy đổi, bỏ qua quà tặng và điều chỉnh thủ công. Chi tiêu tính trước hoàn xu.</small>
 </section>
 <section className="tile">
  <div className="store-line"><h2>Ưu đãi tự động</h2><label><input type="checkbox" checked={cfg.enabled} onChange={e=>config({enabled:e.target.checked})}/> Bật chương trình</label></div>
  <p>Đặt 0 để tắt từng mục. Tự chọn mức giảm tốt nhất trên giá gốc. Mã quà tặng dùng riêng theo giá bán thường. Các mốc 5 bài, 7 ngày và điểm tuyệt đối dùng một lần mỗi tài khoản.</p>
  <div className="store-fields">{(Object.keys(fields) as (keyof typeof fields)[]).map(k=><label key={k}>{fields[k][0]}
   <input type="number" min={0} max={fields[k][1]} required value={Number.isNaN(cfg[k])?'':cfg[k]} onChange={e=>config({[k]:e.target.valueAsNumber})}/>
  </label>)}</div>
  <h3>Khung giờ ưu đãi mỗi ngày · UTC+7</h3>
  <div className="store-line">
   <label>Từ <input type="time" required value={time(cfg.start)} onChange={e=>config({start:minutes(e.target.value)})}/></label>
   <label>Đến <input type="time" required value={time(cfg.end%1440)} onChange={e=>config({end:minutes(e.target.value)||1440})}/></label>
   {Object.entries({game:'Trò chơi',avatar:'Avatar',item:'Vật phẩm'}).map(([k,v])=><label key={k}><input type="checkbox" checked={cfg.kinds.includes(k)} onChange={e=>config({kinds:e.target.checked?[...cfg.kinds,k]:cfg.kinds.filter(x=>x!==k)})}/> {v}</label>)}
  </div><small>Giờ kết thúc 00:00 là hết ngày. Top tuần và tháng tính theo xu gắn với môn học trên toàn hệ thống.</small>
 </section>
 <div className="tile store-line"><span role="status">{msg||'Thay đổi chỉ áp dụng sau khi lưu.'}</span><button className="button primary">{busy?'Đang lưu…':'Lưu ưu đãi'}</button></div>
 </fieldset></form>
}
