import {useEffect,useState} from 'react';
import type {Api} from './studio-model';
import type {Product} from './shop-manager';
import {HonorPopup,type HonorConfig} from './honors';

const fields={
 testing:'Điểm mỗi câu kiểm tra',mock:'Điểm mỗi câu thi thử',
 testingXP:'EXP mỗi câu kiểm tra',mockXP:'EXP mỗi câu thi thử',
 trainingXP:'EXP khi làm đủ bài tập',trainingCorrect:'EXP mỗi câu bài tập đúng',
 second:'Lần thứ 2 (%)',third:'Lần thứ 3 (%)',later:'Từ lần thứ 4 (%)',
 trainingCoins:'Xu làm đủ bài tập',testingCoins:'Xu kiểm tra đạt 90%',weekCoins:'Xu học đủ 7 ngày trong Cộng đồng',
 levelCoins:'Xu mỗi lần lên cấp'
};
type Field=keyof typeof fields;
type Task={id:string;title:string;unit:string;period:'day'|'week'|'month';target:number;coins:number;xp:number;enabled:boolean};
type EventConfig={name:string;enabled:boolean;start:string;end:string;scope:string;xp:number;coins:number;xpCap:number;coinCap:number};
type Named={name:string;n:number};
type Report={stats:{total:number;today:number;xp:number;flows:{day:number;earned:number;spent:number}[];bands:{level:number;n:number}[];source:Named[];top:Named[];tasks:Named[];alerts:Named[]};
 rooms:{name:string}[];courses:{id:number;name:string}[];majors:{id:number;name:string}[];history:{actor:string;stamp:number;version:number;body:Rules}[]};
