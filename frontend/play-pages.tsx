import {useEffect,useState} from 'react';
import {icon} from './shared';

export function usePlayPage<T>(items:T[],unit:string,filter:string,size=5){
 const [page,go]=useState(0);
 useEffect(()=>go(0),[filter,size]);
 const pages=Math.max(1,Math.ceil(items.length/size));
 const current=Math.min(page,pages-1),start=current*size;
 const numbers=[...new Set([0,current-1,current,current+1,pages-1])].filter(n=>n>=0&&n<pages);
 return {go,visible:items.slice(start,start+size),pager:<div className="pg-pages lp-pages">
  <span>{items.length?start+1:0}–{Math.min(start+size,items.length)} trong {items.length} {unit}</span>
  <button disabled={!current} aria-label="Trang trước" onClick={()=>go(current-1)}>{icon('left')}</button>
  {numbers.map((n,i)=><div key={n}>{n>numbers[i-1]+1&&' … '}<button aria-current={n===current?'page':undefined} onClick={()=>go(n)}>{n+1}</button></div>)}
  <button disabled={current===pages-1} aria-label="Trang sau" onClick={()=>go(current+1)}>{icon('right')}</button>
 </div>};
}
