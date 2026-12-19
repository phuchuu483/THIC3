import {createContext,useSyncExternalStore} from 'react';

export const PhoneStudy=createContext(false);
const query='(max-width: 600px), (max-height: 500px) and (max-width: 960px) and (pointer: coarse)';
function subscribe(notify:()=>void){
  const screen=matchMedia(query);
  screen.addEventListener('change',notify);
  return ()=>screen.removeEventListener('change',notify);
}
export function usePhone(){
  return useSyncExternalStore(subscribe,()=>matchMedia(query).matches,()=>false);
}
