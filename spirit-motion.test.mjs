import test from 'node:test'
import assert from 'node:assert/strict'
import {awakening,travelFrame} from './frontend/spirit-motion.ts'

test('Kurama biến hình đủ sáu khung, trở về dạng gốc theo thứ tự ngược',()=>{
 const steps=Array.from({length:6},(_,i)=>(i+.5)/6)
 assert.deepEqual(steps.map(p=>awakening(p)),[0,1,2,3,4,5])
 assert.deepEqual(steps.map(p=>awakening(p,true)),[5,4,3,2,1,0])
 assert.equal(awakening(1),5)
})

test('Asura chạy theo quãng đường, Indra cất cánh và hạ xuống đối xứng',()=>{
 for(let i=0;i<12;i++){
  const d=.23*(i+.5)
  assert.deepEqual(travelFrame(true,d,3),{index:6+i%6,lift:0})
  assert.equal(travelFrame(false,d,3).lift,travelFrame(false,3,d).lift)
 }
 const frames=Array.from({length:200},(_,i)=>travelFrame(false,i/40,5-i/40))
 assert.equal(new Set(frames.map(f=>f.index)).size,12)
 assert.equal(travelFrame(false,4,0).lift,0)
})

test('Susanoo dùng đúng tư thế, tránh khung choáng và thu vũ khí khi chiêu đã bay',async()=>{
 const {susanooPose}=await import('./frontend/spirit-motion.ts')
 for(const indra of [false,true]){
  const poses=age=>[0,1,2].map(slot=>susanooPose(indra,slot,age))
  assert.deepEqual(poses(-100),indra?[2,2,16]:[7,5,9])
  assert.deepEqual(poses(40),indra?[13,2,18]:[8,4,0])
  assert.deepEqual(poses(400),[0,0,0])
  for(let ms=-610;ms<1380;ms+=16)assert.ok(!poses(ms).includes(6))
 }
})
