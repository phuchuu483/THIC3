import {useLayoutEffect,useRef} from 'react';

type Position={x:number;y:number};
const clamp=(v:number)=>Math.max(0,Math.min(1,v));

export function useChatPosition(key:string,lessonCourse?:number){
 const ref=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{
  const node=ref.current;
  const button=node?.querySelector('button');
  if(!node||!button)return;
  let saved:Position|undefined,drag:{id:number;x:number;y:number;left:number;top:number}|undefined;
  let moved=false;
  try{
   const value=JSON.parse(localStorage.getItem(key)||'null');
   if(Number.isFinite(value?.x)&&Number.isFinite(value?.y))saved={x:clamp(value.x),y:clamp(value.y)};
  }catch{/* Storage is optional. */}
  // Store fractions of the usable area so rotation keeps the button reachable.
  function bounds(el:HTMLElement){
   const nav=el.closest('.layout')?.querySelector('.ph-nav');
   const style=getComputedStyle(el);
   const inset=(side:string)=>parseFloat(style.getPropertyValue('--chat-'+side))||0;
   const left=12+inset('left'),top=12+inset('top');
   const bottom=nav?.getBoundingClientRect().top??(innerHeight-inset('bottom'));
   return {left,top,w:Math.max(1,document.documentElement.clientWidth-left-12-inset('right')-el.offsetWidth),
    h:Math.max(1,bottom-top-12-el.offsetHeight)};
  }
  const place=(point?:Position)=>{
   if(!point&&!saved){node.style.removeProperty('inset');return}
   const {left,top,w,h}=bounds(node);
   const pos=point?{x:clamp((point.x-left)/w),y:clamp((point.y-top)/h)}:saved!;
   node.style.inset=(top+h*pos.y)+'px auto auto '+(left+w*pos.x)+'px';
   return pos;
  };
  // A position saved on another page may cover a course or its progress.
  // Fall back to the CSS corner here without changing that saved preference.
  const shelf=lessonCourse?node.closest('.layout')?.querySelector('[data-shelf] .course-shelf'):null;
  const overlapsShelf=()=>{
   if(!shelf)return false;
   const a=node.getBoundingClientRect(),b=shelf.getBoundingClientRect();
   return a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
  };
  const restore=()=>{
   if(drag)return;
   place();
   if(saved&&overlapsShelf())node.style.removeProperty('inset');
  };
  const down=(e:PointerEvent)=>{
   if(!e.isPrimary||e.button!==0||drag)return;
   const {left,top}=node.getBoundingClientRect();
   moved=false;
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,left,top};
   button.setPointerCapture(e.pointerId);
  };
  const move=(e:PointerEvent)=>{
   if(!drag||drag.id!==e.pointerId)return;
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(!moved&&Math.hypot(dx,dy)<7)return;
   moved=true;
   node.toggleAttribute('data-dragging',true);
   return place({x:drag.left+dx,y:drag.top+dy});
  };
  const finish=(e:PointerEvent)=>{
   if(drag?.id!==e.pointerId)return;
   if(e.type==='pointerup'){
    const pos=move(e);
    if(pos&&!overlapsShelf()){
     saved=pos;
     try{localStorage.setItem(key,JSON.stringify(pos))}catch{/* Session only. */}
    }
   }
   node.removeAttribute('data-dragging');
   drag=undefined;
   restore();
  };
  const click=(e:MouseEvent)=>{
   if(moved&&e.detail){e.preventDefault();e.stopPropagation()}
   moved=false;
  };
  restore();
  const observer=new ResizeObserver(restore);
  observer.observe(node);
  if(shelf)observer.observe(shelf);
  window.addEventListener('resize',restore);
  button.addEventListener('pointerdown',down);
  button.addEventListener('pointermove',move);
  button.addEventListener('pointerup',finish);
  button.addEventListener('pointercancel',finish);
  button.addEventListener('lostpointercapture',finish);
  button.addEventListener('click',click,true);
  return ()=>{
   observer.disconnect();
   window.removeEventListener('resize',restore);
   button.removeEventListener('pointerdown',down);
   button.removeEventListener('pointermove',move);
   button.removeEventListener('pointerup',finish);
   button.removeEventListener('pointercancel',finish);
   button.removeEventListener('lostpointercapture',finish);
   button.removeEventListener('click',click,true);
  };
 },[key,lessonCourse]);
 return ref;
}
