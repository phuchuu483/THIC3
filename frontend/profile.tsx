import {thumbnail} from './thumbnails';
import {useState,useEffect} from 'react';
import {ChangePin,LoginHistory,type LoginEvent} from './profile-security';
import {state,titleName,icon} from './shared';
import {CourseLogo} from './course-logo';
import {Ic3Art} from './ic3-art';
import {Journey} from './journey';
import {Portrait,refreshFrames,type Frame} from './frames';
import type {Api} from './studio-model';
import type {User} from './types';
import type {Product,RewardBadge,Learning} from './rewards';

type Item=Frame & {owned:boolean;gift:boolean;expires:number|null;rule:string};
type Data={learning:Learning;progress:{id:number;name:string;logo:string|null;total:number;done:number}[];rank:number|null;frames:Item[];frame:string;cover:string;title:string;titles:string[];pins:string[];
 avatars:Product[];badges:RewardBadge[];level:number;xp:number;points:number;balance:number;streak:number;
 events:LoginEvent[]};
const covers=[['','Theo môn học'],['lab','Phòng máy'],['sea','Bến cảng'],['orbit','Mèo phi hành gia'],['space','Vũ trụ'],['sky','Mùa xuân']];
const tabs=['Thông tin cá nhân','Bảo mật','Tùy chỉnh','Tổng quan'];
const parts=['Avatar','Khung avatar','Ảnh bìa','Danh hiệu','Huy hiệu'];
function Cover({value}:{value:string}){
 const scene=state.home?.ui?.theme?.scene;
 const key=value||(scene!=null?'theme':/ic3|tin học/i.test(state.course?.name||'')?'lab':'sea');
 if(key==='lab')return <Ic3Art name="banner"/>;
 const src=key==='orbit'?'/assets/lumi-orbit.webp':key==='sea'?'/assets/harbor.webp':key==='theme'&&typeof scene==='string'?scene:
  '/assets/theme-wide-'+(key==='theme'?scene:key==='space'?8:0)+'.webp';
 return <img className="lp-cover" src={thumbnail(src)} alt=""/>;
}
const filters=['Tất cả','Đã sở hữu','Chưa sở hữu','Khung giới hạn','Khung sự kiện','Được tặng'];
function pageSize(){
 return matchMedia('(max-width:720px)').matches?2:matchMedia('(max-height:799px)').matches?3:6;
}
function Password({label,value,change}:{label:string;value:string;change:(value:string)=>void}){
 const [visible,toggle]=useState(false);
 return <div className="lp-password"><label>{label}
  <input type={visible?'text':'password'} autoComplete="new-password" value={value} onChange={e=>change(e.target.value)}/>
 </label><button type="button" aria-label={(visible?'Ẩn ':'Hiện ')+label.toLowerCase()} aria-pressed={visible}
  onClick={()=>toggle(!visible)}>{icon('eye')}</button></div>;
}
function Level({level,learning}:Pick<Data,'level'|'learning'>){
 const max=level>=100,{current,needed}=learning;
 return <div className="lp-level"><div><b>⭐ Cấp {level}</b><span>{max?'Tối đa':current+' / '+needed+' EXP'}</span></div>
  <progress value={current} max={needed} aria-label="Tiến trình cấp độ"/>
  {!max&&<small>Còn {needed-current} EXP đến cấp {level+1}</small>}
 </div>
}
function Overview({d,edit}:{d:Data;edit:()=>void}){
 const [all,expand]=useState(false);
 const rows=[...d.progress].sort((a,b)=>Number(b.id===state.course?.id)-Number(a.id===state.course?.id));
 const total=rows.reduce((n,c)=>n+c.done,0);
 const badges=d.pins.length?d.pins.map(id=>d.badges.find(b=>b.image===id)!).filter(Boolean):d.badges.slice(0,3);
 const next=d.frames.filter(f=>!f.owned&&f.expires!==-1&&f.level>d.level).sort((a,b)=>a.level-b.level)[0];
 return <>
  <div className="pf-stats">
   <div><img src="/assets/streak-flame.png" alt=""/><span>Chuỗi học<b>{d.streak} ngày</b></span></div>
   <div><img src="/assets/hv-book.png" alt=""/><span>Đã hoàn thành<b>{total} bài</b></span></div>
   <div><Ic3Art name="medal"/><span>Tổng điểm hiện có<b>{d.points?.toLocaleString('vi-VN')??'—'}</b></span></div>
   <div><img src={thumbnail('/assets/hv-coins.png')} alt=""/><span>Tổng xu hiện có<b>{d.balance.toLocaleString('vi-VN')}</b></span></div>
   <div title={state.course?.name}><i aria-hidden="true">🏆</i><span>Hạng tuần<b>{d.rank?'Top '+d.rank:'Chưa xếp hạng'}</b></span></div>
  </div>
  <div className="pf-cards">
   <section><h3>Tiến độ học tập {rows.length>3&&<button onClick={()=>expand(!all)}>{all?'Thu gọn':'Xem tất cả ›'}</button>}</h3>
    {!rows.length&&<p>Chưa được cấp môn học.</p>}
    {rows.slice(0,all?rows.length:3).map(c=>{
     const pct=c.total?Math.round(c.done*100/c.total):0;
     const level=c.name.match(/spark.*([123])/i)?.[1];
     return <button key={c.id} className="pf-course" data-action="course" data-id={c.id} title={c.done+'/'+c.total+' bài đạt từ 90%'}>
      {level?<i style={{backgroundPosition:(Number(level)-1)*50+'% 50%'}}/>:<CourseLogo course={c}/>}
      <span>{c.name}<progress aria-label={c.name} value={pct} max={100}/></span><b>{pct}%</b>
     </button>
    })}
   </section>
   <section><h3>Huy hiệu nổi bật <button onClick={edit}>Chọn huy hiệu ›</button></h3>
    <div className="pf-badges">{(badges.length?badges:[...Array(3)]).map((b,i)=>
     <button key={i} onClick={edit} disabled={!b}><img src={b?.src||'/assets/hv-badge-'+['streak','effort','excellent'][i]+'.png'} alt=""/>{b?.title||'Chưa mở'}</button>)}</div>
    <small>{badges.length?(d.pins.length?'Đã ghim':'Gợi ý')+' · '+(state.course?.name||''):'Hoàn thành thử thách trong môn để nhận huy hiệu.'}</small>
   </section>
  </div>
  <details className="xp-history"><summary>Lịch sử EXP · 20 lượt gần nhất</summary>
   {!d.learning.history.length&&<p>Chưa có lượt làm bài theo quy tắc mới.</p>}
   {d.learning.history.map((h,i)=><article key={i}><b>{h.title} · +{h.xp} EXP</b>
    <small>{new Date(h.stamp).toLocaleString('vi-VN')} · {h.points} điểm · Thưởng bài {h.rate}%</small>
    <span>{h.details}</span></article>)}
  </details>
  {next&&<div className="pf-unlock"><Portrait frame={next}/><span><b>Khung {next.name} · Cấp {next.level}</b><small>Còn {next.level-d.level} cấp để mở khóa</small></span></div>}
 </>;
}
export function Profile({api,user,onSave,gift}:{api:Api;user:User;onSave:(u:User)=>void;gift?:string}){
 const [revision,reload]=useState(0);
 const course=state.course?.id||0;
 const [data,set]=useState<Data>(),[tab,go]=useState(gift?2:3),[part,pick]=useState(1);
 const [name,rename]=useState(titleName()),[username,account]=useState(user.username),[email,mail]=useState(user.email||'');
 const [password,pass]=useState(''),[confirm,repeat]=useState('');
 const [avatar,choose]=useState<string>(),[trial,preview]=useState(''),[error,warn]=useState(''),[saving,busy]=useState(false);
 const [filter,select]=useState(0),[page,move]=useState(0),[size,resize]=useState(pageSize);
 useEffect(()=>{
  const layout=()=>resize(pageSize());
  window.addEventListener('resize',layout);
  return ()=>window.removeEventListener('resize',layout);
 },[]);
 useEffect(()=>{
  let active=true,version=0,first=true;
  const load=async()=>{
   if(document.hidden)return;
   const request=++version;
   try{
    const fresh=await api<Data>('/profile?course='+course+(first?'&overview=1':''));
    if(!active||request!==version)return;
    if(first){
     const target=revision===0&&fresh.frames.find(f=>f.id===gift)||undefined;
     preview(target?.id||fresh.frame);
     set(target?.owned?{...fresh,frame:target.id}:fresh);first=false;
    }else{
     // Keep unsaved edits while updating gifts, including remote revocations.
     set(old=>old?{...old,events:fresh.events,titles:fresh.titles,frames:fresh.frames,level:fresh.level,xp:fresh.xp,learning:fresh.learning,
      points:fresh.points,balance:fresh.balance,
      frame:fresh.frames.some(f=>f.id===old.frame&&f.owned)?old.frame:''}:fresh);
    }
   }catch(e){if(active&&first)warn((e as Error).message)}
  };
  void load();
  // Notices refresh gifts immediately. Also recheck time-limited grants when the tab regains focus.
  window.addEventListener('focus',load);
  window.addEventListener('user-notices-refresh',load);
  return ()=>{active=false;window.removeEventListener('focus',load);window.removeEventListener('user-notices-refresh',load)};
 },[api,course,gift,revision]);
 useEffect(()=>{
  const expiry=data?.frames.reduce((t,f)=>f.owned&&f.expires?Math.min(t,f.expires):t,Infinity);
  if(!expiry||!Number.isFinite(expiry))return;
  const timer=setTimeout(()=>window.dispatchEvent(new Event('user-notices-refresh')),Math.min(2147483647,Math.max(1500,expiry-Date.now()+500)));
  return ()=>clearTimeout(timer);
 },[data?.frames]);
 const reset=()=>{
  pass('');repeat('');rename(titleName());account(user.username);mail(user.email||'');
  choose(undefined);warn('');go(3);set(undefined);reload(v=>v+1);
 };
 if(!data)return <div className="lp-loading">{error||'Đang mở hồ sơ…'}{error&&<button onClick={reset}>Thử lại</button>}</div>;
 const d=data;
 const update=(patch:Partial<Data>)=>set({...d,...patch});
 const configure=(n:number)=>{go(2);pick(n)};
 const src=d.avatars.find(p=>avatar===undefined?p.equipped:p.id===avatar)?.image;
 const frame=d.frames.find(f=>f.id===d.frame);
 const view=d.frames.find(f=>f.id===trial);
 const matches=d.frames.filter(f=>[true,f.owned,!f.owned,!f.level&&!f.start,!!f.start,f.owned&&f.gift][filter]);
 const priority=(f:Item)=>f.id===gift?2:f.owned&&f.gift?1:0;
 matches.sort((a,b)=>priority(b)-priority(a));
 const pages=Math.max(1,Math.ceil(matches.length/size)),current=Math.min(page,pages-1);
 const visible=matches.slice(current*size,(current+1)*size);
 const save=async()=>{
  if(password!==confirm){go(1);warn('Hai mật khẩu chưa khớp.');return}
  busy(true);warn('');
  try{
   const updated=await api<User>('/profile','POST',{fullName:name,email,username:user.role==='admin'?username:undefined,change:!!password,password,confirm,
    custom:{course,avatar,frame:d.frame,cover:d.cover,title:d.title,pins:d.pins}});
   void refreshFrames(); window.dispatchEvent(new Event('lumi-profile'));onSave(updated);busy(false);reset();
  }catch(e){warn((e as Error).message);busy(false)}
 };
 const frameCards=<div className="lp-options">
  {visible.map(f=><button key={f.id} aria-pressed={trial===f.id} onClick={()=>{
    preview(f.id);
    if(f.owned)update({frame:f.id});
   }}>
    <Portrait src={src} frame={f}/><b>{f.name}</b>
    <small>{f.owned&&f.gift?'🎁 Được tặng':f.start?'Sự kiện':f.rule}</small>
    <i>{f.id===d.frame?'✓':!f.owned?'🔒':''}</i>
  </button>)}
 </div>;
 const glow=!frame?'':frame.start||!frame.level?'special':frame.level>=30?'elite':'base';
 const logout=async()=>{
  if(!window.confirm('Đăng xuất tất cả thiết bị khác và giữ phiên hiện tại?'))return;
  busy(true);warn('');
  try{
   await api('/profile/logout-others','POST',{});
   update({events:d.events.map(e=>({...e,active:e.current}))});
  }catch(e){warn((e as Error).message)}finally{busy(false)}
 };
 return <div className="lp pf-page">
  <header><Cover value={d.cover}/>
   <button className="lp-photo" data-elite={d.level>=30} data-glow={glow} onClick={()=>configure(0)} aria-label="Đổi avatar"><Portrait src={src} frame={frame}/><i>{icon('edit')}</i></button>
   <div><h2>{name||username}</h2>
    <div className="lp-tags"><b>✦ {d.title||(user.role==='admin'?'Quản trị viên':'Học sinh')}</b> @{username}</div>
    <div className="pf-xp"><b>Cấp {d.level}</b><progress max={d.learning.needed} value={d.learning.current} aria-label="Tiến trình cấp độ"/><b>{d.level>=100?'Tối đa':d.learning.current+' / '+d.learning.needed+' EXP'}</b></div>
   </div>
   <button className="pf-edit" onClick={()=>go(0)}>{icon('edit')} Sửa hồ sơ</button>
  </header>
  <Journey level={d.level} learning={d.learning} frames={d.frames} streak={d.streak} refresh={()=>{reload(n=>n+1);window.dispatchEvent(new Event('lumi-profile'))}}/>
  <nav aria-label="Hồ sơ cá nhân">{[3,0,2,1].map(i=><button key={i} aria-pressed={tab===i} onClick={()=>go(i)}>{icon((['user','shield','edit','chart'] as const)[i])} {tabs[i]}</button>)}</nav>
  <div key={tab} className={tab===3?'pf-overview':'pf-body'}>
   {tab===3&&<Overview d={d} edit={()=>configure(4)}/>}
   {tab===0&&<div className="lp-columns"><section><h3>Thông tin cá nhân</h3>
    <label>Họ và tên<input maxLength={141} value={name} onChange={e=>rename(e.target.value)}/></label>
    <label>Email (không bắt buộc)<input type="email" value={email} onChange={e=>mail(e.target.value)}/></label>
    <label>Tên tài khoản<input maxLength={48} value={username} readOnly={user.role!=='admin'} onChange={e=>account(e.target.value)}/>
     {user.role!=='admin'&&<small>Chỉ quản trị viên có thể đổi tên tài khoản.</small>}
    </label>
   </section><aside><h3>📚 Góc học tập</h3>
    <p>🪙 Số xu <b>{d.balance.toLocaleString('vi-VN')} xu</b></p>
    <p>🔥 Chuỗi học <b>{d.streak} ngày</b></p>
    <p>⭐ EXP tích lũy <b>{d.xp.toLocaleString('vi-VN')}</b></p>
    <Level {...d}/>
   </aside></div>}
   {tab===1&&<div className="lp-columns"><section><h3>Đổi mật khẩu</h3>
    <Password label="Mật khẩu mới" value={password} change={pass}/>
    <Password label="Nhập lại mật khẩu" value={confirm} change={repeat}/>
    <p>Để trống để giữ mật khẩu hiện tại. Đổi mật khẩu sẽ đăng xuất các thiết bị khác.</p>
    {user.role==='user'&&<ChangePin api={api} disabled={saving}/>}
   </section><aside><h3>Lịch sử đăng nhập</h3>
    <button disabled={saving} className="pf-exit" onClick={logout}>Đăng xuất các thiết bị khác</button>
    <LoginHistory events={d.events}/>
   </aside></div>}
   {tab===2&&<><div className="lp-parts">{parts.map((t,i)=><button key={t} aria-pressed={part===i} onClick={()=>pick(i)}>{t}</button>)}</div>
    {part===4&&<section>    <h3>Huy hiệu nổi bật · {d.pins.length}/3</h3>
    {d.badges.length?<><small>Chọn tối đa 3 huy hiệu của môn này để ghim.</small>
     <div className="lp-badges">{d.badges.map(b=>{
      const pinned=d.pins.includes(b.image);
      return <button key={b.image} aria-pressed={pinned} title={b.title} disabled={!pinned&&d.pins.length===3}
       onClick={()=>update({pins:pinned?d.pins.filter(k=>k!==b.image):[...d.pins,b.image]})}><img alt={b.title} src={b.src}/></button>
     })}</div></>:<small>Hoàn thành thử thách trong môn để nhận huy hiệu đầu tiên.</small>}
</section>}
    {part===0&&<div className="lp-options"><button aria-pressed={avatar===''||!src} onClick={()=>choose('')}><Portrait frame={frame}/>Mặc định</button>
     {d.avatars.map(p=><button key={p.id} aria-pressed={src===p.image} onClick={()=>choose(p.id)}><Portrait src={p.image} frame={frame}/>{p.title}</button>)}</div>}
    {part===1&&<div className="lp-collection"><aside>
     <Portrait src={src} frame={view}/><h3>{view?.name||'Không dùng khung'}</h3>
     <strong>{!view?'Chọn khung để xem thử':!view.owned?'🔒 '+view.rule:view.id===d.frame?'✓ Đang chọn':''}</strong>
     {!!view?.expires&&view.expires>0&&<small>{view.owned?'Đến':'Đã hết hạn'} {new Date(view.expires).toLocaleDateString('vi-VN')}</small>}
     <Level {...d}/>
     <button disabled={!d.frame} onClick={()=>{preview('');update({frame:''})}}>Gỡ khung</button>
    </aside><div className="lp-catalog">
     <div className="lp-pager">
      <select aria-label="Lọc khung" value={filter} onChange={e=>{select(+e.target.value);move(0)}}>
       {filters.map((label,i)=><option key={i} value={i}>{label}</option>)}
      </select>
      <button aria-label="Trang trước" disabled={!current} onClick={()=>move(current-1)}>‹</button>
      <b aria-live="polite">{current+1}/{pages}</b>
      <button aria-label="Trang sau" disabled={current+1>=pages} onClick={()=>move(current+1)}>›</button>
     </div>
     {matches.length?frameCards:<p>Không có khung phù hợp.</p>}
    </div></div>}
    {part===2&&<div className="lp-options">{covers.map(([key,label])=><button key={key} aria-pressed={d.cover===key} onClick={()=>update({cover:key})}><Cover value={key}/>{label}</button>)}</div>}
    {part===3&&<div className="lp-options">{d.titles.map(t=><button key={t} aria-pressed={d.title===t} onClick={()=>update({title:t})}>{t||'Ẩn danh hiệu'}</button>)}</div>}
   </>}
   {tab!==3&&<footer>{error&&<span role="alert">{error}</span>}<button disabled={saving} onClick={reset}>Hủy</button><button className="lp-primary" disabled={saving} onClick={save}>{saving?'Đang lưu…':'✓ Lưu thay đổi'}</button></footer>}
  </div>
 </div>
}
