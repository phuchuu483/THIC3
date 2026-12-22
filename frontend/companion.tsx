import {useSyncExternalStore,type ReactNode} from 'react';
import {state} from './shared';
import {Mascot} from './theme-art';
import type {ThemeChoice} from './types';

// The chat/dialog root stays mounted independently of the page. Notify both
// roots on course or theme changes without reopening dialogs or losing drafts.
const listeners=new Set<()=>void>();
function subscribe(fn:()=>void){
  listeners.add(fn);
  return ()=>{listeners.delete(fn)};
}
function selected(){
  const {admin,home,course}=state;
  return !admin && home && home.course.id===course?.id ? home.ui?.theme : undefined;
}
let previous:ReturnType<typeof selected>;
export function syncCompanion(){
  const current=selected();
  if(current===previous)return;
  previous=current;
  listeners.forEach(fn=>fn());
}

export function Companion({theme,children}:{theme?:ThemeChoice|null;children?:ReactNode}){
  const current=useSyncExternalStore(subscribe,selected,selected);
  const choice=theme===undefined?current:theme;
  if(choice?.mascot==null)return <>{children}</>;
  return <span className="course-companion" aria-hidden="true"><Mascot {...choice}/></span>;
}
