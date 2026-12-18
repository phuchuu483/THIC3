import {useState,useEffect} from 'react';
import {state,titleName} from './shared';
import {Ic3Art} from './ic3-art';
import {Portrait,refreshFrames,type Frame} from './frames';
import type {Api} from './studio-model';
import type {User} from './types';
import type {Product,RewardBadge} from './rewards';

type Item=Frame & {owned:boolean;expires:number|null;rule:string};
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
 return <img className="lp-cover" src={src} alt=""/>;
}
export function Profile({api,user,onSave}:{api:Api;user:User;onSave:(u:User)=>void}){
 const course=state.course?.id||0;
 const [data,set]=useState<Data>(),[tab,go]=useState(0),[part,pick]=useState(1);
 const [name,rename]=useState(titleName()),[username,account]=useState(user.username),[email,mail]=useState(user.email||'');
 const [password,pass]=useState(''),[confirm,repeat]=useState(''),[show,reveal]=useState(false);
 const [avatar,choose]=useState<string>(),[trial,preview]=useState(''),[error,warn]=useState(''),[saving,busy]=useState(false);
 useEffect(()=>{api<Data>('/profile?course='+course).then(d=>{set(d);preview(d.frame)}).catch(e=>warn(e.message))},[course]);
 const close=<button className="lp-close" aria-label="Đóng" data-action="close-modal">×</button>;
 if(!data)return <div className="lp-loading">{close}{error||'Đang mở hồ sơ…'}</div>;
 const d=data;
 const update=(patch:Partial<Data>)=>set({...d,...patch});
 const configure=(n:number)=>{go(2);pick(n)};
 const src=d.avatars.find(p=>avatar===undefined?p.equipped:p.id===avatar)?.image;
 const frame=d.frames.find(f=>f.id===d.frame);
 const view=d.frames.find(f=>f.id===trial);
 const next=d.frames.filter(f=>f.level>d.level).sort((a,b)=>a.level-b.level)[0];
 const save=async()=>{
  if(password!==confirm){go(1);warn('Hai mật khẩu chưa khớp.');return}
  busy(true);warn('');
  try{
   const updated=await api<User>('/profile','POST',{fullName:name,email,username,change:!!password,password,confirm,
    custom:{course,avatar,frame:d.frame,cover:d.cover,title:d.title,pins:d.pins}});
   void refreshFrames(); window.dispatchEvent(new Event('lumi-profile'));onSave(updated);
  }catch(e){warn((e as Error).message);busy(false)}
 };
 const group=(label:string,items:Item[])=>items.length>0&&<section><h3>{label}</h3><div className="lp-options">
  {items.map(f=><button key={f.id} aria-pressed={trial===f.id} onClick={()=>{preview(f.id);if(matchMedia("(max-width:720px)").matches)document.querySelector(".lp-collection aside")?.scrollIntoView({block:"nearest"})}}>
    <Portrait src={src} frame={f}/><b>{f.name}</b><small>{f.rule}</small>
    <i>{f.id===d.frame?'✓':!f.owned?'🔒':''}</i>
  </button>)}</div></section>;
 return <div className="lp">
  <header><Cover value={d.cover}/>{close}
   <button className="lp-photo" onClick={()=>configure(0)} aria-label="Đổi avatar"><Portrait src={src} frame={frame}/><i>📷</i></button>
   <div><h2 id="dialog-title">{name||username}</h2>
    <div className="lp-tags"><b>⭐ Cấp {d.level}</b><b>{user.role==='admin'?'Quản trị viên':'Học sinh'}</b> @{username}</div>
    {d.title&&<strong>✦ {d.title}</strong>}</div>
  </header>
  <nav>{tabs.map((t,i)=><button key={t} aria-pressed={tab===i} onClick={()=>go(i)}>{['👤','🛡️','🎨'][i]} {t}</button>)}</nav>
  <main key={tab}>
   {tab===0&&<div className="lp-columns"><section><h3>Thông tin cá nhân</h3>
    <label>Họ và tên<input maxLength={141} value={name} onChange={e=>rename(e.target.value)}/></label>
    <label>Email (không bắt buộc)<input type="email" value={email} onChange={e=>mail(e.target.value)}/></label>
    <label>Tên tài khoản<input maxLength={48} value={username} onChange={e=>account(e.target.value)}/></label>
   </section><aside><h3>📚 Góc học tập</h3>
    <p>🪙 Số xu <b>{d.balance.toLocaleString('vi-VN')} xu</b></p>
    <p>🔥 Chuỗi học <b>{d.streak} ngày</b></p>
    <p>⭐ Điểm tích lũy <b>{d.xp.toLocaleString('vi-VN')}</b></p>
    <h3>Huy hiệu nổi bật · {d.pins.length}/3</h3>
    {d.badges.length?<><small>Chọn tối đa 3 huy hiệu của môn này để ghim.</small>
     <div className="lp-badges">{d.badges.map(b=>{
      const pinned=d.pins.includes(b.image);
      return <button key={b.image} aria-pressed={pinned} title={b.title} disabled={!pinned&&d.pins.length===3}
       onClick={()=>update({pins:pinned?d.pins.filter(k=>k!==b.image):[...d.pins,b.image]})}><img alt={b.title} src={b.src}/></button>
     })}</div></>:<small>Hoàn thành thử thách trong môn để nhận huy hiệu đầu tiên.</small>}
   </aside></div>}
   {tab===1&&<div className="lp-columns"><section><h3>Đổi mật khẩu</h3>
    <label>Mật khẩu mới<input autoComplete="new-password" type={show?'text':'password'} value={password} onChange={e=>pass(e.target.value)}/></label>
    <label>Nhập lại mật khẩu<input autoComplete="new-password" type={show?'text':'password'} value={confirm} onChange={e=>repeat(e.target.value)}/></label>
    <button onClick={()=>reveal(!show)}>{show?'Ẩn':'Hiện'} mật khẩu</button>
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
     {view&&!view.owned?<strong>🔒 {view.rule}</strong>:trial===d.frame?<strong>✓ Đang chọn</strong>:
       <button className="lp-primary" onClick={()=>update({frame:trial})}>Trang bị</button>}
     {!!view?.expires&&view.expires>0&&<p>{view.owned?'Đến':'Đã hết hạn'} {new Date(view.expires).toLocaleDateString('vi-VN')}</p>}
     <p>Cấp {d.level}<b>{next?'Cấp '+next.level:'Cấp '+d.level}</b></p>
     <progress max={next?(next.level-1)*100:1} value={next?d.xp:1}/>
     {next&&<small>Còn {(next.level-1)*100-d.xp} điểm để mở {next.name}</small>}
     <button onClick={()=>{preview('');update({frame:''})}}>Gỡ khung</button>
    </aside><div className="lp-catalog">
     {group('🛡️ Khung theo cấp độ',d.frames.filter(f=>f.level))}
     {group('✨ Khung giới hạn',d.frames.filter(f=>!f.level))}
    </div></div>}
    {part===2&&<div className="lp-options">{covers.map(([key,label])=><button key={key} aria-pressed={d.cover===key} onClick={()=>update({cover:key})}><Cover value={key}/>{label}</button>)}</div>}
    {part===3&&<div className="lp-options">{d.titles.map(t=><button key={t} aria-pressed={d.title===t} onClick={()=>update({title:t})}>{t||'Ẩn danh hiệu'}</button>)}</div>}
   </>}
  </main>
  <footer>{error&&<span role="alert">{error}</span>}<button data-action="close-modal">Hủy</button><button className="lp-primary" disabled={saving} onClick={save}>{saving?'Đang lưu…':'✓ Lưu thay đổi'}</button></footer>
 </div>
}
