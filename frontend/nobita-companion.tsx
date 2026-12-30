import {useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'

export function NobitaCompanion({lane}:{lane:number}){
 const button=useRef<HTMLButtonElement>(null)
 const moved=useRef(false)
 const [hello,greet]=useState(false)
 useEffect(()=>{
  if(!hello)return
  const timer=setTimeout(()=>greet(false),2000)
  return ()=>clearTimeout(timer)
 },[hello])
 useEffect(()=>{
  const node=button.current!
  let x=lane ? .76 : .24,y=1
  let grab:{id:number;dx:number;dy:number;startX:number;startY:number}|undefined
  function layout(){
   const nav=document.querySelector('.ph-nav')?.getBoundingClientRect()
   const height=nav?.height&&nav.top>0?nav.top:innerHeight
   const w=Math.max(0,innerWidth-node.offsetWidth)
   const h=Math.max(0,height-node.offsetHeight-6)
   node.style.transform='translate('+Math.round(x*w)+'px,'+Math.round(y*h)+'px)'
   return {w,h}
  }
  const events=new AbortController()
  const options={signal:events.signal}
  node.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0)return
   const r=node.getBoundingClientRect()
   moved.current=false
   grab={id:e.pointerId,dx:e.clientX-r.left,dy:e.clientY-r.top,startX:e.clientX,startY:e.clientY}
   node.setPointerCapture(e.pointerId)
  },options)
  node.addEventListener('pointermove',e=>{
   if(!grab||grab.id!==e.pointerId)return
   if(!moved.current&&Math.hypot(e.clientX-grab.startX,e.clientY-grab.startY)<5)return
   moved.current=true
   const {w,h}=layout()
   x=Math.max(0,Math.min(1,(e.clientX-grab.dx)/(w||1)))
   y=Math.max(0,Math.min(1,(e.clientY-grab.dy)/(h||1)))
   layout()
  },options)
  node.addEventListener('lostpointercapture',()=>{grab=undefined},options)
  window.addEventListener('resize',layout,options)
  window.addEventListener('lumi-pet-layout',layout,options)
  layout()
  return ()=>events.abort()
 },[lane])
 return createPortal(<div className="kurama-stage">
  <button type="button" ref={button} className="kurama-grip" data-pet="pet-nobita" aria-label="Nobita" title="Bấm để chào · Kéo để di chuyển"
   style={{width:'clamp(64px, 9vw, 90px)',height:'auto',aspectRatio:'3/4',cursor:'grab'}}
   onClick={e=>{if(!e.detail||!moved.current)greet(true)}}>
   <img src="/assets/pet-nobita.webp" draggable={false} alt="" style={{display:'block',width:'100%',height:'100%',objectFit:'contain'}}/>
   {hello&&<span role="status" style={{position:'absolute',bottom:'91%',left:0,background:'white',color:'#164579',padding:'5px 8px',borderRadius:14,boxShadow:'0 2px 9px #17397330'}}>Chào bạn!</span>}
  </button>
 </div>,document.body)
}
