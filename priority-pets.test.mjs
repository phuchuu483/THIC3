import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {fighters} from './pixel-pets.mjs'
import {readFileSync,existsSync} from 'node:fs'
const hook=registerHooks({resolve(id,ctx,next){
 if(id.startsWith('./')&&ctx.parentURL&&existsSync(new URL(id+'.ts',ctx.parentURL)))return next(id+'.ts',ctx)
 return next(id,ctx)
}})
const {paintFighter}=await import('./frontend/fighter-art.ts')
hook.deregister()
function draw(sheet,row,age,slot,dir=1){
 const calls=[]
 const c=new Proxy({globalAlpha:1},{get(obj,k){
  if(k in obj)return obj[k]
  if(k==='createRadialGradient'||k==='createLinearGradient')return ()=>({addColorStop(){}})
  return (...args)=>calls.push([k,...args])
 }})
 const art=Array.from({length:28},(_,id)=>({id,width:640,height:1280}))
 const info=paintFighter(c,{fighter:fighters.find(f=>f.sheet===sheet),art,row,pos:{x:128,y:311},size:107,dir,quality:2,time:age,frame:0,shot:slot===undefined?undefined:{age,slot,target:{x:128+dir*320,y:221}}})
 return {calls,info}
}
test('Frieza chỉ dùng đuôi có sẵn và giữ khoảng trống cho Supernova',()=>{
 for(const row of [0,1,2])for(const dir of [-1,1]){
  const idle=draw('Frieza',row,0,undefined,dir)
  assert.ok(!idle.calls.some(c=>c[0]==='bezierCurveTo'))
  for(const age of [360,525,609,610]){
   const {calls}=draw('Frieza',row,age,2,dir)
   const y=calls.filter(c=>c[0]==='translate').at(-1)[2]
   const r=calls.filter(c=>c[0]==='scale').at(-1)[1]
   assert.ok(311+1.07*(y-r*(row===2?1.37:1.08))>5)
  }
 }
})
test('Cell dạng 2 có ba chuỗi động tác khác nhau',()=>{
 const keys=[0,1,2].map(slot=>[110,260,465,605,790].map(t=>draw('Cell',1,t,slot).info.frame).join())
 assert.equal(new Set(keys).size,3)
})
test('Kurama dùng đúng lưới 6 × 6 cho các lớp hiệu ứng',()=>{
 for(const name of ['footsteps','claws','bijudama']){
  const b=readFileSync('public/assets/kurama-'+name+'.webp')
  const bits=b.readUInt32LE(21)
  assert.equal(b.toString('ascii',12,16),'VP8L')
  assert.deepEqual([(bits&16383)+1,((bits>>>14)&16383)+1],[1536,768])
 }
 const ids=[0,1,2].map(slot=>draw('Kurama',0,slot===2?525:910,slot).calls.filter(c=>c[0]==='drawImage').map(c=>c[1].id))
 assert.ok(ids[0].includes(13)&&!ids[1].includes(13)&&ids[2].includes(14))
})
