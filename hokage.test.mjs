import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {fighters,canDuel,petSeed,skins,checkSkinPurchase} from './pixel-pets.mjs'
import {ninjaSkill} from './frontend/ninjaSkills.ts'
import {MotionPath,volleySize} from './frontend/fighter-motion.ts'

test('Hai Hokage có ID riêng và không đấu với nhau',()=>{
 const duo=fighters.filter(p=>['Minato','Tobirama'].includes(p.sheet))
 assert.equal(duo.length,2)
 assert.equal(canDuel(...duo),false)
 for(const p of duo){
  assert.equal(fighters.filter(q=>q.id===p.id).length,1)
  assert.ok(petSeed.includes('/assets/'+p.id+'.webp'))
  assert.equal(skins.filter(s=>s.owner===p.id).length,p.sheet==='Minato'?1:0)
 }
})
test('Minato KCM is sold separately and requires the base character',()=>{
 const id='skin-minato-1'
 const skin=skins.find(s=>s.id===id)
 assert.deepEqual(skin.requires,['pet-minato'])
 assert.equal(skin.row,1)
 assert.ok(existsSync('public/assets/'+id+'.webp'))
 const fail=(status,message)=>{assert.equal(status,409);throw Error(message)}
 assert.throws(()=>checkSkinPurchase(id,7,()=>false,fail),/Namikaze Minato/)
 checkSkinPurchase(id,7,(_,user,key)=>user===7&&key==='shop:pet-minato',fail)
})
test('Hokage use the same ninja stage, three slots and spin gesture as Naruto',()=>{
 const cases=[
  ['Minato',0,'minato',['Rasengan','Phi Lôi Thần Nhị Đoạn','Ōdama Rasengan']],
  ['Minato',1,'minato-kcm',['Rasengan Kurama','Phi Lôi Thần Kurama','Vĩ Thú Ngọc']],
  ['Tobirama',0,'tobirama',['Thủy Đoạn Ba','Phi Lôi Thần Trảm','Thủy Long Đạn']]
 ]
 for(const [sheet,row,file,expected] of cases){
  const pet=fighters.find(f=>f.sheet===sheet)
  assert.equal(pet.team,'ninja')
  assert.deepEqual(fighters.filter(other=>canDuel(pet,other)).map(q=>q.sheet).sort(),sheet==='Minato'?['Madara','Obito']:['Madara'])
  assert.deepEqual([0,1,2].map(slot=>ninjaSkill(sheet,row,slot).name),expected)
  assert.equal(volleySize(sheet,row),volleySize('Naruto',0))
  assert.ok(existsSync(new URL('./public/assets/shinobi-'+file+'.webp',import.meta.url)))
 }
 const path=new MotionPath()
 for(let i=0;i<=24;i++)path.add(80*Math.cos(i*Math.PI/12),80*Math.sin(i*Math.PI/12),i*30)
 assert.ok(path.spun)
 assert.equal(path.velocity(720),undefined)
})

test('Cửa hàng và bản giao diện đang phục vụ cùng có Minato và Tobirama',()=>{
 const read=path=>readFileSync(new URL(path,import.meta.url),'utf8')
 // Follow the actual entry. Stale chunks can remain in public after a release.
 const chunk=read('./public/app.js').match(/chunks\/learning-[\w-]+\.js/)?.[0]
 assert.ok(chunk,'Không tìm thấy danh mục trong bản phát hành')
 const catalog=read('./public/'+chunk)
 const db=new DatabaseSync(':memory:')
 try{
  db.exec(read('./cloud/shop-products.sql'))
  db.exec(read('./cloud/shop-settings.sql'))
  db.exec(petSeed)
  db.exec(petSeed)
  assert.equal(db.prepare("SELECT original FROM shop_products WHERE id='skin-minato-1' AND category='Skin nhân vật' AND active=1").get().original,500)
  const find=db.prepare("SELECT image FROM shop_products WHERE id=? AND category='Nhân vật' AND active=1 AND archived=0 AND stock>0")
  for(const id of ['pet-minato','pet-tobirama']){
   const product=find.get(id)
   assert.ok(product,'Thiếu sản phẩm đang bán: '+id)
   assert.ok(existsSync(new URL('./public'+product.image,import.meta.url)),product.image)
   assert.ok(catalog.includes(JSON.stringify(id)),'Cần build lại giao diện cho '+id)
  }
 }finally{db.close()}
})

