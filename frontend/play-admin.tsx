import {useEffect,useState,useRef} from 'react';
import {portalName} from '../play-embed.mjs';
import {Stations} from './stations';
import {Arena,Overlay,art,clock,mins,modes,type PlayApi,type Game,type Panel} from './play';
function PortalNotice({url}:{url?:string}){
 const name=portalName(url);
 if(!name)return null;
 return <section className="lplay-box" role="status">
  <h3>{name} không cho phép nhúng trang chủ vào Lumi</h3>
  <p>Thêm vào kho và duyệt để mở trực tiếp bằng Lumi Agent trên Windows. Chỉ học sinh dùng ứng dụng trên máy được gán mới thấy trò này.</p>
  <a href={url} target="_blank" rel="noopener noreferrer">Mở {name} trong tab riêng ↗</a>
  <small>Tab này dành cho giáo viên kiểm tra và nằm ngoài đồng hồ Lumi Play.</small>
 </section>
}
const tabs=['Trò chơi','Cấu hình','Giám sát','Lịch sử','Phòng máy','Thống kê'];
const labels={limit:'Tối đa phút/ngày',count:'Số lượt/ngày',cooldown:'Nghỉ giữa hai lượt (phút)',score:'Điểm tối thiểu (%)',lessons:'Số bài đạt điểm trong ngày'};
export function PlayAdmin({api}:{api:PlayApi}){
 const [tab,choose]=useState(0),[d,set]=useState<Panel>(),[busy,wait]=useState(false),[msg,note]=useState(''),[room,filter]=useState(''),[preview,view]=useState<Game>(),[html,upload]=useState(''),[url,link]=useState('');
 const seq=useRef(0);
 const [cover,image]=useState('');
 const path='/play?admin=1';
 async function load(){
  const n=++seq.current;
  try{const data=await api<Panel>(path+(tab===5?'&stats=1':''));if(n===seq.current)set(data)}
  catch(e){note((e as Error).message)}
 }
 useEffect(()=>{void load();if(tab===2){const i=setInterval(load,5000);return ()=>clearInterval(i)}},[tab]);
 async function save(data:object,question?:string){
  if(busy||question&&!confirm(question))return;
  wait(true);note('');
  try{await api(path,'POST',data);note('Đã cập nhật Lumi Play.');await load();return true}
  catch(e){note((e as Error).message)}finally{wait(false)}
 }
 if(!d)return <p>{msg||'Đang tải Lumi Play…'}</p>;
 const cfg=d.cfg;
 const rooms=<><option value="">Tất cả các lớp</option>{d.rooms.map(r=><option key={r}>{r}</option>)}</>;
 const locked=room?cfg.locked.includes(room):!cfg.enabled;
 const draft:Game={id:'preview',active:false,kind:html?'html':'web',title:'Xem thử',room:'',html:html||undefined,url};
 const people=d.people.filter(p=>!room||p.room===room);
 const students=new Map(people.map(p=>[p.id,p]));
 const stats=d.stats?.filter(s=>students.has(s.id))??[];
 return <section className="lplay lplay-admin">
  <div className="lplay-row">{tabs.map((name,i)=><button key={i} aria-pressed={tab===i} onClick={()=>{choose(i);note('')}}>{name}</button>)}</div>
  <p role="status">{msg}</p>
  {tab===0&&<>
   <form className="lplay-box" onSubmit={async e=>{
    e.preventDefault();const f=e.currentTarget,values=Object.fromEntries(new FormData(f).entries());
    if(await save({action:'add',...values,url,html,cover,desktop:!!portalName(url)})){f.reset();image('');upload('');link('');note('Đã thêm trò chơi ở trạng thái tắt. Xem thử trước khi bật.')}
   }}>
    <h3>Thêm trò chơi</h3>
    <div className="lplay-row">Mở bằng Lumi Agent
    {['https://poki.com/','https://www.crazygames.com/'].map(site=><button type="button" key={site} disabled={!!html} onClick={e=>{
     link(site);const input=e.currentTarget.form?.elements.namedItem('title') as HTMLInputElement;
     if(input)input.value=portalName(site);
    }}>{portalName(site)}</button>)}</div><small>Chỉ dùng nội dung được phép phân phối. Kiểm tra quảng cáo, liên kết, độ tuổi và khả năng chạy trong khung trước khi duyệt.</small>
    <div className="lplay-grid">
    <label>Tên trò chơi<input required name="title" maxLength={60}/></label>
    <label>Ảnh trò chơi (tùy chọn)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={async e=>{
     const f=e.target.files?.[0];image('');
     if(!f)return;
     if(f.size>3000000){note('Ảnh tối đa 3 MB.');e.target.value='';return}
     wait(true);
     try{
      const source=await createImageBitmap(f),canvas=document.createElement('canvas');
      canvas.width=96;canvas.height=96;
      const side=Math.min(source.width,source.height);
      canvas.getContext('2d')!.drawImage(source,(source.width-side)/2,(source.height-side)/2,side,side,0,0,96,96);
      source.close();
      const src=canvas.toDataURL('image/webp',.65);
      if(src.length>12000)throw Error();
      image(src);
     }catch{note('Không thể đọc ảnh. Hãy chọn ảnh PNG, JPEG hoặc WebP.')}finally{wait(false)}
    }}/></label>
    <label>Phạm vi<select name="room">{rooms}</select></label>
    <label>Đường dẫn nhúng HTTPS<input type="url" value={url} required={!html} disabled={!!html} onChange={e=>link(e.target.value)} placeholder="https://…"/></label>
    <label>Hoặc tệp HTML độc lập (≤ 60 KB)<input type="file" accept=".html" disabled={!!url} onChange={async e=>{
     const f=e.target.files?.[0];upload('');
     if(f&&f.size>60000){note('Tệp vượt quá 60 KB');e.target.value='';return}
     if(f)upload(await f.text())
    }}/></label></div>
    <div className="lplay-row"><button type="button" disabled={!html&&!url.startsWith('https://')} onClick={()=>view(draft)}>Xem thử</button>
    <button className="lplay-go" disabled={busy}>{portalName(url)?'Thêm cho Windows':'Thêm vào kho'}</button></div>
    <PortalNotice url={url}/>
   </form>
   {cfg.games.map(g=><div className="lplay-row lplay-box" key={g.id}>
    <b>{art(g)} {g.title}<small>{g.url||({html:'Tệp HTML',native:'Lumi'}[g.kind])}</small></b>
    <select aria-label={'Lớp của '+g.title} value={g.room} disabled={busy} onChange={e=>save({action:'edit',game:g.id,active:g.active,room:e.target.value})}>{rooms}</select>
    <button onClick={async()=>{try{view(g.kind==='html'?{...g,...await api<{html:string}>(path+'&asset='+g.id)}:g)}catch(e){note((e as Error).message)}}}>Xem thử</button>
    <button disabled={busy} aria-pressed={g.active} onClick={()=>save({action:'edit',game:g.id,desktop:!!portalName(g.url),active:!g.active,room:g.room},g.active?undefined:'Duyệt và mở trò chơi này?')}>{g.active?'Đang bật':portalName(g.url)?'Duyệt cho Windows':'Đang tắt'}</button>
    {portalName(g.url)&&<strong>Lumi Agent · Windows</strong>}
    {g.kind!=='native'&&<button disabled={busy} onClick={()=>save({action:'remove',game:g.id},'Xóa trò chơi này?')}>Xóa</button>}
   </div>)}
   {preview&&<Overlay full close={()=>view(undefined)}><header className="lplay-row"><b>{preview.title}</b><button onClick={()=>view(undefined)}>Đóng xem thử</button></header>{portalName(preview.url)?<div className="lplay-pad"><PortalNotice url={preview.url}/></div>:<Arena game={preview}/>}</Overlay>}
  </>}
  {tab===1&&<Settings key={JSON.stringify(cfg)} panel={d} busy={busy} save={save}/>}
  {tab===4&&<Stations api={api} people={d.people}/>}
  {[2,3,5].includes(tab)&&<div className="lplay-row"><select aria-label="Lọc theo lớp" value={room} onChange={e=>filter(e.target.value)}>{rooms}</select>
  {tab===2&&<>
   <button disabled={busy} onClick={()=>save({action:'lock',room,lock:!locked},locked?'Mở lại giờ chơi?':'Khóa và dừng các phiên trong phạm vi này?')}>{locked?'Mở khóa':'Khóa giải trí'}</button>
   <button disabled={busy} onClick={()=>save({action:'gift',room},'Tặng 5 phút cho '+people.length+' học sinh?')}>🎁 Tặng 5 phút</button>
   <button disabled={busy} onClick={()=>save({action:'stop',room},'Dừng tất cả phiên đã chọn?')}>Dừng tất cả</button>
  </>}</div>}
  {tab===2&&<><p>{cfg.enabled?'Cập nhật mỗi 5 giây':'Đang khóa toàn hệ thống'} · {people.length} học sinh</p>
   {people.map(p=><div className="lplay-row lplay-box" key={p.id}><b>{p.name}<small>{p.room}</small></b>
   <span>{p.testing?'📝 Kiểm tra':p.game?'🎮 '+p.game+' · '+clock(p.expires-d.time):p.seen>d.time-60000?'🟢 Trực tuyến':'Ngoại tuyến'}</span>
   {p.game?<button disabled={busy} onClick={()=>save({action:'stop',owner:p.id})}>Dừng</button>:<button disabled={busy} onClick={()=>save({action:'gift',owner:p.id},'Tặng '+p.name+' 5 phút?')}>+5 phút</button>}</div>)}</>}
  {tab===3&&<><p>100 phiên gần nhất · Trò chơi cuối cùng của mỗi phiên</p>
   {d.history.filter(h=>!room||room===h.room).map((h,i)=><div className="lplay-row lplay-box" key={i}>
    <b>{h.name}<small>{new Date(h.started).toLocaleString('vi')}</small></b>
    <span>{h.title} · {h.minutes} phút · {h.price} xu<small>{h.kind} {h.reason} {h.refund>0?'· Hoàn '+h.refund+' xu':''}</small></span><span>{h.stopped?'Dừng sớm':h.expires>d.time?'Đang chơi':'Hết giờ'} · {clock(Math.min(d.time,h.stopped||h.expires)-h.started)}</span>
    {h.price>0&&!h.refund&&d.time-h.started<86400000&&<button disabled={busy} onClick={()=>save({action:'refund',id:h.id},'Xác nhận trò chơi lỗi? Dừng phiên và hoàn '+h.price+' xu cho '+h.name+'?')}>Hoàn xu do lỗi</button>}
   </div>)}</>}
  {tab===5&&<><p>Hôm nay · Giờ Việt Nam · Không tính lượt thử nghiệm</p>
   <div className="lplay-grid">{([['done','Bài đã làm'],['plays','Lượt chơi'],['minutes','Phút đã chơi'],['cost','Xu đã chi sau hoàn'],['refunded','Xu đã hoàn']] as const).map(([key,name])=><div key={key} className="lplay-box"><small>{name}</small><strong>{Math.floor(stats.reduce((n,s)=>n+s[key],0))}</strong></div>)}</div>
   {stats.map(s=><div className="lplay-box lplay-row" key={s.id}><b>{students.get(s.id)?.name}<small>{students.get(s.id)?.room}</small></b><span>{s.done} bài · {s.score==null?'Chưa có điểm':'Trung bình '+s.score+'%'}</span><span>{s.plays} lượt · {clock(s.minutes*60000)} · {s.cost} xu</span></div>)}</>}
 </section>
}

