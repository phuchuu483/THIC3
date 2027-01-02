import {clamp,type Point} from './fighter-motion'

type Brush=CanvasRenderingContext2D
export const durations=[1100,1050,1640,3000]
export const tau=2*Math.PI
export const colors=['#ecf8ff','#403e70','#ffcc52','#cda2ff']
export const ease=(u:number)=>.5-.5*Math.cos(Math.PI*clamp(u,0,1))
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t
export function thread(c:Brush,a:Point,b:Point,bend=0,color=colors[0],weight=2){
 c.beginPath();c.moveTo(a.x,a.y)
 c.quadraticCurveTo((a.x+b.x)/2,(a.y+b.y)/2+bend,b.x,b.y)
 c.strokeStyle='#21174598';c.lineWidth=weight+1.6;c.stroke()
 c.strokeStyle=color;c.lineWidth=weight;c.stroke()
}
export function web(c:Brush,p:Point,r:number,color:string){
 c.save();c.translate(p.x,p.y)
 for(let j=0;j<8;j++){
  c.rotate(tau/8)
  c.beginPath();c.moveTo(0,0);c.lineTo(r,0)
  for(const d of [.38,.67,.94]){
   c.moveTo(d*r,0);c.quadraticCurveTo(.67*d*r,.28*d*r,.707*d*r,.707*d*r)
  }
  c.lineWidth=2.4;c.strokeStyle='#39266e88';c.stroke()
  c.lineWidth=1.2;c.strokeStyle=color;c.stroke()
 }
 c.restore()
}
