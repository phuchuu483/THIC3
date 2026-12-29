// Four exchanges, each using a wind-up, footwork, contact, and recovery.
// Coordinates are local to the fighter facing right, mirrored by the renderer.
const strokes=[
 // Straight thrust against a vertical guard.
 {wind:5,strike:6,guard:4,reach:.44,height:.32},
 // Low counter against the lowered blade.
 {wind:0,strike:3,guard:0,reach:.42,height:.075},
 // Overhead cut met by a low parry.
 {wind:1,strike:2,guard:0,reach:.37,height:.105},
 // Jump into a thrust against the high guard.
 {wind:7,strike:6,guard:4,reach:.43,height:.43}
]
const period=640
export const fencingTime=strokes.length*period

export const striker=(age:number,leader:number)=>(Math.floor(age/period)+leader)%2
export function swordBeat(age:number,leader:number,guardIsSesshomaru:boolean){
 const index=Math.min(strokes.length-1,Math.floor(age/period))
 const stroke=strokes[index],phase=age%period
 const attack=striker(age,leader)
 const hit=phase>=270&&phase<435
 const jump=index===3?Math.sin(Math.PI*Math.min(1,phase/410))*.13:0
 const thrust=Math.min(1,phase/270,(period-phase)/205)
 const guardReach=stroke.guard===4?(guardIsSesshomaru? .15:.22):.35
 return {attack,attacker:phase<270?stroke.wind:hit?stroke.strike:0,
  defender:phase<130?5:phase<475?stroke.guard:5,
  close:thrust*(1.12-stroke.reach-guardReach),
  jump,reach:stroke.reach,height:stroke.height,flash:hit?(phase-270)/165:-1}
}

export function sparks(c:CanvasRenderingContext2D,x:number,y:number,s:number,t:number){
 c.save();c.translate(x,y);c.scale(s,s)
 c.globalAlpha=1-t;c.shadowColor='#ff921e';c.shadowBlur=7
 c.fillStyle='white';c.beginPath();c.arc(0,0,.065,0,Math.PI*2);c.fill()
 for(let i=0;i<12;i++){
  c.rotate(Math.PI/6)
  c.fillStyle=i%2?'#ffbf45':'white'
  c.fillRect(.025+t*.18,0,.08+(i%3)*.045,.016)
 }
 c.restore()
}
