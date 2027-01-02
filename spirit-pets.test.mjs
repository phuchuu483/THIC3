import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {existsSync} from 'node:fs'
import {fighters,skins,canDuel,checkSkinPurchase,petSeed,missingSkinRequirement} from './pixel-pets.mjs'
import {burstTimes,spiritSkills,nextEffect} from './frontend/spirit-effects.ts'

test('Every spirit form can be the first purchase; no spirit enters a duel',()=>{
 const db=new DatabaseSync(':memory:')
 db.exec('CREATE TABLE shop_products(id TEXT PRIMARY KEY,title TEXT,image TEXT,kind TEXT,category TEXT,stock INTEGER,original INTEGER,version INTEGER DEFAULT 1,description TEXT)')
 db.exec(petSeed);db.exec(petSeed)
 const pets=fighters.filter(f=>f.spirit)
 assert.equal(pets.length,13)
 for(const p of pets){
  const forms=skins.filter(s=>s.owner===p.id)
  assert.deepEqual(forms.map(s=>s.row),[1,2,3,4])
  for(const {id} of [p,...forms]){
   assert.equal(missingSkinRequirement(id,()=>false),undefined)
   checkSkinPurchase(id,1,()=>undefined,()=>assert.fail(id))
   const item=db.prepare('SELECT image FROM shop_products WHERE id=?').get(id)
   assert.equal(item.image,'/assets/'+id+'.webp')
   assert.ok(existsSync('public'+item.image))
  }
  for(const q of fighters){
   assert.equal(canDuel(p,q),false)
   assert.equal(canDuel(q,p),false)
  }
 }
 db.close()
})
test('Three automatic effects per element and ten evenly spaced launches',()=>{
 assert.equal(new Set(spiritSkills.flat()).size,15)
 for(let i=0;i<3;i++){
  const next=nextEffect(i)
  assert.ok(next!==i&&next>=0&&next<3)
 }
 assert.deepEqual(burstTimes,[0,200,400,600,800,1000,1200,1400,1600,1800])
})
