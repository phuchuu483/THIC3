import {useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import type {HokageMember} from './hokage.mjs'

export function HokageStage({cast,reduced,quality}:{cast:HokageMember[];reduced:boolean;quality:number}){
 const root=useRef<HTMLDivElement>(null),latest=useRef(cast)
 const [failed,setFailed]=useState(false)
 latest.current=cast
 useEffect(()=>{
  const controller=new AbortController()
  const node=root.current!
  import('./hokage.mjs').then(({mountHokage})=>
   mountHokage(node,()=>latest.current,controller.signal,reduced,quality)
  ).catch(()=>{if(!controller.signal.aborted)setFailed(true)})
  return ()=>controller.abort()
 },[reduced,quality])
 return createPortal(<div ref={root} className="kurama-stage" data-team="hokage">
  <canvas className="kurama-fx" aria-hidden="true"/>
  {cast.map(({fighter})=><button key={fighter.id} data-pet={fighter.id} aria-label={fighter.name} hidden type="button" className="kurama-grip"/>)}
  {failed&&<small role="status">Không tải được hình Hokage.</small>}
 </div>,document.body)
}