const extra={threshold:'Kiểm tra từ (%)',discount:'Giảm giá (%)',perfect:'Vé 100% (phút/ngày)',validDays:'Hạn ưu đãi chuỗi (ngày)'};
const limits={limit:180,count:20,cooldown:240,score:100,lessons:20,threshold:100,discount:100,perfect:15,validDays:90};
const hhmm=(n:number)=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const parseTime=(s:string)=>Number(s.slice(0,2))*60+Number(s.slice(3));
function Settings({panel,busy,save}:{panel:Panel;busy:boolean;save:(data:object)=>Promise<unknown>}){
 const [cfg,set]=useState(panel.cfg);
 const [version,reset]=useState(0);
 const {windows}=cfg;
 const fields=(keys:typeof labels|typeof extra)=><div className="lplay-grid">{Object.entries(keys).map(([key,v])=>{
  const k=key as keyof typeof limits;
  return <label key={k}>{v}<input type="number" name={k} min={k==='limit'?5:k==='count'||k==='validDays'?1:0} max={limits[k]} step={k==='perfect'?5:1} required defaultValue={cfg[k]}/></label>
 })}</div>;
 return <form key={version} onSubmit={e=>{
  e.preventDefault();const f=new FormData(e.currentTarget);
  void save({action:'settings',windows,mode:f.get('mode'),progressive:f.has('progressive'),refund:f.has('refund'),
   milestones:f.getAll('mark').map(Number),prices:f.getAll('price').map(Number),...Object.fromEntries(Object.keys(limits).map(k=>[k,Number(f.get(k))]))})
 }}>
 <div className="lplay-box">
  <div className="lplay-row"><h3>Giá vé · IC3 và Logistics</h3><button type="button" onClick={()=>{
   set({...cfg,prices:[30,60,90],score:80,limit:15,count:2,lessons:1,cooldown:30,progressive:true,mode:'all',threshold:90,discount:10,perfect:5,validDays:7,milestones:[10,5,25,10,15,15],refund:true});reset(version+1)
  }}>Dùng mẫu 30 / 60 / 90 xu</button></div>
  <small>Mẫu đặt lại giá, điều kiện và thưởng. Giữ lịch đã nhập. Chỉ áp dụng khi lưu.</small>
  <div className="lplay-grid">{mins.map((m,i)=><label key={m}>{m} phút (xu)<input type="number" required min={1} max={1000000} name="price" defaultValue={cfg.prices[i]}/></label>)}</div>
  <h3>Điều kiện mua vé</h3>{fields(labels)}
  <div className="lplay-row"><label>Loại bài<select name="mode" defaultValue={cfg.mode}>{Object.entries(modes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
   <label><input type="checkbox" name="progressive" defaultChecked={cfg.progressive}/> Tính bài khác nhau theo mỗi 5 phút</label>
   <label><input type="checkbox" name="refund" defaultChecked={cfg.refund}/> Hoàn xu theo thời gian còn lại khi giáo viên dừng</label></div>
  <small>Đặt số bài bằng 0 để bỏ điều kiện học. Khi bật tính theo 5 phút, vé 10 và 15 phút cần gấp 2 và 3 lần số bài. Bài đã dùng không tính lại trong ngày.</small>
 </div>
 <div className="lplay-box"><h3>Thưởng kiểm tra và chuỗi học</h3>{fields(extra)}
  <small>Đặt thưởng bằng 0 để tắt. Vé tuyệt đối hết hạn cuối ngày. Vé thưởng vẫn cần đủ bài và thời gian. Ưu đãi không cộng dồn.</small>
  <div className="lplay-grid">{[3,7,14,30,60,100].map((n,i)=>{
   const percent=i===0||i===2;
   return <label key={n}>{n} ngày · {percent?'Giảm (%)':'Vé (phút)'}<input required type="number" name="mark" min="0" max={percent?100:15} step={percent?1:5} defaultValue={cfg.milestones[i]}/></label>
  })}</div>
 </div>
 <div className="lplay-box"><h3>Lịch giải lao · giờ Việt Nam</h3>
  <small>Không có lịch thì được mua cả ngày. Học sinh có lịch chỉ mua trong các khung giờ áp dụng. Giờ miễn phí bỏ yêu cầu bài và xu, vẫn giữ giới hạn ngày. Lịch mới áp dụng cho lượt mua sau.</small>
  {windows.map((w,i)=>{
   const edit=(change:Partial<typeof w>)=>set({...cfg,windows:windows.map((v,j)=>i===j?{...v,...change}:v)});
   return <div className="lplay-grid" key={i}>
    <label>Phạm vi<select value={w.owner?'u'+w.owner:'r'+w.room} onChange={e=>{const s=e.target.value;edit(s[0]==='u'?{owner:Number(s.slice(1)),room:''}:{owner:0,room:s.slice(1)})}}>
     <option value="r">Tất cả</option>{panel.rooms.map(r=><option value={'r'+r} key={r}>Lớp {r}</option>)}{panel.people.map(p=><option key={p.id} value={'u'+p.id}>{p.name} · {p.room} #{p.id}</option>)}</select></label>
    <label>Lặp lại<select value={w.weekday} onChange={e=>edit({weekday:Number(e.target.value)})}>{['Mỗi ngày','Thứ hai','Thứ ba','Thứ tư','Thứ năm','Thứ sáu','Thứ bảy','Chủ nhật'].map((d,j)=><option key={d} value={j}>{d}</option>)}</select></label>
    <label>Bắt đầu<input type="time" required value={hhmm(w.start)} onChange={e=>edit({start:parseTime(e.target.value)})}/></label>
    <label>Kết thúc<input type="time" required value={hhmm(w.end)} onChange={e=>edit({end:parseTime(e.target.value)})}/></label>
    <label><input type="checkbox" checked={w.free} onChange={e=>edit({free:e.target.checked})}/> Miễn phí</label>
    <button type="button" onClick={()=>set({...cfg,windows:windows.filter((_,j)=>i!==j)})}>Xóa khung giờ</button>
   </div>
  })}
  <button type="button" disabled={windows.length>=60} onClick={()=>set({...cfg,windows:[...windows,{owner:0,room:'',weekday:0,start:540,end:555,free:false}]})}>＋ Thêm khung giờ</button>
 </div>
 <button disabled={busy} className="lplay-go">Lưu cấu hình</button>
 </form>
}
