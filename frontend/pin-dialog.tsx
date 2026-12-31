import {useEffect,useRef,type FormEvent} from 'react';

function pinCells(input:HTMLInputElement){
  return Array.from(input.form!.querySelectorAll<HTMLInputElement>('.sky-pin-row input'));
}

export function fillPin(input:HTMLInputElement,text:string){
  const cells=pinCells(input);
  let index=cells.indexOf(input);
  for(const digit of text.replace(/\D/g,'')){
    if(cells[index]?.name!==input.name)break;
    cells[index++].value=digit;
  }
  cells[index]?.focus();
}

export function PinRow({name,label,busy,autoFocus=false,visible=false}:{name:'pin'|'confirm';label:string;busy:boolean;autoFocus?:boolean;visible?:boolean}){
  const labelId=(autoFocus?'lookup-':'')+name+'-label';
  return <div role="group" aria-labelledby={labelId}>
    <div id={labelId}>{label}</div>
    <div className="sky-pin-row">
      {[1,2,3,4].map(n=><input key={n} name={name} aria-label={'Chữ số '+n+' trên 4'}
        autoFocus={autoFocus&&n===1} type={visible?'text':'password'} inputMode="numeric" pattern="[0-9]" maxLength={1} required autoComplete="off" readOnly={busy}
        onFocus={e=>e.currentTarget.select()}
        onClick={e=>e.currentTarget.select()}
        onInput={e=>{
          const input=e.currentTarget;
          const value=input.value;
          input.value='';
          if(value)fillPin(input,value);
        }}
        onPaste={e=>{
          e.preventDefault();
          if(!busy)fillPin(e.currentTarget,e.clipboardData.getData('text'));
        }}
        onKeyDown={e=>{
          const input=e.currentTarget;
          const erase=e.key==='Backspace'&&!input.value;
          if(busy||(!erase&&e.key!=='ArrowLeft'&&e.key!=='ArrowRight'))return;
          e.preventDefault();
          const cells=pinCells(input);
          const target=cells[cells.indexOf(input)+(e.key==='ArrowRight'?1:-1)];
          if(target&&erase)target.value='';
          target?.focus();
        }}
      />)}
    </div>
  </div>;
}

export function PinDialog({setup,username,problem,busy,submit,password,recover,confirmOnly,requestPin}:{
  confirmOnly?:boolean;requestPin?:()=>void;
  recover:()=>void;
  setup:boolean;username:string;problem:string;busy:boolean;submit:(e:FormEvent)=>void;password:(note?:string,reset?:boolean)=>void
}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const panel=ref.current!;
    panel.showModal();
    panel.querySelector('input')?.focus();
    return ()=>panel.close();
  },[]);
  return <dialog className="sky-pin-dialog" ref={ref} aria-labelledby="pin-title" onCancel={e=>{e.preventDefault();if(!busy)password()}}>
    <form onSubmit={submit}>
      <h2 id="pin-title">{confirmOnly?'Xác nhận mã PIN':setup?'Tạo mã PIN':'Nhập mã PIN'}</h2>
      <p>Tài khoản <strong>{username}</strong></p>
      {setup&&<p>{confirmOnly?'Em nhập lại 4 số vừa chọn khi tra cứu nhé!':'Chọn 4 chữ số để đăng nhập nhanh lần sau. Giữ bí mật mã này nhé!'}</p>}
      {!confirmOnly&&<PinRow name="pin" label="Mã PIN gồm 4 chữ số" busy={busy}/>}
      {setup&&<PinRow name="confirm" label="Nhập lại mã PIN" busy={busy}/>}
      {problem&&<p role="alert">{problem}</p>}
      <button type="submit" disabled={busy}>{setup?'Lưu PIN và đăng nhập':'Đăng nhập'}</button>
      <button type="button" disabled={busy} onClick={()=>password()}>{setup?'Quay lại':'Dùng mật khẩu'}</button>
      {!setup&&<button type="button" disabled={busy} onClick={()=>password('Nhập mật khẩu để tạo mã PIN mới.',true)}>Quên mã PIN?</button>}
      {!setup&&<button type="button" disabled={busy} onClick={recover}>Quên mật khẩu?</button>}
      {!setup&&requestPin&&<button type="button" disabled={busy} onClick={requestPin}>Xin thầy cô cấp lại PIN</button>}
    </form>
  </dialog>;
}
