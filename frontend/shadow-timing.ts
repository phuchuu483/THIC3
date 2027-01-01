// Wall-clock input gestures stay independent from the authored animation timeline.
export const moveRate=[.0023,.0049] // standing heights per millisecond
export const changeMs=1500
export const changeTime=(ms:number)=>3*Math.min(1,ms/changeMs)
export const durations=[[2.4,2.4,2.4,3,4],[2.3,2.9,3.3,2.6,3.6]]
export const castMs=[[1600,1600,1600,1990,2600],[1530,1930,1990,1730,2400]]
export function castTime(row:number,slot:number,ms:number){
 return durations[row][slot]*Math.min(1,ms/castMs[row][slot])
}
// Stop just before the hook or cannon launches, even for a prolonged hold.
export function chargeMs(row:number,ms:number){
 return Math.min(ms,(row?1.66:.38)*castMs[row][2]/durations[row][2])
}
export function previewCast(row:number,ms:number){
 const periods=castMs[row].map(duration=>duration+280)
 let elapsed=ms%periods.reduce((a,b)=>a+b,0)
 let slot=0
 while(slot<periods.length-1&&elapsed>=periods[slot])elapsed-=periods[slot++]
 return {slot,time:castTime(row,slot,elapsed),idle:elapsed>=castMs[row][slot]}
}
