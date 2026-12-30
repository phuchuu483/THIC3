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
