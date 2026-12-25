import {icon,state} from './shared';
import {thumbnail} from './thumbnails';
import {clock} from './play';

export const playClock=(ms:number)=>clock(ms).padStart(5,'0');

const mascots=[0,1,2,3,4,5,8,9,10,11];
export function Person({name,id}:{name:string;id:number}){
 const avatar=state.adminData?.users.find(u=>u.id===id)?.avatar;
 return <b className="lp-person" title={name}>
  <img src={thumbnail(avatar||'/assets/lumi-cat-'+mascots[id%mascots.length]+'-v1.webp')} alt=""/><span>{name}</span>
 </b>
}

export function PlaySearch({label,value,find}:{label:string;value:string;find:(value:string)=>void}){
 return <label className="lp-search">{icon('search')}<input type="search" aria-label={label} placeholder={label+'…'} value={value} onChange={e=>find(e.target.value)}/></label>
}
