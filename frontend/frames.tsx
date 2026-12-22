import {thumbnail} from './thumbnails';
import {useEffect,useState,useSyncExternalStore,type ReactNode} from 'react';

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
// Centre and radius of the clear opening in each 160px tile, including a small
// overlap behind the artwork. The last two frames reuse tinted tiles.
type Opening={x:number;y:number;r:number;zoom?:number;mask?:string};
const openings:Opening[]=[
 [84.5,83,50],[81.5,82,49],[79,82.5,52],[76.5,83,49],
 [83.5,78,49],[81,78,48],[78.5,79,47],[76,80.5,48],
 [84,73.5,49],[80,71,49],[78,73.5,49],[76.5,73.5,49],
 [84,72,50],[81,71,49],[78,66.5,52],[75,70,51]
].map(([x,y,r])=>({x,y,r}));
const fallback:Opening={x:80,y:80,r:51};
const uploads=new Map<string,Promise<Opening>>();

// Only the connected transparent area around the centre belongs to the photo.
// Mask irregular uploaded frames too, without filling their outer corners.
function measureOpening(image:HTMLImageElement):Opening{
 const size=160,canvas=document.createElement('canvas');
 canvas.width=canvas.height=size;
 const ctx=canvas.getContext('2d');
 if(!ctx)return fallback;
 const scale=size/Math.max(image.naturalWidth,image.naturalHeight);
 const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
 ctx.drawImage(image,(size-w)/2,(size-h)/2,w,h);
 const pixels=ctx.getImageData(0,0,size,size).data;
 const mask=ctx.createImageData(size,size);
 let left=size,right=0,top=size,bottom=0;
 const pending=[80*size+80];
 while(pending.length){
  const i=pending.pop()!,alpha=i*4+3;
  if(mask.data[alpha])continue;
  const x=i%size,y=Math.floor(i/size);
  if(!x||!y||x===size-1||y===size-1)return fallback;
  mask.data[alpha]=255;
  if(pixels[alpha]>=200)continue;
  left=Math.min(left,x);right=Math.max(right,x);
  top=Math.min(top,y);bottom=Math.max(bottom,y);
  pending.push(i-1,i+1,i-size,i+size);
 }
 const r=Math.max(right-left+1,bottom-top+1)/2+1;
 if(r<8)return fallback;
 const x=(left+right+1)/2,y=(top+bottom+1)/2;
 // The default avatar has a baked-in circular rim. Keep it behind the
 // frame, including the corners of non-circular openings.
 let radius=r;
 for(let i=0;i<size*size;i++){
  if(mask.data[i*4+3])radius=Math.max(radius,Math.hypot(i%size+.5-x,Math.floor(i/size)+.5-y));
 }
 ctx.putImageData(mask,0,0);
 return {x,y,r,zoom:1.26*radius/r,mask:canvas.toDataURL()};
}
function UploadedPhoto({url,children}:{url:string;children:ReactNode}){
 const [opening,setOpening]=useState(fallback);
 useEffect(()=>{
  let active=true;
  let result=uploads.get(url);
  if(!result){
   const image=new Image();
   image.src=url;
   result=image.decode().then(()=>measureOpening(image)).catch(()=>{uploads.delete(url);return fallback});
   if(uploads.size>=64)uploads.delete(uploads.keys().next().value!);
   uploads.set(url,result);
  }
  result.then(value=>{if(active)setOpening(value)});
  return ()=>{active=false};
 },[url]);
 return <PhotoWindow opening={opening}>{children}</PhotoWindow>;
}
function PhotoWindow({opening:{x,y,r,mask,zoom},children}:{opening:Opening;children:ReactNode}){
 const pct=(value:number)=>value*100/160+'%';
 return <span className="lumi-window" style={mask?{...{'--avatar-zoom':zoom},maskImage:'url('+mask+')'}:undefined}>
  <span className="lumi-crop" style={{left:pct(x-r),top:pct(y-r),width:pct(2*r),height:pct(2*r),borderRadius:mask?0:'50%'}}>{children}</span>
 </span>;
}
export function Portrait({src,frame,className='',label}:{src?:string;frame?:Art|null;className?:string;label?:string}){
 const art=frame&&frame.art>=16?frame.art-9:frame?.art??0;
 const url=thumbnail(src||'/assets/hv-avatar.png');
 const photo=<img alt="" decoding="async" src={url} className={frame&&url===thumbnail('/assets/hv-avatar.png')?'lumi-default-photo':undefined}/>;
 return <span className={'lumi-worn '+className} title={label||frame?.name}>
  {!frame?photo:frame.image?<UploadedPhoto key={frame.image} url={frame.image}>{photo}</UploadedPhoto>:
   <PhotoWindow opening={openings[art]??fallback}>{photo}</PhotoWindow>}
  {frame&&<span aria-hidden="true" className="lumi-ring" style={frame.image?{backgroundImage:'url('+frame.image+')',backgroundSize:'contain'}:{
   clipPath:art>=8&&art<=11?'inset(0 0 5% 0)':undefined,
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
