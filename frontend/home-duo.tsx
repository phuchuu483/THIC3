import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

type Mode = 'off' | 'roam' | 'fight'
const pairs = [
  {id:'classic', label:'Goku – Vegeta', faces:['Goku','Vegeta']},
  {id:'ninja', label:'Naruto – Sasuke', faces:['Naruto','Sasuke']},
  {id:'fusion', label:'Vegeto – Black Goku', faces:['Vegeto','Rose']}
] as const
type Pair = typeof pairs[number]['id']
const change = 'lumi-duo-change'
const reduced = '(prefers-reduced-motion: reduce)'
function useMode(user: number) {
  const key = 'lumi.duo.' + user
  const pairKey = key + '.pair'
  const [pair,setPair] = useState<Pair>(() => {
    try {
      const saved = localStorage.getItem(pairKey)
      return pairs.find(item => item.id === saved)?.id ?? 'classic'
    } catch { return 'classic' }
  })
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
      const detail = (e as CustomEvent<{key:string, mode:Mode, pair:Pair}>).detail
      if (detail.key === key) { set(detail.mode); setPair(detail.pair) }
    }
    window.addEventListener(change,update)
    media.addEventListener('change',refresh)
    return () => {
      window.removeEventListener(change,update)
      media.removeEventListener('change',refresh)
    }
  },[key])
  function save(mode:Mode, selected:Pair = pair) {
    try { localStorage.setItem(key,mode); localStorage.setItem(pairKey,selected) } catch { /* Use current session. */ }
    window.dispatchEvent(new CustomEvent(change,{detail:{key,mode,pair:selected}}))
  }
  return {mode,pair,save}
}

export function DuoSettings({user,close}:{user:number, close:()=>void}) {
  const {mode,pair,save} = useMode(user)
  return <>
    <button type="button" role="switch" aria-checked={mode!=='off'} onClick={()=>save(mode==='off'?'roam':'off')}>
      Hiện nhân vật <span aria-hidden="true"/>
    </button>
    {mode!=='off' && <fieldset className="duo-pairs">
      <legend>Chọn cặp nhân vật</legend>
      {pairs.map(({id,label,faces}) =>
        <label key={id}>
          <input type="radio" name={'lumi-pair-'+user} checked={pair===id} onChange={()=>save(mode,id)}/>
          <span className="duo-faces" aria-hidden="true">
            {faces.map(face => <i key={face} style={{
              backgroundImage:'url(/assets/duo-'+face+'.webp)',
              backgroundSize:id==='ninja'?'600% 300%':face==='Rose'?'400% 400%':'800% 400%'
            }}/>)}
          </span>
          {label}
        </label>
      )}
    </fieldset>}
    {mode!=='off' && <button type="button" role="switch" aria-checked={mode==='fight'} onClick={()=>save(mode==='fight'?'roam':'fight')}>
      Tự động chiến đấu <span aria-hidden="true"/>
    </button>}
    {mode==='fight' && <button type="button" onClick={()=>{close();window.dispatchEvent(new Event('lumi-duel'))}}>⚡ Đấu ngay</button>}
  </>
}

export function HomeDuo({user}:{user:number}) {
  const {mode,pair} = useMode(user)
  const layer = useRef<HTMLDivElement>(null)
  useEffect(()=>{
    if (mode!=='off' && layer.current) return animate(layer.current,mode==='fight',pair)
  },[mode,pair])
  if (mode==='off') return null
  return createPortal(<div ref={layer} className="home-duo" aria-hidden="true"/>,document.body)
}

const interactive = 'a,button,summary,input,select,textarea,dialog,label,[role=button],[data-action],[contenteditable=true]'
function animate(root:HTMLDivElement,fights:boolean,pair:Pair) {
  const events=new AbortController()
  const overControl=(x:number,y:number)=>!!document.elementFromPoint(x,y)?.closest(interactive)
  void import('./home-rivals.js')
    .then(({mountRivals})=>mountRivals(root,fights,events.signal,overControl,pair))
    .catch(error=>{if(!events.signal.aborted)console.warn('Không tải được nhân vật trên trang chủ',error)})
  return ()=>events.abort()
}
