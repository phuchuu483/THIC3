import {useEffect,useRef,useState} from 'react'
import {headPart} from './spirit-heads'

// The normalized silhouettes used on the stage include ears and horns.
// Fit the visible pixels instead of zooming in on a full-body portrait.
export function SelectedSpirit({species,row,src}:{species:string;row:number;src:string}){
 const ref=useRef<HTMLCanvasElement>(null)
 const [fallback,setFallback]=useState(false)
 useEffect(()=>{
  const canvas=ref.current
  if(!canvas)return
  const img=new Image()
  img.onload=()=>{
   const c=canvas.getContext('2d',{willReadFrequently:true})
   if(!c)return setFallback(true)
   const side=canvas.width
   c.save()
   c.scale(side/160,side/160)
   c.clip(headPart(species,row).mask)
   c.drawImage(img,0,0,160,160)
   c.restore()
   const pixels=c.getImageData(0,0,side,side).data
   let left=side,top=side,right=0,bottom=0
   for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    if(pixels[(y*side+x)*4+3]<48)continue
    left=Math.min(left,x);right=Math.max(right,x)
    top=Math.min(top,y);bottom=Math.max(bottom,y)
   }
   if(right<=left||bottom<=top)return setFallback(true)
   const width=right-left+1,height=bottom-top+1
   const scale=(side-8)/Math.max(width,height)
   const crop=document.createElement('canvas')
   crop.width=width;crop.height=height
   const ctx=crop.getContext('2d')
   if(!ctx)return setFallback(true)
   ctx.drawImage(canvas,left,top,width,height,0,0,width,height)
   c.clearRect(0,0,side,side)
   c.drawImage(crop,(side-width*scale)/2,(side-height*scale)/2,width*scale,height*scale)
  }
  img.onerror=()=>setFallback(true)
  img.src=src
  return ()=>{img.onload=null;img.onerror=null}
 },[species,row,src])
 return fallback?<img src={src} alt=""/>:<canvas ref={ref} width={160} height={160} aria-hidden="true"/>
}
