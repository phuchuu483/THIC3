import {usePlayPage} from './play-pages';
import {useEffect,useState,useRef} from 'react';
import {portalName} from '../play-embed.mjs';
import {icon} from './shared';
import {softIcon} from './admin-icons';
import {Person,PlaySearch,playClock} from './play-person';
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
 useEffect(()=>{void load();if(tab===2||tab===4){const i=setInterval(()=>{if(!document.hidden&&navigator.onLine!==false)void load()},10000);return ()=>clearInterval(i)}},[tab]);
 async function save(data:object,question?:string){
  if(busy||question&&!confirm(question))return;
  wait(true);note('');
  try{await api(path,'POST',data);note('Đã cập nhật Lumi Play.');await load();return true}
  catch(e){note((e as Error).message)}finally{wait(false)}
 }
 const [search,find]=useState(''),[game,pick]=useState(''),[status,state]=useState(''),[detail,details]=useState(false);
 const term=normalizeGame(search);
 const result=(h:Panel['history'][number])=>h.stopped?'Dừng sớm':h.expires>(d?.time??0)?'Đang chơi':'Hết giờ';
 const matches=(p:{name:string;room:string})=>(!room||p.room===room)&&normalizeGame(p.name).includes(term);
 const live=usePlayPage((d?.people??[]).filter(matches).sort((a,b)=>Number(!!b.game)-Number(!!a.game)),'học sinh',JSON.stringify([room,term]),4);
 const past=usePlayPage((d?.history??[]).filter(h=>matches(h)&&(!game||game===h.title)&&(!status||status===result(h))),'phiên',JSON.stringify([room,term,game,status]));
 const people=d?.people.filter(p=>!room||p.room===room)??[];
 const students=new Map(people.map(p=>[p.id,p]));
 const stats=d?.stats?.filter(s=>students.has(s.id))??[];
 const scores=usePlayPage(stats,'học sinh',room);
 if(!d)return <p>{msg||'Đang tải Lumi Play…'}</p>;
 const cfg=d.cfg;
 const rooms=<><option value="">Tất cả các lớp</option>{d.rooms.map(r=><option key={r}>{r}</option>)}</>;
 const locked=room?cfg.locked.includes(room):!cfg.enabled;


 return <section className="lplay lplay-admin" data-view={tab}>
  <div className="pg-tabs">{tabs.map((name,i)=><button key={i} disabled={busy} aria-pressed={tab===i} onClick={()=>{choose(i);note('');find('')}}>{i===0?<img src="/assets/play-pad.webp" alt=""/>:icon(['','gear','monitor','clock','layers','chart'][i])}{name}</button>)}</div>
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
  {tab===4&&<Stations api={api} people={d.people} time={d.time}/>}
  {[2,3,5].includes(tab)&&<section className="lp-panel">
   <div className="lp-tools">
    <select aria-label="Lọc theo lớp" value={room} onChange={e=>filter(e.target.value)}>{rooms}</select>
    {tab!==5&&<PlaySearch label="Tìm học sinh" value={search} find={find}/>}
    {tab===2&&<>
     <button disabled={busy} onClick={()=>save({action:'lock',room,lock:!locked},locked?'Mở lại giờ chơi?':'Khóa và dừng các phiên trong phạm vi này?')}>{locked?'Mở khóa':'Khóa giải trí'}</button>
     <button disabled={busy} onClick={()=>save({action:'gift',room},'Tặng 5 phút cho '+people.length+' học sinh trong '+(room||'tất cả các lớp')+'?')}>🎁 Tặng 5 phút</button>
     <button disabled={busy} onClick={()=>save({action:'stop',room},'Dừng tất cả phiên trong '+(room||'tất cả các lớp')+'?')}>Dừng tất cả</button>
     <small>{cfg.enabled?'🟢 Cập nhật mỗi 5 giây':'Đang khóa toàn hệ thống'}</small>
    </>}
    {tab===3&&<>
     <select aria-label="Trò chơi" value={game} onChange={e=>pick(e.target.value)}><option value="">Tất cả trò chơi</option>
      {[...new Set(d.history.map(h=>h.title))].map(t=><option key={t}>{t}</option>)}</select>
     <select aria-label="Trạng thái" value={status} onChange={e=>state(e.target.value)}><option value="">Trạng thái</option>
      {['Đang chơi','Dừng sớm','Hết giờ'].map(t=><option key={t}>{t}</option>)}</select>
     <small className="lp-chip" title="Trò chơi cuối mỗi phiên">100 phiên gần nhất</small>
    </>}
    {tab===5&&<><span className="lp-chip">{icon("calendar")} Hôm nay</span><span className="lp-chip">{icon("clock")} Giờ Việt Nam</span><span className="lp-chip">Không tính lượt thử nghiệm</span>
     <button onClick={()=>details(!detail)}>{detail?'Xem biểu đồ':'Theo học sinh'}</button></>}
   </div>
   {tab===2&&<>
    <table><thead><tr>{['Học sinh','Lớp','Trạng thái','Trò chơi','Còn lại','Thao tác'].map(t=><th key={t}>{t}</th>)}</tr></thead>
    <tbody>{live.visible.map(p=>{
     const left=Math.max(0,p.expires-d.time);
     return <tr key={p.id}><td data-label="Học sinh"><Person name={p.name} id={p.id}/></td><td data-label="Lớp"><span className="lp-chip">{p.room||'—'}</span></td>
      <td data-label="Trạng thái"><span className="lp-tag" data-tone={p.testing?"amber":p.game?"green":p.seen>d.time-60000?"blue":"gray"}>{p.testing?icon('edit'):p.game?<img src="/assets/play-pad.webp" alt=""/>:icon(p.seen>d.time-60000?'signal':'signalOff')}{p.testing?'Testing':p.game?'Đang chơi':p.seen>d.time-60000?'Trực tuyến':'Ngoại tuyến'}</span></td>
      <td data-label="Trò chơi">{p.game||'—'}</td><td data-label="Còn lại">{p.game?<>{playClock(left)}<progress value={left} max={Math.max(1,p.expires-p.started)}/></>:'—'}</td>
      <td data-label="Thao tác"><button disabled={busy} title="Tặng vé cho lần chơi sau" onClick={()=>save({action:'gift',owner:p.id},'Tặng '+p.name+' vé 5 phút cho lần chơi sau?')}>+5 phút</button>
       {p.game&&<button className="lp-stop" disabled={busy} onClick={()=>save({action:'stop',owner:p.id})}>Dừng</button>}</td></tr>
    })}</tbody></table>{live.pager}
   </>}
   {tab===3&&<>
    <table><thead><tr>{['Học sinh','Thời điểm','Trò chơi','Vé','Đã chơi','Chi phí','Trạng thái'].map(t=><th key={t}>{t}</th>)}</tr></thead>
    <tbody>{past.visible.map(h=><tr key={h.id}>
     <td data-label="Học sinh"><Person name={h.name} id={h.owner}/></td><td data-label="Thời điểm">{new Date(h.started).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</td>
     <td data-label="Trò chơi">{h.title}</td><td data-label="Vé" title={h.kind}><span className="lp-chip">{h.minutes} phút</span></td><td data-label="Đã chơi">{playClock(Math.min(d.time,h.stopped||h.expires)-h.started)}</td>
     <td data-label="Chi phí">{h.price} xu{h.refund>0&&<small>Hoàn {h.refund} xu</small>}</td>
     <td data-label="Trạng thái"><span className="lp-tag" data-tone={h.stopped?"amber":"green"} title={h.reason}>{icon(result(h)==='Hết giờ'?'check':'clock')}{result(h)}</span>
      {h.price>0&&!h.refund&&d.time-h.started<86400000&&<button disabled={busy} onClick={()=>save({action:'refund',id:h.id},'Xác nhận trò chơi lỗi? Dừng phiên và hoàn '+h.price+' xu cho '+h.name+'?')}>Hoàn xu do lỗi</button>}</td>
    </tr>)}</tbody></table>{past.pager}
   </>}
   {tab===5&&(detail?<><table><thead><tr>{['Học sinh','Lớp','Bài đã làm','Điểm TB','Lượt chơi','Thời gian','Xu đã chi'].map(t=><th key={t}>{t}</th>)}</tr></thead>
    <tbody>{scores.visible.map(s=><tr key={s.id}><td data-label="Học sinh">{students.get(s.id)?.name}</td><td data-label="Lớp">{students.get(s.id)?.room}</td><td data-label="Bài đã làm">{s.done}</td><td data-label="Điểm TB">{s.score==null?'—':s.score+'%'}</td><td data-label="Lượt chơi">{s.plays}</td><td data-label="Thời gian">{clock(s.minutes*60000)}</td><td data-label="Xu đã chi">{s.cost}</td></tr>)}</tbody></table>{scores.pager}</>:
    <Charts stats={stats} usage={(d.usage??[]).filter(u=>students.has(u.owner))}/>)}
  </section>}
 </section>
}

