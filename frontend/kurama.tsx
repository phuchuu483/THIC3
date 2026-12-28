import {useEffect, useRef, useState} from 'react'
import {createPortal} from 'react-dom'

const effects = [
  {id:'footsteps', name:'Bụi chân', ms:45},
  {id:'dash', name:'Lướt chakra', ms:40},
  {id:'claws', name:'Tam trảo', ms:45},
  {id:'bijudama', name:'Bom Vĩ Thú', ms:0},
]
const changed='lumi-kurama-change'
function useKurama(user:number) {
  const key='lumi.kurama.'+user
  const [visible,setVisible]=useState(()=>{
    try{return localStorage.getItem(key)!=='off'}catch{return true}
  })
  useEffect(()=>{
    function update(event:Event){
      const data=(event as CustomEvent<{key:string,visible:boolean}>).detail
      if(data.key===key)setVisible(data.visible)
    }
    window.addEventListener(changed,update)
    return ()=>window.removeEventListener(changed,update)
  },[key])
  function toggle(){
    try{localStorage.setItem(key,visible?'off':'on')}catch{/* session only */}
    window.dispatchEvent(new CustomEvent(changed,{detail:{key,visible:!visible}}))
  }
  return {visible,toggle}
}

export function KuramaSetting({user}:{user:number}){
  const {visible,toggle}=useKurama(user)
  return <button type="button" role="switch" aria-checked={visible} onClick={toggle}>
    Hiện Kurama <span aria-hidden="true"/>
  </button>
}

function Effect({index}:{index:number}){
  const effect=effects[index]
  const canvas=useRef<HTMLCanvasElement>(null)
  const [playing,play]=useState(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [failed,fail]=useState(false)
  const [ready,loaded]=useState(false)
  const [retry,attempt]=useState(0)
  const sheet=useRef<HTMLImageElement|null>(null)
  const frame=useRef(0)
  useEffect(()=>{
    const img=new Image()
    img.onload=()=>{sheet.current=img;loaded(true)}
    img.onerror=()=>fail(true)
    img.src='/assets/kurama-'+effect.id+'.webp'
    return ()=>{img.onload=img.onerror=null;sheet.current=null}
  },[effect,retry])
  useEffect(()=>{
    const img=sheet.current,ctx=canvas.current?.getContext('2d')
    if(!img||!ready||!ctx)return
    let timer=0
    function draw(){
      window.clearTimeout(timer)
      if(document.hidden)return
      const f=playing?frame.current:frame.current===0?15:frame.current-1
      ctx!.clearRect(0,0,256,128)
      ctx!.drawImage(img!,f%6*256,Math.floor(f/6)*128,256,128,0,0,256,128)
      if(!playing)return
      const duration=effect.ms||(f<14?90:f<19?70:f<27?40:f===27?140:60)
      frame.current=(f+1)%36
      timer=window.setTimeout(draw,duration+(f===35?300:0))
    }
    draw()
    document.addEventListener('visibilitychange',draw)
    return ()=>{window.clearTimeout(timer);document.removeEventListener('visibilitychange',draw)}
  },[effect,playing,ready])
  return <>
    <div className="kurama-stage">
      <canvas width="256" height="128" ref={canvas} aria-label={effect.name}/>
      {!ready&&<span role="status">{failed?'Không tải được hiệu ứng':'Đang tải…'}</span>}
    </div>
    {failed?<button onClick={()=>{fail(false);attempt(n=>n+1)}}>Thử lại</button>:
      <button disabled={!ready} onClick={()=>play(!playing)}>{playing?'Ⅱ Tạm dừng':'▶ Phát hiệu ứng'}</button>}
  </>
}

function Gallery({dismiss}:{dismiss:()=>void}){
  const panel=useRef<HTMLDialogElement>(null)
  const [index,select]=useState(-1)
  useEffect(()=>{
    const dialog=panel.current!
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  return createPortal(<dialog className="kurama-panel" ref={panel} aria-labelledby="kurama-title"
    onCancel={dismiss} onClick={e=>{e.stopPropagation();if(e.target===e.currentTarget)dismiss()}}>
    <section>
      <header><h2 id="kurama-title">Kurama <small>• Cửu Vĩ</small></h2>
        <button aria-label="Đóng Kurama" onClick={dismiss}>×</button>
      </header>
      {index<0?<img className="kurama-art" src="/assets/kurama-art.webp" alt="Kurama tụ Bom Vĩ Thú dưới trăng"/>:
        <Effect key={index} index={index}/>}
      <div className="kurama-picker" role="group" aria-label="Tranh và hiệu ứng">
        <button aria-pressed={index===-1} onClick={()=>select(-1)}>Tranh</button>
        {effects.map((fx,i)=><button key={fx.id} aria-pressed={index===i} onClick={()=>select(i)}>{fx.name}</button>)}
      </div>
    </section>
  </dialog>,document.body)
}

export function Kurama({user}:{user:number}){
  const {visible}=useKurama(user)
  const [open,setOpen]=useState(false)
  if(!visible)return null
  return <div className="kurama-home">
    <button type="button" aria-label="Kurama" title="Kurama · Tranh và hiệu ứng" aria-haspopup="dialog"
      aria-expanded={open} onClick={()=>setOpen(true)}>
      <img src="/assets/kurama-pet.webp" alt="" width="40" height="40"/>
      <span>Kurama</span>
    </button>
    {open&&<Gallery dismiss={()=>setOpen(false)}/>}
  </div>
}
