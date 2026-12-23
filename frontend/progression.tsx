import {useEffect,useRef,useState} from 'react';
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

function Art({i}:{i:number}){
 return <i className="pc-art" aria-hidden="true" style={{backgroundPosition:(i%5)*25+'% '+Math.floor(i/5)*100/3+'%'}}/>;
}
function Paging({total,size,page,go}:{total:number;size:number;page:number;go:(n:number)=>void}){
 const count=Math.ceil(total/size);
 if(count<=1)return null;
 const start=Math.max(0,Math.min(page-1,count-3));
 return <div className="pc-pages">
  <small>{page*size+1}–{Math.min((page+1)*size,total)} / {total}</small>
  <button type="button" aria-label="Trang trước" disabled={!page} onClick={()=>go(page-1)}>‹</button>
  {Array.from({length:Math.min(count,3)},(_,i)=>start+i).map(n=>
   <button type="button" key={n} aria-current={n===page?'page':undefined} onClick={()=>go(n)}>{n+1}</button>)}
  <button type="button" aria-label="Trang sau" disabled={page+1>=count} onClick={()=>go(page+1)}>›</button>
 </div>;
}
function Value({label,n,set,min=0,max=10000,icon,unit}:{label:string;n:number;set:(n:number)=>void;min?:number;max?:number;icon?:number;unit?:string}){
 return <span className="pc-value">
  {icon!==undefined&&<PolicyIcon index={icon}/>}
  <input aria-label={label} type="number" required min={min} max={max} value={Number.isNaN(n)?'':n} onChange={e=>set(e.target.valueAsNumber)}/>
  {unit&&<small>{unit}</small>}
 </span>;
}
type Editor={r:Rules;update:(patch:Partial<Rules>)=>void;items:Product[]};
function ProductPicker({items,value,change,label}:{items:Product[];value:string;change:(id:string)=>void;label:string}){
 return <select aria-label={'Vật phẩm '+label} value={value} onChange={e=>change(e.target.value)}>
  <option value="">Không tặng kèm</option>
  {value&&!items.some(p=>p.id===value)&&<option value={value}>Đã xóa · Chọn lại</option>}
  {items.map(p=><option key={p.id} value={p.id}>{p.title} · {p.active?'Còn '+p.stock:'Đã khóa'}</option>)}
 </select>;
}
function Missions({r,update}:Omit<Editor,'items'>){
 const [period,choose]=useState<Task['period']>('day'),[page,go]=useState(0);
 const tasks=r.tasks.filter(t=>t.period===period);
 return <div className="pc-grid pc-missions">
  <section className="pc-prices"><header><div><h2>Thưởng riêng</h2><p>Xu bài tập và kiểm tra chỉ nhận một lần mỗi bài.</p></div><Art i={0}/></header>
   {(['trainingCoins','testingCoins','weekCoins'] as const).map((k,i)=><label key={k}><PolicyIcon index={11}/>{['Làm đủ bài tập','Kiểm tra đạt 90%','Học đủ 7 ngày'][i]}
    <Value label={fields[k]} n={r[k]} icon={11} set={v=>update({[k]:v})}/></label>)}
  </section>
  <section><header><div><h2><PolicyIcon index={1}/>Nhiệm vụ tự động</h2><p>Tính chung các môn. Mỗi nhiệm vụ thưởng một lần mỗi kỳ.</p></div><Art i={1}/></header>
   <div className="pc-switch">{(Object.keys(periods) as Task['period'][]).map(k=>
    <button key={k} type="button" aria-pressed={period===k} onClick={()=>{choose(k);go(0)}}>{periods[k]} ({r.tasks.filter(t=>t.period===k).length})</button>)}</div>
   <div className="pc-head"><b>Nhiệm vụ</b><b>Mục tiêu</b><b>Xu</b><b>EXP</b><b>Bật</b></div>
   {tasks.slice(page*4,page*4+4).map((t,i)=>{
    const edit=(patch:Partial<Task>)=>update({tasks:r.tasks.map(u=>u.id===t.id?{...u,...patch}:u)});
    return <div className="pc-row" key={t.id}><strong><PolicyIcon index={[10,8,6,1,7,9,2,0][page*4+i]??1}/>{t.title}</strong>
     {t.id.endsWith('All')?<small>Đủ các mục đã bật</small>:<Value label={'Mục tiêu '+t.title} n={t.target} set={target=>edit({target})} min={1} max={t.id==='days'?31:t.id==='minutes'?1440:10000} unit={t.unit}/>}
     <Value label={'Xu '+t.title} icon={11} n={t.coins} set={coins=>edit({coins})}/>
     <Value label={'EXP '+t.title} icon={12} n={t.xp} set={xp=>edit({xp})}/>
     <input type="checkbox" aria-label={'Bật '+t.title} checked={t.enabled} onChange={e=>edit({enabled:e.target.checked})}/>
    </div>;
   })}
   <Paging total={tasks.length} size={4} page={page} go={go}/>
  </section>
 </div>;
}
function Levels({r,update,items}:Editor){
 const [page,go]=useState(0);
 function add(){
  const level=Array.from({length:99},(_,i)=>i+2).find(n=>!r.gifts.some(g=>g.level===n));
  if(!level)return;
  go(Math.floor(r.gifts.length/3));
  update({gifts:[...r.gifts,{level,coins:0,product:''}]});
 }
 return <div className="pc-grid pc-levels">
  <section><h2><PolicyIcon index={12}/>EXP cần cho mỗi cấp</h2>
   <p>Thiết lập lượng EXP để lên cấp theo từng giai đoạn.</p>
   <div className="pc-costs">{r.costs.map((n,i)=><label key={i}>Cấp {bands[i]}
    <Value label={'Cấp '+bands[i]} n={n} icon={12} set={v=>update({costs:r.costs.map((c,j)=>i===j?v:c)})} min={1} max={1000000}/></label>)}</div>
   <small className="pc-note">Giữ nguyên cấp độ, tỷ lệ tiến độ và EXP đã tích lũy.</small>
  </section>
  <section><header><div><h2><PolicyIcon index={2}/>Quà thăng cấp</h2><p>Vật phẩm cần còn hàng và học sinh chưa sở hữu.</p></div><Art i={2}/></header>
   <div className="pc-add">Xu mỗi lần lên cấp<Value label={fields.levelCoins} n={r.levelCoins} icon={11} set={levelCoins=>update({levelCoins})}/><button type="button" disabled={r.gifts.length>=99} onClick={add}>＋ Thêm mốc</button></div>
   <div className="pc-head"><b>Cấp</b><b>Xu thêm</b><b>Vật phẩm</b></div>
   {r.gifts.slice(page*3,page*3+3).map((g,i)=>{
    const edit=(patch:Partial<typeof g>)=>update({gifts:r.gifts.map(u=>u===g?{...u,...patch}:u)});
    return <div className="pc-row" key={page*3+i}>
     <Value label="Cấp" n={g.level} set={level=>edit({level})} min={2} max={100}/>
     <Value label="Xu thêm" icon={11} n={g.coins} set={coins=>edit({coins})}/>
     <ProductPicker items={items} value={g.product} change={product=>edit({product})} label={'cấp '+g.level}/>
     <button type="button" className="pc-delete" aria-label={'Xóa mốc '+g.level} onClick={()=>{
      if(page&&r.gifts.length===page*3+1)go(page-1);
      update({gifts:r.gifts.filter(u=>u!==g)});
     }}>×</button>
    </div>;
   })}
   {!r.gifts.length&&<p>Chưa có mốc thưởng.</p>}
   <Paging total={r.gifts.length} size={3} page={page} go={go}/>
  </section>
 </div>;
}
function Streak({r,update,items}:Editor){
 const [page,go]=useState(0);
 return <div className="pc-grid pc-streak">
  <section><header><Art i={3}/><div><h2>Chuỗi học liên tiếp</h2><p>Thưởng một lần cho mỗi mốc đạt được.</p></div></header>
   <div className="pc-head"><b>Mốc ngày</b><b>Xu</b><b>EXP</b><b>Vật phẩm</b></div>
   {r.marks.slice(page*4,page*4+4).map((m,i)=>{
    const change=(patch:Partial<typeof m>)=>update({marks:r.marks.map(x=>x===m?{...x,...patch}:x)});
    return <div className="pc-row" key={m.days}><strong><span aria-hidden="true" style={{filter:'hue-rotate('+[180,247,0,325][i]+'deg)'}}>🔥</span>{m.days} ngày</strong>
     <Value label={'Xu '+m.days+' ngày'} icon={11} n={m.days===7?r.weekCoins:m.coins} set={coins=>m.days===7?update({weekCoins:coins}):change({coins})}/>
     <Value label={'EXP '+m.days+' ngày'} icon={12} n={m.xp} set={xp=>change({xp})}/>
     <ProductPicker items={items} value={m.product} change={product=>change({product})} label={m.days+' ngày'}/>
    </div>;
   })}
   <Paging total={r.marks.length} size={4} page={page} go={go}/>
   <small className="pc-note">Xu mốc 7 ngày nhận tại Cộng đồng khi học đủ từ thứ Hai đến Chủ nhật.</small>
  </section>
  <section className="pc-prices"><header><div><h2>Giá bảo vệ chuỗi</h2><p>Chi phí dùng vật phẩm để duy trì chuỗi học.</p></div><Art i={4}/></header>
   <button type="button" className="button" onClick={()=>update({freezePrice:80,shieldPrice:120,restorePrice:200})}>Điền mẫu 80 / 120 / 200 xu</button>
   {(['freezePrice','shieldPrice','restorePrice'] as const).map((k,i)=>{
    const label=['Đóng băng','Lá chắn','Khôi phục'][i];
    return <label key={k}><Art i={5+i}/>{label}<Value label={label} icon={11} unit="xu" n={r[k]} set={v=>update({[k]:v})}/></label>;
   })}
  </section>
 </div>;
}

