type C=CanvasRenderingContext2D
const tau=Math.PI*2

// The stage and shop both measure one pet height as 100 units.
export function wake(c:C,sheet:string,row:number,distance:number,air:boolean){
 const heavy=sheet==='Broly',round=!heavy&&row===0
 const cycle=heavy ? .92 : round ? .63 : row===5 ? .48 : .74
 const phase=(distance/cycle)%1
 c.save()
 c.lineCap='round'
 if(air){
  for(let i=0;i<4;i++){
   const v=(phase+i*.27)%1,y=-31-i*11
   c.globalAlpha=.65*Math.sin(Math.PI*v)
   c.strokeStyle=heavy?'#b6fb50':'#ff95de';c.lineWidth=2
   c.beginPath();c.moveTo(-28-v*46,y);c.lineTo(-46-v*62,y);c.stroke()
  }
 }else{
  const n=heavy?8:5
  for(let i=0;i<n;i++){
   const v=(phase*2+i/n)%1
   const x=-11-v*(heavy?54:42),y=-4-Math.sin(v*Math.PI)*(5+(i*13)%15)
   c.globalAlpha=.76*(1-v)
   c.fillStyle=heavy?(i%2?'#95806b':'#c4b094'):round?'#ffbbdb':'#f088c6'
   c.beginPath();c.ellipse(x,y,(heavy?5:3)*(1-v)+1,2+v,i+v*4,0,tau);c.fill()
  }
  if(heavy||round){
   const v=phase*2%1
   c.globalAlpha=.55*(1-v)
   c.lineWidth=2;c.strokeStyle=heavy?'#b6a185':'#e388be'
   c.beginPath();c.ellipse(-8-v*22,-3,6+28*v,2+4*v,0,0,tau);c.stroke()
  }
 }
 c.restore()
}

export function strip(c:C,im:HTMLImageElement,index:number,x:number,y:number,width:number){
 const i=Math.max(0,Math.min(35,Math.floor(index)))
 c.drawImage(im,i%6*256,Math.floor(i/6)*128,256,128,x,y,width,width/2)
}

export function shockwave(c:C,x:number,y:number,angle:number,distance:number,u:number){
 c.save();c.translate(x,y);c.rotate(angle)
 for(let i=0;i<5;i++){
  const v=Math.max(0,(u-i*.09)/(1-i*.09))
  if(!v)continue
  const r=8+40*v
  c.strokeStyle=i%2?'#ff8b1c':'#ffdd7b';c.lineWidth=4-i*.5
  c.beginPath();c.ellipse(v*distance,0,r*.33,r,0,0,tau);c.stroke()
  c.strokeStyle='white';c.lineWidth=1.3;c.stroke()
 }
 c.restore()
}

export function core(c:C,x:number,y:number,r:number,t:number){
 c.save();c.translate(x,y)
 const g=c.createRadialGradient(-r*.25,-r*.33,0,0,0,r)
 g.addColorStop(0,'#653493');g.addColorStop(.65,'#160834');g.addColorStop(1,'#09061b')
 c.fillStyle=g;c.strokeStyle='#d992ff';c.lineWidth=2
 c.beginPath();c.arc(0,0,r,0,tau);c.fill();c.stroke()
 for(let i=0;i<2;i++){
  c.strokeStyle=i?'#ff5690':'#50cfff'
  c.beginPath();c.ellipse(0,0,r*1.15,r*.92,t*.008+i*Math.PI,0,2.3);c.stroke()
 }
 c.restore()
}

// A short-lived impact layer. No gameplay state, target or hit timing is changed.
export function impact(c:C,heavy:boolean,row:number,x:number,y:number,phase:number,color:string){
 if(phase<=0||phase>=1)return
 const spread=1-(1-phase)**3
 const radius=(heavy?52+row*7:row===5?58:46)*spread
 c.save();c.translate(x,y)
 c.globalAlpha*=(1-phase)**1.6
 c.lineCap='round';c.strokeStyle=color;c.lineWidth=3
 if(heavy){
  for(let i=0;i<8;i++){
   c.rotate(tau/8)
   const d=radius*(1+.17*Math.sin(i*7))
   c.beginPath();c.moveTo(d*.14,0);c.lineTo(d*.46,4);c.lineTo(d*.6,-2);c.lineTo(d,6)
   c.stroke()
   c.fillStyle=i%2?'#ffec91':'#bca18c'
   c.fillRect(d+5,5-8*phase,5,4)
  }
 }else{
  for(let i=0;i<9;i++){
   const a=i*tau/9,d=radius*(1+.2*Math.sin(i*3))
   const size=(i%3+2)*(1.4-phase)
   c.fillStyle=i%2?color:'#ffce8a'
   c.beginPath();c.arc(Math.cos(a)*d,Math.sin(a)*d+28*phase*phase,size,0,tau);c.fill()
  }
  c.beginPath();c.ellipse(0,0,radius*.86,radius*.55,phase*2,0,tau);c.stroke()
 }
 c.restore()
}
