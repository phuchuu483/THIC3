import test from 'node:test'
import assert from 'node:assert/strict'
import {stride,transformation,castPose,flightPhase} from './frontend/founder-motion.ts'
import {release,contact,end} from './frontend/ninjaSkills.ts'
test('Bước chạy theo quãng đường, tiếp đất sau mỗi chu kỳ',()=>{
 assert.deepEqual([0,.22,.44,.66,.88].map(x=>stride(x).pose),[0,1,2,3,0])
 for(const d of [0,.22,.44,.66,.88])assert.ok(stride(d).lift<1e-6)
})
test('Biến hình hai chiều liên tục qua mốc đổi skin',()=>{
 for(const reverse of [false,true]){
  const at=t=>transformation(t,reverse)
  assert.equal(at(0).mix,Number(reverse))
  assert.equal(at(1).mix,Number(!reverse))
  assert.ok(Math.abs(at(.49).mix-at(.51).mix)<.13)
  assert.equal(at(.5).glow,1)
 }
})
test('Kết ấn, giữ, phóng, thu tay và đồng bộ thời điểm trúng đích',()=>{
 assert.deepEqual([0,release*.4,release-1,release,contact,contact+100,contact+240,end].map(t=>castPose(t,release,contact)),[4,5,6,7,7,6,4,-1])
 for(const count of [1,3,9])for(let i=0;i<count;i++){
  assert.equal(flightPhase(0,i,count),0)
  assert.ok(flightPhase(.99,i,count)<1)
  assert.equal(flightPhase(1,i,count),1)
 }
})
