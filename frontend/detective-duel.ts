// Enumerate owned combinations starting from the equipped pair. Rotate both
// when possible so that the glider alternates against the three Conan forms.
export function detectiveRounds(conan:number[],kid:number[],c:number,k:number){
 const result:[number,number][]=[]
 const ci=Math.max(0,conan.indexOf(c)),ki=Math.max(0,kid.indexOf(k))
 for(let j=0;j<kid.length;j++)for(let i=0;i<conan.length;i++){
  result.push([conan[(ci+i)%conan.length],kid[(ki+i+j)%kid.length]])
 }
 return result
}

// Keep the whole wind-up visible when two different finishers collide.
export function clashAge(age:number,impact:number,shared:number){
 return age<shared?age*impact/shared:impact+age-shared
}

export function rangedSlot(distance:number,turn:number,last:number|undefined){
 if(last!==undefined)return 1-last
 const first=distance>3.5?1:0
 return turn%2?1-first:first
}
