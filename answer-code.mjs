// A large matrix is a base-N number, one digit per row. Old snapshots use tuple lists.
export function reviewKey(q){
 const spec=q.interaction;
 if(!spec)return JSON.stringify([q.body,q.image,[...q.options].sort(),q.options[q.answer]]);
 const solution=decodeChoice(q,q.answer).map(i=>spec.labels[i]);
 const pairs=spec.kind==='multi'?solution:spec.rows.map((row,i)=>JSON.stringify([row,solution[i]]));
 return JSON.stringify([q.body,q.image,spec.kind,spec.limit,!!spec.distinct,[...spec.labels].sort(),pairs.sort()]);
}
export function choiceCount(q){
 const s=q.interaction;
 return s?.compact?s.labels.length**s.rows.length:q.options.length;
}
export function decodeChoice(q,index){
 const s=q.interaction;
 if(!s?.compact)return q.options[index]?.split(',').map(Number)??[];
 const values=Array(s.rows.length);
 for(let i=values.length-1;i>=0;i--){
  values[i]=index%s.labels.length;
  index=Math.floor(index/s.labels.length);
 }
 return values;
}
export function encodeChoice(q,values){
 const s=q.interaction;
 if(!s?.compact)return q.options.indexOf(values.join(','));
 if(values.length!==s.rows.length||values.some(v=>!Number.isInteger(v)||v<0||v>=s.labels.length))return -1;
 return values.reduce((code,v)=>code*s.labels.length+v,0);
}
export function fixedColumns(spec){
 if(spec.kind!=='matrix'||spec.custom||spec.labels.length!==2)return null;
 const names=spec.labels.map(l=>l.trim().toLowerCase());
 for(const pair of [['đúng','sai'],['có','không']]){
  if(pair.every(label=>names.includes(label)))return pair.map(label=>names.indexOf(label));
 }
 return null;
}
