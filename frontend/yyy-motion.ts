import {clamp,type Point} from './fighter-motion'
export type Bounds={w:number;top:number;floor:number;s:number}
export const wallX=(side:number,{w,s}:Bounds)=>side>0?w-.39*s:.39*s
export function wallSide(x:number,{w,s}:Bounds){
 return x<=s*.63?-1:x>=w-s*.63?1:0
}
export const smooth=(v:number)=>.5-.5*Math.cos(Math.PI*clamp(v,0,1))
export const castTime=180
// Foot coordinates. Reel in through the bottom of the arc to clear the floor.
export function swingPoint(start:Point,anchor:Point,age:number,b:Bounds){
 const {s,top,floor}=b,side=anchor.x>=start.x?1:-1
 const u=clamp((age-castTime)/1460,0,1)
 const dx=Math.abs(start.x-anchor.x),dy=start.y-.52*s-anchor.y
 const length=Math.hypot(dx,Math.max(.25*s,dy))
 const theta=Math.atan2(dx,Math.max(.25*s,dy))
 const phase=smooth(u),angle=theta*(1-1.83*phase)
 // Retract on takeoff, then pass the anchor at the low point of the swing.
 const takeoff=smooth(u/.28)
 const clearance=Math.min(1.65*s,Math.max(0,dy)*.46)
 const rawX=anchor.x-side*length*Math.sin(angle)
 const arc=.38+.62*Math.abs(Math.sin(angle))
 const rise=Math.min(2.5*s,Math.max(0,start.y-anchor.y)*.38)
 const rawY=start.y-takeoff*(rise*arc+clearance*.28)
 const ceiling=top+s*1.04
 const foot=clamp(rawY,ceiling,floor)
 const atEdge=side>0?rawX>=wallX(1,b):rawX<=wallX(-1,b)
 return {x:clamp(rawX,wallX(-1,b),wallX(1,b)),y:foot,wall:atEdge&&u>0?side:0,angle,u}
}