type Rules=Record<Field,number>&{honors:HonorConfig;marks:{days:number;coins:number;xp:number;product:string}[];freezePrice:number;shieldPrice:number;restorePrice:number;event:EventConfig;version:number;costs:number[];tasks:Task[];gifts:{level:number;coins:number;product:string}[]};
const url='/admin/progression';
const bands=['1–4','5–9','10–14','15–19','20–29','30–39','40–49','50–74','75–99'];
const periods={day:'Ngày',week:'Tuần',month:'Tháng'};
const error=(e:unknown)=>e instanceof Error?e.message:'Vui lòng thử lại.';
function number(label:string,value:number,change:(n:number)=>void,min=0,max=10000){
 return <label key={label}>{label}<input type="number" min={min} max={max} step={1} required
 value={Number.isNaN(value)?'':value} onChange={e=>change(e.target.valueAsNumber)}/></label>;
}
function PolicyIcon({index}:{index:number}){
 return <i aria-hidden="true" className="policy-icon" style={{backgroundPosition:index*100/16+'% center'}}/>;
}
function ScoreSettings({rules:r,saved,update}:{rules:Rules;saved?:Rules;update:(patch:Partial<Rules>)=>void}){
 function field(key:Field,label:string,icon?:number){
  return <label>{label}<span>
   {icon!==undefined&&<PolicyIcon index={icon}/>}
   <input type="number" aria-label={fields[key]} min={0} max={icon===undefined?100:10000}
    step={1} required value={Number.isNaN(r[key])?'':r[key]}
    onChange={e=>update({[key]:e.target.valueAsNumber})}/>
   {icon===undefined&&<b>%</b>}
  </span></label>;
 }
 function reward(amount:number,rate:number){
  return Number.isFinite(amount)&&Number.isFinite(rate)?Math.floor(60*amount*rate/100).toLocaleString('vi-VN'):'—';
 }
 return <div className="policy-grid">
  <div className="policy-settings">
   <section>
    <h2><PolicyIcon index={13}/>Điểm và EXP theo câu đúng</h2>
    <p>Điểm dùng để đổi xu và xếp hạng. EXP dùng để lên cấp. Bài tập cần trả lời đủ các câu để nhận EXP.</p>
    <div className="policy-row"><strong><PolicyIcon index={8}/>Kiểm tra</strong>
     {field('testing','Điểm mỗi câu',11)}{field('testingXP','EXP mỗi câu',12)}</div>
    <div className="policy-row"><strong><PolicyIcon index={9}/>Thi thử</strong>
     {field('mock','Điểm mỗi câu',11)}{field('mockXP','EXP mỗi câu',12)}</div>
    <div className="policy-row"><strong><PolicyIcon index={10}/>Bài tập</strong>
     {field('trainingXP','EXP làm đủ bài',12)}{field('trainingCorrect','EXP mỗi câu đúng',12)}</div>
   </section>
   <section>
    <h2><PolicyIcon index={14}/>Thưởng khi làm lại</h2>
    <p>Tính riêng từng bài và chế độ trong ngày, theo giờ Việt Nam.</p>
    <div className="policy-rates">{field('second','Lần thứ 2')}{field('third','Lần thứ 3')}{field('later','Từ lần thứ 4')}</div>
    <details className="policy-tip"><summary>Kiểm tra và thi thử đúng toàn bộ được nhân đôi điểm và EXP.</summary>
     <p>Lần đầu đạt điểm tuyệt đối luôn nhận đủ thưởng. Các lần sau tính theo số lần đạt tuyệt đối. Lượt chưa đạt tuyệt đối tính theo tổng số lần làm bài.</p>
    </details>
   </section>
  </div>
  <section className="policy-preview">
   <div className="policy-hero"><h2>Xem trước phần thưởng</h2><strong>Kiểm tra đúng 30/30 câu</strong></div>
   <div className="policy-results">
    <table className="lp-example" aria-label="Thưởng khi kiểm tra đúng 30 trên 30 câu">
     <thead><tr><th>Lượt làm</th><th>Tỷ lệ</th><th>Điểm</th><th>EXP</th></tr></thead>
     <tbody>{[100,r.second,r.third,r.later].map((rate,i)=><tr key={i}>
      <th scope="row">Lần {i+1}{i===3?'+':''}</th>
      <td><em>{Number.isFinite(rate)?rate+'%':'—'}</em></td>
      <td><PolicyIcon index={i<2?0:11}/>{reward(r.testing,rate)}<span className="policy-unit"> điểm</span></td>
      <td><PolicyIcon index={12}/>+{reward(r.testingXP,rate)}</td>
     </tr>)}</tbody>
    </table>
    <p>Chưa tính nhiệm vụ và quà thăng cấp.</p>
    {saved&&<Comparison old={saved} next={r}/>}
   </div>
  </section>
 </div>;
}

