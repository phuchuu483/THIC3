// Cap smaller groups first. Shuffling equal candidates randomizes only the remainder.
export function splitEvenly(capacities,total,shuffle=items=>items){
 const result=capacities.map(()=>0);
 const order=capacities.map((_,i)=>i).sort((a,b)=>capacities[a]-capacities[b]);
 for(let i=0;i<order.length;i++){
  const remaining=order.length-i, share=Math.floor(total/remaining);
  const at=order[i];
  if(capacities[at]<=share){
   result[at]=capacities[at];
   total-=capacities[at];
   continue;
  }
  shuffle(order.slice(i)).forEach((index,j)=>result[index]=share+Number(j<total%remaining));
  break;
 }
 return result;
}
