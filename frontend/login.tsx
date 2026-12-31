import {SupportChat} from './support-chat';
import type {LoginResponse,LookupResult} from './types';
import type {Api} from './studio-model';
import {PinDialog} from './pin-dialog';
import {AccountLookup,useLookup} from './account-lookup';
import {RecoveryStudent,savedRecovery} from './password-recovery';
import {useEffect,useState,useRef,type ReactNode,type FormEvent} from 'react';
import {createRoot} from 'react-dom/client';
import {state,actionIcon,icon} from './shared';

export const appRoot=createRoot(document.querySelector<HTMLElement>('#app')!);
const dialog=document.querySelector<HTMLDialogElement>('#dialog')!;
export const modalRoot=createRoot(dialog);
export function adminDestination(){
  const id=new URL(location.href).searchParams.get('support');
  return id&&/^[a-f0-9]{32}$/.test(id)?'/admin?support='+id:'/admin';
}
export function StudentBrand() {
  return <div className="student-brand"><img src="/assets/lumi-192.png" width="44" height="44" alt=""/><div><strong>Lumi</strong></div></div>;
}

let audio: AudioContext,
  musicInterval: number,
  chordIndex = 0;
function playChord() {
  const progression = [
    [48, 55, 60, 64, 67],
    [45, 52, 57, 60, 64],
    [41, 48, 53, 57, 60],
    [43, 50, 55, 59, 62],
  ];
  progression[chordIndex++ % progression.length].forEach((n, i) => {
    const time = audio.currentTime + i * 0.45;
    const note = audio.createOscillator();
    const gain = audio.createGain();
    note.type = i % 2 ? 'sine' : 'triangle';
    note.frequency.value = 440 * 2 ** ((n - 69) / 12);
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.025, time + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 3.7);
    note.connect(gain).connect(audio.destination);
    note.start(time);
    note.stop(time + 3.8);
  });
}
export async function toggleSound(refreshMedia:()=>void) {
  if (state.sound) {
    clearInterval(musicInterval);
    await audio.suspend();
  } else {
    audio ||= new AudioContext();
    await audio.resume();
    playChord();
    musicInterval = setInterval(playChord, 4200);
  }
  state.sound = !state.sound;
  refreshMedia();
}

