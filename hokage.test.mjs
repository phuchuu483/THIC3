import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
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
  const find=db.prepare("SELECT image FROM shop_products WHERE id=? AND category='Nhân vật' AND active=1 AND archived=0 AND stock>0")
  for(const id of ['pet-minato','pet-tobirama']){
   const product=find.get(id)
   assert.ok(product,'Thiếu sản phẩm đang bán: '+id)
   assert.ok(existsSync(new URL('./public'+product.image,import.meta.url)),product.image)
   assert.ok(catalog.includes(JSON.stringify(id)),'Cần build lại giao diện cho '+id)
  }
 }finally{db.close()}
})
