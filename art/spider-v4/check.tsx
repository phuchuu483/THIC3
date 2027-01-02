import {YyyStage} from '../../frontend/yyy-stage'
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'
import {yyyArt,yyyPreview} from '../../frontend/yyy-art'
let callbacks:FrameRequestCallback[]=[]
let now=0
window.requestAnimationFrame=fn=>callbacks.push(fn)
const tick=(ms:number)=>{for(let i=0;i<ms;i+=25){now+=25;const list=callbacks;callbacks=[];list.forEach(fn=>fn(now))}}
const root=createRoot(document.querySelector('main')!)
const report=document.querySelector('output')!
window.onerror=msg=>{report.textContent='ERROR '+msg};window.onunhandledrejection=e=>{report.textContent='ERROR '+e.reason};console.warn=(...args)=>{report.textContent='WARN '+args.join(' ')};
const render=(row=0,reduced=false)=>flushSync(()=>root.render(<YyyStage quality={2} reduced={reduced} member={{row,lane:0,forms:[0,1,2,3],cycle:()=>false}}/>))
render()
const button=document.querySelector('button')!
button.setPointerCapture=()=>{}
const log:string[]=[]
const action=()=>button.dataset.action
function pointer(kind:string,x:number,y:number){
 const e=new PointerEvent('pointer'+kind,{pointerId:1,isPrimary:true,clientX:x,clientY:y,button:0})
 Object.defineProperty(e,'timeStamp',{value:now})
 button.dispatchEvent(e)
}
const assert=(v:unknown,msg:string)=>{if(!v)throw Error(msg+' actual '+action())}
async function check(){
 if(!callbacks.length){setTimeout(check,50);return}
 try{
 report.textContent='READY';tick(100)
 for(const sign of [-1,1]){
  const r=button.getBoundingClientRect(),x=sign<0?2:innerWidth-2
  pointer('down',r.x+r.width/2,r.y+r.height/2);tick(425)
  pointer('move',x,118);tick(400)
  assert(action()==='charge','hold');pointer('up',x,118)
  const seq:string[]=[]
  let top=Infinity
  for(let i=0;i<720;i++){
   tick(25)
   if(seq.at(-1)!==action())seq.push(action()!)
   if(action()==='climb')top=Math.min(top,button.getBoundingClientRect().top)
   if(action()==='idle')break
  }
  log.push(seq.join('/')+' header='+Math.round(top))
  assert(seq.join('/')==='cast/cling/climb/hang/land/idle','order')
  assert(top>=59&&top<76,'header')
 }
 report.textContent='WALL OK '+log.join('; ');const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360
 const ctx=canvas.getContext('2d')!,art=await yyyArt(ctx)
 for(let row=0;row<4;row++){
  render(row);tick(850)
  for(const side of [-1,1]){
   const rect=button.getBoundingClientRect()
   pointer('down',rect.x+rect.width/2,rect.y+rect.height/2)
   const x=side<0?0:innerWidth
   pointer('move',x,innerHeight-20);pointer('up',x,innerHeight-20)
   const states=[]
   for(let n=0;n<690;n++){
    tick(25)
    if(states.at(-1)!==action())states.push(action())
    if(action()==='idle')break
   }
   assert(states.join('/')==='cling/climb/hang/land/idle','drag '+row+' '+side+' '+states.join('/'))
  }
  for(const mode of ['Di chuyển','Kỹ năng','Biến hình']){
   const play=await yyyPreview(ctx,row,mode)
   for(let t=0;t<12000;t+=100)play(t)
  }
  for(const dir of [-1,1])for(const speed of [.5,1])for(let slot=0;slot<4;slot++){
   for(let t=0;t<3000;t+=100*speed){
    const a={x:320,y:315},b={x:320+dir*198,y:95}
    if(!row&&slot===2)art.swing(a,dir,146,b,t,{w:640,top:0,floor:315,s:146})
    else art.attack(row,slot,t,a,dir,146,b)
   }
  }
 }
 report.textContent='PASS '+innerWidth+' '+log.join('; ')+' 4 forms'
 }catch(e){report.textContent='FAIL '+log.join('; ')+String(e)}
}
check()

