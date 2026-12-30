// Distances use the pet's height so the two flight paths clear each other on phones too.
export function travel(start:number,goal:number,progress:number,altitude:number){
 const u=Math.max(0,Math.min(1,progress))
 const curve=u*u*(3-2*u)
 const envelope=Math.sin(Math.PI*u)
 return {
  x:start+(goal-start)*curve,
  lift:u===1?0:altitude*envelope*(1+.055*Math.sin(5*Math.PI*u))
 }
}
