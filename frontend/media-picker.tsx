import {lazy,Suspense,useState} from 'react';
import type {Api,Asset} from './studio-model';

const Library=lazy(()=>import('./media-library'));
export type PickerProps={api:Api;pick?:(asset:Asset)=>void;disabled?:boolean};
export function MediaPicker({children,...props}:PickerProps & {children?:React.ReactNode}){
  const [open,setOpen]=useState(false);
  return <>
    <button className="button" type="button" disabled={props.disabled} onClick={()=>setOpen(true)}>{children}Thư viện ảnh</button>
    {open&&<Suspense fallback={<small>Đang mở thư viện…</small>}>
      <Library {...props} close={()=>setOpen(false)}/>
    </Suspense>}
  </>;
}
