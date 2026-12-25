import {useState} from 'react';
import {softIcon} from './admin-icons';
import {icon} from './shared';
import {mins,modes,Overlay,type Panel} from './play';

type Config=Panel['cfg'];
type Slot=Config['windows'][number];
type Policy=Omit<Config,'games'|'enabled'|'locked'>;
type Props={panel:Panel;busy:boolean;save:(data:object)=>Promise<unknown>;message:string;note:(text:string)=>void};
const fields={
 limit:['Thời gian/ngày','phút',5,180],
 count:['Số lượt/ngày','lượt',1,20],
 cooldown:['Nghỉ giữa lượt','phút',0,240],
 score:['Điểm tối thiểu','%',0,100],
 lessons:['Số bài đạt/ngày','bài',0,20],
 threshold:['Kiểm tra từ','%',0,100],
 discount:['Giảm giá','%',0,100],
 perfect:['Vé khi đạt 100%','phút/ngày',0,15],
 validDays:['Hạn ưu đãi','ngày',1,90],
} as const;
const keys=Object.keys(fields) as (keyof typeof fields)[];
const switches={progressive:'Tính bài khác nhau theo mỗi 5 phút',refund:'Hoàn xu theo thời gian còn lại khi giáo viên dừng'};
const days=[3,7,14,30,60,100];
const isDiscount=(i:number)=>i===0||i===2;
const weekdays=['Mỗi ngày','Thứ hai','Thứ ba','Thứ tư','Thứ năm','Thứ sáu','Thứ bảy','Chủ nhật'];
const time=(n:number)=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const parseTime=(s:string)=>Number(s.slice(0,2))*60+Number(s.slice(3));
const preset:Omit<Policy,'windows'>={prices:[30,60,90],score:80,limit:15,count:2,lessons:1,cooldown:30,progressive:true,mode:'all',threshold:90,discount:10,perfect:5,validDays:7,milestones:[10,5,25,10,15,15],refund:true};

function scopeName(w:Slot,panel:Panel){
 if(w.owner)return (panel.people.find(p=>p.id===w.owner)?.name||'Học sinh')+' #'+w.owner;
 return w.room?'Lớp '+w.room:'Tất cả';
}
function slotLabel(w:Slot,panel:Panel){
 return [scopeName(w,panel),weekdays[w.weekday],time(w.start)+'–'+time(w.end),w.free?'Miễn phí':'Dùng vé'].join(' · ');
}
function changes(panel:Panel,next:Policy){
 const old=panel.cfg;
 const rows:string[][]=[];
 const diff=(label:string,a:string|number,b:string|number,unit='')=>{
  if(a!==b)rows.push([label,a+unit,b+unit]);
 };
 mins.forEach((m,i)=>diff('Vé '+m+' phút',old.prices[i],next.prices[i],' xu'));
 for(const k of keys)diff(fields[k][0],old[k],next[k],' '+fields[k][1]);
 diff('Loại bài',modes[old.mode],modes[next.mode]);
 for(const k of ['progressive','refund'] as const)diff(switches[k],old[k]?'Bật':'Tắt',next[k]?'Bật':'Tắt');
 days.forEach((d,i)=>diff('Chuỗi '+d+' ngày',old.milestones[i],next.milestones[i],isDiscount(i)?'%':' phút'));
 // Match unchanged slots first, including duplicate schedules.
 const added=next.windows.map(w=>slotLabel(w,panel));
 const removed:string[]=[];
 for(const w of old.windows){
  const label=slotLabel(w,panel),index=added.indexOf(label);
  if(index<0)removed.push(label);else added.splice(index,1);
 }
 for(let i=0;i<Math.max(removed.length,added.length);i++)diff('Lịch giải lao',removed[i]||'—',added[i]||'—');
 return rows;
}