export function Progression({api}:{api:Api}){
 const [rules,set]=useState<Rules>(),[items,products]=useState<Product[]>([]);
 const [status,report]=useState(''),[busy,lock]=useState(false),[tab,select]=useState(0);
 const [dirty,mark]=useState(false);
 const [preview,showPreview]=useState(false);
 const [saved,baseline]=useState<Rules>(),[reportData,show]=useState<Report>();
 useEffect(()=>{
  if(tab>=4&&tab<=6)api<Report>(url+'/report').then(show).catch(e=>report(error(e)));
 },[api,tab,saved]);
 useEffect(()=>{
  Promise.all([api<Rules>(url),api<Product[]>('/admin/shop-products')])
   .then(([rules,list])=>{set(rules);baseline(rules);products(list)}).catch(e=>report(error(e)));
 },[api]);
 if(!rules)return <p role="status">{status||'Đang tải cấu hình…'}</p>;
 const r=rules,e=r.event;
 const h=r.honors;
 const editHonor=(patch:Partial<HonorConfig>)=>update({honors:{...h,...patch}});
 const eventEdit=(p:Partial<EventConfig>)=>update({event:{...e,...p}});
 function update(patch:Partial<Rules>){set({...r,...patch});report('');mark(true)}
 const inputs=(...keys:Field[])=><div className="lp-fields">{keys.map(k=>number(fields[k],r[k],v=>update({[k]:v}),0,['second','third','later'].includes(k)?100:10000))}</div>;
 async function save(){
  if(busy||!dirty)return;
  if((r.second>75||r.costs.some((v,i)=>i>0&&v<r.costs[i-1])||e.enabled&&(e.xp>2||e.coins>2))&&!confirm('Thưởng làm lại cao, hệ số sự kiện lớn hoặc cấp sau dễ hơn cấp trước. Bạn vẫn muốn lưu?'))return;
  lock(true);report('');
  try{const next=await api<Rules>(url,'PUT',r);set(next);baseline(next);mark(false);report('Đã lưu. Quy tắc mới áp dụng từ lượt hoàn thành tiếp theo.')}
  catch(e){report(error(e))}finally{lock(false)}
 }
 return <form className="learn-policy" data-score={tab===0} onSubmit={e=>{e.preventDefault();void save()}}>
  <nav>{['Điểm & EXP','Nhiệm vụ xu','Thăng cấp','Chuỗi học','Sự kiện','Kinh tế','Lịch sử','Vinh danh'].map((label,i)=>
   <button key={label} type="button" className="button" aria-pressed={tab===i} onClick={()=>select(i)}><PolicyIcon index={i}/>{label}</button>)}</nav>
  <fieldset disabled={busy}>
  {tab===0?<ScoreSettings rules={r} saved={saved} update={update}/>: tab===1?<><h2>Thưởng riêng</h2><p>Xu bài tập và kiểm tra chỉ nhận một lần mỗi bài. Thử thách 7 ngày nhận tại Cộng đồng. Đặt 0 để không thưởng xu.</p>
   {inputs('trainingCoins','testingCoins','weekCoins')}
   <h2>Nhiệm vụ tự động</h2><p>Tính chung các môn. Mỗi nhiệm vụ trả thưởng một lần mỗi kỳ. Tuần bắt đầu vào thứ Hai.</p>
   {r.tasks.map((t,i)=>{
    const edit=(patch:Partial<Task>)=>update({tasks:r.tasks.map((u,j)=>i===j?{...t,...patch}:u)});
    return <div className="lp-rule" key={t.id}><label className="lp-check"><input type="checkbox" checked={t.enabled} onChange={e=>edit({enabled:e.target.checked})}/>{periods[t.period]} · {t.title}</label>
     {t.id.endsWith('All')?<small>Đủ các mục đã bật</small>:number('Mục tiêu ('+t.unit+')',t.target,target=>edit({target}),1,t.id==='days'?31:t.id==='minutes'?1440:10000)}
     {number('Xu',t.coins,coins=>edit({coins}))}{number('EXP',t.xp,xp=>edit({xp}))}</div>
   })}
  </>:tab===2?<><h2>EXP cần cho mỗi cấp</h2>
   <p>Giữ nguyên cấp độ, tỷ lệ tiến độ và tổng EXP đã tích lũy khi đổi các mốc.</p>
   <div className="lp-fields">{r.costs.map((v,i)=>number('Cấp '+bands[i],v,value=>update({costs:r.costs.map((n,j)=>i===j?value:n)}),1,1000000))}</div>
   <h2>Quà thăng cấp</h2>{inputs('levelCoins')}
   <p>Quà tại mốc được cộng thêm khi vừa đạt cấp đó. Vật phẩm cần đang bán, còn hàng và chưa sở hữu. Khung theo cấp vẫn cấu hình ở Quản lý phần thưởng.</p>
   {r.gifts.map((g,i)=>{
    const edit=(patch:Partial<typeof g>)=>update({gifts:r.gifts.map((u,j)=>i===j?{...g,...patch}:u)});
    return <div key={i} className="lp-gift">{number('Cấp',g.level,level=>edit({level}),2,100)}
     {number('Xu thêm',g.coins,coins=>edit({coins}))}
     <label>Vật phẩm<select value={g.product} onChange={e=>edit({product:e.target.value})}><option value="">Không tặng kèm</option>
      {g.product&&!items.some(p=>p.id===g.product)&&<option value={g.product}>Đã xóa · Chọn lại</option>}
      {items.map(p=><option key={p.id} value={p.id}>{p.title} · {p.active?'Còn '+p.stock:'Đã khóa'}</option>)}</select></label>
     <button type="button" className="button" aria-label={'Xóa mốc '+g.level} onClick={()=>update({gifts:r.gifts.filter((_,j)=>i!==j)})}>Xóa</button></div>
   })}
   <button className="button" type="button" disabled={r.gifts.length>=99} onClick={()=>update({gifts:[...r.gifts,{level:Array.from({length:99},(_,i)=>i+2).find(n=>!r.gifts.some(g=>g.level===n))!,coins:0,product:''}]})}>＋ Thêm mốc</button>
  </>:tab===3?<><h2>Chuỗi học liên tiếp</h2>
   <p>Thưởng một lần cho mỗi mốc đạt được. Xu mốc 7 ngày được nhận riêng tại Cộng đồng nếu học đủ từ thứ Hai đến Chủ nhật.</p>
   {r.marks.map((m,i)=>{
    const change=(p:Partial<typeof m>)=>update({marks:r.marks.map((x,j)=>i===j?{...x,...p}:x)});
    return <div key={m.days} className="lp-fields"><b>{m.days} ngày</b>
    {m.days===7?number('Xu',r.weekCoins,weekCoins=>update({weekCoins})):number('Xu',m.coins,coins=>change({coins}))}
    {number('EXP',m.xp,xp=>change({xp}))}
    <label>Vật phẩm<select value={m.product??''} onChange={e=>change({product:e.target.value})}><option value="">Không tặng kèm</option>{items.map(p=><option key={p.id} value={p.id}>{p.title} · {p.stock} còn lại</option>)}</select></label></div>
   })}
   <h2>Giá bảo vệ chuỗi (xu)</h2><div className="lp-fields">
    {number('Đóng băng',r.freezePrice,freezePrice=>update({freezePrice}))}
    {number('Lá chắn',r.shieldPrice,shieldPrice=>update({shieldPrice}))}
    {number('Khôi phục',r.restorePrice,restorePrice=>update({restorePrice}))}
   </div></>:tab===4?<><h2>Sự kiện nhân thưởng</h2>
   <label className="lp-check"><input type="checkbox" checked={e.enabled} onChange={x=>eventEdit({enabled:x.target.checked})}/> Kích hoạt theo lịch (giờ Việt Nam)</label>
   <div className="lp-fields"><label>Tên sự kiện<input required maxLength={80} value={e.name} onChange={x=>eventEdit({name:x.target.value})}/></label>
   <label>Đối tượng<select value={e.scope} onChange={x=>eventEdit({scope:x.target.value})}>
    <option value="all">Tất cả học sinh</option>
    {reportData?.majors.map(m=><option key={m.id} value={'major:'+m.id}>Ngành · {m.name}</option>)}
    {reportData?.courses.map(c=><option key={c.id} value={'course:'+c.id}>Môn · {c.name}</option>)}
    {reportData?.rooms.map(c=><option key={c.name} value={'room:'+c.name}>Lớp · {c.name}</option>)}
   </select></label></div>
   <div className="lp-fields">{(['start','end'] as const).map(k=><label key={k}>{k==='start'?'Bắt đầu':'Kết thúc'}<input type="datetime-local" required={e.enabled} value={e[k]} onChange={x=>eventEdit({[k]:x.target.value})}/></label>)}</div>
   <div className="lp-fields">{(['xp','coins'] as const).map(k=><label key={k}>Hệ số {k==='xp'?'EXP':'xu'}<input type="number" min={1} max={5} step={0.1} required value={Number.isNaN(e[k])?'':e[k]} onChange={x=>eventEdit({[k]:x.target.valueAsNumber})}/></label>)}
    {number('EXP thêm/ngày',e.xpCap,xpCap=>eventEdit({xpCap}),0,1000000)}
    {number('Xu thêm/ngày',e.coinCap,coinCap=>eventEdit({coinCap}))}
   </div><p>Chỉ nhân EXP làm bài sau giảm thưởng và xu hoàn thành bài lần đầu. Giới hạn thưởng thêm được tính chung cho mỗi tài khoản trong ngày.</p>
  </>:tab===7?<section className="honor-config">
   <h2>🏆 Vinh danh học sinh</h2>
   <label className="lp-check"><input type="checkbox" checked={h.enabled} onChange={x=>editHonor({enabled:x.target.checked})}/> Hiện trên trang chủ từng khóa học</label>
   <p>Tính điểm kiểm tra và thi thử đã ghi nhận trong kỳ vừa kết thúc, theo giờ Việt Nam. Các bạn bằng điểm cao nhất cùng được vinh danh.</p>
   <div className="lp-fields">
    <label>Chu kỳ<select value={h.period} onChange={x=>editHonor({period:x.target.value==='week'?'week':'month',days:x.target.value==='week'?Math.min(7,h.days):h.days})}>
     <option value="week">Tuần trước (thứ Hai – Chủ nhật)</option><option value="month">Tháng trước</option>
    </select></label>
    <label>Cách chọn<select value={h.metric} onChange={x=>editHonor({metric:x.target.value==='best'?'best':'total'})}>
     <option value="best">Bài có điểm cao nhất</option><option value="total">Tổng điểm cao nhất</option>
    </select></label>
    {number('Số ngày hiện từ đầu kỳ mới',h.days,days=>editHonor({days}),1,h.period==='week'?7:31)}
    {number('Tự đóng sau (giây)',h.seconds,seconds=>editHonor({seconds}),3,120)}
    {number('Số lần tối đa mỗi học sinh/kỳ',h.limit,limit=>editHonor({limit}),1,20)}
    {number('Khoảng cách tối thiểu (phút)',h.interval,interval=>editHonor({interval}),1,43200)}
   </div>
   <p>Giới hạn tính riêng từng khóa học, dùng chung trên các thiết bị. Học sinh có thể đóng sớm. Nếu không có điểm dương, hệ thống bỏ qua kỳ đó.</p>
   <button className="button" type="button" disabled={!(h.seconds>=3&&h.seconds<=120)} onClick={()=>showPreview(true)}>Xem thử popup</button>
   {preview&&<HonorPopup course="IC3 Spark Level 3" result={{...h,winners:[{id:-1,name:'Nguyễn Minh Anh',points:600},{id:-2,name:'Trần Gia Bảo',points:600}]}} close={()=>showPreview(false)}/>}
  </section>:!reportData?<p>Đang tải…</p>:tab===5?<Economy data={reportData.stats}/>:<>
   <h2>Lịch sử cấu hình</h2><p>Chọn bản để xem trước, sau đó bấm Lưu cấu hình để áp dụng. Dữ liệu đã tích lũy được giữ nguyên.</p>
   {!reportData.history.length&&<p>Chưa có lần thay đổi nào.</p>}
   {reportData.history.map(h=><div className="lp-fields" key={h.version}><b>#{h.version} · {h.actor}</b><span>{new Date(h.stamp).toLocaleString('vi-VN')}</span>
    <button type="button" className="button" onClick={()=>{update({...h.body,version:r.version});select(0)}}>Xem trước bản này</button></div>)}
  </>}
  </fieldset>
  {saved&&dirty&&tab!==0&&<Comparison old={saved} next={r}/>} 
  <footer><span role="status"><PolicyIcon index={16}/>{status||(dirty?'Có thay đổi chưa lưu':'Áp dụng cho tất cả môn học')}</span>
   <button className="button primary" disabled={busy||!dirty}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 3h14l4 4v14H3zM7 3v6h9V3M7 21v-8h10v8"/></svg>{busy?'Đang lưu…':'Lưu cấu hình'}</button></footer>
 </form>;
}

