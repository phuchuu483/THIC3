// Coordinates refer to the second 160px tile in action-base.
// Two bites per pause. The sticks return empty while the jaw closes.
export function bite(elapsed:number){
 const phase=(elapsed%700)/700
 const ease=(a:number,b:number)=>{
  const u=Math.max(0,Math.min(1,(phase-a)/(b-a)))
  return u*u*(3-2*u)
 }
 const lift=ease(.08,.43)-ease(.59,.91)
 return {lift,rice:ease(0,.12)-ease(.44,.55),open:ease(.24,.4)-ease(.49,.61),
  chew:phase>.6?Math.sin((phase-.6)*Math.PI*5)**2:0}
}

export function meal(c:CanvasRenderingContext2D,sheet:HTMLImageElement,elapsed:number){
 const {lift,rice,open,chew}=bite(elapsed)
 const tile=()=>c.drawImage(sheet,160,0,160,160,0,0,160,160)
 const oval=(x:number,y:number,w:number,h:number,color:string)=>{
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,.21,0,Math.PI*2);c.fill()
 }
 c.save();c.translate(-50,-97);c.scale(.625,.625)
 tile()
 // Clean the baked-in mouth and utensil before drawing the moving parts.
 oval(92,91,10.1,6.7,'#ffcf9d')
 oval(97,95,6.8,4.6,'#281420')
 oval(96,93,6.7,3.6,'#ffcf9d')
 oval(90,92+chew,6.4,1.2+4.8*open,'#411823')
 if(open>.15)oval(90,93,5*open,3*open,'#d43d42')
 // Lift the bowl and supporting hand together, keeping the feet fixed.
 c.save();c.translate(0,-2.5*lift)
 c.beginPath();c.moveTo(78,108);c.quadraticCurveTo(95,91,114,107)
 c.lineTo(120,118);c.lineTo(108,131);c.lineTo(91,130);c.lineTo(79,120);c.closePath();c.clip()
 tile();c.restore()
 // The elbow is the pivot for the forearm. Both tips meet the same grain.
 const angle=.19-.35*lift
 const x=46+22*Math.cos(angle)+10*Math.sin(angle),y=109+22*Math.sin(angle)-10*Math.cos(angle)
 const tx=96-5*lift,ty=103-10*lift
 for(const side of [-1,1]){
  c.beginPath();c.moveTo(x-15,y-3+side*2);c.lineTo(tx,ty+side*(1.4-.9*rice))
  c.strokeStyle='#39202a';c.lineWidth=3.2;c.stroke()
  c.strokeStyle='#e2a359';c.lineWidth=1.25;c.stroke()
 }
 c.save();c.translate(46,109);c.rotate(angle);c.translate(-46,-109)
 c.beginPath();c.moveTo(39,108);c.lineTo(55,96);c.quadraticCurveTo(79,81,71,107)
 c.quadraticCurveTo(57,121,43,116);c.closePath();c.clip();tile();c.restore()
 if(rice>0){
  oval(tx,ty,5.6*rice,3.4*rice,'#d8bda3')
  oval(tx,ty-.7,5*rice,2.7*rice,'#fffdf5')
 }
 c.restore()
}
