import {useEffect,useState,useRef} from 'react';
import {portalName} from '../play-embed.mjs';
import {Stations} from './stations';
import {Arena,Overlay,art,clock,mins,type PlayApi,type Game,type Panel} from './play';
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
const tabs=['Trò chơi','Cấu hình','Giám sát','Lịch sử','Phòng máy'];
const labels={limit:'Tối đa phút/ngày',count:'Số lượt/ngày',cooldown:'Nghỉ giữa hai lượt (phút)',score:'Điểm tối thiểu (%)',lessons:'Số bài đạt điểm trong ngày'};
export function PlayAdmin({api}:{api:PlayApi}){
 const [tab,choose]=useState(0),[d,set]=useState<Panel>(),[busy,wait]=useState(false),[msg,note]=useState(''),[room,filter]=useState(''),[preview,view]=useState<Game>(),[html,upload]=useState(''),[url,link]=useState('');
 const seq=useRef(0);
 const [cover,image]=useState('');
 const path='/play?admin=1';
 async function load(){
  const n=++seq.current;
  try{const data=await api<Panel>(path);if(n===seq.current)set(data)}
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
  {tab===1&&<form className="lplay-box" onSubmit={e=>{
   e.preventDefault();const form=new FormData(e.currentTarget);
   void save({action:'settings',prices:form.getAll('price').map(Number),...Object.fromEntries(Object.keys(labels).map(k=>[k,Number(form.get(k))]))})
  }}>
   <h3>Giá vé giải lao</h3><div className="lplay-grid">{mins.map((m,i)=><label key={m}>{m} phút (xu)<input type="number" required min={1} max={1000000} name="price" defaultValue={cfg.prices[i]}/></label>)}</div>
   <h3>Điều kiện mua vé</h3><small>Áp dụng cho cả hai ngành. Đặt số bài bằng 0 để bỏ điều kiện học tập. Tự khóa khi học sinh làm kiểm tra.</small>
   <div className="lplay-grid">{Object.entries(labels).map(([k,v])=><label key={k}>{v}<input type="number" name={k} min={k==='limit'?5:k==='count'?1:0} max={({limit:180,count:20,cooldown:240,score:100,lessons:20})[k]} required defaultValue={cfg[k as keyof typeof labels]}/></label>)}</div>
   <button disabled={busy} className="lplay-go">Lưu cấu hình</button>
  </form>}
  {tab===4&&<Stations api={api} people={d.people}/>}
  {(tab===2||tab===3)&&<div className="lplay-row"><select aria-label="Lọc theo lớp" value={room} onChange={e=>filter(e.target.value)}>{rooms}</select>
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
    <span>{h.title} · {h.minutes} phút · {h.price} xu</span><span>{h.stopped?'Dừng sớm':h.expires>d.time?'Đang chơi':'Hết giờ'} · {clock(Math.min(d.time,h.stopped||h.expires)-h.started)}</span>
   </div>)}</>}
 </section>
}
