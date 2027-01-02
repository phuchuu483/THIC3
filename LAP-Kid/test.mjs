import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const src=readFileSync('kid.js','utf8')
const {width,height,hasAlpha}=await sharp('kid.webp').metadata()
assert.deepEqual([width,height,hasAlpha],[768,768,true])
for(const w of [390,960])for(const speed of [1,.5])for(const direction of [1,-1]){
 let depth=0,now=0,raf,drawn=0
 const gradient=()=>({addColorStop(){}})
 const ctx=new Proxy({save(){depth++},restore(){depth--},drawImage(){drawn++},createRadialGradient:gradient,createLinearGradient:gradient},{
  get:(o,k)=>o[k]??((...args)=>args.forEach(v=>{if(typeof v==='number')assert.ok(Number.isFinite(v))}))})
 const canvas={clientWidth:w,getContext:()=>ctx,setPointerCapture(){},getBoundingClientRect(){return {width:w,height:420,left:0,top:0}}}
 const buttons={}
 const env={window:{addEventListener(){}},document:{querySelector:()=>canvas,createElement:()=>({getContext:()=>ctx}),getElementById:id=>buttons[id]??={classList:{add(){},remove(){}}}},
  matchMedia:()=>({matches:false}),Path2D:class{},Image:class{},source:'',requestAnimationFrame:f=>raf=f,setTimeout,clearTimeout}
 const api=runInNewContext(src+`\nimg.onload();({start,hold,release,cancel,target,state:()=>({form,x,action,held,clock,dir,flash,chain}),turn:d=>{dir=d;x=d===1?W*.28:W*.72}})`,env)
 const tick=ms=>{
  const end=now+ms/speed
  while(now<end){
   const old=drawn
   now=Math.min(now+25,end);raf(now)
   assert.equal(depth,0);assert.ok(drawn>=old+2)
  }
 }
 if(speed===.5)buttons.slow.onclick()
 for(let form=0;form<2;form++){
  assert.equal(api.state().form,form)
  for(let j=0;j<3;j++){
   api.turn(direction);api.start('run');tick(1900)
   assert.ok(api.state().x>=180)
  }
  for(const move of ['jump','hit']){api.start(move);tick(1100);assert.equal(api.state().action,null)}
  api.turn(direction)
  for(const i of [0,1,2]){
   const before=api.state().flash
   api.start('cast',i)
   const end=api.state().action.end
   tick(end-50);assert.ok(api.state().flash>before);assert.equal(api.state().chain,i+1)
   tick(50)
  }
  api.start('cast',0);assert.equal(api.state().action,null);tick(350)
  for(const delay of [235,2400]){
   api.turn(direction)
   const p=api.target(),before=api.state().flash
   api.hold(1,p);tick(delay)
   assert.equal(before,api.state().flash)
   api.release(1,p);tick(1500)
   assert.ok(api.state().flash>before);tick(700)
  }
  api.start('cast',1,{x:1,y:1});tick(900);assert.equal(api.state().action.result,'Hụt')
  api.cancel();api.hold(1,api.target());tick(1100);canvas.onpointercancel();tick(1200)
  assert.equal(api.state().held,null);assert.equal(api.state().action,null)
  api.start('cast',2);tick(220);buttons.hit.onclick();tick(950)
  assert.equal(api.state().action,null)
  api.start('morph');tick(1500)
 }
 assert.equal(api.state().form,0)
 const event={isPrimary:true,button:0,pointerId:7,clientX:w*.6,clientY:88}
 canvas.onpointerdown(event);tick(2600)
 assert.equal(api.state().action,null)
 canvas.onpointerup({...event,clientX:w*.14,clientY:45})
 assert.equal(api.state().action.slot,2)
 assert.equal(api.state().action.d,-1)
 assert.ok(Math.abs(api.state().action.p.x-(w<660?610:1060)*.14)<.01)
 api.cancel()
 for(let j=0;j<2;j++){canvas.onpointerdown(event);tick(55);canvas.onpointerup(event)}
 assert.equal(api.state().action.slot,1)
 api.cancel()
 canvas.onpointerdown(event);tick(720);canvas.onlostpointercapture()
 assert.equal(api.state().held,null)
 buttons.demo.onclick();tick(21000);buttons.demo.onclick()
 console.log(w,speed,direction,'OK')
}
