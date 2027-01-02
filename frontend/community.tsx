import {Companion} from './companion';
import {LumiOpen,LumiAdmin} from './lumi27';
import {useState,useEffect,useRef,type ReactNode} from 'react';
import {fmtPercent,state,icon} from './shared';
import {MemberAvatar} from './frames';
import {StudentOverview} from './student-overview';
import type {Api} from './studio-model';

import {RankTag} from './journey';
type Person={online?:boolean,id:number,name:string,room?:string,muted?:number,hello?:string,relation?:string,status?:string,title?:string,level?:number};
type Entry={flag?:string,id:string,author:number,peer:number,body:string,kind:string,root:string,parent:string,room:string,photo:string,stamp:number,bot:string,likes:number,liked:number,saved:number,pinned:number,helpful:number,hidden:number,reason:string,course:number};
type Config={words:string,enabled:boolean,review:boolean,strict:boolean,bot:boolean,gifts:boolean};
type Data={lumi27?:boolean,people:Person[],room:string,lock?:string,posts:Entry[],latest:Entry[],days:number,weekCoins:number,earned:boolean,points:number,bot:boolean,gifts:boolean,muted:number,greetings:string[],products:{id:string,title:string,price:number}[],results:{id:number,name:string,percent:number,lesson:number,mode:string}[]};
type Admin={rooms:string[],cfg:Config,people:Person[],items:Entry[],lumi27?:boolean};
type Send=(act:string,args?:object)=>Promise<boolean>;
const stamp=(t:number)=>new Date(t).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'});
const statuses:Record<string,string>={online:'Trực tuyến',study:'Đang học',offline:'Ngoại tuyến'};
const avatar=(id:number)=><MemberAvatar owner={id} className="lu-face"/>;
// Spend one of the three preview slots on the parent whenever a reply is selected.
function previewThreads(ranked:Entry[]){
 const parents=new Map(ranked.filter(c=>!c.parent).map(c=>[c.id,c]));
 const groups=new Map<string,Entry[]>();
 let remaining=3;
 for(const comment of ranked){
  const id=comment.parent||comment.id;
  const parent=parents.get(id);
  if(!parent)continue;
  if(!groups.has(id)){
   if(comment.parent&&remaining<2)continue;
   groups.set(id,[parent]);
   remaining--;
  }
  if(comment.parent){
   groups.get(id)!.splice(1,0,comment);
   remaining--;
  }
  if(!remaining)break;
 }
 return [...groups.values()];
}
function Tabs({list,value,set}:{list:string[],value:number,set:(n:number)=>void}){
 return <div className="lu-row lu-tabs">{list.map((s,i)=><button key={s} aria-pressed={i===value} onClick={()=>set(i)}>{list[0]==='Bảng tin'?icon(['book','group','chat'][i]):list[0]==='Xếp lớp'?icon(['group','shield','gear'][i]):null}{s}</button>)}</div>
}
function Popup({title,close,children,error}:{title:string,close:()=>void,children:ReactNode,error:string}){
 const ref=useRef<HTMLDialogElement>(null),start=useRef(0);
 useEffect(()=>{const el=ref.current!;el.showModal();return ()=>el.close()},[]);
 return <dialog ref={ref} className="lu-popup" aria-label={title} onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}>
  <div><div className="lu-row lu-heading" onTouchStart={e=>start.current=e.touches[0].clientY} onTouchEnd={e=>{if(e.changedTouches[0].clientY-start.current>80)close()}}><h2>{title}</h2><button aria-label="Đóng" onClick={close}>✕</button></div>
  {error&&<div className="lu-note" role="status">{error}</div>}{children}</div>
 </dialog>
}
function Content({p}:{p:Entry}){
 return <>{p.hidden===2&&<small>⏳ Chờ giáo viên duyệt</small>}<p>{p.body}</p>{p.photo&&<img className="lu-img" alt="Ảnh đính kèm" src={p.photo}/>}
 {p.bot&&<div className="lu-tip"><b>✨ Lumi Bot</b><p>{p.bot}</p></div>}
 {!!p.course&&state.courses.some(c=>c.id===p.course)&&<button data-action="course" data-id={p.course} data-mode="training">Vào Training →</button>}</>
}
function Editor({send,hint,bot,allowEmpty,draft}:{draft?:{store:Map<number,string>,id:number},send:(body:string,photo:string)=>Promise<boolean>,hint:string,bot?:boolean,allowEmpty?:boolean}){
 const [body,write]=useState(()=>draft?.store.get(draft.id)||''),[photo,pic]=useState(''),[loading,wait]=useState(false),[error,warn]=useState('');
 const ref=useRef<HTMLTextAreaElement>(null);
 function set(text:string){
  write(text);
  if(draft){if(text)draft.store.set(draft.id,text);else draft.store.delete(draft.id)}
 }
 async function attach(f?:File){
  if(!f)return;
  wait(true);warn('');
  try{
   if(f.size>10000000)throw Error();
   const img=await createImageBitmap(f),c=document.createElement('canvas');
   for(const n of [1100,800,560,360]){
    const scale=Math.min(1,n/Math.max(img.width,img.height));
    c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale);
    c.getContext('2d')!.drawImage(img,0,0,c.width,c.height);
    const s=c.toDataURL('image/webp',.78);
    if(s.length<=75000){img.close();pic(s);return}
   }
   img.close();throw Error()
  }catch{warn('Hãy chọn ảnh nhỏ hơn 10 MB và ít chi tiết hơn.')}finally{wait(false)}
 }
 async function submit(){
  if(loading||(!allowEmpty&&!body.trim()&&!photo))return;
  wait(true);try{if(await send(body,photo)){set('');pic('')}}finally{wait(false);requestAnimationFrame(()=>ref.current?.focus())}
 }
 return <div className="lu-editor">
  {error&&<small>{error}</small>}{photo&&<div className="lu-row"><img width="68" src={photo} alt="Xem trước"/><button onClick={()=>pic('')}>Bỏ ảnh</button></div>}
  <textarea ref={ref} rows={2} value={body} maxLength={1200} placeholder={hint} aria-label={hint} disabled={loading} onChange={e=>set(e.target.value)} onPaste={e=>{if(e.clipboardData.files.length){e.preventDefault();void attach(e.clipboardData.files[0])}}} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void submit()}}}/>
  <div className="lu-row"><label className="lu-file">▧ Ảnh<input type="file" hidden accept="image/*" onChange={e=>{void attach(e.target.files?.[0]);e.target.value=''}}/></label>
   {['😊','👏',...(bot?['@Lumi']:[])].map(s=><button key={s} onClick={()=>{set((body+' '+s+' ').trimStart().slice(0,1200));ref.current?.focus()}}>{s}</button>)}
   <button className="lu-main lu-end" onClick={submit} disabled={loading||(!body.trim()&&!photo&&!allowEmpty)}>Gửi ➤</button></div>
  {photo&&<small>Giáo viên sẽ duyệt ảnh trước khi gửi.</small>}
 </div>
}
type RosterProps={api:Api,data:Admin,send:Send,refresh:()=>Promise<void>};
const plain=(s:string)=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d').trim();
function Roster({data,send,refresh,api}:RosterProps){
 const [online,setOnline]=useState<Set<number>|null>(null);
 useEffect(()=>{
  setOnline(null);
  let disposed=false,running=false;
  async function poll(){
   if(document.hidden||running)return;
   running=true;
   try{
    const ids=await api<number[]>('/community?admin=1&presence=1');
    if(!disposed)setOnline(new Set(ids));
   }catch{/* Keep the last known state until the next poll. */}
   finally{running=false}
  }
  const timer=setInterval(poll,15000);
  document.addEventListener('visibilitychange',poll);
  return ()=>{disposed=true;clearInterval(timer);document.removeEventListener('visibilitychange',poll)};
 },[api,data]);
 const [ids,select]=useState<number[]>([]),[query,search]=useState(''),[source,filter]=useState('');
 const [dest,target]=useState(''),[adding,add]=useState(false),[draft,edit]=useState('');
 const [page,jump]=useState(1),[pending,wait]=useState(false);
 const rooms=data.rooms,counts=new Map<string,number>();
 for(const p of data.people)counts.set(p.room||'',(counts.get(p.room||'')||0)+1);
 const key=plain(query);
 const people=data.people.filter(p=>(!source||(source==='none'?!p.room:p.room===source.slice(1)))&&plain(p.name+' #'+p.id+' '+(p.room||'')).includes(key));
 const size=20,pages=Math.max(1,Math.ceil(people.length/size)),current=Math.min(page,pages);
 const rows=people.slice((current-1)*size,current*size);
 const chosen=new Set(ids),all=people.length>0&&people.every(p=>chosen.has(p.id));
 const reset=()=>{jump(1);select([])};
 const toggleAll=()=>select(all?[]:people.map(p=>p.id));
 const names=draft.split(/[,;\n]/).map(s=>s.trim().normalize('NFC').replace(/\s+/g,' ')).filter(Boolean);
 const invalid=names.length>100||names.some(s=>s.length>40);
 async function create(){
  wait(true);
  try{
   if(await send('createRooms',{names})){
    if(names.length===1)target(':'+names[0]);
    edit('');add(false);
   }
  }finally{wait(false)}
 }
 async function assign(){
  const room=dest.slice(1);
  if(!confirm(room?'Xếp '+ids.length+' học sinh vào '+room+'?':'Gỡ '+ids.length+' học sinh khỏi lớp hiện tại?'))return;
  wait(true);
  try{if(await send('assign',{ids,room}))select([])}finally{wait(false)}
 }
 return <div className="roster">
  <div className="ro-head"><h2>Danh sách học sinh <span>{people.length}</span></h2>
   <small>Đã chọn {ids.length} học sinh</small>
   <button aria-expanded={adding} onClick={()=>add(!adding)}>＋ Tạo lớp</button>
  </div>
  {adding&&<div className="ro-create">
   <label>Nhập mỗi lớp một dòng hoặc phân cách bằng dấu phẩy
    <textarea autoFocus rows={2} value={draft} placeholder="Lớp 5.1, Lớp 5.2, Lớp 5.3" onChange={e=>edit(e.target.value)}/>
   </label>
   <div className="lu-row"><small>{invalid?'Tối đa 100 lớp mỗi lần, 40 ký tự mỗi tên.':'Các lớp mới có thể để trống và xếp học sinh sau.'}</small>
    <button className="lu-end" onClick={()=>add(false)}>Hủy</button>
    <button className="lu-main" disabled={pending||invalid||!names.length} onClick={create}>Tạo {names.length} lớp</button>
   </div>
  </div>}
  <div className="ro-tools">
   <label className="ro-search">{icon('search')}<input type="search" placeholder="Tìm tên, mã hoặc lớp" aria-label="Tìm tên, mã hoặc lớp" value={query} onChange={e=>{search(e.target.value);reset()}}/></label>
   <select aria-label="Lọc lớp hiện tại" value={source} onChange={e=>{filter(e.target.value);reset()}}>
    <option value="">Tất cả lớp ({rooms.length})</option>
    <option value="none">Chưa xếp lớp ({counts.get('')||0})</option>
    {rooms.map(r=><option key={r} value={':'+r}>{r} ({counts.get(r)||0})</option>)}
   </select>
   <select aria-label="Chọn lớp đích" value={dest} onChange={e=>target(e.target.value)}>
    <option value="">Chọn lớp đích</option>
    {rooms.map(r=><option key={r} value={':'+r}>{r}</option>)}
    <option value=":">Gỡ khỏi lớp</option>
   </select>
   <button disabled={!people.length||people.length>1000} onClick={toggleAll}>{all?'Bỏ chọn':'Chọn tất cả'}</button>
   <div className="ro-pair">
    <button className="lu-main" disabled={pending||!ids.length||!dest||ids.length>1000} onClick={assign}>{icon('group')}{dest===':'?'Gỡ khỏi lớp':'Xếp lớp'} ({ids.length})</button>
    <button className="ro-reload" aria-label="Làm mới" title="Làm mới" disabled={pending} onClick={async()=>{
     wait(true);try{await refresh();select([])}finally{wait(false)}
    }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 4v6h-6M3 20v-6h6M4 9a8.5 8.5 0 0 1 14-3l3 4M20 15a8.5 8.5 0 0 1-14 3l-3-4"/></svg></button>
   </div>
  </div>
  {people.length>size&&<small>{people.length>1000?'Hãy lọc để chọn tối đa 1.000 học sinh mỗi lần.':'Chọn tất cả áp dụng cho toàn bộ kết quả lọc, kể cả các trang khác.'}</small>}
  <table aria-label="Danh sách học sinh">
   <thead><tr><th><input type="checkbox" aria-label="Chọn tất cả kết quả" checked={all} ref={el=>{if(el)el.indeterminate=!!ids.length&&!all}} onChange={toggleAll} disabled={!people.length||people.length>1000}/></th>
    <th>Học sinh</th><th>Mã</th><th>Lớp hiện tại</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
   <tbody>{rows.map(p=>{
    const muted=!!p.muted,active=online?online.has(p.id):!!p.online;
    const tone=Array.from(p.room||'').reduce((n,c)=>(n*31+c.charCodeAt(0))%6,0);
    return <tr key={p.id} aria-selected={chosen.has(p.id)}>
     <td><input id={'ro-'+p.id} type="checkbox" checked={chosen.has(p.id)} disabled={!chosen.has(p.id)&&ids.length>=1000}
       onChange={()=>select(chosen.has(p.id)?ids.filter(x=>x!==p.id):[...ids,p.id])}/></td>
     <td><label htmlFor={'ro-'+p.id}>{avatar(p.id)}{p.name}</label></td><td>#{p.id}</td>
     <td><span className="ro-room" data-tone={p.room?tone:'none'}>{p.room||'Chưa xếp lớp'}</span></td>
     <td><span className="ro-status" data-online={active}>{active?'Online':'Offline'}</span></td>
     <td>{p.room||muted?<button onClick={()=>send('mute',{target:p.id})}>{icon('shield')}{muted?'Cho phép tương tác':'Hạn chế tương tác'}</button>:'—'}</td>
    </tr>
   })}</tbody>
  </table>
  {!rows.length&&<p>Không có học sinh phù hợp với bộ lọc.</p>}
  {pages>1&&<div className="lu-row ro-pages"><button disabled={current===1} onClick={()=>jump(current-1)} aria-label="Trang trước">‹</button>Trang {current} / {pages}<button disabled={current===pages} onClick={()=>jump(current+1)} aria-label="Trang sau">›</button></div>}
 </div>
}
function Controls({data,send,refresh,api}:RosterProps){
 const [tab,T]=useState(0),[cfg,C]=useState(data.cfg);
 return <section className="lu-card ro-panel"><Tabs list={['Xếp lớp','Kiểm duyệt','Cài đặt']} value={tab} set={T}/>
 {tab===0?<Roster {...{data,send,refresh,api}}/>:
 tab===1?<>{data.lumi27&&<LumiAdmin/>}{!data.items.length&&'Chưa có bài đăng hoặc báo cáo.'}
 {data.items.map(p=><article key={p.flag||p.id} className="lu-line"><b>{p.room} · {data.people.find(x=>x.id===p.author)?.name} · {p.peer?'Tin nhắn':p.root?'Bình luận':p.kind}</b> <small>{stamp(p.stamp)}</small>
 {p.reason&&<div className="lu-note">Báo cáo · {p.reason}</div>}<Content p={p}/><div className="lu-row">
 {p.hidden===3?<small>Đã xóa</small>:p.hidden!==0?<button onClick={()=>send('approve',{id:p.id})}>Duyệt hiển thị</button>:!p.peer&&!p.root&&<button onClick={()=>send('pin',{id:p.id})}>{p.pinned?'Bỏ ghim':'Ghim'}</button>}
 {!p.hidden||p.hidden===2?<button onClick={()=>send('hide',{id:p.id})}>Ẩn nội dung</button>:<small>Đã ẩn</small>}
 {p.reason&&<button onClick={()=>send('resolve',{id:p.id})}>Đóng báo cáo</button>}</div></article>)}</>:<>
 {(['enabled','bot','strict','review','gifts'] as const).map((k,i)=><label className="lu-line" key={k}><input type="checkbox" checked={cfg[k]} onChange={()=>C({...cfg,[k]:!cfg[k]})}/> {['Mở cộng đồng theo lớp','Cho phép gọi @Lumi','Lọc từ ngữ nghiêm ngặt','Duyệt mọi bài và bình luận của học sinh','Cho phép tặng quà giữa bạn bè'][i]}</label>)}
 <label>Từ cần chặn, cách nhau bằng dấu phẩy<textarea value={cfg.words} maxLength={500} onChange={e=>C({...cfg,words:e.target.value})}/></label><button className="lu-main" onClick={()=>send('config',{cfg})}>Lưu cài đặt</button></>}
 </section>
}
type Messenger={peer:number,unread:number,friendUnread:Record<number,number>,drafts:Map<number,string>,teacher:ReactNode,remember:(id:number)=>void};
type ChatOptions={messenger?:Messenger,onMessage?:(id:number)=>void};
export function Community({api,admin=false,attempt,messenger,onMessage}:{api:Api,admin?:boolean,attempt?:number}&ChatOptions){
 const path='/community'+(admin?'?admin=1':'');
 const [data,D]=useState<Data|Admin>(),[error,E]=useState(''),busy=useRef(false),seq=useRef(0);
 async function load(){
  const n=++seq.current;
  try{const next=await api<Data|Admin>(path);if(n===seq.current)D(next)}catch(e){E((e as Error).message)}
 }
 useEffect(()=>{
  void load();
  if(admin)return;
  const refresh=()=>void load();
  window.addEventListener('lumi-friends-refresh',refresh);
  return ()=>window.removeEventListener('lumi-friends-refresh',refresh);
 },[admin,api]);
 const send:Send=async(action,args={})=>{
  if(busy.current)return false;
  busy.current=true;E('');
  try{
   const res=await api<{notice?:string}>(path,'POST',{...args,action});
   E(res.notice||(admin?'Đã cập nhật.':action==='flag'?'Đã gửi báo cáo đến giáo viên.':''));
   if(['accept','reject','block'].includes(action))window.dispatchEvent(new Event('user-notices-refresh'));
   if(action!=='chat')await load();
   return true;
  }catch(e){E((e as Error).message);return false}finally{busy.current=false}
 };
 if(messenger){
  if(!data&&!error)return <p role="status">Đang tải tin nhắn…</p>;
  if(!data||'cfg' in data||data.lock)return <div className="lumi-messages">
   <aside className="lu"><strong>Giáo viên</strong><p>{data&&'lock' in data?data.lock:error}</p><button onClick={()=>void load()}>Thử lại</button></aside>
   {messenger.teacher}
  </div>;
  return <Classroom key={data.room} {...{data,send,api,error,E,load,messenger}}/>;
 }
 return <div className={admin?"lu ro-admin":"lu"} onClick={e=>{if((e.target as HTMLElement).closest('button:not([data-action])'))e.stopPropagation()}}>
 <div className="lu-hero">{!admin&&<Companion/>}<h1>Cộng đồng Lumi</h1><p>{admin?'Quản lý lớp học và an toàn cộng đồng':'Cùng hỏi, cùng học, cùng tiến bộ!'}</p>
 {!admin&&<button onClick={()=>{E('');void load()}}>↻ Làm mới</button>}</div>
 {error&&<div className="lu-note" role="status">{error} <button onClick={()=>E('')}>✕</button></div>}
 {!data?!error&&'Đang tải…':'cfg' in data?<Controls api={api} data={data} send={send} refresh={()=>{E('');return load()}}/>:data.lock?<section className="lu-card">{data.lock}</section>:<Classroom key={data.room} {...{data,send,api,attempt,error,E,load,onMessage}}/>}
 </div>
}
function Classroom({data,send,api,attempt,error,E,load,onMessage,messenger}:{data:Data,send:Send,api:Api,attempt?:number,error:string,E:(s:string)=>void,load:()=>Promise<void>}&ChatOptions){
 const me=state.user!.id;
 const {people,posts,greetings,results}=data;
 const [compose,W]=useState(!!attempt&&data.results.some(r=>r.id===attempt));
 const [tab,T]=useState(0),[filter,F]=useState(0),[q,Q]=useState(''),[kind,K]=useState('Hỏi đáp'),[score,S]=useState(compose?attempt||0:0);
 const [target,P]=useState(0),[popup,M]=useState(''),[agree,A]=useState(false),[hello,H]=useState(greetings[0]),[product,G]=useState('');
 const [root,R]=useState(''),[parent,B]=useState<Entry>(),[sort,O]=useState(0),[peer,J]=useState(()=>messenger&&people.some(p=>p.id===messenger.peer&&p.relation==='friend')?messenger.peer:0);
 const [threadOpen,showThreadPane]=useState(!messenger||!!peer||!matchMedia('(max-width:760px)').matches);
 const current=useRef(peer);
 const [unread,setUnread]=useState(messenger?.unread??0);
 const [counts,setCounts]=useState(messenger?.friendUnread??{});
 useEffect(()=>{
  if(!messenger)return;
  const sync=(e:Event)=>{
   const {supportUnread,friendUnread}=(e as CustomEvent<{supportUnread:number;friendUnread:Record<number,number>}>).detail;
   setUnread(supportUnread);setCounts(friendUnread);
  };
  window.addEventListener('lumi-support-count',sync);
  return ()=>window.removeEventListener('lumi-support-count',sync);
 },[messenger]);
 const previews=useRef(new Map<number,Entry>());
 useEffect(()=>{
  if(!messenger)return;
  const mq=matchMedia('(max-width:760px)');
  const update=()=>{if(!mq.matches)showThreadPane(true)};
  mq.addEventListener('change',update);
  return ()=>mq.removeEventListener('change',update);
 },[messenger]);
 function selectThread(id:number){
  if(current.current!==id){
   current.current=id;serial.current++;chatVersion.current='';Z([]);J(id);E('');messenger?.remember(id);
  }
  showThreadPane(true);
 };
 const [chat,Z]=useState<Entry[]>([]),log=useRef<HTMLDivElement>(null),serial=useRef(0),chatVersion=useRef('');
 const person=(id:number)=>people.find(x=>x.id===id)!;
 const self=person(me),selected=person(target),buddy=person(peer);
 const friends=people.filter(x=>x.relation==='friend'),received=people.filter(x=>x.relation==='received');
 const matches=(s:string)=>s.toLowerCase().includes(q.trim().toLowerCase());
 const group=people.filter(p=>p.id!==me&&(filter===5?p.relation==='friend'&&p.status!=='offline':p.relation===['friend','received','sent',undefined,'block'][filter])&&matches(p.name));
 const post=posts.find(p=>p.id===root),comments=posts.filter(p=>p.root===root);
 const sorted=comments.filter(x=>!x.parent).sort((a,b)=>sort?b.stamp-a.stamp:b.helpful-a.helpful||b.likes-a.likes||b.stamp-a.stamp);
 const close=()=>{W(false);M('');R('');B(undefined);A(false);G('');E('')};
 function go(n:number){close();T(n);F(0);Q('');void load()}
 function open(p:Person,mode:string){P(p.id);M(mode);A(false);E('')}
 async function messages(force=false){
  if(peer!==current.current||!peer)return;
  const n=++serial.current;
  try{
   const rows=await api<Entry[]>('/community?peer='+peer+(!force&&chatVersion.current?'&version='+encodeURIComponent(chatVersion.current):''));
   if(n!==serial.current||!rows)return;
   const recent=rows.filter(m=>!m.hidden).at(-1);
   if(recent)previews.current.set(peer,recent);
   else previews.current.delete(peer);
   const received=rows.filter(m=>!m.hidden&&m.author===peer).at(-1);
   const el=log.current;
   const bottom=force||!el||el.scrollHeight-el.clientHeight-el.scrollTop<70;
   chatVersion.current=rows.map(x=>x.id+':'+x.hidden).join(',');Z(rows);if(bottom)requestAnimationFrame(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight});
   if(received&&counts[peer]&&!document.hidden&&el?.isConnected){
    void api('/community','POST',{action:'readChat',target:peer,through:received.id})
     .then(()=>window.dispatchEvent(new Event('chat-unread-refresh'))).catch(()=>{chatVersion.current=''});
   }
  }catch(e){if(n===serial.current){selectThread(0);E((e as Error).message);void load()}}
 }
 useEffect(()=>{
  if(!peer||!threadOpen)return;
  if(buddy?.relation!=='friend'){selectThread(0);return}
  void messages(true);
  const timer=setInterval(()=>{if(!document.hidden)void messages()},7000);
  const resume=()=>{if(!document.hidden)void messages(true)};
  document.addEventListener('visibilitychange',resume);
  return ()=>{serial.current++;clearInterval(timer);document.removeEventListener('visibilitychange',resume)}
 },[peer,buddy?.relation,threadOpen,counts[peer]]);
 const search=<input type="search" placeholder="Tìm bạn trong lớp…" value={q} onChange={e=>Q(e.target.value)}/>;
 const roomName=data.room.replace(/^lớp\s+/iu,'');
 const who=(p:Person)=><button className="lu-who" onClick={()=>open(p,'Hồ sơ')}>{avatar(p.id)}<span>{p.name} <RankTag level={p.level}/><small>{p.status?statuses[p.status]:p.hello||'Lớp '+roomName}</small></span></button>;
 function actions(p:Person){
  const act=async(a:string)=>{if(await send(a,{target:p.id}))close()};
  return <>{!p.relation?<button className="lu-main" onClick={()=>open(p,'Gửi lời mời kết bạn')}>＋ Kết bạn</button>:p.relation==='friend'?<><button className="lu-main" onClick={()=>{close();if(messenger)selectThread(p.id);else onMessage?.(p.id)}}>Nhắn tin</button>{data.lumi27&&!p.muted&&<LumiOpen peer={Number(p.id)}/>}</>:p.relation==='received'?<><button className="lu-main" onClick={()=>act('accept')}>Đồng ý</button><button onClick={()=>act('reject')}>Từ chối</button></>:p.relation==='sent'?<button onClick={()=>act('cancel')}>Thu hồi</button>:<button onClick={()=>act('unblock')}>Bỏ chặn</button>}</>
 }
 const report=(p:Entry)=>p.author===me?<button onClick={()=>{if(confirm('Xóa nội dung này?'))void send('delete',{id:p.id}).then(ok=>{if(ok&&peer)void messages()})}}>Xóa</button>:<button onClick={()=>{if(confirm('Gửi nội dung này cho giáo viên kiểm tra?'))void send('flag',{id:p.id,reason:'Học sinh đề nghị kiểm tra'})}}>Báo cáo</button>;
 function entry(p:Entry):ReactNode{
  const preview=!!p.root&&!root;
  function openComment(reply:boolean){
   E('');
   if(preview)R(p.root);
   if(reply)B(p);
   requestAnimationFrame(()=>{
    document.getElementById('lu-comment-'+p.id)?.scrollIntoView({block:'nearest'});
    if(reply)document.querySelector<HTMLTextAreaElement>('.lu-popup textarea')?.focus({preventScroll:true});
   });
  }
  const replies=!p.root&&!root?posts.filter(c=>c.root===p.id).sort((a,b)=>b.helpful-a.helpful||b.stamp-a.stamp):[];
  const showThread=()=>{E('');R(p.id)};
  return <article id={root&&p.root?'lu-comment-'+p.id:undefined} className={'lu-card'+(p.root?' lu-comment':'')+(p.parent?' lu-child':'')+(p.helpful?' lu-good':'')} key={p.id}>
   <div className="lu-row"><button className="lu-who" onClick={()=>open(person(p.author),'Hồ sơ')}>{avatar(p.author)}<span>{person(p.author)?.name} <RankTag level={person(p.author)?.level}/><small>{stamp(p.stamp)}</small></span></button>
   {!p.root&&<b className="lu-chip">{p.pinned?'📌 ':''}{p.kind}</b>}{!!p.helpful&&<b>✓ Hữu ích</b>}
   <div className="lu-end">{!p.hidden&&report(p)}</div></div>
   {preview?<button className="lu-preview-text" onClick={()=>openComment(false)}>
    {p.hidden===2&&<small>Chờ duyệt</small>}
    <span>{p.photo&&p.body!=='📷 Ảnh'?'📷 ':''}{p.body}</span>
   </button>:<Content p={p}/>}
   {!p.hidden&&<div className="lu-row lu-tools"><button aria-pressed={!!p.liked} onClick={()=>send('like',{id:p.id,on:!p.liked})}>{p.liked?'❤️':'♡'} {p.likes}</button>
   {!p.root?<>{!root&&<button onClick={showThread}>{icon('chat')} Bình luận ({replies.length})</button>}<button className="lu-end" aria-pressed={!!p.saved} onClick={()=>send('save',{id:p.id,on:!p.saved})}>{p.saved?'★ Đã lưu':'☆ Lưu'}</button></>:<>
    <button onClick={()=>openComment(true)}>Trả lời</button>
    {post?.author===me&&p.author!==me&&!p.helpful&&<button onClick={()=>send('helpful',{id:p.id})}>✓ Hữu ích</button>}</>}
   </div>}
   {replies.length>0&&<div className="lu-previews">
    {previewThreads(replies).map(group=><div className="lu-branch" key={group[0].id}>{group.map(entry)}</div>)}
    {replies.length>3&&<button className="lu-more" onClick={showThread}>Xem tất cả {replies.length} bình luận →</button>}
   </div>}
  </article>
 }
 const feed=posts.filter(p=>!p.root&&(!filter||(filter===4?p.saved:p.kind===['','Hỏi đáp','Mẹo học tập','Thành tích'][filter])));
 const list=(arr:Person[])=>arr.length?arr.map(p=><div className="lu-row lu-line" key={p.id}>{who(p)}<div className="lu-row lu-end">{actions(p)}</div></div>):<p>Chưa có bạn trong mục này.</p>;
 const contacts=friends.filter(p=>matches(p.name));
 const latest=(id:number)=>previews.current.get(id)??data.latest.find(x=>x.author===id||x.peer===id);
 return <>
 {messenger?<div className="lumi-messages" data-open={threadOpen}>
  <aside className="lu">
   <Tabs list={['Tất cả','Bạn bè','Giáo viên']} value={filter} set={F}/>
   <input type="search" aria-label="Tìm cuộc trò chuyện" placeholder="Tìm cuộc trò chuyện…" value={q} onChange={e=>Q(e.target.value)}/>
   <div className="lumi-contacts">
    {filter!==1&&matches('Giáo viên Quản trị viên')&&<button className="lu-who" aria-pressed={!peer} onClick={()=>selectThread(0)}>
     <img src="/assets/admin-profile-avatar.png" alt=""/><span>Giáo viên<small>Quản trị viên · Hỗ trợ học tập</small></span>{unread>0&&<b className="lumi-unread">{unread}</b>}
    </button>}
    {filter!==2&&contacts.sort((a,b)=>(latest(b.id)?.stamp||0)-(latest(a.id)?.stamp||0)).map(p=>{
     const last=latest(p.id);
     return <button className="lu-who" key={p.id} aria-pressed={peer===p.id} onClick={()=>selectThread(p.id)}>
      {avatar(p.id)}<span>{p.name} <RankTag level={p.level}/><small>{last?.body||statuses[p.status!]}</small></span>
      {counts[p.id]>0&&<b className="lumi-unread" aria-label={counts[p.id]+" tin chưa đọc"}>{counts[p.id]>99?"99+":counts[p.id]}</b>}
      <i data-active={p.status==='online'||p.status==='study'} title={statuses[p.status!]}/>
     </button>
    })}
    {filter!==2&&!contacts.length&&<p>{q?'Không tìm thấy bạn.':'Kết bạn trong Cộng đồng để trò chuyện.'}</p>}
    {error&&!buddy&&<p role="status">{error}</p>}
   </div>
  </aside>
  {threadOpen&&<div className="lumi-thread">
   <button className="lumi-back" onClick={()=>showThreadPane(false)}>‹ Danh sách trò chuyện</button>
 {buddy?.relation==='friend'?<div className="lu lu-room"><div className="lu-row">{who(buddy)}<button className="lu-end" onClick={()=>send('chat',{target:peer,challenge:true}).then(ok=>{if(ok)void messages(true)})}>🏁 Rủ bạn Training</button>{data.gifts&&<button onClick={()=>open(buddy,'Tặng quà')}>🎁 Tặng quà</button>}</div>
 <div className="lu-log" role="log" aria-label="Tin nhắn bạn bè" ref={log}>{chat.map(m=><div key={m.id} className={m.author===me?'lu-mine':''}><Content p={m}/><small>{stamp(m.stamp)} {!m.hidden&&report(m)}</small></div>)}</div>
 <div>{error&&<div className="lu-note">{error}</div>}<small>Tin nhắn được lọc tự động. Ảnh và tin bị báo cáo được chuyển cho giáo viên.</small></div>
 <Editor key={peer} draft={{store:messenger.drafts,id:peer}} bot={data.bot} hint={data.bot?'Nhắn tin hoặc hỏi @Lumi…':'Viết tin nhắn…'} send={async(body,photo)=>{const ok=await send('chat',{body,photo,target:peer});if(ok)void messages(true);return ok}}/></div>:messenger.teacher}
  </div>}
 </div>:<>
 <section className="lu-card lu-row lu-bar"><Tabs list={['Bảng tin','Bạn bè'+(received.length?' ('+received.length+')':'')]} value={tab} set={n=>go(n)}/><b className="lu-end">🔒 Chỉ lớp {roomName}</b></section>
 {!!data.muted&&<div className="lu-note">Giáo viên đang hạn chế tương tác của bạn.</div>}
 {tab===0?<div className="lu-grid"><div className="lu-stack">
 <section className="lu-card lu-row lu-compose">{avatar(me)}<button onClick={()=>{E('');W(true)}}>Bạn muốn chia sẻ điều gì?</button><button className="lu-main" onClick={()=>{E('');W(true)}}>✎ Tạo bài viết</button></section>
 {compose&&<Popup title="Tạo bài viết" close={close} error={error}><div className="lu-scroll lu-writing"><div className="lu-row">{avatar(me)}<select aria-label="Loại bài" value={kind} onChange={e=>K(e.target.value)}>{['Hỏi đáp','Mẹo học tập','Chia sẻ'].map(k=><option key={k}>{k}</option>)}</select>
 {!!results.length&&<select aria-label="Kèm kết quả" value={score} onChange={e=>S(+e.target.value)}><option value="0">🏆 Kèm kết quả</option>{results.map(r=><option key={r.id} value={r.id}>{r.name} · {r.mode} {r.lesson} · {fmtPercent(r.percent)}</option>)}</select>}</div>
 <Editor hint="Bạn muốn hỏi hoặc chia sẻ điều gì với lớp?" bot={data.bot} allowEmpty={!!score} send={async(body,photo)=>{const ok=await send('post',{body,photo,kind,attempt:score});if(ok){S(0);F(0);W(false)}return ok}}/></div></Popup>}
 <Tabs list={['Tất cả','Hỏi đáp','Mẹo học tập','Thành tích','Đã lưu']} value={filter} set={F}/>
 {feed.length?feed.map(entry):<section className="lu-card">Chưa có bài viết ở đây. Bạn có thể mở đầu bằng một câu hỏi nhé!</section>}</div>
 <div className="lu-stack">{!!received.length&&<section className="lu-card"><h3>Lời mời kết bạn</h3>{list(received)}</section>}
 <section className="lu-card"><h3>Gợi ý kết bạn</h3>{list(people.filter(p=>p.id!==me&&!p.relation).slice(0,4))}<button onClick={()=>{go(1);F(3)}}>Xem bạn cùng lớp →</button></section>
 <section className="lu-card">{data.weekCoins>0&&<><h3>🏆 Thử thách tuần</h3><p>Học đủ 7 ngày để nhận {data.weekCoins} xu</p><progress value={data.days} max={7}/> {data.days}/7
 <button disabled={data.earned||data.days<7} onClick={()=>send('claim')}>{data.earned?'Đã nhận':'Nhận xu'}</button></>}
 <p>🌟 {data.points}/3 câu trả lời hữu ích để mở khung Đặc sứ Lumi và danh hiệu Bạn tốt Lumi.</p></section>
 <section className="lu-card"><h3>Góc an toàn</h3><p>Tôn trọng bạn bè, giữ kín thông tin cá nhân. Hãy báo giáo viên khi gặp điều khiến bạn lo lắng.</p></section></div></div>:
 <section className="lu-card"><h2>Bạn bè của mình</h2><div className="lu-row">{who(self)}<select aria-label="Trạng thái" value={self.status} onChange={e=>send('status',{status:e.target.value})}>{Object.entries(statuses).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select>{search}</div>
 <Tabs list={['Bạn bè ('+friends.length+')','Lời mời ('+received.length+')','Đã gửi','Cùng lớp','Đã chặn','Trực tuyến']} value={filter} set={F}/>{list(group)}</section>}</>}
 {post&&<Popup close={close} title={'Bài viết của '+person(post.author).name} error={error}>
 <div className="lu-scroll lu-thread">{entry(post)}<div className="lu-row"><h3>{comments.length} bình luận</h3><select className="lu-end" value={sort} aria-label="Sắp xếp" onChange={e=>O(+e.target.value)}><option value="0">Hữu ích nhất</option><option value="1">Mới nhất</option></select></div>
 {sorted.map(x=><div key={x.id}>{entry(x)}{comments.filter(c=>c.parent===x.id).reverse().map(entry)}</div>)}</div>
 {parent&&<button onClick={()=>B(undefined)}>Trả lời {person(parent.author).name} ✕</button>}
 <Editor bot={data.bot} hint="Viết bình luận…" send={async(body,photo)=>{const ok=await send('comment',{root,parent:parent?.parent||parent?.id,body:parent?.parent?'@'+person(parent.author).name+' '+body:body,photo});if(ok){
  const branch=parent?.parent||parent?.id;
  B(undefined);O(1);
  requestAnimationFrame(()=>{
   const target=branch?document.getElementById('lu-comment-'+branch)?.parentElement?.lastElementChild:document.querySelector('.lu-scroll .lu-comment');
   target?.scrollIntoView({block:'nearest'});
  })
 }return ok}}/>
 </Popup>}
 {selected&&popup&&<div className="lu lumi-overlay"><Popup close={close} error={error} title={popup}><div className="lu-scroll">
 {popup==='Hồ sơ'?<StudentOverview id={target}/>:<div className="lu-row">{avatar(target)}<h3>{selected.name} <RankTag level={selected.level}/></h3><small>Lớp {roomName} {selected.level?'· Cấp '+selected.level+' · '+(selected.title||'Học sinh'):''}</small></div>}
 {popup==='Hồ sơ'?<div className="lu-row">{target!==me&&<>{actions(selected)}
 {selected.relation==='friend'&&<button onClick={()=>{if(confirm('Hủy kết bạn?'))void send('remove',{target}).then(ok=>ok&&close())}}>Hủy kết bạn</button>}
 {selected.relation!=='block'&&<button onClick={()=>{if(confirm('Chặn người dùng này?'))void send('block',{target}).then(ok=>ok&&close())}}>Chặn</button>}</>}</div>:popup==='Tặng quà'?<>
 <p>Chọn một món quà. Bạn có thể tặng một lần mỗi 24 giờ.</p>
 <select aria-label="Quà" value={product} onChange={e=>G(e.target.value)}><option value="">50 xu</option>{data.products.map(x=><option key={x.id} value={x.id}>{x.title} · {x.price} xu</option>)}</select>
 <button className="lu-main" onClick={()=>send('gift',{target,...(product?{product}:{coins:50})}).then(ok=>{if(ok){close();void messages(true)}})}>Xác nhận tặng</button></>:<>
 <p>Chọn lời chào</p>{greetings.map(s=><button key={s} className="lu-line" aria-pressed={hello===s} onClick={()=>H(s)}>{s}</button>)}
 <div className="lu-tip"><h3>Cam kết ứng xử</h3><p>Mình sẽ nói lời tử tế, giúp bạn học và giữ kín thông tin riêng tư của cả hai.</p>
 <label><input type="checkbox" checked={agree} onChange={e=>A(e.target.checked)}/> Mình đồng ý thực hiện cam kết</label></div>
 <div className="lu-row"><button onClick={close}>Hủy</button><button className="lu-main lu-end" disabled={!agree} onClick={()=>send('invite',{target,agree,hello}).then(ok=>ok&&close())}>Gửi lời mời ➤</button></div></>}
 </div></Popup></div>}
 </>
}
