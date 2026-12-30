export type Point={x:number;y:number}
type Sample=Point&{t:number}
export const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v))
export const shotCount=10,interval=120
export const volleySize=(sheet:string,row:number)=>sheet==='Hashirama'||sheet==='Madara'||row===1&&(sheet==='Kurama'||sheet==='Susanoo')?20:shotCount
export const volleyDuration=(count:number)=>count===20?3000:count*interval+660
export const furyTime=volleyDuration(shotCount)
export const finishHit=440,finishEnd=2080
export const volleyCount=(age:number,count=shotCount)=>clamp(Math.floor((age-140)/interval)+1,0,count)
export const volleyAngle=(i:number,count=shotCount)=>2*Math.PI*i/count-Math.PI*.5

// Integrate signed area over a rolling path. Retracing a straight drag contributes no area.
export class MotionPath{
 points:Sample[]=[]
 spun=false
 add(x:number,y:number,t:number){
  const points=this.points
  while(points.length&&(points[0].t<t-3500||points.length>320))points.shift()
  const last=points.at(-1)
  if(last&&Math.hypot(x-last.x,y-last.y)<3)return
  points.push({x,y,t})
  let length=0,area=0
  for(let i=points.length-2;i>=0&&!this.spun;i--){
   const a=points[i],b=points[i+1]
   length+=Math.hypot(a.x-b.x,a.y-b.y)
   area+=(a.x-x)*(b.y-y)-(b.x-x)*(a.y-y)
   const gap=Math.hypot(x-a.x,y-a.y)
   if(length>130&&gap<length*.11&&Math.abs(area)*2*Math.PI>.58*(length+gap)**2)this.spun=true
  }
 }
 velocity(now:number){
  const last=this.points.at(-1)
  if(!last||now-last.t>95||this.spun)return
  const prev=this.points.at(-2)
  if(!prev||last.t-prev.t>105)return
  let a=prev
  for(let i=this.points.length-3;i>=0;i--){
   const point=this.points[i]
   if(last.t-point.t>105||(a.x-point.x)*(last.x-prev.x)+(a.y-point.y)*(last.y-prev.y)<0)break
   a=point
  }
  const dt=Math.max(16,now-a.t)
  const x=(last.x-a.x)/dt,y=(last.y-a.y)/dt,speed=Math.hypot(x,y)
  if(speed<.56)return
  const scale=Math.min(1.65,4.2/speed)
  return {x:x*scale,y:y*scale}
 }
}
export type Flight={v:Point;time:number;bounces:number}
export function bounce(pos:Point,f:Flight,dt:number,width:number,top:number,ground:number,r:number){
 // Positions use a foot pivot. Substeps keep a fast throw inside the viewport.
 f.time+=dt
 while(dt>0){
  const step=Math.min(8,dt);dt-=step
  f.v.y+=.0029*step
  f.v.x*=Math.exp(-.00056*step)
  pos.x+=f.v.x*step;pos.y+=f.v.y*step
  if(pos.x<r||pos.x>width-r){
   pos.x=clamp(pos.x,r,width-r)
   f.v.x*=-.81;f.bounces++
  }
  if(pos.y<top){pos.y=top;f.v.y=Math.abs(f.v.y)*.7;f.bounces++}
  if(pos.y>ground){
   pos.y=ground
   f.v.y=f.v.y>.24?-f.v.y*.55:0
   f.v.x*=Math.exp(-.0012*step)
  }
 }
 return f.time>3500||(pos.y>=ground-1&&Math.abs(f.v.x)<.14&&Math.abs(f.v.y)<.14)
}
