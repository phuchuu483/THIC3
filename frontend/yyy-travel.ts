import {clamp,type Point} from './fighter-motion'
import {wallX,smooth,type Bounds} from './yyy-motion'
import {thread,type yyyArt} from './yyy-art'

type Mode='run'|'cling'|'climb'|'hang'|'recover'|'turn'|'land'
type Art=Awaited<ReturnType<typeof yyyArt>>
export type Travel={mode:Mode;start:number;from:Point;dest:Point;ms:number;dir:number;edge:boolean}

export function travelTo(mode:Mode,from:Point,dir:number,start:number,b:Bounds,edge=false):Travel{
 const {floor,s,top,w}=b
 const x=wallX(dir,b)
 const dest={...from}
 let ms=380
 switch(mode){
  case 'run':
   dest.x=edge?x:clamp(from.x+dir*3.5*s,.64*s,w-.64*s);dest.y=floor
   ms=Math.max(220,Math.abs(dest.x-from.x)*365/s);break
  case 'cling':dest.x=x;ms=740;break
  case 'climb':
   dest.x=x;dest.y=top+1.06*s
   ms=Math.max(400,Math.abs(dest.y-from.y)*520/s);break
  case 'hang':
   dest.x=x-dir*s*1.25;dest.y=floor;ms=1700+Math.abs(floor-from.y)*115/s;break
  case 'recover':
   dest.y=floor;dest.x=clamp(from.x+dir*.42*s,.69*s,w-.69*s)
   ms=clamp(640*Math.sqrt(Math.abs(floor-from.y)/s),210,850);break
  case 'turn':ms=260;break
  case 'land':ms=290;break
 }
 return {mode,start,from:{...from},dest,ms,dir,edge}
}
export function travelFrame(a:Travel,time:number,s:number){
 const u=time>=a.start+a.ms?1:clamp((time-a.start)/a.ms,0,1)
 let dx=smooth(u),dy=dx
 if(a.mode==='recover')dy=u*u
 if(a.mode==='hang'){
  dx=smooth(u/.22)+.14*Math.sin(4*Math.PI*u)*Math.sin(Math.PI*u)
  dy=smooth((u-.2)/.8)
 }
 const x=a.from.x+(a.dest.x-a.from.x)*dx,y=a.from.y+(a.dest.y-a.from.y)*dy
 const phase=Math.hypot(x-a.from.x,y-a.from.y)/s*2*Math.PI
 return {u,x,y,phase}
}
export function renderTravel(c:CanvasRenderingContext2D,art:Art,a:Travel,time:number,b:Bounds,row:number,pos:Point){
 const {s,top}=b,{u,x,y,phase}=travelFrame(a,time,s)
 pos.x=x;pos.y=y
 const {mode,dir}=a
 if(mode==='hang'){
  const anchor={x:a.dest.x,y:top+1}
  const angle=Math.PI*(smooth(u/.22)+smooth((u-.79)/.21))
  const {ankle}=art.rig(row,pos,dir,s,{mode:'hang',time,angle})
  if(u<.81)thread(c,anchor,ankle,0)
 }else if(mode==='recover'){
  art.rig(row,pos,dir,s,{mode:'swing',time,angle:-.21*(1-u)})
 }else if(mode==='turn'){
  art.rig(row,pos,u<.5?dir:-dir,s,{mode,time,phase:u})
 }else art.rig(row,pos,dir,s,{mode,time,phase:mode==='land'?Math.sin(u*Math.PI):phase})
 if(u<1)return a
 if(mode==='run')return travelTo(a.edge?'climb':'turn',pos,dir,time,b)
 if(mode==='cling')return travelTo('climb',pos,dir,time,b)
 if(mode==='climb')return travelTo('hang',pos,dir,time,b)
 if(mode==='hang'||mode==='recover')return travelTo('land',pos,mode==='hang'?-dir:dir,time,b)
 return null
}
