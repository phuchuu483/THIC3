// Positions in sprite units relative to the caster's feet, facing the target.
// The mark follows both coordinates. The impact is projected onto the floor.
export const markTime=300,blinkTime=365,dropTime=465,impactTime=825,returnTime=1190
const unit=(v:number)=>Math.max(0,Math.min(1,v))
export function markedStrike(ms:number,dx:number,dy:number,ceiling:number,ground:number){
 const flight=unit(ms/markTime)
 const fall=unit((ms-dropTime)/(impactTime-dropTime))
 const dive=fall*fall
 const impact=unit((ms-impactTime)/480)
 const airborne=ms>=blinkTime&&ms<returnTime
 const top=Math.max(ceiling+180,Math.min(ground-128,dy+22))
 const foot=top+(ground-top)*dive
 // Anchor every drawing at the bottom of the sphere, directly below the mark.
 const frame=ms>=impactTime?2:fall>=.26?1:0
 const bladeX=24+(dx-24)*flight
 const bladeY=-33+(dy+33)*flight-Math.min(23,Math.hypot(dx-24,dy+33)*.12)*Math.sin(Math.PI*flight)
 return {flight,fall,impact,airborne,bladeX,bladeY,foot,
  centerX:dx,centerY:foot,frame,orbX:dx,orbY:foot-12}
}