export function Progression({api}:{api:Api}){
 const [rules,set]=useState<Rules>(),[items,products]=useState<Product[]>([]);
 const [status,report]=useState(''),[busy,lock]=useState(false),[tab,select]=useState(0);
 const [dirty,mark]=useState(false);
 const comparison=useRef<HTMLDialogElement>(null);
 const [preview,showPreview]=useState(false);
 const [saved,baseline]=useState<Rules>(),[reportData,show]=useState<Report>();
 useEffect(()=>{
  if(tab<4||tab>6)return;
  let active=true;
  api<Report>(url+'/report').then(data=>{if(active)show(data)}).catch(e=>{if(active)report(error(e))});
  return ()=>{active=false};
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
  {tab===0?<ScoreSettings rules={r} saved={saved} update={update}/>:
   tab===1?<Missions r={r} update={update}/>:
   tab===2?<Levels r={r} update={update} items={items}/>:
   tab===3?<Streak r={r} update={update} items={items}/>:
   tab===4?<div className="pc-grid pc-event"><section><h2><PolicyIcon index={4}/>Sự kiện nhân thưởng</h2>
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
   </div><small className="pc-note">Chỉ nhân EXP làm bài sau giảm thưởng và xu hoàn thành bài lần đầu. Giới hạn thưởng thêm được tính chung cho mỗi tài khoản trong ngày.</small>
  </section>
  <section className="pc-sample"><h2>Xem trước sự kiện</h2>
   <div className="pc-winter"/><strong title={e.name}>{e.name||'Tên sự kiện'}</strong>
   <b>{e.start&&e.end?[e.start,e.end].map(date=>date.slice(0,10).split('-').reverse().join('/')+' '+date.slice(11,16)).join(' – '):'Chưa đặt lịch'}</b>
   <div><b><PolicyIcon index={12}/>×{e.xp||'—'} EXP</b><b><PolicyIcon index={11}/>×{e.coins||'—'} Xu</b></div>
   <span>Giới hạn thưởng thêm mỗi học sinh</span><b>{e.xpCap||0} EXP · {e.coinCap||0} xu mỗi ngày</b>
  </section></div>:tab===7?<div className="pc-grid honor-config"><section>
   <h2><Art i={9}/>Vinh danh học sinh</h2>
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
  </section><section className="pc-honor">
   <h2>Xem trước popup</h2>
   <div><Art i={9}/><strong>Vinh danh {h.period==='week'?'tuần':'tháng'}</strong>
    <b>IC3 Spark Level 3</b>
    <div>{['Nguyễn Minh Anh','Trần Gia Bảo'].map((name,i)=><span key={name}><Art i={10+i}/><b>{name}</b><em>600 điểm</em></span>)}</div>
   </div>
   <button className="button" type="button" disabled={!(h.seconds>=3&&h.seconds<=120)} onClick={()=>showPreview(true)}>Xem thử popup</button>
   {preview&&<HonorPopup course="IC3 Spark Level 3" result={{...h,winners:[{id:-1,name:'Nguyễn Minh Anh',points:600},{id:-2,name:'Trần Gia Bảo',points:600}]}} close={()=>showPreview(false)}/>}
  </section></div>:!reportData?<p>{status||'Đang tải…'}</p>:tab===5?<Economy data={reportData.stats}/>:
   <Versions history={reportData.history} current={saved||r} apply={body=>{update({...r,...body,version:r.version});select(0)}}/>}
  </fieldset>
  {tab!==5&&<footer><span role="status"><PolicyIcon index={16}/>{status||(dirty?'Có thay đổi chưa lưu':'Áp dụng cho tất cả môn học')}</span>
   {dirty&&saved&&tab!==0&&<>
    <button type="button" className="button" onClick={()=>comparison.current?.showModal()}>So sánh EXP</button>
    <dialog ref={comparison} aria-label="So sánh EXP" className="pc-compare">
     <Comparison old={saved} next={r} expanded/>
     <button type="button" className="button" onClick={()=>comparison.current?.close()}>Đóng</button>
    </dialog>
   </>}
   <button className="button primary" disabled={busy||!dirty}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 3h14l4 4v14H3zM7 3v6h9V3M7 21v-8h10v8"/></svg>{busy?'Đang lưu…':'Lưu cấu hình'}</button></footer>}
 </form>;
}

function Comparison({old,next,expanded}:{old:Rules;next:Rules;expanded?:boolean}){
 const values=(r:Rules)=>[
  ...[100,r.second,r.third,r.later].map(rate=>Math.floor(60*r.testingXP*rate/100)),
  r.trainingXP+30*r.trainingCorrect,
  r.tasks.filter(t=>t.period==='day'&&t.enabled).reduce((v,t)=>v+t.xp,0),
  r.costs.reduce((sum,n,i)=>sum+n*[4,5,5,5,10,10,10,25,25][i],0),
  r.event.enabled?60*r.testingXP+Math.min(r.event.xpCap,Math.round(60*r.testingXP*(r.event.xp-1))):60*r.testingXP
 ];
 const a=values(old),b=values(next);
 return <details className="journey-compare" open={expanded}><summary><PolicyIcon index={15}/>So sánh EXP trước và sau khi lưu</summary>
  <div><b>Tình huống</b><b>Hiện tại</b><b>Dự kiến</b></div>
  {['30/30 lần 1','30/30 lần 2','30/30 lần 3','30/30 lần 4+','Luyện tập đúng 30 câu','Tất cả nhiệm vụ ngày','Cấp 1 → 100','30/30 khi có sự kiện (còn đủ hạn mức)'].map((name,i)=>
   <div key={i}><span>{name}</span><span>{a[i].toLocaleString('vi-VN')}</span><b>{Number.isFinite(b[i])?b[i].toLocaleString('vi-VN'):'—'}</b></div>)}
 </details>
}
function Versions({history,current,apply}:{history:Report['history'];current:Rules;apply:(body:Rules)=>void}){
 const [page,go]=useState(0),[index,pick]=useState(0);
 const selected=history[page*4+index]??history[page*4];
 const keys:Field[]=['testing','testingXP','second','third','later','mock','mockXP','trainingXP','trainingCorrect','trainingCoins','testingCoins','weekCoins','levelCoins'];
 return <div className="pc-grid pc-history">
  <section><header><Art i={18}/><h2>Lịch sử cấu hình</h2></header>
   {!history.length&&<p>Chưa có lần thay đổi nào.</p>}
   {history.slice(page*4,page*4+4).map((entry,i)=>
    <button type="button" key={entry.version} aria-pressed={entry===selected} onClick={()=>pick(i)}>
     <Art i={19}/><span><strong>Phiên bản {entry.version}</strong><small>{entry.actor}</small></span>
     <time>{new Date(entry.stamp).toLocaleDateString('vi-VN')}<br/>{new Date(entry.stamp).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'})}</time>
     {current.version===entry.version?<em>Hiện tại</em>:entry===selected?'✓':''}
    </button>)}
   <Paging total={history.length} page={page} size={4} go={n=>{go(n);pick(0)}}/>
  </section>
  <section>{selected?<><header><div><h2>Xem trước phiên bản {selected.version}</h2><p>So sánh một số thông số chính.</p></div><Art i={8}/></header>
   <div className="pc-head"><b>Thông số</b><b>Hiện tại</b><b>Bản {selected.version}</b></div>
   {keys.sort((a,b)=>Number(current[b]!==selected.body[b])-Number(current[a]!==selected.body[a])).slice(0,4).map(k=>
    <div key={k} className="pc-row"><strong>{fields[k]}</strong><em>{current[k]}</em><em data-change={current[k]!==selected.body[k]}>{selected.body[k]??'—'}</em></div>)}
   <button type="button" className="pc-apply" onClick={()=>apply(selected.body)}>Xem trước bản này</button>
   <small className="pc-note">Chỉ áp dụng sau khi lưu cấu hình.</small></>:<p>Các phiên bản sẽ xuất hiện sau khi lưu cấu hình.</p>}</section>
 </div>;
}
function Economy({data:d}:{data:Report['stats']}){
 const [view,choose]=useState(0),[requested,go]=useState(0);
 const today=d.flows.find(f=>f.day===d.today);
 const peak=Math.max(1,...d.flows.flatMap(f=>[f.earned,f.spent]));
 const total=d.bands.reduce((sum,x)=>sum+x.n,0);
 const avg=d.bands.reduce((sum,x)=>sum+x.n*x.level,0)/Math.max(total,1);
 const art=[12,null,13,null,null,14];
 const stats=[d.total,today?.earned||0,today?.spent||0,d.xp,Number(avg.toFixed(1)),d.bands.find(x=>x.level===100)?.n??0];
 const levels=bands.map((name,i)=>({name:'Cấp '+name,n:d.bands.filter(b=>b.level>=[1,5,10,15,20,30,40,50,75][i]&&b.level<[5,10,15,20,30,40,50,75,100][i]).reduce((s,x)=>s+x.n,0)}));
 const rows=[d.source,d.top,d.tasks,levels,d.alerts][view];
 const page=Math.min(requested,Math.max(0,Math.ceil(rows.length/4)-1));
 const max=Math.max(1,...rows.map(x=>x.n));
 return <div className="pc-economy">
  <div className="pc-stats">{['Số dư học sinh','Xu nhận hôm nay','Xu tiêu hôm nay','EXP trung bình','Cấp trung bình','Cấp 100'].map((name,i)=>
   <section key={name}>{art[i]!==null?<Art i={art[i]}/>:<PolicyIcon index={[0,0,0,12,2,0][i]}/>}<div>{name}<strong>{stats[i].toLocaleString('vi-VN')}</strong></div></section>)}</div>
  <div className="pc-grid">
   <section><h2><PolicyIcon index={15}/>Giao dịch xu · 30 ngày</h2>
    <div className="pc-key"><b>Xu nhận</b><b>Xu tiêu</b></div>
    <div className="journey-chart">{Array.from({length:30},(_,i)=>{
     const n=d.today-29+i,f=d.flows.find(x=>x.day===n);
     const date=new Date(n*86400000).toLocaleDateString('vi-VN',{timeZone:'UTC',day:'2-digit',month:'2-digit'});
     const label=date+' · Nhận '+(f?.earned||0)+' · Tiêu '+(f?.spent||0);
     return <span key={n} title={label} aria-label={label} tabIndex={0}><i style={{height:100*(f?.earned||0)/peak+'%'}}/><i style={{height:100*(f?.spent||0)/peak+'%'}}/>
      {[0,6,12,18,24,29].includes(i)&&<small>{date}</small>}</span>
    })}</div>
    <small>Gồm cả giao dịch tặng xu giữa người dùng.</small>
   </section>
   <section><h2>{['Nguồn xu hôm nay','Mua nhiều · 30 ngày','Nhiệm vụ · 30 ngày','Phân bố cấp','Từ 3.000 EXP hôm nay'][view]}</h2>
    {!rows.length&&<p>Chưa có dữ liệu.</p>}
    {rows.slice(page*4,page*4+4).map(({name,n},i)=><div className="pc-bar" key={i}><strong title={name}>{name}</strong><progress value={n} max={max}/><b>{n.toLocaleString('vi-VN')}</b></div>)}
    <Paging total={rows.length} page={page} size={4} go={go}/>
   </section>
  </div>
  <div className="pc-switch">{['Nguồn xu','Mua nhiều','Nhiệm vụ','Phân bố cấp','Cần xem xét'].map((name,i)=>
   <button type="button" key={name} aria-pressed={view===i} onClick={()=>{choose(i);go(0)}}>{i===0||i===2?<PolicyIcon index={i===0?0:8}/>:<Art i={i===1?15:i+13}/>}{name}{i===4&&d.alerts.length>0?' ('+d.alerts.length+')':''}</button>)}</div>
 </div>;
}
