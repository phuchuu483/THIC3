import test from 'node:test'
import assert from 'node:assert/strict'
import {moveRate,changeMs,changeTime,castMs,castTime,chargeMs,previewCast} from './frontend/shadow-timing.ts'
import {orderedPetProducts} from './pixel-pets.mjs'

test('Batman chạy cùng nhịp các pet thường, lên và xuống xe trong 1,5 giây',()=>{
 assert.deepEqual(moveRate,[.0023,.0049])
 assert.equal(changeMs,1500)
 assert.deepEqual([0,750,1500,1600].map(changeTime),[0,1.5,3,3])
})

for(const [row,name] of ['Batman','Batmobile'].entries()){
 test(name+' khớp năm hoạt ảnh với thời gian ra chiêu và bản xem trước',()=>{
  const ends=row?[2.3,2.9,3.3,2.6,3.6]:[2.4,2.4,2.4,3,4]
  let start=0
  for(const [slot,end] of ends.entries()){
   const ms=castMs[row][slot]
   assert.ok(ms>0&&ms<=(slot===4?2600:1990))
   assert.deepEqual(previewCast(row,start+ms/2),{slot,time:end/2,idle:false})
   assert.deepEqual(previewCast(row,start+ms),{slot,time:end,idle:true})
   assert.equal(castTime(row,slot,ms+1),end)
   start+=ms+280
  }
  assert.deepEqual(previewCast(row,start),previewCast(row,0))
  assert.equal(chargeMs(row,100),100)
  assert.ok(Math.abs(castTime(row,2,chargeMs(row,10000))-(row?1.66:.38))<1e-6)
 })
}

test('Chuyển tên mặc định cũ, giữ mã và tên riêng',()=>{
 const custom={id:'pet-zzz',title:'Hiệp sĩ'}
 assert.deepEqual(orderedPetProducts([custom]),[custom])
 assert.deepEqual(orderedPetProducts([{id:'skin-zzz-1',title:'zzz · Shadow Car',description:'Bậc 1 · Mở sau zzz.'}]),
  [{id:'skin-zzz-1',title:'Batman · Batmobile',description:'Bậc 1 · Mở sau Batman.'}])
})
