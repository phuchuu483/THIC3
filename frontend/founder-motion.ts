export const unit=(x:number)=>Math.max(0,Math.min(1,x))
export function smooth(x:number){
 const u=unit(x)
 return u*u*(3-2*u)
}
// One stride per 0.88 body lengths, independent of the canvas refresh rate.
export function stride(distance:number){
 const step=distance/.22
 return {pose:Math.floor(step)%4,lift:1.8*Math.sin(Math.PI*step)**2}
}
export function castPose(age:number,release:number,contact:number){
 if(age<release)return age<release*.24?4:age<release*.66?5:6
 return age<contact+80?7:age<contact+215?6:age<contact+355?4:-1
}
export function transformation(t:number,reverse:boolean){
 const glow=Math.sin(Math.PI*unit(t))**2
 const mix=smooth((t-.38)/.24)
 return {glow,mix:reverse?1-mix:mix,pose:t<.14||t>.86?4:t<.5?5:6}
}
export function flightPhase(u:number,i:number,count:number){
 // Stagger the launch but converge on the exact same contact frame.
 const delay=count===1?0:.38*i/(count-1)
 return smooth((u-delay)/(1-delay))
}