export function togglePassword(element:HTMLElement){
      const field = element.parentElement?.querySelector('input');
      if (!field) return;
      field.type = field.type === 'password' ? 'text' : 'password';
      element.title = field.type === 'password' ? 'Hiện mật khẩu' : 'Ẩn mật khẩu';
      element.setAttribute('aria-label', element.title);
}
function openModal(title:string,content:ReactNode,support=false){
  dialog.dataset.type=support?'sky-support':'sky-guide';
  modalRoot.render(<div className="modal-content">
    <header className="dialog-head">
      {support&&<img alt="" src="/assets/lumi-support.webp"/>}
      <div><h2 id="dialog-title">{title}</h2>
       {support&&<p>Em có thể nhắn cho thầy cô mà không cần đăng nhập.</p>}
      </div>
      <button className="icon-button" aria-label="Đóng" onClick={()=>dialog.close()}>{icon('cross')}</button>
    </header>{content}</div>);
  dialog.showModal();
}
function contactTeacher(onRequest?:()=>void){
  openModal('Liên hệ giáo viên',<>
    {onRequest&&<div className="support-pin">
      {icon('locked')}<strong>Em quên mã PIN?</strong>
      <button type="button" onClick={()=>{dialog.close();onRequest()}}>Xin cấp lại PIN →</button>
    </div>}
    <SupportChat/>
  </>,true);
}
export function Login({api,boot}:{api:Api;boot:()=>Promise<void>}) {
  const [,refresh]=useState(0);
  const [recovery,setRecovery]=useState(()=>savedRecovery()!==null);
  const form=useRef<HTMLFormElement>(null);
  const [popup,show]=useState<'pin'|'setup'>();
  const [message,tell]=useState(''),[problem,warn]=useState(''),[busy,lock]=useState(false);
  const [resetPin,reset]=useState(false);
  const canFind=useLookup(api);
  const [temporary,setTemporary]=useState<LookupResult['temporary']>();
  const [preview,setPreview]=useState<{username:string;password:string}>();
  useEffect(()=>{
    if(!preview)return;
    const clear=()=>setPreview(undefined);
    const timer=window.setTimeout(clear,60000);
    document.addEventListener('visibilitychange',clear);
    window.addEventListener('pagehide',clear);
    return ()=>{
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange',clear);
      window.removeEventListener('pagehide',clear);
    };
  },[preview]);
  const [panel,setPanel]=useState<'find'|'request'>();
  const draft=useRef({username:'',pin:''});
  function closePanel(){
    if(temporary&&form.current)field('password').value='';
    setTemporary(undefined);setPreview(undefined);setPanel(undefined);draft.current={username:'',pin:''}
  }
  useEffect(()=>{
    if(!temporary)return;
    const expire=()=>{closePanel();tell('Mật khẩu tạm đã hết hạn. Em tra cứu lại nhé.')};
    const timer=window.setTimeout(expire,Math.max(0,temporary.expires-Date.now()));
    window.addEventListener('pagehide',expire);
    return ()=>{clearTimeout(timer);window.removeEventListener('pagehide',expire)};
  },[temporary]);
  function openPanel(kind:'find'|'request'){
    cancelLookup();closePanel();show(undefined);setPanel(kind);warn('');tell('');
    if(kind==='find')field('password').value='';
  }
  const timer=useRef<number|undefined>(undefined),sequence=useRef(0),bypass=useRef('');
  const field=(name:string)=>form.current!.elements.namedItem(name) as HTMLInputElement;
  function cancelLookup(){
    window.clearTimeout(timer.current);
    sequence.current++;
  }
  useEffect(()=>()=>cancelLookup(),[]);
  function passwordMode(note='',replacePin=false){
    cancelLookup();
    bypass.current=field('username').value.trim();
    field('password').value='';
    show(undefined);warn('');tell(note);reset(replacePin);
    requestAnimationFrame(()=>form.current?.querySelector<HTMLInputElement>('#sky-password')?.focus());
  }
  async function lookup(advance=false){
    cancelLookup();
    const username=field('username').value.trim(),ticket=sequence.current;
    if(!username||busy||popup||recovery||temporary)return;
    if(bypass.current===username||field('password').value){
      if(advance)field('password').focus();
      return;
    }
    try{
      const result=await api<LoginResponse>('/login','POST',{action:'pin-status',username});
      if(ticket!==sequence.current||!form.current||username!==field('username').value.trim()||dialog.open)return;
      if('step' in result&&result.step==='pin'&&!field('password').value){
        warn('');show('pin');
      }else if(advance)field('password').focus();
    }catch{if(advance&&ticket===sequence.current&&form.current)field('password').focus()}
  }
  async function submitLogin(event:FormEvent){
    event.preventDefault();event.stopPropagation();
    setPreview(undefined);
    if(busy)return;
    cancelLookup();
    const form=event.currentTarget as HTMLFormElement;
    const data=new FormData(form);
    const username=field('username').value.trim(),remember=field('remember').checked;
    if(temporary&&username.toLowerCase()!==draft.current.username.toLowerCase()){
      warn('Em nhập đúng tên tài khoản ở khung kết quả nhé.');return;
    }
    const proposed=popup==='setup'&&draft.current.username===username?draft.current.pin:'';
    const pin=proposed||data.getAll('pin').join(''),confirm=data.getAll('confirm').join('');
    function clearRow(name:'pin'|'confirm'){
      const cells=form.querySelectorAll<HTMLInputElement>('input[name="'+name+'"]');
      cells.forEach(cell=>cell.value='');
      cells[0]?.focus();
    }
    if(popup==='setup'&&pin!==confirm){clearRow('confirm');warn('Hai mã PIN chưa khớp. Em hãy nhập lại.');return}
    lock(true);warn('');tell('');
    try{
      const result=await api<LoginResponse>('/login','POST',{username,remember,
        ...(temporary?{action:'lookup-login',ticket:temporary.ticket,password:field('password').value}
          :popup==='pin'?{action:'pin',pin}:{action:popup?'set-pin':'password',password:field('password').value,resetPin,pin,confirm})});
      if('step' in result){
        if(result.step==='password'){
          passwordMode(result.remaining===0?'Em đã nhập sai PIN 5 lần. Hãy đăng nhập bằng mật khẩu.':'Hãy đăng nhập bằng mật khẩu.');
        }else if(result.step==='setup')show('setup');
        else {
          warn('Mã PIN chưa đúng. Em còn '+result.remaining+' lần thử.');
          clearRow('pin');
        }
        return;
      }
      if(result.role==='admin')return location.replace(adminDestination());
      if(temporary)closePanel();
      show(undefined);
      history.replaceState(null,'','/study');
      await boot();
    }catch(e){warn(e instanceof Error?e.message:'Không thể đăng nhập. Vui lòng thử lại.')}
    finally{lock(false)}
  }
  function recover(){
    if(temporary)closePanel();
    setPreview(undefined);
    cancelLookup();show(undefined);warn('');tell('');setRecovery(true);
    if(recovery)window.dispatchEvent(new Event('show-recovery'));
  }
  const help=()=>{
    const name=document.querySelector<HTMLInputElement>('[data-form="login"] input[name=username]')?.value.trim();
    const message='Thầy cô ơi, em cần hỗ trợ đăng nhập Lumi'+(name?' với tài khoản '+name:'')+'.';
    openModal('Trợ giúp đăng nhập',
      <div className="sky-guide">
        <p>Lần đầu, nhập tên tài khoản và mật khẩu thầy cô đã cấp, rồi tạo mã PIN gồm 4 chữ số.</p>
          <p>Lần sau, nhập tên tài khoản rồi dùng PIN. Nếu quên PIN hoặc nhập sai 5 lần, em cần dùng mật khẩu. Trên máy ở trường, hãy bỏ chọn “Ghi nhớ đăng nhập”.</p>
        <p>Em có thể gửi lời nhắn này cho thầy cô qua nhóm lớp. Đừng gửi mật khẩu hoặc mã PIN nhé!</p>
        <blockquote>{message}</blockquote>
        <button type="button" onClick={async e=>{
          const btn=e.currentTarget;
          try{await navigator.clipboard.writeText(message);btn.textContent='Đã sao chép'}
          catch{btn.textContent='Hãy chọn lời nhắn để sao chép'}
        }}>Sao chép lời nhắn</button>
      </div>);
  };
  return <main className="sky-login" onClick={e=>{
    const target=(e.target as Element).closest<HTMLElement>('[data-action]');
    if(target?.dataset.action==='eye')togglePassword(target);
    if(target?.dataset.action==='sound')void toggleSound(()=>refresh(n=>n+1)).catch(()=>warn('Không thể bật nhạc.'));
  }}>
    <header>
      <StudentBrand/>
      {actionIcon(state.sound?'Tắt nhạc':'Bật nhạc','audio','sound',{'aria-pressed':state.sound})}
      <button type="button" onClick={help}><span aria-hidden="true">?</span>Trợ giúp</button>
    </header>
    {preview?<section className="sky-card lookup-card" aria-label="Kết quả đặt lại mật khẩu">
      <button type="button" className="lookup-close" onClick={closePanel}>Ẩn ngay ×</button>
      <div className="lookup-result" role="status"><h2>Đã đặt mật khẩu mới!</h2><p>Em nhập mật khẩu này vào khung Đăng nhập nhé.</p></div>
      <label>Tên tài khoản<span className="sky-field">{icon('user')}<input readOnly value={preview.username}/></span></label>
      <div>Mật khẩu mới<output className="sky-field lookup-secret" aria-label="Mật khẩu mới">{preview.password}</output></div>
      <small>Tự ẩn sau 60 giây hoặc khi em chuyển sang thẻ khác.</small>
    </section>:panel?<AccountLookup key={panel} api={api} request={panel==='request'} close={closePanel} contact={contactTeacher}
      recover={username=>{field('username').value=username;field('password').value='';recover()}}
      temporary={temporary}
      selected={(username,pin,pass)=>{draft.current={username,pin};setTemporary(pass);cancelLookup();field('username').value='';field('password').value='';bypass.current='';reset(false);warn('');tell('')}}/>:<div className="sky-intro">
      <h1>Bật sáng tiềm năng</h1>
      <p>Khám phá tri thức cùng Lumi</p>
    </div>}
    <form ref={form} className="sky-card" data-form="login" aria-labelledby="sky-title" onSubmit={submitLogin}>
      <div>
        <h2 id="sky-title">Đăng nhập <span aria-hidden="true">👋</span></h2>
        <p>Chào mừng bạn trở lại!</p>
      </div>
      <div>
        <label htmlFor="sky-account">Tên tài khoản</label>
        <div className="sky-field">{icon('user')}
          <input id="sky-account" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="Nhập tên tài khoản" required maxLength={48}
            readOnly={busy} onInput={()=>{
              cancelLookup();bypass.current='';reset(false);warn('');tell('');
              timer.current=window.setTimeout(()=>void lookup(),750);
            }} onBlur={()=>void lookup()} onKeyDown={e=>{
              if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();void lookup(true)}
            }}/>
        </div>
      </div>
      <div>
        <label htmlFor="sky-password">Mật khẩu</label>
        <div className="sky-field">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 5v2"/></svg>
          <input id="sky-password" name="password" type="password" autoComplete="current-password" placeholder="Nhập mật khẩu" required maxLength={128} readOnly={busy} onInput={cancelLookup}/>
          {actionIcon('Hiện mật khẩu','eye','eye')}
        </div>
      </div>
      <div className="sky-options">
        <label hidden={!!temporary}><input type="checkbox" name="remember" disabled={!!temporary}/> Ghi nhớ đăng nhập</label>
        <button type="button" disabled={busy} onClick={recover}>Quên mật khẩu?</button>
      </div>
      {message&&<p role="status">{message}</p>}
      <p className="form-error" aria-live="polite">{!popup&&problem}</p>
      <button className="sky-submit" type="submit" disabled={busy}>{resetPin?'Đặt lại mã PIN':'Đăng nhập'} {icon('right')}</button>
      {canFind&&<div className="lookup-links">
        <button type="button" aria-expanded={panel==='find'} aria-controls="sky-lookup" disabled={busy} onClick={()=>panel==='find'?closePanel():openPanel('find')}>{icon('search')} Tra cứu tài khoản</button>
        {location.hostname==='lumi-demo.localhost'&&<small>Bản thử · Trần Gia Hân · Lớp 4/2 · PIN 2468</small>}
        {location.port==='3000'&&['localhost','127.0.0.1'].includes(location.hostname)&&<a href="http://lumi-demo.localhost:3000/" target="_blank" rel="noopener noreferrer">Thử mật khẩu tạm với tài khoản mẫu ↗</a>}
      </div>}
      <div className="sky-contact">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 14v-2a9 9 0 0 1 18 0v5q0 5-9 5"/><rect x="2" y="12" width="5" height="7" rx="2"/><rect x="17" y="12" width="5" height="7" rx="2"/></svg>
        Cần hỗ trợ? <button type="button" disabled={busy} onClick={()=>{cancelLookup();contactTeacher(canFind?()=>openPanel('request'):undefined)}}>Liên hệ giáo viên</button>
      </div>
    </form>
    {popup&&<PinDialog setup={popup==='setup'} username={field('username').value.trim()} problem={problem}
      confirmOnly={popup==='setup'&&!!draft.current.pin&&field('username').value.trim()===draft.current.username}
      requestPin={canFind?()=>openPanel('request'):undefined}
      busy={busy} submit={submitLogin} password={passwordMode} recover={recover}/>}
    {recovery&&<RecoveryStudent api={api} allowPreview={canFind} contactTeacher={()=>contactTeacher()} username={form.current?field('username').value.trim():''}
      close={(username,password)=>{
        setRecovery(false);
        if(username){
          if(draft.current.username!==username)draft.current={username:'',pin:''};
          setPanel(undefined);
          if(password)setPreview({username,password});
          field('username').value=username;passwordMode('Đã đổi mật khẩu. Em hãy đăng nhập bằng mật khẩu mới.');
        }
      }}/>}
  </main>;
}
