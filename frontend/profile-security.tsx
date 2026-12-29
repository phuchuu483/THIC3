import {useState,useRef,type FormEvent} from 'react';
import {PinRow} from './pin-dialog';
import type {Api} from './studio-model';

export type LoginEvent={device:string;stamp:number;active:boolean;current:boolean};

export function ChangePin({api,disabled}:{api:Api;disabled:boolean}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [busy,lock]=useState(false),[error,warn]=useState(''),[saved,done]=useState(false);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();event.stopPropagation();
  if(busy)return;
  const form=event.currentTarget;
  const data=new FormData(form);
  const pin=data.getAll('pin').join(''),confirm=data.getAll('confirm').join('');
  if(pin!==confirm){
   warn('Hai mã PIN chưa khớp. Em hãy nhập lại dòng xác nhận.');
   const cells=form.querySelectorAll<HTMLInputElement>('input[name=confirm]');
   cells.forEach(cell=>cell.value='');cells[0]?.focus();
   return;
  }
  lock(true);warn('');
  try{
   await api('/profile/pin','POST',{password:data.get('password'),pin,confirm});
   done(true);dialog.current?.close();
  }catch(e){warn((e as Error).message)}finally{lock(false)}
 }
 return <div className="pf-pin">
  <h3>Mã PIN đăng nhập</h3>
  <button type="button" disabled={disabled} onClick={()=>{done(false);warn('');dialog.current?.showModal()}}>Đổi mã PIN</button>
  {saved&&<p role="status">Đã đổi mã PIN. Em có thể dùng mã mới từ lần đăng nhập sau.</p>}
  <dialog ref={dialog} className="recovery-dialog" aria-labelledby="pf-pin-title"
   onCancel={e=>{if(busy)e.preventDefault()}} onClose={e=>e.currentTarget.querySelector('form')?.reset()}>
   <h2 id="pf-pin-title">Đổi mã PIN</h2>
   <form onSubmit={submit}>
    <label>Mật khẩu hiện tại<input name="password" type="password" autoComplete="current-password" maxLength={128} required readOnly={busy}/></label>
    <PinRow name="pin" label="Mã PIN mới gồm 4 chữ số" busy={busy}/>
    <PinRow name="confirm" label="Nhập lại mã PIN mới" busy={busy}/>
    {error&&<p role="alert">{error}</p>}
    <div className="recovery-actions">
     <button type="button" disabled={busy} onClick={()=>dialog.current?.close()}>Hủy</button>
     <button type="submit" disabled={busy} className="recovery-primary">{busy?'Đang lưu…':'Lưu mã PIN'}</button>
    </div>
   </form>
  </dialog>
 </div>;
}

export function LoginHistory({events}:{events:LoginEvent[]}){
 const rows=events.map((e,i)=><p key={i}><span>{e.device}<br/><small>{new Date(e.stamp).toLocaleString('vi-VN')}</small></span>
  <b>{e.current?'Hiện tại':e.active?'Còn hiệu lực':'Đã kết thúc'}</b></p>);
 if(!rows.length)return <>Lịch sử sẽ được ghi từ lần đăng nhập tiếp theo.</>;
 return <>{rows.slice(0,3)}
  {rows.length>3&&<details className="pf-history">
   <summary>Các lần đăng nhập trước ({rows.length-3})</summary>
   {rows.slice(3)}
  </details>}
 </>;
}
