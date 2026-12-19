import {useLayoutEffect,useState} from 'react';
import {state,monthKey} from './shared';

const key='study:reload:'+location.pathname;
const scrollAreas=['.content','.sidebar','.sidebar nav','.scroll-table','.submission-detail','.submission-list','.hv-tabs','.shop-tabs','.number-grid','.hv-rank-list'];
const controls=new Map<string,unknown>();
let initial:Record<string,unknown>={};

// Only navigation controls opt in. Forms, credentials and pending transactions stay out.
export function usePageState<T>(name:string,fallback:T){
  const pair=useState<T>(()=>Object.hasOwn(initial,name)?initial[name] as T:fallback);
  useLayoutEffect(()=>{
    delete initial[name];
    controls.set(name,pair[0]);
    return ()=>{controls.delete(name);};
  },[name,pair[0]]);
  return pair;
}

function snapshot(){
  const review=state.page==='review'?state.review:null;
  return {
    user:state.user?.id, admin:state.admin, course:state.course?.id, page:state.page,
    desktop:matchMedia('(min-width:1051px)').matches,
    month:monthKey(state.month),menuOpen:state.menuOpen, collapsed:state.collapsed, folded:[...state.foldedMajors],
    expanded:Array.from(document.querySelectorAll('.spark-levels[open] summary'),el=>el.textContent),
    adminTab:state.adminTab, tablePage:state.tablePage, limit:state.limit, search:state.search,
    questionMajor:state.questionMajor, questionCourse:state.questionCourse, slotAscending:state.questionAscending,
    questionLesson:state.questionLesson, questionType:state.questionType, questionStatus:state.questionStatus,
    lesson:state.lesson, lessonMode:state.lessonMode, historyPage:state.historyPage,historyLimit:state.historyLimit,
    historySearch:state.historySearch,selected:state.selected?.id,started:state.selected?.started,
    readIndex:state.readIndex,readBookmarks:state.readBookmarks,
    review:review && {filter:review.filter,marks:[...review.marks],id:review.items[review.position]?.id,
      choices:review.items.flatMap((q,i)=>review.results[i]?[{id:q.id,choice:review.results[i].choice}]:[])},
    controls:Object.fromEntries(controls), top:window.scrollY,
    areas:scrollAreas.flatMap(selector=>{
      const el=document.querySelector(selector);
      return el && (el.scrollTop||el.scrollLeft)?[{selector,top:el.scrollTop,left:el.scrollLeft}]:[];
    })
  };
}
export type ReloadPosition=ReturnType<typeof snapshot>;
window.addEventListener('pagehide',()=>{
  if(!state.user || !document.querySelector('.layout'))return;
  try{sessionStorage.setItem(key,JSON.stringify(snapshot()));}catch{/* Storage may be disabled. */}
});

export function takePosition(){
  try{
    const raw=sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    const nav=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined;
    if(!raw||nav?.type!=='reload')return;
    const saved:ReloadPosition=JSON.parse(raw);
    if(saved.user!==state.user?.id||saved.admin!==state.admin)return;
    if(!state.admin&&saved.course!==state.course?.id)return;
    initial=saved.controls;
    state.menuOpen=saved.menuOpen;
    state.lessonMode=saved.lessonMode;
    state.foldedMajors=new Set(saved.folded);
    if(state.admin && saved.desktop===matchMedia('(min-width:1051px)').matches)state.collapsed=saved.collapsed;
    history.scrollRestoration='manual';
    return saved;
  }catch{return;}
}

export function restoreScroll(saved:ReloadPosition){
  for(const el of document.querySelectorAll<HTMLDetailsElement>('.spark-levels')){
    el.open=saved.expanded.includes(el.querySelector('summary')?.textContent??'');
  }
  const stop=new AbortController();
  for(const event of ['pointerdown','keydown','touchstart','wheel']){
    window.addEventListener(event,()=>stop.abort(),{signal:stop.signal,capture:true,passive:true});
  }
  const deadline=performance.now()+3000;
  function restore(){
    if(stop.signal.aborted)return;
    window.scrollTo(0,saved.top);
    let waiting=window.scrollY+1<saved.top;
    for(const {selector,top,left} of saved.areas){
      const el=document.querySelector(selector);
      el?.scrollTo(left,top);
      if(!el || el.scrollTop+1<top || el.scrollLeft+1<left)waiting=true;
    }
    if(waiting&&performance.now()<deadline)setTimeout(restore,80);
    else stop.abort();
  }
  requestAnimationFrame(restore);
}