function SlotEditor({panel,slot,close,apply}:{panel:Panel;slot?:Slot;close:()=>void;apply:(w:Slot)=>void}){
 const w=slot??{owner:0,room:'',weekday:0,start:540,end:555,free:false};
 const [error,setError]=useState('');
 return <Overlay close={close}><form className="ps-popup" onSubmit={e=>{
  e.preventDefault();
  const f=new FormData(e.currentTarget);
  const s=String(f.get('scope')),start=parseTime(String(f.get('start'))),end=parseTime(String(f.get('end')));
  if(start>=end)return setError('Giờ kết thúc phải sau giờ bắt đầu trong cùng ngày.');
  apply({room:s.startsWith('r')?s.slice(1):'',owner:s.startsWith('u')?Number(s.slice(1)):0,weekday:Number(f.get('weekday')),start,end,free:f.has('free')});
 }}>
  <h2>{softIcon('calendar')}{slot?'Sửa khung giờ':'Thêm khung giờ'}</h2>
  <div className="ps-two">
   <label>Phạm vi<select name="scope" defaultValue={w.owner?'u'+w.owner:'r'+w.room}>
    <option value="r">Tất cả</option>
    {w.room&&!panel.rooms.includes(w.room)&&<option value={'r'+w.room}>{scopeName(w,panel)}</option>}
    {panel.rooms.map(r=><option key={r} value={'r'+r}>Lớp {r}</option>)}
    {!!w.owner&&!panel.people.some(p=>p.id===w.owner)&&<option value={'u'+w.owner}>{scopeName(w,panel)}</option>}
    {panel.people.map(p=><option key={p.id} value={'u'+p.id}>{p.name} · {p.room} #{p.id}</option>)}
   </select></label>
   <label>Lặp lại<select name="weekday" defaultValue={w.weekday}>{weekdays.map((d,i)=><option key={d} value={i}>{d}</option>)}</select></label>
   <label>Bắt đầu<input name="start" type="time" required defaultValue={time(w.start)}/></label>
   <label>Kết thúc<input name="end" type="time" required defaultValue={time(w.end)}/></label>
  </div>
  <label><input type="checkbox" name="free" defaultChecked={w.free}/> Miễn phí</label>
  <small>Giờ Việt Nam. Học sinh có lịch chỉ mua vé trong khung giờ áp dụng. Giờ miễn phí bỏ điều kiện bài học và xu, vẫn giữ giới hạn ngày.</small>
  {error&&<strong role="alert">{error}</strong>}
  <div className="ps-buttons"><button type="button" onClick={close}>Hủy</button><button className="lplay-go">{slot?'Cập nhật':'Thêm vào lịch'}</button></div>
 </form></Overlay>
}

export function Settings({panel,busy,save,message,note}:Props){
 const [help,explain]=useState('');
 const [base,setBase]=useState<Policy>(panel.cfg);
 const [version,reset]=useState(0);
 const [slots,setSlots]=useState(panel.cfg.windows);
 const [index,select]=useState(0);
 const [editing,edit]=useState<number>();
 const [review,compare]=useState<Policy>();
 const slot=slots[index];
 function restore(useSample:boolean){
  setBase(useSample?{...preset,windows:slots}:panel.cfg);
  if(!useSample){setSlots(panel.cfg.windows);select(0)}
  reset(version+1);
  note(useSample?'Đã áp dụng mẫu vào bản nháp. Lịch được giữ nguyên.':'Đã khôi phục cấu hình đã lưu.');
 }
 function field(k:keyof typeof fields){
  const [name,unit,min,max]=fields[k];
  return <label key={k}>{name}<span className="ps-unit">
   <input type="number" name={k} required min={min} max={max} step={k==='perfect'?5:1} defaultValue={base[k]}/>
   <span>{unit}</span></span></label>;
 }
 return <>
 <form key={version} className="ps-settings" onChange={()=>note('')} onSubmit={e=>{
  e.preventDefault();
  const f=new FormData(e.currentTarget);
  const values=Object.fromEntries(keys.map(k=>[k,Number(f.get(k))])) as Pick<Policy,keyof typeof fields>;
  const next={...values,windows:slots,mode:f.get('mode') as Policy['mode'],progressive:f.has('progressive'),refund:f.has('refund'),
   milestones:f.getAll('mark').map(Number),prices:f.getAll('price').map(Number)};
  if(!changes(panel,next).length)return note('Cấu hình chưa có thay đổi.');
  note('');compare(next);
 }}>
  <div className="ps-column">
   <section className="ps-prices">
    <div className="ps-heading"><h2>{softIcon('ticket')}Giá vé<button type="button" className="lp-info" aria-label="Giải thích" onClick={()=>explain('Mẫu đổi giá, điều kiện và thưởng. Giữ nguyên lịch, chỉ áp dụng khi lưu.')}>ⓘ</button></h2><b>IC3 &amp; Logistics</b>
     <button type="button" onClick={()=>restore(true)}>Dùng mẫu 30 / 60 / 90 xu</button></div>

    <div className="ps-three">{mins.map((m,i)=><label key={m} className="ps-ticket">
     <strong>{icon('clock')}{m} phút</strong>
     <span className="ps-unit"><input type="number" name="price" required min={1} max={1000000} defaultValue={base.prices[i]}/>
      <img src="/assets/hv-coins.png" alt=""/>xu</span>
    </label>)}</div>
   </section>
   <section className="ps-conditions">
    <h2>{softIcon('clipboard')}Điều kiện mua vé<button type="button" className="lp-info" aria-label="Giải thích" onClick={()=>explain('Đặt số bài bằng 0 để bỏ điều kiện học. Khi tính theo 5 phút, vé 10 và 15 phút cần gấp 2 và 3 lần số bài. Bài đã dùng không tính lại trong ngày.')}>ⓘ</button></h2>
    <div className="ps-three">{keys.slice(0,5).map(field)}
     <label>Loại bài<select name="mode" defaultValue={base.mode}>{Object.entries(modes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    </div>
    <div>{(['progressive','refund'] as const).map(k=><label key={k} className="ps-toggle"><span>{k==='progressive'?'Tính bài theo mỗi 5 phút':'Hoàn xu khi giáo viên dừng'}
     <button type="button" className="lp-info" aria-label={switches[k]} onClick={()=>explain(switches[k])}>ⓘ</button></span>
     <input type="checkbox" role="switch" name={k} defaultChecked={base[k]}/></label>)}</div>

   </section>
  </div>
  <div className="ps-column">
   <section className="ps-bonuses">
    <h2>{softIcon('gift')}Thưởng kiểm tra và chuỗi học<button type="button" className="lp-info" aria-label="Giải thích" onClick={()=>explain('Đặt thưởng bằng 0 để tắt. Vé 100% hết hạn cuối ngày. Vé thưởng vẫn cần đủ bài và thời gian. Ưu đãi không cộng dồn.')}>ⓘ</button></h2>
    <div className="ps-two">{keys.slice(5).map(field)}</div>
    <h3><img src="/assets/streak-flame.png" alt=""/>Mốc chuỗi học<button type="button" className="lp-info" aria-label="Mốc chuỗi học" onClick={()=>explain('Đặt thưởng bằng 0 để tắt. Ưu đãi không cộng dồn.')}>ⓘ</button></h3>
    <div className="ps-three">{days.map((n,i)=>{
     const percent=isDiscount(i);
     return <label key={n} className="ps-mark">{n} ngày
      <span className="ps-unit">{percent?softIcon('ticket'):icon('clock')}
       <input aria-label={n+' ngày · '+(percent?'Giảm (%)':'Vé (phút)')} required type="number" name="mark" min={0} max={percent?100:15} step={percent?1:5} defaultValue={base.milestones[i]}/>
       {percent?'%':'phút'}</span>
     </label>
    })}</div>

   </section>
   <section className="ps-schedule">
    <div className="ps-heading"><h2>{softIcon('calendar')}Lịch giải lao</h2><b>Giờ Việt Nam</b><button type="button" className="lp-info" aria-label="Lịch giải lao" onClick={()=>explain('Nếu chưa có lịch, học sinh có thể mua vé cả ngày.')}>ⓘ</button></div>
    {slot?<div className="ps-slot">
     <button type="button" aria-label="Sửa khung giờ" onClick={()=>edit(index)}>{icon('edit')}{slotLabel(slot,panel)}</button>
     <button type="button" aria-label="Xóa khung giờ" onClick={()=>{
      setSlots(slots.filter((_,i)=>i!==index));select(Math.max(0,Math.min(index,slots.length-2)));note('');
     }}>{icon('trash')}</button>
    </div>:<small>Chưa có lịch. Học sinh có thể mua vé cả ngày.</small>}
    <div className="ps-buttons">
     <button type="button" disabled={slots.length>=60} onClick={()=>edit(slots.length)}>{icon('plus')} Thêm khung giờ</button>
     {slots.length>1&&<><button type="button" aria-label="Khung giờ trước" disabled={!index} onClick={()=>select(index-1)}>{icon('left')}</button>
      <b>{index+1}/{slots.length}</b>
      <button type="button" aria-label="Khung giờ sau" disabled={index===slots.length-1} onClick={()=>select(index+1)}>{icon('right')}</button></>}
    </div>
   </section>
  </div>
  <div className="ps-footer ps-buttons">
   <small aria-live="polite">{message||'Thay đổi áp dụng cho lượt mua tiếp theo.'}</small>
   <button type="button" disabled={busy} onClick={()=>restore(false)}>{icon('history')}Đặt lại</button>
   <button className="lplay-go" disabled={busy}>{icon('check')}Lưu cấu hình</button>
  </div>
 </form>
 {help&&<Overlay close={()=>explain('')}><p>{help}</p><button onClick={()=>explain('')}>Đóng</button></Overlay>}
 {editing!==undefined&&<SlotEditor panel={panel} slot={slots[editing]} close={()=>edit(undefined)} apply={w=>{
  const next=slots.slice();next[editing]=w;setSlots(next);select(editing);edit(undefined);note('Lịch đã chỉnh trong bản nháp. Bấm Lưu cấu hình để áp dụng.');
 }}/>}
 {review&&<Overlay close={()=>{if(!busy)compare(undefined)}}><div className="ps-popup">
  <h2>{softIcon('clipboard')}Xác nhận thay đổi</h2>
  <div className="ps-diff"><div><b>Nội dung</b><b>Đã lưu</b><b>Sau thay đổi</b></div>
   {changes(panel,review).map(([label,a,b],i)=><div key={i}><span>{label}</span><span>{a}</span><strong>{b}</strong></div>)}
  </div>
  {message&&<strong role="alert">{message}</strong>}
  <div className="ps-buttons"><button disabled={busy} onClick={()=>compare(undefined)}>Quay lại</button>
   <button disabled={busy} className="lplay-go" onClick={async()=>{if(await save({action:'settings',...review}))compare(undefined)}}>{busy?'Đang lưu…':'Xác nhận lưu'}</button></div>
 </div></Overlay>}
 </>
}
