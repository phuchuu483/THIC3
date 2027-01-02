import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import sharp from 'sharp'
import {fighters,skins,canDuel,petSeed,missingSkinRequirement,checkSkinPurchase} from './pixel-pets.mjs'
import {formSkill} from './frontend/fighter-kits.ts'
import {chargePower,paintConan,kickPath,beltReady,conanEnd} from './frontend/conan.ts'

const pet=fighters.find(p=>p.id==='pet-conan')
const items=[pet,...skins.filter(s=>s.owner===pet.id)]
test('Conan chỉ đấu với Kid, mở lần lượt ván trượt và Shinichi',()=>{
 assert.deepEqual(items.map(i=>i.name),['Conan','Ván trượt điện','Shinichi Kudo'])
 assert.deepEqual(fighters.filter(other=>canDuel(pet,other)).map(f=>f.id),['pet-kid'])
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
test('Conan thường, ván trượt và cú sút cong dùng bóng 100% khi tạo xong và khi bay',()=>{
 for(const [row,slot,ages] of [[0,2,[210,610,900]],[1,2,[1240,1400,1550]],[2,1,[300,600]]]){
  for(const age of ages){
   const radii=[]
   const g=new Proxy({arc(x,y,r){radii.push(r)}},{get:(o,k)=>o[k]??(()=>{})})
   paintConan(g,{art:[{},{}],row,pos:{x:154,y:300},dir:1,size:184,time:age,
    shot:{age,power:1,slot,target:{x:425,y:44}}})
   assert.ok(radii.includes(13),String([row,slot,age]))
  }
 }
})
test('Shinichi tụ từ 100% đến 300% và giữ kích thước khi thả',()=>{
 const radii=[]
 const g=new Proxy({arc(x,y,r){radii.push(r)}},{get:(o,k)=>o[k]??(()=>{})})
 for(const [ms,r] of [[0,13],[800,26],[1600,39],[5000,39]]){
  for(const age of [609,610,794,950,1210]){
   radii.length=0
   paintConan(g,{art:[{},{}],row:2,pos:{x:154,y:300},dir:1,size:184,time:ms,
    shot:{age,power:chargePower(ms),slot:2,target:{x:425,y:44}}})
   assert.ok(radii.includes(r))
  }
 }
})
test('Ván chỉ lướt sau nhả, sút xuống đất và đáp đúng cột, Shinichi sút đúng cả hai tọa độ',()=>{
 const hits=[]
 const g=new Proxy({ellipse(x,y){hits.push([x,y])}},{get:(o,k)=>o[k]??(()=>{})})
 for(const dir of [-1,1]){
  const draw=(row,age)=>paintConan(g,{art:[{},{}],row,pos:{x:154,y:300},dir,size:184,time:age,
   shot:{age,power:1,slot:2,target:{x:154+dir*125,y:180}}})
  assert.equal(draw(1,609).x,154)
  assert.equal(draw(1,970).x,154+dir*125)
  assert.equal(draw(1,1130).frame,12)
  assert.equal(draw(1,1350).frame,13)
  draw(1,1600)
  assert.deepEqual(hits.pop(),[279,300])
  assert.equal(draw(1,2199).x,154+dir*125)
  draw(2,1210)
  assert.deepEqual(hits.pop(),[279,180])
 }
})
test('APTX-4869 chỉ đổi sang thân Shinichi sau khi uống và khuỵu gối',()=>{
 const sprites=['child','teen']
 let body
 const g=new Proxy({drawImage(img){body=img},createRadialGradient(){return {addColorStop(){}}}},{get:(o,k)=>o[k]??(()=>{})})
 for(const [morph,frame,img] of [[.31,1,'child'],[.52,14,'child'],[.65,15,'child'],[.74,2,'teen'],[1,0,'teen']]){
  const pose=paintConan(g,{art:sprites,row:2,pos:{x:150,y:250},dir:1,size:125,time:0,from:1,to:2,morph})
  assert.deepEqual([body,pose.frame],[img,frame])
 }
})

test('Shinichi tăng 15% ở dáng đứng và ra chiêu, giữ chân trụ và đồng nhất các thế chiến đấu',()=>{
 const art=['child','teen','stride']
 let draw
 const g=new Proxy({drawImage(...args){draw=args}},{get:(o,k)=>o[k]??(()=>{})})
 for(const dir of [-1,1]){
  const opts={art,row:2,dir,size:184,pos:{x:154,y:300},frame:0,time:0}
  for(const pose of [{},{time:2600},...[0,1,2].map(slot=>({shot:{slot,age:100,target:{x:340,y:100}}}))]){
   paintConan(g,{...opts,...pose})
   const [image,,,,,x,y,w,h]=draw
   assert.equal(image,'teen')
   assert.ok(Math.abs(h-253)<1e-6)
   assert.equal(x+w/2,154)
   assert.ok(Math.abs(y+188*h/192-300)<1e-6)
  }
  for(const frame of [9,13,14,28,30,31]){
   paintConan(g,{...opts,frame,melee:frame!==9})
   assert.equal(draw[0],'teen')
   assert.ok(Math.abs(draw[8]-253)<1e-6)
  }
  paintConan(g,{...opts,row:0})
  assert.equal(draw[8],184)
 }
})

test('Shinichi chạy liên tục bằng bộ hình gốc ở cả hai hướng, không đổi sang đầu chibi',()=>{
 for(const dir of [-1,1])for(const size of [85,165]){
  let depth=0,heads=0
  const poses=new Set()
  const g=new Proxy({
   save(){depth++},restore(){depth--},
   drawImage(img,x,y){
    assert.equal(img,'teen')
    if(x===192+77&&y===384+10)heads++
   },
   rotate(angle){assert.ok(Number.isFinite(angle));poses.add(angle)}
  },{get:(o,k)=>o[k]??(()=>{})})
  for(let i=0;i<=120;i++){
   paintConan(g,{art:['child','teen','stride'],row:2,frame:4,dir,size,time:i*10,distance:i/40,remaining:(120-i)/40,pos:{x:200,y:300}})
   assert.equal(depth,0)
  }
  assert.equal(heads,121)
  assert.ok(poses.size>120)
 }
})
