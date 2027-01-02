const fs=require('fs'),path='frontend/yyy-stage.tsx'
let s=fs.readFileSync(path,'utf8').replaceAll('\r','')
function section(start,end,code){
 const a=s.indexOf(start),b=s.indexOf(end,a)
 if(a<0||b<0)throw Error(start)
 s=s.slice(0,a)+code+s.slice(b)
}
s=s.replace('yyyArt,thread,durations','yyyArt,durations').replace('type Member=',`import {wallSide,wallX} from './yyy-motion'
import {renderTravel,travelTo,type Travel} from './yyy-travel'
type Member=`)
section('  let travel:', '  const pos=',`  let travel:Travel|null=null,top=0
  const bounds=()=>({w,s,top,floor})
  function go(mode:Travel['mode'],side:number,edge=false){
   dir=side;travel=travelTo(mode,pos,side,t,bounds(),edge)
  }
`)
s=s.replace('  function layout(){',`  const header=()=>Math.max(0,...Array.from(document.querySelectorAll('.topbar,.ph-head'),node=>node.getBoundingClientRect().bottom))
  function layout(){`).replace('   s=Math.min(w<720?78:104,w/4.3,h/4)','   top=Math.min(header(),h*.5)\n   s=Math.min(w<720?78:104,w/4.3,(h-top)/3.4)')
s=s.replace('pos.x=bound(visible.x);pos.y=clamp(visible.y,s,floor)','pos.x=visible.x;pos.y=clamp(visible.y,top+s,floor)')
s=s.replace('pos.y=clamp(y+a.offset.y,s,floor)','pos.y=clamp(y+a.offset.y,top+s,floor)')
s=s.replace('else if(reduced)pos.y=floor',`else if(reduced)pos.y=floor
    else if(wallSide(pos.x,bounds())){
     const side=wallSide(pos.x,bounds())
     pos.x=wallX(side,bounds());go('cling',side)
    }`)
section('  function swing(', '  function draw(', '')
s=s.replace('if(done||flight.time>260||flight.bounces){flight=null;swing(true)}',`if(done||flight.time>260||flight.bounces){
     flight=null
     const side=wallSide(pos.x,bounds())
     if(side){pos.x=wallX(side,bounds());go('cling',side)}
     else go('recover',dir)
    }`)
s=s.replace('beat++;swing()',`const edge=wallSide(pos.x,bounds())
    if(edge)go('climb',edge)
    else go('run',pos.x<w/2?1:-1,++beat%3===0)`)
s=s.replace('else art.pose(row,1,pos,dir,s)',"else art.rig(row,pos,dir,s,{mode:press.drag?'drag':'idle',time:reduced?0:t})")
section('    Object.assign(visible,art.attack','   button.hidden=false',`    if(row===0&&shot.slot===2&&!reduced){
     const q=art.swing(pos,dir,s,shot.target,age,bounds())
     visible.x=q.x;visible.y=q.y
     if(q.wall||age>=durations[2]){
      pos.x=q.x;pos.y=q.y;reset()
      if(q.wall)go('cling',q.wall)
      else go('recover',dir)
     }
    }else{
     Object.assign(visible,art.attack(row,shot.slot,age,pos,dir,s,shot.target,reduced))
     if(age>=durations[shot.slot]){
      reset()
      if(!reduced&&pos.y<floor-1)go('recover',dir)
      else pos.y=floor
     }
    }
   }else if(flight){
    action='throw';art.rig(row,pos,dir,s,{mode:'drag',time:t,angle:flight.time*.009*dir})
   }else if(travel){
    action=travel.mode
    const lastTravel=travel
    travel=renderTravel(c,art,travel,t,bounds(),row,pos)
    Object.assign(visible,pos)
    if(!travel){
     dir=lastTravel.mode==='turn'?-lastTravel.dir:lastTravel.dir
     next=t+2400
    }
   }else art.rig(row,pos,dir,s,{mode:'idle',time:reduced?0:t})
`)
s=s.replace('  if(nav)observer.observe(nav)',`  if(nav)observer.observe(nav)
  document.querySelectorAll('.topbar,.ph-head').forEach(node=>observer.observe(node))
  window.addEventListener('scroll',()=>{
   const bottom=Math.min(header(),h*.5)
   if(top===bottom)return
   top=bottom
   if(travel?.mode==='climb')go('climb',travel.dir)
  },{...opts,passive:true})`)
s=s.replace(" · Giữ để ngắm · Xoay"," · '+(member.row===0?'Giữ để ngắm, thả để đu tơ':'Giữ để ngắm')+' · Xoay")
fs.writeFileSync(path,s)