function Charts({stats,usage}:Pick<Panel,'stats'|'usage'>){
 const hours=Array<number>(24).fill(0), games=new Map<string,number>();
 for(const u of usage){
  hours[u.hour]+=u.n;
  games.set(u.title,(games.get(u.title)??0)+u.n);
 }
 const ranked=[...games].sort((a,b)=>b[1]-a[1]);
 const top=ranked.slice(0,4);
 if(ranked.length>4)top.push(['Khác',ranked.slice(4).reduce((n,g)=>n+g[1],0)]);
 const colors=['#853bfa','#20cebd','#ffb348','#5a97fa','#f187ac'];
 const total=hours.reduce((a,b)=>a+b,0);
 const step=Math.max(1,Math.ceil(Math.max(...hours)/5));
 const buckets=hours.map((n,h)=>({n,h})).filter(b=>b.n>0);
 let end=0;
 const labels:{angle:number;value:string}[]=[];
 const gradient=top.map(([,n],i)=>{
  const start=end;end+=100*n/total;
  if(n/total>=.16)labels.push({angle:(start+end)*Math.PI/100,value:Number((100*n/total).toFixed(1))+'%'});
  return colors[i]+' '+start+'% '+end+'%';
 });
 return <>
  <div className="lp-metrics">{([['done','Bài đã làm'],['plays','Lượt chơi'],['minutes','Phút đã chơi'],['cost','Xu đã chi sau hoàn'],['refunded','Xu đã hoàn']] as const).map(([key,name])=>
   <div key={key}><span>{key==='done'?softIcon('clipboard'):<img alt="" src={'/assets/'+(key==='plays'?'play-pad.webp':key==='minutes'?'hv-clock.png':'hv-coins.png')}/>}</span>
    <b>{name}<strong>{Math.floor(stats.reduce((n,s)=>n+s[key],0)).toLocaleString('vi-VN')}</strong></b></div>)}</div>
  <div className="lp-charts">
   <section><h2>{softIcon('chart')} Lượt chơi theo giờ</h2>
    {total?<div className="lp-hours">
     {[0,1,2,3,4,5].map(t=><span key={t} style={{bottom:t*20+'%'}}>{step*t}</span>)}
     {buckets.map(({n,h})=><div key={h} title={h+'h · '+n+' lượt'}>
      <i style={{height:20*n/step+'%'}}><b>{n}</b></i><small>{String(h).padStart(2,'0')}{buckets.length<14?'h':''}</small></div>)}</div>:
      <p className="lp-empty">Chưa có lượt chơi hôm nay.</p>}
   </section>
   <section><h2><img src="/assets/play-pad.webp" alt=""/> Trò chơi phổ biến</h2><div className="lp-split">
    <div className="lp-ring" style={{background:total?'conic-gradient('+gradient.join(',')+')':'#e5eafb'}}>
     <b>{total}<small>lượt</small></b>
     {labels.map(l=><span key={l.angle} style={{left:50+39*Math.sin(l.angle)+'%',top:50-39*Math.cos(l.angle)+'%'}}>{l.value}</span>)}
    </div>
    <div>{top.map(([name,n],i)=><p key={i} title={name}><i style={{background:colors[i]}}/><b>{name}</b> {n} lượt</p>)}{!total&&'Chưa có lượt chơi hôm nay.'}</div>
   </div></section>
  </div>
 </>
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
