// Six columns per row: awakening, Asura stride, Indra take-off, Indra flight.
export function awakening(phase:number,reverse=false){
 const t=reverse?1-phase:phase
 return Math.min(5,Math.max(0,Math.floor(t*6)))
}

export function travelFrame(fox:boolean,distance:number,remaining:number){
 const stride=Math.floor(distance/.23)%6
 if(fox)return {index:6+stride,lift:0}
 const ramp=Math.min(1,Math.max(0,Math.min(distance,remaining)/1.08))
 const lift=ramp*ramp*(3-2*ramp)
 const index=ramp<1?12+Math.floor(ramp*6):18+stride
 return {index,lift}
}

export function spiritSprite(c:CanvasRenderingContext2D,atlas:HTMLImageElement,index:number,phase=-1,quality=0){
 const cell=atlas.width/6
 const column=index%6,row=Math.floor(index/6)
 const glow=phase<0?0:Math.sin(Math.PI*phase)
 c.save()
 if(glow>0&&quality){
  c.shadowBlur=quality*glow*8
  c.shadowColor='#ffaf13'
  c.lineWidth=2
  for(let i=0;i<2;i++){
   const radius=12+((phase*2+i*.5)%1)*52
   c.strokeStyle='rgba(255,194,53,'+glow*(1-radius/65)+')'
   c.beginPath();c.ellipse(0,-6,radius,radius*.17,0,0,Math.PI*2);c.stroke()
  }
 }
 const w=row===2||row===3?108:110
 c.drawImage(atlas,column*cell,row*cell,cell,cell,-w/2,-97,w,w)
 if(glow>0&&quality){
  c.shadowBlur=0
  for(let i=0;i<quality*10;i++){
   const u=(i*.618+phase*1.4)%1
   const x=Math.cos(i*2.4)*(46-u*12)
   c.globalAlpha=glow*Math.sin(u*Math.PI)
   c.fillStyle=i%2?'#fff2ac':'#ff9a08'
   c.fillRect(x,-u*109,2,3+i%6)
  }
 }
 c.restore()
}

// The base atlas already contains a raised sword (7), slash (8) and drawn bow (9).
// Pose 6 is stunned. Indra uses logical frame IDs from the three-column atlas.
export function susanooPose(indra:boolean,slot:number,elapsed:number){
 if(elapsed>=380)return 0
 if(slot===0){
  if(elapsed<0)return indra?2:7
  return elapsed<230?(indra?13:8):0
 }
 if(slot===1)return indra?2:elapsed<0?5:4
 if(elapsed<0)return indra?16:9
 return indra&&elapsed<130?18:0
}

export function magatama(c:CanvasRenderingContext2D,x:number,y:number,time:number,color:string,power:number){
 c.save()
 c.translate(x,y)
 c.rotate(time*.008)
 c.scale(power,power)
 c.shadowColor=color;c.shadowBlur=5
 for(let i=0;i<3;i++){
  c.rotate(Math.PI*2/3)
  c.beginPath();c.arc(0,-15,6,0,Math.PI*2)
  c.moveTo(0,-21);c.quadraticCurveTo(13,-21,15,-9);c.quadraticCurveTo(10,-15,4,-13)
  c.fillStyle=color;c.fill()
  c.beginPath();c.arc(0,-15,2.6,0,Math.PI*2);c.fillStyle='#faf3ff';c.fill()
 }
 c.restore()
}
