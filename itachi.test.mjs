import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import sharp from 'sharp'
import {fighters,skins,canDuel,petSeed,missingSkinRequirement,checkSkinPurchase} from './pixel-pets.mjs'
import {ninjaSkill} from './frontend/ninjaSkills.ts'
import {itachi,itachiTiming} from './frontend/itachi.ts'

const pet=fighters.find(p=>p.id==='pet-itachi')
const items=[pet,...skins.filter(s=>s.owner===pet.id)]
test('Itachi chỉ giao đấu với Naruto và Sasuke ở cả hai thứ tự',()=>{
 assert.deepEqual(fighters.filter(p=>canDuel(pet,p)).map(p=>p.sheet).sort(),['Naruto','Sasuke'])
 for(const other of fighters)assert.equal(canDuel(other,pet),canDuel(pet,other))
})
test('Danh mục Itachi mở tuần tự và giữ giá tùy chỉnh khi chạy lại',()=>{
 const db=new DatabaseSync(':memory:')
 try{
  for(const file of ['shop-products','shop-settings'])db.exec(readFileSync('cloud/'+file+'.sql','utf8'))
  db.exec(petSeed)
  assert.deepEqual(items.map(p=>p.id),['pet-itachi','skin-itachi-1','skin-itachi-2'])
  const owned=new Set()
  for(const item of items){
   const row=db.prepare('SELECT image,original FROM shop_products WHERE id=?').get(item.id)
   assert.equal(row.image,'/assets/'+item.id+'.webp')
   assert.equal(row.original,500)
   assert.equal(missingSkinRequirement(item.id,id=>owned.has(id)),undefined)
   owned.add(item.id)
  }
  for(const missing of items.slice(0,2)){
   const get=(_sql,_user,entry)=>entry!=='shop:'+missing.id
   assert.throws(()=>checkSkinPurchase(items[2].id,1,get,()=>{throw Error('blocked')}),/blocked/)
  }
  db.exec("UPDATE shop_products SET original=765 WHERE id='pet-itachi'")
  db.exec(petSeed)
  assert.equal(db.prepare("SELECT original FROM shop_products WHERE id='pet-itachi'").get().original,765)
 }finally{db.close()}
})
test('Ảnh Itachi và các lớp chuyển động có nền trong suốt',async()=>{
 for(const [name,w,h] of [...items.map(p=>[p.id,320,320]),['shinobi-itachi-base',960,960],['shinobi-itachi-run',960,640],['shinobi-itachi-forms',1152,768]]){
  const {width,height,hasAlpha}=await sharp('public/assets/'+name+'.webp').metadata()
  assert.deepEqual([width,height,hasAlpha],[w,h,true])
 }
})
test('Chín chiêu Itachi giữ tâm chân và cân bằng trạng thái canvas',()=>{
 let depth=0
 const c=new Proxy({save(){depth++},restore(){depth--},createLinearGradient(){return {addColorStop(){}}}},{get:(o,key)=>o[key]??((...args)=>{for(const arg of args)if(typeof arg==='number')assert.ok(Number.isFinite(arg))})})
 const names=new Set()
 for(let row=0;row<3;row++)for(let slot=0;slot<3;slot++){
  names.add(ninjaSkill('Itachi',row,slot).name)
  const [launch,contact,end]=itachiTiming(row,slot)
  assert.ok(launch<contact&&contact<end)
  if(slot===2)assert.deepEqual([launch,contact],[610,1210])
  for(const dir of [-1,1])for(const age of [-300,0,launch-1,launch,contact-1,contact,end-1,end]){
   const p=itachi(c,[{},{},{}],row,{x:250,y:260},dir,104,300,0,{age,slot,target:{x:250+dir*190,y:189},landed:age>=contact})
   assert.deepEqual([depth,p.x,p.y],[0,250,260])
  }
 }
 assert.equal(names.size,9)
})