function Comparison({old,next}:{old:Rules;next:Rules}){
 const values=(r:Rules)=>[
  ...[100,r.second,r.third,r.later].map(rate=>Math.floor(60*r.testingXP*rate/100)),
  r.trainingXP+30*r.trainingCorrect,
  r.tasks.filter(t=>t.period==='day'&&t.enabled).reduce((v,t)=>v+t.xp,0),
  r.costs.reduce((sum,n,i)=>sum+n*[4,5,5,5,10,10,10,25,25][i],0),
  r.event.enabled?60*r.testingXP+Math.min(r.event.xpCap,Math.round(60*r.testingXP*(r.event.xp-1))):60*r.testingXP
 ];
 const a=values(old),b=values(next);
 return <details className="journey-compare"><summary><PolicyIcon index={15}/>So sánh EXP trước và sau khi lưu</summary>
  <div><b>Tình huống</b><b>Hiện tại</b><b>Dự kiến</b></div>
  {['30/30 lần 1','30/30 lần 2','30/30 lần 3','30/30 lần 4+','Luyện tập đúng 30 câu','Tất cả nhiệm vụ ngày','Cấp 1 → 100','30/30 khi có sự kiện (còn đủ hạn mức)'].map((name,i)=>
   <div key={i}><span>{name}</span><span>{a[i].toLocaleString('vi-VN')}</span><b>{Number.isFinite(b[i])?b[i].toLocaleString('vi-VN'):'—'}</b></div>)}
 </details>
}
function Economy({data:d}:{data:Report['stats']}){
 const today=d.flows.find(f=>f.day===d.today);
 const peak=Math.max(1,...d.flows.flatMap(f=>[f.earned,f.spent]));
 const total=d.bands.reduce((sum,x)=>sum+x.n,0);
 const avg=d.bands.reduce((sum,x)=>sum+x.n*x.level,0)/Math.max(total,1);
 function list(title:string,rows:Named[]){
  const max=Math.max(1,...rows.map(x=>x.n));
  return <section><h3>{title}</h3>{rows.length?rows.map(({name,n})=><div key={name}><span>{name}</span><b>{n.toLocaleString('vi-VN')}</b><progress aria-label={name} value={n} max={max}/></div>):<p>Chưa có dữ liệu.</p>}</section>
 }
 return <div className="journey-econ">
  <div className="lp-example">{[['Số dư học sinh',d.total],['Xu nhận hôm nay',today?.earned||0],['Xu tiêu hôm nay',today?.spent||0],['EXP trung bình',d.xp],['Cấp trung bình',Number(avg.toFixed(1))],['Cấp 100',d.bands.find(x=>x.level===100)?.n??0]].map(([label,v])=><div key={label}>{label}<strong>{v.toLocaleString('vi-VN')}</strong></div>)}</div>
  <h3>Giao dịch xu · 30 ngày</h3><p>● Xanh lá là xu nhận, xanh biển là xu tiêu. Tính theo sổ giao dịch, gồm cả tặng xu giữa người dùng.</p>
  <div className="journey-chart">{Array.from({length:30},(_,i)=>{
   const n=d.today-29+i,f=d.flows.find(x=>x.day===n);
   const label=new Date(n*86400000).toISOString().slice(5)+' · Nhận '+(f?.earned||0)+' · Tiêu '+(f?.spent||0);
   return <span key={n} title={label} aria-label={label}><i style={{height:100*(f?.earned||0)/peak+'%'}}/><i style={{height:100*(f?.spent||0)/peak+'%'}}/></span>
  })}</div>
  <div className="lp-fields">{list('Nguồn xu hôm nay',d.source)}{list('Mua nhiều · 30 ngày',d.top)}{list('Nhiệm vụ · 30 ngày',d.tasks)}
  {list('Phân bố cấp',bands.map((label,i)=>({name:label,n:d.bands.filter(b=>b.level>=[1,5,10,15,20,30,40,50,75][i]&&b.level<[5,10,15,20,30,40,50,75,100][i]).reduce((s,x)=>s+x.n,0)})))}
  {list('Từ 3.000 EXP hôm nay · cần xem xét',d.alerts)}</div>
 </div>
}
