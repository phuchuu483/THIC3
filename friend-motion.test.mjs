import test from 'node:test'
import assert from 'node:assert/strict'
import {travel} from './frontend/friend-motion.ts'

test('Chong chóng tre cất cánh và hạ cánh đúng vị trí, không vượt đích',()=>{
 for(const [a,b] of [[80,310],[310,80]]){
  assert.deepEqual(travel(a,b,0,150),{x:a,lift:0})
  assert.deepEqual(travel(a,b,1.1,150),{x:b,lift:0})
  for(let i=1;i<100;i++){
   const {x,lift}=travel(a,b,i/100,150)
   assert.ok(x>=80&&x<=310&&lift>0&&lift<=159)
  }
 }
})
