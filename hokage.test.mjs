import test from 'node:test'
import assert from 'node:assert/strict'
import {fighters,canDuel,petSeed,skins} from './pixel-pets.mjs'
import {gesture,charge,names} from './frontend/hokage.mjs'

test('Hokage use distinct character IDs and have no PvP or separate chakra purchase',()=>{
 const duo=fighters.filter(p=>['Minato','Tobirama'].includes(p.sheet))
 assert.equal(duo.length,2)
 assert.equal(canDuel(...duo),false)
 for(const p of duo){
  assert.equal(fighters.filter(q=>q.id===p.id).length,1)
  assert.ok(petSeed.includes('/assets/'+p.id+'.webp'))
  assert.ok(!skins.some(s=>s.owner===p.id))
 }
})
test('left button separates aiming from early drag',()=>{
 assert.equal(gesture(499,8),'tap')
 assert.equal(gesture(499,9),'drag')
 assert.equal(gesture(500,80),'hold')
 assert.equal(gesture(2000,0,true),'drag')
})
test('Hokage charge level and hold attacks',()=>{
 assert.deepEqual([0,500,1250,2000,5000].map(charge),[0,0,.5,1,1])
 assert.deepEqual(names.map(n=>n[1]),['Ōdama Rasengan','Vĩ Thú Ngọc','Thủy Long Đạn'])
})
