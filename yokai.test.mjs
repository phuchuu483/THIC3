import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fighters,skins,canDuel,missingSkinRequirement} from './pixel-pets.mjs'
import {yokaiSkill} from './frontend/yokaiSkills.ts'
import {registerHooks} from 'node:module'
const hooks=registerHooks({resolve(spec,ctx,next){
 return next(spec==='./yokaiSkills'?spec+'.ts':spec,ctx)
}})
const {portalBounds,castPose}=await import('./frontend/yokai.ts')
hooks.deregister()

test('Inuyasha and Sesshomaru have one gated form each and 12 different moves',()=>{
 const pair=fighters.filter(f=>f.team==='yokai')
 assert.deepEqual(pair.map(p=>p.sheet),['Inuyasha','Sesshomaru'])
 const moves=new Set()
 for(const p of pair){
  assert.deepEqual(fighters.filter(f=>canDuel(p,f)),pair.filter(q=>q!==p))
  const upgrades=skins.filter(s=>s.owner===p.id)
  assert.equal(upgrades.length,1)
  assert.equal(missingSkinRequirement(upgrades[0].id,()=>false),p.name)
  assert.equal(missingSkinRequirement(upgrades[0].id,id=>id===p.id),undefined)
  for(const row of [0,1]){
   const data=readFileSync('public/assets/duo-'+p.sheet.toLowerCase()+'-'+row+'.webp')
   assert.deepEqual([data.readUIntLE(24,3)+1,data.readUIntLE(27,3)+1],[640,1280])
   for(const slot of [0,1,2])moves.add(yokaiSkill(p.sheet,row,slot).name)
  }
 }
 assert.equal(moves.size,12)
 assert.equal(yokaiSkill('Sesshomaru',0,0).name,'Minh Đạo Tàn Nguyệt Phá')
 assert.deepEqual([0,200,450,800].map(t=>castPose(2,0,t)),[12,13,14,15])
})
test('Meido keeps the entire circle visible at every corner',()=>{
 for(const [w,h] of [[320,568],[736,320],[1366,768],[640,360]]){
  for(const x of [0,w])for(const y of [0,h]){
   const b=portalBounds(w,h,104,{x,y})
   assert.ok(b.r>=124)
   assert.ok(b.x>=b.r&&b.x+b.r<=w&&b.y>=b.r&&b.y+b.r<=h)
  }
 }
})
