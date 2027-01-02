import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import sharp from 'sharp'
import {fighters,skins,canDuel,petSeed,missingSkinRequirement,checkSkinPurchase} from './pixel-pets.mjs'
import {formSkill} from './frontend/fighter-kits.ts'
import {paintConan,kickPath,beltReady,conanEnd} from './frontend/conan.ts'

const pet=fighters.find(p=>p.id==='pet-conan')
const items=[pet,...skins.filter(s=>s.owner===pet.id)]
test('Conan hoạt động độc lập, mở lần lượt ván trượt và Shinichi',()=>{
 assert.deepEqual(items.map(i=>i.name),['Conan','Ván trượt điện','Shinichi Kudo'])
 assert.ok(fighters.every(other=>!canDuel(pet,other)&&!canDuel(other,pet)))
 const db=new DatabaseSync(':memory:')
 try{
  for(const file of ['shop-products','shop-settings'])db.exec(readFileSync('cloud/'+file+'.sql','utf8'))
  db.exec(petSeed)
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
  db.exec("UPDATE shop_products SET original=765 WHERE id='pet-conan'")
  db.exec(petSeed)
  assert.equal(db.prepare("SELECT original FROM shop_products WHERE id='pet-conan'").get().original,765)
 }finally{db.close()}
})
test('Ảnh Conan và hai bộ khung hình có nền trong suốt',async()=>{
 for(const name of [...items.map(p=>p.id),'conan-child','conan-teen']){
  const size=name.startsWith('conan-')?768:320
  const {width,height,hasAlpha}=await sharp('public/assets/'+name+'.webp').metadata()
  assert.deepEqual([width,height,hasAlpha],[size,size,true])
 }
})
test('Bóng từ đai lưng chạm đất, nảy tới chân và đến đúng điểm thả',()=>{
 for(const p of [{x:-150,y:10},{x:156,y:211},{x:850,y:300}]){
  assert.deepEqual(kickPath(beltReady,p),[177,228,13])
  assert.deepEqual(kickPath(440,p),[210,287,13])
  assert.deepEqual(kickPath(610,p),[250,221,13])
  assert.deepEqual(kickPath(1210,p),[p.x,p.y,13])
 }
})
test('Chín chiêu và chuyển dạng hai chiều giữ cân bằng canvas ở 1× và 0,5×',()=>{
 let depth=0
 const g=new Proxy({save(){depth++},restore(){depth--},createRadialGradient(){return {addColorStop(){}}}},{get:(o,key)=>o[key]??((...args)=>{for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n))})})
 const names=new Set()
 for(const dir of [-1,1])for(const row of [0,1,2])for(const slot of [0,1,2]){
  names.add(formSkill('Conan',row,slot).name)
  const opts={art:[{},{}],row,dir,size:104,pos:{x:320,y:265},frame:0}
  for(const speed of [1,.5])for(let time=0;time<=conanEnd(row,slot);time+=speed*1000/60){
   paintConan(g,{...opts,time,shot:{age:time,slot,target:{x:320+dir*195,y:100}}})
   if(slot!==row)paintConan(g,{...opts,time,from:slot,to:row,morph:time/conanEnd(row,slot)})
   assert.equal(depth,0)
  }
 }
 assert.equal(names.size,9)
})
