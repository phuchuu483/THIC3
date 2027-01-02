import {test} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {fighters} from './pixel-pets.mjs'
const hooks=registerHooks({resolve(name,ctx,next){
 if(['./spirit-effects','./spirit-heads'].includes(name))return next(name+'.ts',ctx)
 return next(name,ctx)
}})
const {pose,wings,strideScale,footstep}=await import('./frontend/spirit-rig.ts')
hooks.deregister()
test('Linh thú có bước chân, lấy đà, phóng, giật theo từng phát và hồi thế',()=>{
 for(const {spirit:s} of fighters.filter(p=>p.spirit)){
  assert.ok(strideScale(s)>0)
  for(let e=0;e<5;e++){
   assert.equal(wings(s,e),s==='rooster'||s==='dragon'&&[0,2].includes(e))
   for(let mode=0;mode<3;mode++){
    const frame=age=>pose(s,e,155,1,mode,age,'move')
    assert.equal(frame(360).charge,1)
    assert.ok(frame(495).hx>frame(360).hx)
    assert.deepEqual(frame(3000),frame(-1))
    if(mode===2)for(let i=0;i<10;i++)assert.ok(frame(500+i*200).kick>.9)
    for(const action of ['held','thrown','dizzy','still']){
     const state=pose(s,e,155,1,mode,500,action)
     assert.equal(state.thrust,0)
     assert.equal(state.walk,false)
    }
   }
  }
 }
})

test('Bàn chân trụ đứng yên trên mặt đất, không lật và không trượt khi đổi tốc độ',()=>{
 const tau=2*Math.PI
 for(const {spirit:s} of fighters.filter(p=>p.spirit&&p.spirit!=='snake'&&p.spirit!=='rooster')){
  for(const front of [true,false])for(const far of [true,false]){
   const stride=strideScale(s)*100
   let contact=0,highest=0
   for(let i=0;i<360;i++){
    const p=i*tau/360,dt=.001
    const a=footstep(s,p,front,far),b=footstep(s,p+dt,front,far)
    highest=Math.max(highest,a.lift)
    if(a.planted&&b.planted){
     contact++
     assert.ok(Math.abs(b.forward+dt*stride-a.forward)<1e-8,s)
     assert.equal(a.lift,0)
     assert.equal(Math.abs(a.roll),0)
    }
    assert.ok(Math.abs(a.lift-b.lift)<.08,s)
    assert.ok(Math.abs(a.forward-b.forward)<.08,s)
   }
   assert.ok(contact>120&&highest>3,s)
  }
 }
})
