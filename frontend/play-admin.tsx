import {useEffect,useState,useRef} from 'react';
import {portalName} from '../play-embed.mjs';
import {icon} from './shared';
import {Settings} from './play-settings';
import {Stations} from './stations';
import {Arena,Overlay,clock,type PlayApi,type Game,type Panel} from './play';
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
export function PlayAdmin({api}:{api:PlayApi}){
 const [tab,choose]=useState(0),[d,set]=useState<Panel>(),[busy,wait]=useState(false),[msg,note]=useState(''),[room,filter]=useState(''),[preview,view]=useState<Game>();
 const seq=useRef(0);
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
 const people=d.people.filter(p=>!room||p.room===room);
 const students=new Map(people.map(p=>[p.id,p]));
 const stats=d.stats?.filter(s=>students.has(s.id))??[];
 return <section className="lplay lplay-admin">
  <div className="pg-tabs">{tabs.map((name,i)=><button key={i} disabled={busy} aria-pressed={tab===i} onClick={()=>{choose(i);note('')}}>{i===0?<img src="/assets/play-pad.webp" alt=""/>:icon(['','gear','monitor','clock','layers','chart'][i])}{name}</button>)}</div>
  {tab>1&&<p className="pg-message" role="status">{msg}</p>}
  {tab===0&&<>
   <GameLibrary games={cfg.games} rooms={d.rooms} busy={busy} save={save} note={note} msg={msg}
    preview={async g=>{
     wait(true);
     try{
      if(g.kind==='html'&&!g.html){
       const asset=await api<{html:string}>(path+'&asset='+encodeURIComponent(g.id));
       if(!asset.html)throw Error('Không tìm thấy tệp HTML.');
       view({...g,html:asset.html});
      }else view(g);
     }catch(e){note((e as Error).message)}finally{wait(false)}
    }}/>
   {preview&&<Overlay full close={()=>view(undefined)}><header className="lplay-row"><b>{preview.title}</b><button onClick={()=>view(undefined)}>Đóng xem thử</button></header>{portalName(preview.url)?<div className="lplay-pad"><PortalNotice url={preview.url}/></div>:<Arena game={preview}/>}</Overlay>}
  </>}
  {tab===1&&<Settings key={JSON.stringify(cfg)} panel={d} busy={busy} save={save} message={msg} note={note}/>}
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

const gameSources={native:'Lumi',desktop:'Lumi Agent',html:'Tệp HTML',web:'Liên kết HTTPS'};
const sourceKey=(g:Game)=>portalName(g.url)?'desktop':g.kind as keyof typeof gameSources;
const normalizeGame=(s:string)=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d').trim();
type LibraryProps={
 games:Game[];rooms:string[];busy:boolean;msg:string;note:(text:string)=>void;
 save:(data:object,question?:string)=>Promise<true|undefined>;preview:(game:Game)=>Promise<void>
};
function GameArt({game:g}:{game:Game}){
 const [broken,setBroken]=useState('');
 const portal=portalName(g.url);
 return <span className="pg-art" aria-hidden="true" data-kind={portal||g.id}>
  {g.cover&&g.cover!==broken?<img src={g.cover} alt="" onError={()=>setBroken(g.cover!)}/>:
   g.id==='pairs'?<i>★</i>:g.id==='focus'?'🎯':portal==='Poki'?'P':portal?<img src="/assets/play-pad.webp" alt=""/>:g.kind==='html'?'🕹️':'🌐'}
 </span>
}
function RoomOptions({rooms,current}:{rooms:string[];current?:string}){
 return <><option value="">Tất cả các lớp</option>
  {current&&!rooms.includes(current)&&<option>{current}</option>}
  {rooms.map(r=><option key={r}>{r}</option>)}</>
}
async function readCover(file:File){
 if(file.size>3000000)throw Error('Ảnh tối đa 3 MB.');
 if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Chọn ảnh PNG, JPEG hoặc WebP.');
 const source=await createImageBitmap(file).catch(()=>{throw Error('Không đọc được ảnh này.')});
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=96;
 const side=Math.min(source.width,source.height);
 try{canvas.getContext('2d')!.drawImage(source,(source.width-side)/2,(source.height-side)/2,side,side,0,0,96,96)}
 finally{source.close()}
 const src=canvas.toDataURL('image/webp',.65);
 if(src.length>12000||!src.startsWith('data:image/webp;'))throw Error('Hãy chọn ảnh nhỏ hơn.');
 return src;
}
function validSource(value:string){
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&u.href.length<=1000}
 catch{return false}
}
function GameForm({game,rooms,busy,msg,note,save,preview,done}:Omit<LibraryProps,'games'>&{game?:Game;done:()=>void}){
 const [title,name]=useState(game?.title??''),[room,scope]=useState(game?.room??''),[active,enable]=useState(game?.active??false);
 const [cover,image]=useState(game?.cover??''),[reading,read]=useState(false);
 const [mode,source]=useState<'web'|'html'>('web'),[url,link]=useState(''),[html,upload]=useState(''),[filename,fileName]=useState('');
 const pending=busy||reading;
 const web=mode==='web';
 const ready=web?validSource(url):!!html;
 const draft:Game={id:'preview',title:title.trim()||'Xem thử',active:false,kind:mode,room,...(web?{url}:{html})};
 async function pick(file:File,kind:'cover'|'html'){
  read(true);note('');
  try{
   if(kind==='cover')image(await readCover(file));
   else{
    if(!/\.html$/i.test(file.name)||file.size>60000)throw Error('Chọn tệp .html tối đa 60 KB.');
    const body=await file.text();
    if(!body.trim())throw Error('Tệp HTML trống.');
    upload(body);fileName(file.name);
   }
  }catch(e){note((e as Error).message)}finally{read(false)}
 }
 const portal=portalName(web?url:'');
 return <form className={'pg-form'+(game?' pg-edit':'')} onSubmit={async e=>{
  e.preventDefault();
  if(pending)return;
  if(!title.trim())return note('Vui lòng nhập tên trò chơi.');
  if(!game&&!ready)return note(web?'Cần đường dẫn nhúng HTTPS hợp lệ.':'Hãy chọn tệp HTML.');
  const info={title:title.trim(),room,cover};
  const data=game?{...info,action:'edit',game:game.id,active,desktop:!!portalName(game.url)}:
   {...info,action:'add',...(web?{url,desktop:!!portal}:{html})};
  if(await save(data,game&&active&&!game.active?'Duyệt và mở trò chơi này?':undefined)){
   if(!game){name('');scope('');image('');link('');upload('');fileName('');source('web');note('Đã thêm trò chơi ở trạng thái Khóa. Xem thử trước khi mở.')}
   done();
  }
 }}>
  {game?<><div className="pg-line"><GameArt game={{...game,cover}}/><h2>Chỉnh sửa trò chơi</h2>
   <button type="button" aria-label="Đóng" disabled={pending} onClick={done}>{icon('cross')}</button></div>
   <div><b>{gameSources[sourceKey(game)]}</b> · {game.url||game.title}</div>
   {msg&&<small role="alert">{msg}</small>}</>:
   <><div className="pg-banner"><h2>Thêm trò chơi</h2><img src="/assets/play-pad.webp" alt=""/></div>
    <div className="pg-agent"><b>Mở bằng Lumi Agent</b>
     {['https://poki.com/','https://www.crazygames.com/'].map(site=><button type="button" key={site} disabled={pending} onClick={()=>{
      source('web');link(site);name(portalName(site));note('');
     }}>{portalName(site)}<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 19 19 5M6 5h13v13"/></svg></button>)}</div></>}
  <label>Tên trò chơi<input required maxLength={60} placeholder="Nhập tên trò chơi" disabled={pending} value={title} onChange={e=>{note('');name(e.target.value)}}/></label>
  <div className="pg-pair">
   <label>Ảnh (tùy chọn)<span className="pg-upload">{cover?<img src={cover} alt=""/>:icon('upload')}{cover?'Đổi ảnh':'Chọn ảnh'}
    <input type="file" aria-label="Ảnh trò chơi" disabled={pending} accept="image/jpeg,image/png,image/webp" onChange={e=>{
     const f=e.target.files?.[0];e.target.value='';if(f)void pick(f,'cover')
    }}/></span></label>
   <label>Phạm vi<select disabled={pending} value={room} onChange={e=>scope(e.target.value)}><RoomOptions rooms={rooms} current={room}/></select></label>
  </div>
  {game?<div className="pg-line"><label>Trạng thái<select value={active?'open':'closed'} onChange={e=>enable(e.target.value==='open')}>
   <option value="open">Mở</option><option value="closed">Khóa</option></select></label>
   {cover&&<button type="button" onClick={()=>image('')}>Bỏ ảnh</button>}</div>:
   <div className="pg-source"><b>Nguồn trò chơi</b><div className="pg-pair">
    <button type="button" disabled={pending} aria-pressed={web} onClick={()=>{source('web');note('')}}>Liên kết HTTPS</button>
    <button type="button" disabled={pending} aria-pressed={!web} onClick={()=>{source('html');note('')}}>Tệp HTML ≤ 60 KB</button></div>
    {web?<input type="url" disabled={pending} aria-label="Đường dẫn nhúng HTTPS" required maxLength={1000} placeholder="https://…" value={url} onChange={e=>{note('');link(e.target.value)}}/>:
     <label className="pg-upload">{icon('upload')}<span>{filename||'Chọn tệp HTML độc lập'}</span><input type="file" disabled={pending} accept=".html" aria-label="Chọn tệp HTML" onChange={e=>{
      const f=e.target.files?.[0];e.target.value='';if(f){upload('');fileName('');void pick(f,'html')}
     }}/></label>}
   </div>}
  {!game&&<small className="pg-info" aria-live="polite">{msg||(portal?'Lumi Agent mở trang trên máy Windows được gán. Xem thử để kiểm tra trong tab riêng.':'Chỉ dùng nội dung được phép phân phối. Kiểm tra quảng cáo, liên kết, độ tuổi và khả năng nhúng.')}</small>}
  <div className="pg-actions">
   {game?<button type="button" disabled={pending} onClick={done}>Hủy</button>:
    <button type="button" disabled={pending||!ready} onClick={()=>preview(draft)}>{icon('eye')} Xem thử</button>}
   <button className="lplay-go" type="submit" disabled={pending}>{icon(game?'check':'plus')}{game?'Lưu thay đổi':portal?'Thêm cho Windows':'Thêm vào kho'}</button>
  </div>
 </form>
}

function GameLibrary({games,...props}:LibraryProps){
 const {rooms,save,preview,busy,note}=props;
 const [editing,edit]=useState<Game>(),[filtering,filters]=useState(false),[page,go]=useState(0);
 const [search,find]=useState(''),[room,scope]=useState('*'),[kind,source]=useState(''),[status,state]=useState('');
 const count=Number(room!=='*')+Number(!!kind)+Number(!!status);
 const term=normalizeGame(search);
 const list=games.filter(g=>normalizeGame(g.title).includes(term)&&(!kind||kind===sourceKey(g))&&
  (room==='*'||g.room===room||(room!==''&&!g.room))&&(!status||status===(g.active?'open':'closed')));
 const pages=Math.ceil(list.length/4);
 const current=Math.min(page,Math.max(0,pages-1)),start=current*4;
 const clear=()=>{scope('*');source('');state('');find('');go(0)};
 const update=(g:Game,active:boolean,room:string)=>save({action:'edit',game:g.id,desktop:!!portalName(g.url),active,room},
  active&&!g.active?'Duyệt và mở trò chơi này?':undefined);
 return <div className="pg-layout">
  <GameForm {...props} done={()=>{clear();go(Math.floor(games.length/4))}}/>
  <section className="pg-library">
   <div className="pg-toolbar"><h2><span className="pg-stack">{icon('layers')}</span> Kho trò chơi <span>{games.length}</span></h2>
    <label className="pg-search">{icon('search')}<input type="search" placeholder="Tìm trò chơi…" aria-label="Tìm trò chơi" value={search} onChange={e=>{find(e.target.value);go(0)}}/></label>
    <button className="pg-filter" aria-label="Lọc trò chơi" title="Lọc trò chơi" aria-haspopup="dialog" onClick={()=>filters(true)}>
     <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18l-7 8v8l-4-2v-6Z"/></svg>{count||null}
    </button>
   </div>
   {filtering&&<Overlay close={()=>filters(false)}><div className="pg-edit">
    <h2>Lọc trò chơi</h2>
    <label>Phạm vi<select value={room} onChange={e=>{scope(e.target.value);go(0)}}>
     <option value="*">Mọi phạm vi</option><option value="">Chỉ trò chung cho tất cả các lớp</option>
     {[...new Set([...rooms,...games.map(g=>g.room).filter(Boolean)])].map(r=><option key={r}>{r}</option>)}
    </select></label>
    <label>Nguồn<select value={kind} onChange={e=>{source(e.target.value);go(0)}}><option value="">Tất cả nguồn</option>
     {Object.entries(gameSources).map(([key,text])=><option key={key} value={key}>{text}</option>)}</select></label>
    <label>Trạng thái<select value={status} onChange={e=>{state(e.target.value);go(0)}}><option value="">Tất cả trạng thái</option>
     <option value="open">Mở</option><option value="closed">Khóa</option></select></label>
    <div className="pg-actions"><button onClick={clear}>Xóa bộ lọc</button><button className="lplay-go" onClick={()=>filters(false)}>Xem {list.length} trò chơi</button></div>
   </div></Overlay>}
   <div className="pg-row pg-head"><b>Trò chơi</b><b>Phạm vi</b><b>Xem thử</b><b>Trạng thái</b></div>
   <div className="pg-list">
    {list.slice(start,start+4).map(g=><div className="pg-row" key={g.id}>
     <button className="pg-name" title={'Chỉnh sửa '+g.title} aria-label={'Chỉnh sửa '+g.title} aria-haspopup="dialog" disabled={busy}
      onClick={()=>{note('');edit(g)}}><GameArt game={g}/><span>{g.title}<small>{gameSources[sourceKey(g)]}</small></span></button>
     <select aria-label={'Lớp của '+g.title} value={g.room} disabled={busy} onChange={e=>update(g,g.active,e.target.value)}>
      <RoomOptions rooms={rooms} current={g.room}/></select>
     <button className="pg-preview" disabled={busy} title="Xem thử" aria-label={'Xem thử '+g.title} onClick={()=>preview(g)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4 20 12 7 20Z"/></svg></button>
     <button className={'pill status-toggle '+(g.active?'green':'amber')} disabled={busy}
      title={g.active?'Khóa trò chơi':'Duyệt và mở trò chơi'} aria-label={(g.active?'Khóa ':'Mở ')+g.title}
      onClick={()=>update(g,!g.active,g.room)}>{icon(g.active?'unlocked':'locked')}{g.active?'Mở':'Khóa'}</button>
    </div>)}
    {!list.length&&<div className="pg-empty">{games.length?'Không tìm thấy trò chơi phù hợp.':'Kho chưa có trò chơi.'}
     {!!games.length&&<button onClick={clear}>Xóa bộ lọc</button>}</div>}
   </div>
   <div className="pg-pages"><span aria-live="polite">{list.length?start+1:0}–{Math.min(start+4,list.length)} / {list.length} trò chơi</span>
    <button aria-label="Trang trước" disabled={!current} onClick={()=>go(current-1)}>{icon('left')}</button>
    {Array.from({length:pages},(_,i)=>Math.abs(i-current)<=1&&<button key={i} aria-current={i===current?'page':undefined} onClick={()=>go(i)}>{i+1}</button>)}
    <button aria-label="Trang sau" disabled={current+1>=pages} onClick={()=>go(current+1)}>{icon('right')}</button>
   </div>
  </section>
  {editing&&<Overlay close={()=>{if(!busy)edit(undefined)}}>
   <GameForm {...props} game={editing} done={()=>edit(undefined)}/>
   {editing.kind!=='native'&&<button className="pg-delete" disabled={busy} onClick={async()=>{
    if(await save({action:'remove',game:editing.id},'Xóa trò chơi “'+editing.title+'”?'))edit(undefined);
   }}>{icon('trash')} Xóa trò chơi</button>}
  </Overlay>}
 </div>
}
