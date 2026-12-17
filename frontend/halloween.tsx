import type {ThemeChoice} from './types';

export const HALLOWEEN=7;
export function HalloweenLab({mascot}:{mascot:ThemeChoice['mascot']}){
  return <div className="boo-scene" aria-hidden="true">
    <i className="boo-bat"/><i className="boo-bat"/>
    <i className="boo-leaf">🍁</i><i className="boo-leaf">🍂</i><i className="boo-leaf">🍁</i>
    <svg className="boo-ghost" viewBox="0 0 100 100">
      <path d="M8 79Q18 68 16 42C14 0 80 -6 83 41Q84 55 96 65Q104 81 82 76Q85 98 63 85Q49 109 37 85Q5 101 8 79" fill="#fff5ff"/>
      <g fill="#3a1443"><ellipse cx="33" cy="43" rx="5" ry="9"/><ellipse cx="63" cy="43" rx="5" ry="9"/><path d="M40 55Q49 58 57 55Q50 78 40 55"/></g>
      <path stroke="#ffabc5" strokeWidth="7" strokeLinecap="round" d="M26 56h4m37 0h4"/>
    </svg>
    {mascot===0&&<div className="boo-cat">
      <i className="boo-eye"/><i className="boo-eye"/>
      <i className="boo-paw"/><i className="boo-paw"/>
      <i className="boo-glow"/>
    </div>}
  </div>;
}
export function updateCountdownWarning(timer:HTMLElement,seconds:number){
  timer.toggleAttribute('data-urgent',seconds<=300);
}
export function Spell({percent}:{percent:number}){
  if(percent<90)return null;
  return <span aria-hidden="true" className="boo-spell">{Array.from({length:12},(_,i)=>
    <i key={i} style={{transform:'rotate('+i*30+'deg)'}}>✦</i>)}</span>;
}
