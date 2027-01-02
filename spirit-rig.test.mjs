import {test} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {fighters} from './pixel-pets.mjs'
const hooks=registerHooks({resolve(name,ctx,next){
 if(['./spirit-effects','./spirit-heads'].includes(name))return next(name+'.ts',ctx)
 return next(name,ctx)
}})
const {pose,wings,strideScale}=await import('./frontend/spirit-rig.ts')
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
