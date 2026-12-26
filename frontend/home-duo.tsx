import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

type Mode = 'off' | 'roam' | 'fight'
const change = 'lumi-duo-change'
const reduced = '(prefers-reduced-motion: reduce)'
function useMode(user: number) {
  const key = 'lumi.duo.' + user
  const read = (): Mode => {
    try {
      const saved = localStorage.getItem(key)
      if (saved === 'off' || saved === 'roam' || saved === 'fight') return saved
    } catch { /* Storage may be disabled. */ }
    return matchMedia(reduced).matches ? 'off' : 'fight'
  }
  const [mode,set] = useState(read)
  useEffect(() => {
    const media = matchMedia(reduced)
    const refresh = () => set(read())
    const update = (e: Event) => {
      const detail = (e as CustomEvent<{key:string, mode:Mode}>).detail
      if (detail.key === key) set(detail.mode)
    }
    window.addEventListener(change,update)
    media.addEventListener('change',refresh)
    return () => {
      window.removeEventListener(change,update)
      media.removeEventListener('change',refresh)
    }
  },[key])
  function save(mode:Mode) {
    try { localStorage.setItem(key,mode) } catch { /* Use current session. */ }
    window.dispatchEvent(new CustomEvent(change,{detail:{key,mode}}))
  }
  return {mode,save}
}

export function DuoSettings({user,close}:{user:number, close:()=>void}) {
  const {mode,save} = useMode(user)
  return <>
    <button type="button" role="switch" aria-checked={mode!=='off'} onClick={()=>save(mode==='off'?'roam':'off')}>
      Goku, Vegeta, Vegeto và Black Goku <span aria-hidden="true"/>
    </button>
    {mode!=='off' && <button type="button" role="switch" aria-checked={mode==='fight'} onClick={()=>save(mode==='fight'?'roam':'fight')}>
      Tự động chiến đấu <span aria-hidden="true"/>
    </button>}
    {mode==='fight' && <button type="button" onClick={()=>{close();window.dispatchEvent(new Event('lumi-duel'))}}>⚡ Đấu ngay</button>}
  </>
}

export function HomeDuo({user}:{user:number}) {
  const {mode} = useMode(user)
  const layer = useRef<HTMLDivElement>(null)
  useEffect(()=>{
    if (mode!=='off' && layer.current) return animate(layer.current,mode==='fight')
  },[mode])
  if (mode==='off') return null
  return createPortal(<div ref={layer} className="home-duo" aria-hidden="true"/>,document.body)
}

const interactive = 'a,button,summary,input,select,textarea,dialog,label,[role=button],[data-action],[contenteditable=true]'
function animate(root:HTMLDivElement,fights:boolean) {
  const events=new AbortController()
  const overControl=(x:number,y:number)=>!!document.elementFromPoint(x,y)?.closest(interactive)
  void import('./home-rivals.js')
    .then(({mountRivals})=>mountRivals(root,fights,events.signal,overControl))
    .catch(error=>{if(!events.signal.aborted)console.warn('Không tải được nhân vật trên trang chủ',error)})
  return ()=>events.abort()
}
