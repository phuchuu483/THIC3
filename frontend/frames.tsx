import {thumbnail} from './thumbnails';
import {useSyncExternalStore} from 'react';

export type Art={name:string;art:number;image:string};
export type Frame=Art & {id:string;level:number;rank:number;start:string;end:string};
type Entry={owner:number;frame:Art|null;avatar:string|null;title:string;expires:number};
let entries=new Map<number,Entry>(),generation=0,timer=0;
const subscribers=new Set<()=>void>();
const snapshot=()=>entries;
export async function refreshFrames(){
 const version=++generation;
 try{
  const response=await fetch('/api/frame-map',{cache:'no-store'});
  if(!response.ok)return;
  const rows:Entry[]=await response.json();
  if(version!==generation)return;
  entries=new Map(rows.map(row=>[row.owner,row]));
  subscribers.forEach(fn=>fn());
  clearTimeout(timer);
  const expiry=rows.reduce((t,r)=>r.frame&&r.expires>0?Math.min(t,r.expires):t,Infinity);
  if(subscribers.size)timer=window.setTimeout(refreshFrames,Math.max(2000,Math.min(120000,expiry-Date.now()+500)));
 }catch{/* Avatars remain usable offline. */}
}
function subscribe(fn:()=>void){
 subscribers.add(fn);
 if(subscribers.size===1){void refreshFrames();window.addEventListener('focus',refreshFrames)}
 return ()=>{subscribers.delete(fn);if(!subscribers.size){clearTimeout(timer);window.removeEventListener('focus',refreshFrames)}};
}
export function Portrait({src,frame,className='',label}:{src?:string;frame?:Art|null;className?:string;label?:string}){
 const index=frame?frame.art%16:0;
 const art=frame&&frame.art>=16?frame.art-9:index;
 return <span className={'lumi-worn '+className} title={label||frame?.name}>
  <img alt="" decoding="async" src={thumbnail(src||'/assets/hv-avatar.png')}/>
  {frame&&<span aria-hidden="true" className="lumi-ring" style={frame.image?{backgroundImage:'url('+frame.image+')',backgroundSize:'contain'}:{
   clipPath:art===9?'inset(0 0 5% 0)':undefined,
   backgroundPosition:(art%4)*100/3+'% '+Math.floor(art/4)*100/3+'%',filter:frame.art>=16?'hue-rotate(130deg)':undefined}}/>}
 </span>
}
export function useMemberTitle(owner?:number){
 return useSyncExternalStore(subscribe,snapshot,snapshot).get(owner||0)?.title;
}
export function MemberAvatar({owner,src,className='',children}:{owner?:number;src?:string;className?:string;children?:React.ReactNode}){
 const item=useSyncExternalStore(subscribe,snapshot,snapshot).get(owner||0);
 if(children&&!item?.frame&&!item?.avatar)return <>{children}</>;
 return <Portrait className={className} frame={item?.frame} src={src||item?.avatar||undefined} label={item?.title}/>;
}
