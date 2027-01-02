import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import sharp from 'sharp'
import {fighters,skins,petSeed,canDuel,checkSkinPurchase,missingSkinRequirement} from './pixel-pets.mjs'
import {formSkill} from './frontend/fighter-kits.ts'
import {paintKid,kidEnd,kidMorph} from './frontend/kid.ts'

const kid=fighters.find(p=>p.id==='pet-kid')
const [wing]=skins.filter(s=>s.owner===kid.id)
test('Kid chỉ đấu với Conan, chỉ mở tàu lượn sau khi có Kid',()=>{
 assert.deepEqual(fighters.filter(f=>canDuel(kid,f)).map(f=>f.id),['pet-conan'])
 assert.deepEqual([kid.name,wing.name,wing.row,wing.requires],['Kaito Kid','Tàu lượn trắng',1,['pet-kid']])
 assert.equal(missingSkinRequirement(wing.id,()=>false),'Kaito Kid')
 assert.throws(()=>checkSkinPurchase(wing.id,1,()=>false,()=>{throw Error('blocked')}),/blocked/)
 assert.equal(missingSkinRequirement(wing.id,id=>id===kid.id),undefined)
 const db=new DatabaseSync(':memory:')
 try{
  for(const file of ['shop-products','shop-settings'])db.exec(readFileSync('cloud/'+file+'.sql','utf8'))
  db.exec(petSeed)
  const row=db.prepare('SELECT original,image FROM shop_products WHERE id=?')
  for(const item of [kid,wing]){
   assert.equal(row.get(item.id).image,'/assets/'+item.id+'.webp')
   assert.equal(row.get(item.id).original,500)
  }
  db.exec("UPDATE shop_products SET original=612 WHERE id='skin-kid-1'")
  db.exec(petSeed)
  assert.equal(row.get(wing.id).original,612)
 }finally{db.close()}
})
test('Kid dùng atlas đã duyệt, ảnh thẻ có nền alpha',async()=>{
 assert.deepEqual(readFileSync('public/assets/kid-motion.webp'),readFileSync('LAP-Kid/kid.webp'))
 for(const id of [kid.id,wing.id]){
  const img=sharp('public/assets/'+id+'.webp')
  const {width,height,hasAlpha}=await img.metadata()
  assert.deepEqual([width,height,hasAlpha],[320,320,true])
  const {channels}=await img.stats()
  assert.equal(channels[3].min,0)
  assert.equal(channels[3].max,255)
 }
})
test('Kid chuyển dạng hai chiều, sáu chiêu có đúng điểm chạm ở 1× và 0,5×',t=>{
 globalThis.Path2D=class{constructor(s){assert.doesNotMatch(s,/NaN|Infinity/)}}
 t.after(()=>delete globalThis.Path2D)
 let depth=0,contact=false
 const g=new Proxy({save(){depth++},restore(){depth--},
  createRadialGradient(){return {addColorStop(){}}},
  ellipse(x,y,r){if(x===410&&y===95&&r===9)contact=true}
 },{get:(obj,k)=>obj[k]??((...args)=>{for(const v of args)if(typeof v==='number')assert.ok(Number.isFinite(v))})})
 const names=new Set()
 for(const row of [0,1])for(const dir of [-1,1])for(const speed of [1,.5]){
  const opts={row,dir,width:720,art:[{}],pos:{x:dir===1?210:525,y:410},size:184,frame:0}
  for(let i=0;i<3;i++){
   const hit=[[560,850,1210],[610,840,1340]][row][i]
   names.add(formSkill('Kid',row,i).name)
   for(let time=0;time<=kidEnd(row,i);time+=10*speed){
    contact=false
    const pose=paintKid(g,{...opts,time,shot:{age:time,slot:i,target:{x:410,y:95}}})
    if(time<=hit)assert.equal(contact,time===hit)
    assert.ok(Number.isFinite(pose.x+pose.y))
    assert.equal(depth,0)
   }
  }
  for(let time=0;time<=kidMorph;time+=10*speed){
   const pose=paintKid(g,{...opts,time,to:row,morph:time/kidMorph})
   assert.equal(pose.x,opts.pos.x)
   if(time===kidMorph)assert.equal(pose.y,row?294:410)
   assert.equal(depth,0)
  }
 }
 assert.equal(names.size,6)
})