test('Thủy Long Đạn có ảnh riêng và đầu rồng chạm đúng điểm ngắm',async t=>{
 const {registerHooks}=await import('node:module')
 const hook=registerHooks({resolve(id,ctx,next){return next(id==='./ninjaSkills'?id+'.ts':id,ctx)}})
 t.after(()=>hook.deregister())
 const {waterDragon}=await import('./frontend/water-dragon.ts')
 const {contact,release,end}=await import('./frontend/ninjaSkills.ts')
 assert.ok(existsSync(new URL('./public/assets/shinobi-water-dragon.webp',import.meta.url)))
 for(const [x,y] of [[50,-62],[590,-180],[130,-420]]){
  let anchor,depth=0,draws=0
  const ctx=new Proxy({globalAlpha:1,save(){depth++},restore(){depth--},
   translate(a,b){anchor=[a,b]},drawImage(){draws++}},{
   get(obj,key){return obj[key]??(()=>{})}
  })
  for(const age of [0,release-1,release,contact,end]){
   draws=0
   waterDragon(ctx,{},age,age,x,y)
   assert.equal(depth,0)
   assert.equal(draws,age===0||age===end?0:1)
   if(age===contact)assert.deepEqual(anchor,[x,y])
  }
 }
})

test('Phi tiêu chạm dấu trước dịch chuyển, cú đánh rơi đúng cột và trở về',async()=>{
 const {markedStrike,markTime,blinkTime,dropTime,impactTime,returnTime}=await import('./frontend/marked-strike.ts')
 assert.ok(existsSync(new URL('./public/assets/shinobi-minato-dive.webp',import.meta.url)))
 for(const [dx,dy,floor] of [[0,-50,0],[340,-200,0],[70,-380,90],[600,0,0]]){
  const state=ms=>markedStrike(ms,dx,dy,-400,floor)
  const mark=state(markTime)
  assert.equal(mark.bladeX,dx)
  assert.ok(Math.abs(mark.bladeY-dy)<.001)
  assert.equal(mark.airborne,false)
  assert.equal(state(blinkTime).airborne,true)
  assert.ok(state(blinkTime).orbY-40>=-400)
  assert.equal(state(dropTime).fall,0)
  assert.equal(state(blinkTime).frame,0)
  assert.equal(state(impactTime-1).frame,1)
  assert.equal(state(impactTime).frame,2)
  let prev=state(dropTime)
  for(let t=dropTime+10;t<=impactTime;t+=10){
   const next=state(t)
   assert.equal(next.centerX,dx)
   assert.equal(next.orbX,dx)
   assert.ok(next.foot>prev.foot&&next.orbY>prev.orbY)
   prev=next
  }
  assert.equal(state(impactTime).foot,floor)
  assert.equal(state(impactTime).orbY,floor-12)
  assert.equal(state(returnTime).airborne,false)
 }
})

test('Obito chỉ đấu với Minato, hai skin mua tuần tự và có chín chiêu',()=>{
 const obito=fighters.find(p=>p.id==='pet-obito')
 assert.deepEqual(fighters.filter(q=>canDuel(obito,q)).map(q=>q.sheet),['Minato'])
 for(const q of fighters)assert.equal(canDuel(q,obito),canDuel(obito,q))
 const forms=skins.filter(s=>s.owner===obito.id)
 assert.deepEqual(forms.map(s=>s.requires),[['pet-obito'],['pet-obito','skin-obito-1']])
 const owned=new Set(),fail=()=>{throw Error('locked')}
 for(const s of forms){
  const buy=()=>checkSkinPurchase(s.id,1,(_,user,key)=>owned.has(key),fail)
  assert.throws(buy,/locked/)
  owned.add('shop:'+s.requires.at(-1))
  buy()
 }
 const moves=new Set()
 for(const row of [0,1,2]){
  assert.ok(existsSync('public/assets/shinobi-obito-'+row+'.webp'))
  const id=row?'skin-obito-'+row:obito.id
  assert.ok(existsSync('public/assets/'+id+'.webp'))
  assert.ok(petSeed.includes('/assets/'+id+'.webp'))
  for(const slot of [0,1,2])moves.add(ninjaSkill('Obito',row,slot).name)
 }
 assert.equal(moves.size,9)
})

test('Madara đấu với đúng năm đối thủ theo cả hai thứ tự chọn',()=>{
 const madara=fighters.find(p=>p.sheet==='Madara')
 const rivals=['Hashirama','Minato','Naruto','Sasuke','Tobirama']
 for(const reverse of [false,true]){
  const matches=fighters.filter(p=>reverse?canDuel(p,madara):canDuel(madara,p))
  assert.deepEqual(matches.map(p=>p.sheet).sort(),rivals)
 }
})
