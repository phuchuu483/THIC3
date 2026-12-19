import {thumbnail} from './thumbnails';
import {useState,useEffect} from 'react';
import {state,titleName,icon} from './shared';
import {Ic3Art} from './ic3-art';
import {Portrait,refreshFrames,type Frame} from './frames';
import type {Api} from './studio-model';
import type {User} from './types';
import type {Product,RewardBadge} from './rewards';

type Item=Frame & {owned:boolean;gift:boolean;expires:number|null;rule:string};
type Data={frames:Item[];frame:string;cover:string;title:string;titles:string[];pins:string[];
 avatars:Product[];badges:RewardBadge[];level:number;xp:number;balance:number;streak:number;
 events:{device:string;stamp:number;active:boolean;current:boolean}[]};
const covers=[['','Theo môn học'],['lab','Phòng máy'],['sea','Bến cảng'],['space','Vũ trụ'],['sky','Mùa xuân']];
const tabs=['Hồ sơ','Bảo mật','Tùy chỉnh'];
const parts=['Avatar','Khung avatar','Ảnh bìa','Danh hiệu'];
function Cover({value}:{value:string}){
 const scene=state.home?.ui?.theme?.scene;
 const key=value||(scene!=null?'theme':/ic3|tin học/i.test(state.course?.name||'')?'lab':'sea');
 if(key==='lab')return <Ic3Art name="banner"/>;
 const src=key==='sea'?'/assets/harbor.webp':key==='theme'&&typeof scene==='string'?scene:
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
function Level({level,xp}:Pick<Data,'level'|'xp'>){
 const max=level>=100,progress=max?100:xp%100;
 return <div className="lp-level"><div><b>⭐ Cấp {level}</b><span>{max?'Tối đa':progress+' / 100 điểm'}</span></div>
  <progress value={progress} max={100} aria-label="Tiến trình cấp độ"/>
  {!max&&<small>Còn {100-progress} điểm đến cấp {level+1}</small>}
 </div>
}
export function Profile({api,user,onSave,gift}:{api:Api;user:User;onSave:(u:User)=>void;gift?:string}){
 const course=state.course?.id||0;
 const [data,set]=useState<Data>(),[tab,go]=useState(gift?2:0),[part,pick]=useState(1);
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
    const fresh=await api<Data>('/profile?course='+course);
    if(!active||request!==version)return;
    if(first){
     const target=fresh.frames.find(f=>f.id===gift);
     preview(target?.id||fresh.frame);
     set(target?.owned?{...fresh,frame:target.id}:fresh);first=false;
    }else{
     // Keep unsaved edits while updating gifts, including remote revocations.
     set(old=>old?{...old,frames:fresh.frames,level:fresh.level,xp:fresh.xp,
      frame:fresh.frames.some(f=>f.id===old.frame&&f.owned)?old.frame:''}:fresh);
    }
   }catch(e){if(active&&first)warn((e as Error).message)}
  };
  void load();
  // Notices refresh gifts immediately. Also recheck time-limited grants when the tab regains focus.
  window.addEventListener('focus',load);
  window.addEventListener('user-notices-refresh',load);
  return ()=>{active=false;window.removeEventListener('focus',load);window.removeEventListener('user-notices-refresh',load)};
 },[api,course,gift]);
 useEffect(()=>{
  const expiry=data?.frames.reduce((t,f)=>f.owned&&f.expires?Math.min(t,f.expires):t,Infinity);
  if(!expiry||!Number.isFinite(expiry))return;
  const timer=setTimeout(()=>window.dispatchEvent(new Event('user-notices-refresh')),Math.min(2147483647,Math.max(1500,expiry-Date.now()+500)));
  return ()=>clearTimeout(timer);
 },[data?.frames]);
 const close=<button className="lp-close" aria-label="Đóng" data-action="close-modal">×</button>;
 if(!data)return <div className="lp-loading">{close}{error||'Đang mở hồ sơ…'}</div>;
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
   const updated=await api<User>('/profile','POST',{fullName:name,email,username,change:!!password,password,confirm,
    custom:{course,avatar,frame:d.frame,cover:d.cover,title:d.title,pins:d.pins}});
   void refreshFrames(); window.dispatchEvent(new Event('lumi-profile'));onSave(updated);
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
 return <div className="lp">
  <header><Cover value={d.cover}/>{close}
   <button className="lp-photo" onClick={()=>configure(0)} aria-label="Đổi avatar"><Portrait src={src} frame={frame}/><i>📷</i></button>
   <div><h2 id="dialog-title">{name||username}</h2>
    <div className="lp-tags"><b>⭐ Cấp {d.level}</b><b>{user.role==='admin'?'Quản trị viên':'Học sinh'}</b> @{username}</div>
    {d.title&&<strong>✦ {d.title}</strong>}</div>
  </header>
  <nav>{tabs.map((t,i)=><button key={t} aria-pressed={tab===i} onClick={()=>go(i)}>{['👤','🛡️','🎨'][i]} {t}</button>)}</nav>
  <main key={tab} className={tab===2&&part===1?"lp-frame-page":undefined}>
   {tab===0&&<div className="lp-columns"><section><h3>Thông tin cá nhân</h3>
    <label>Họ và tên<input maxLength={141} value={name} onChange={e=>rename(e.target.value)}/></label>
    <label>Email (không bắt buộc)<input type="email" value={email} onChange={e=>mail(e.target.value)}/></label>
    <label>Tên tài khoản<input maxLength={48} value={username} onChange={e=>account(e.target.value)}/></label>
   </section><aside><h3>📚 Góc học tập</h3>
    <p>🪙 Số xu <b>{d.balance.toLocaleString('vi-VN')} xu</b></p>
    <p>🔥 Chuỗi học <b>{d.streak} ngày</b></p>
    <p>⭐ Điểm tích lũy <b>{d.xp.toLocaleString('vi-VN')}</b></p>
    <Level {...d}/>
    <h3>Huy hiệu nổi bật · {d.pins.length}/3</h3>
    {d.badges.length?<><small>Chọn tối đa 3 huy hiệu của môn này để ghim.</small>
     <div className="lp-badges">{d.badges.map(b=>{
      const pinned=d.pins.includes(b.image);
      return <button key={b.image} aria-pressed={pinned} title={b.title} disabled={!pinned&&d.pins.length===3}
       onClick={()=>update({pins:pinned?d.pins.filter(k=>k!==b.image):[...d.pins,b.image]})}><img alt={b.title} loading="lazy" src={thumbnail(b.src)}/></button>
     })}</div></>:<small>Hoàn thành thử thách trong môn để nhận huy hiệu đầu tiên.</small>}
   </aside></div>}
   {tab===1&&<div className="lp-columns"><section><h3>Đổi mật khẩu</h3>
    <Password label="Mật khẩu mới" value={password} change={pass}/>
    <Password label="Nhập lại mật khẩu" value={confirm} change={repeat}/>
    <p>Để trống để giữ mật khẩu hiện tại. Đổi mật khẩu sẽ đăng xuất các thiết bị khác.</p>
   </section><aside><h3>Lịch sử đăng nhập</h3>
    {!d.events.length&&'Lịch sử sẽ được ghi từ lần đăng nhập tiếp theo.'}
    {d.events.map((e,i)=><p key={i}><span>{e.device}<br/><small>{new Date(e.stamp).toLocaleString('vi-VN')}</small></span>
    <b>{e.current?'Hiện tại':e.active?'Còn hiệu lực':'Đã kết thúc'}</b></p>)}
   </aside></div>}
   {tab===2&&<><div className="lp-parts">{parts.map((t,i)=><button key={t} aria-pressed={part===i} onClick={()=>pick(i)}>{t}</button>)}</div>
    {part===0&&<div className="lp-options"><button aria-pressed={avatar===''||!src} onClick={()=>choose('')}><Portrait/>Mặc định</button>
     {d.avatars.map(p=><button key={p.id} aria-pressed={src===p.image} onClick={()=>choose(p.id)}><Portrait src={p.image}/>{p.title}</button>)}</div>}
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
  </main>
  <footer>{error&&<span role="alert">{error}</span>}<button data-action="close-modal">Hủy</button><button className="lp-primary" disabled={saving} onClick={save}>{saving?'Đang lưu…':'✓ Lưu thay đổi'}</button></footer>
 </div>
}
