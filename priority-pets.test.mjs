import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {fighters} from './pixel-pets.mjs'
import {readFileSync,existsSync} from 'node:fs'
const hook=registerHooks({resolve(id,ctx,next){
 if(id.startsWith('./')&&ctx.parentURL&&existsSync(new URL(id+'.ts',ctx.parentURL)))return next(id+'.ts',ctx)
 return next(id,ctx)
}})
const {paintFighter,stageSize}=await import('./frontend/fighter-art.ts')
hook.deregister()
function draw(sheet,row,age,slot,dir=1){
 const calls=[]
 const c=new Proxy({globalAlpha:1},{get(obj,k){
  if(k in obj)return obj[k]
  if(k==='createRadialGradient'||k==='createLinearGradient')return ()=>({addColorStop(){}})
  return (...args)=>calls.push([k,...args])
 }})
 const art=Array.from({length:28},(_,id)=>({id,width:640,height:1280}))
 const info=paintFighter(c,{fighter:fighters.find(f=>f.sheet===sheet),art,row,pos:{x:128,y:311},size:107,dir,quality:2,time:age,frame:0,shot:slot===undefined?undefined:{age,slot,target:{x:128+dir*320,y:221}}})
 return {calls,info}
}
test('Frieza chỉ dùng đuôi có sẵn và giữ khoảng trống cho Supernova',()=>{
 for(const row of [0,1,2])for(const dir of [-1,1]){
  const idle=draw('Frieza',row,0,undefined,dir)
  assert.ok(!idle.calls.some(c=>c[0]==='bezierCurveTo'))
  for(const age of [360,525,609,610]){
   const {calls}=draw('Frieza',row,age,2,dir)
   const y=calls.filter(c=>c[0]==='translate').at(-1)[2]
   const r=calls.filter(c=>c[0]==='scale').at(-1)[1]
   assert.ok(311+1.07*(y-r*(row===2?1.37:1.08))>5)
  }
 }
})
test('Cell dạng 2 có ba chuỗi động tác khác nhau',()=>{
 const keys=[0,1,2].map(slot=>[110,260,465,605,790].map(t=>draw('Cell',1,t,slot).info.frame).join())
 assert.equal(new Set(keys).size,3)
})
test('Kurama dùng đúng lưới 6 × 6 cho các lớp hiệu ứng',()=>{
 for(const name of ['footsteps','claws','bijudama']){
  const b=readFileSync('public/assets/kurama-'+name+'.webp')
  const bits=b.readUInt32LE(21)
  assert.equal(b.toString('ascii',12,16),'VP8L')
  assert.deepEqual([(bits&16383)+1,((bits>>>14)&16383)+1],[1536,768])
 }
 const ids=[0,1,2].map(slot=>draw('Kurama',0,slot===2?525:910,slot).calls.filter(c=>c[0]==='drawImage').map(c=>c[1].id))
 assert.ok(ids[0].includes(13)&&!ids[1].includes(13)&&ids[2].includes(14))
})

test('Goku thường ăn theo thời gian nghỉ rồi đứng lại, không đấm hoặc mất hình',()=>{
 const art=[]
 art[-1]={width:640}
 art[19]={width:960}
 const fighter=fighters.find(f=>f.sheet==='Goku')
 for(const dir of [-1,1])for(const restAge of [0,179,180,1100,1579,1580,2200,8700]){
  const draws=[]
  const c=new Proxy({drawImage(...args){draws.push(args)}},{get:(obj,k)=>obj[k]??(()=>{})})
  const params={fighter,art,row:-1,pos:{x:90,y:200},dir,size:100,time:2350,quality:0,frame:0,rest:true,restAge}
  const meal=restAge>=180&&restAge<1580
  assert.equal(paintFighter(c,params).frame,meal?33:0)
  assert.equal(draws.length,meal?3:1)
  assert.deepEqual(draws[0].slice(0,5),[meal?art[19]:art[-1],meal?160:0,0,160,160])
  assert.equal(paintFighter(c,{...params,rest:false}).frame,0)
  assert.equal(paintFighter(c,{...params,frame:30}).frame,30)
 }
})

test('Hai lần gắp cơm có chuyển động tay, mở miệng và hạ đũa trống',async()=>{
 const {meal}=await import('./frontend/meal.ts')
 function sample(age){
  const angles=[],ellipses=[]
  const c=new Proxy({rotate:r=>angles.push(r),ellipse:(...args)=>ellipses.push(args)},
   {get:(obj,k)=>obj[k]??(()=>{})})
  meal(c,{},age)
  return {arm:angles[0],mouth:ellipses[3][3],rice:c.fillStyle==='#fffdf5'}
 }
 for(const start of [0,700]){
  const bowl=sample(start+100),mouth=sample(start+310),lower=sample(start+540)
  assert.ok(bowl.arm>mouth.arm&&lower.arm>mouth.arm)
  assert.ok(mouth.mouth>bowl.mouth&&mouth.mouth>lower.mouth)
  assert.ok(bowl.rice&&mouth.rice&&!lower.rice)
 }
})

test('Sáu dạng Kaiju dùng đúng ảnh di chuyển, tụ lực, tấn công và nhả tia hai hướng',()=>{
 for(const sheet of ['Godzilla','Ghidorah'])for(const row of [0,1,2]){
  const id=sheet.toLowerCase()
  assert.ok(existsSync('public/assets/duo-'+id+'-'+row+'.webp'))
  assert.ok(existsSync('public/assets/'+(row?'skin-'+id+'-'+row:'pet-'+id)+'.webp'))
  for(const dir of [-1,1]){
   assert.equal(draw(sheet,row,400,2,dir).info.frame,2)
   assert.equal(draw(sheet,row,1000,0,dir).info.frame,5)
   const fired=draw(sheet,row,1210,2,dir)
   assert.equal(fired.info.frame,3)
   const sprites=fired.calls.filter(([fn])=>fn==='drawImage')
   assert.equal(sprites.length,sheet==='Ghidorah'?4:1)
   assert.ok(sprites.every(([,im])=>im.id===row))
   assert.ok(fired.calls.some(([fn])=>fn==='stroke'))
  }
 }
})

test('Kaiju lớn gấp ba và chừa chỗ cho đối thủ trên màn hình nhỏ',()=>{
 for(const pet of fighters.filter(f=>f.team==='kaiju')){
  assert.equal(stageSize(pet,104,1440,800,true),104*1.28*3)
  assert.equal(stageSize(pet,78,390,800,false),78*1.28*3)
  assert.ok(stageSize(pet,78,390,800,true)<195)
  assert.ok(stageSize(pet,78,740,300,true)<290)
 }
 assert.equal(stageSize(fighters.find(f=>f.sheet==='Goku'),104,1440,800,true),104)
})
