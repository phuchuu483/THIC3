import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {fighters} from './pixel-pets.mjs'
import {readFileSync,existsSync} from 'node:fs'
const hook=registerHooks({resolve(id,ctx,next){
 if(id.startsWith('./')&&ctx.parentURL&&existsSync(new URL(id+'.ts',ctx.parentURL)))return next(id+'.ts',ctx)
 return next(id,ctx)
}})
const {paintFighter,stageSize,moveFor}=await import('./frontend/fighter-art.ts')
const {grapple,grappleDuration}=await import("./frontend/kaiju.ts")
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
   assert.equal(draw(sheet,row,400,2,dir).info.frame,row===2?12:2)
   assert.equal(draw(sheet,row,1000,0,dir).info.frame,(sheet==='Godzilla'?[5,9,9]:[12,8,9])[row])
   const fired=draw(sheet,row,1210,2,dir)
   const custom=sheet==='Godzilla'?row===2:row===1
   assert.equal(fired.info.frame,custom?13:3)
   const sprites=fired.calls.filter(([fn])=>fn==='drawImage')
   assert.equal(sprites.length,sheet==='Ghidorah'&&!custom?4:1)
   assert.ok(sprites.every(([,im])=>im.id===(custom?20:0)+row))
   assert.ok(fired.calls.some(([fn])=>fn==='stroke'))
  }
 }
})

test('Kaiju giảm một nửa và chừa chỗ cho đối thủ trên màn hình nhỏ',()=>{
 for(const pet of fighters.filter(f=>f.team==='kaiju')){
  assert.equal(stageSize(pet,104,1440,800,true),104*1.28*3/2*1.15)
  assert.equal(stageSize(pet,78,390,800,false),78*1.28*3/2*1.15)
  assert.ok(stageSize(pet,78,390,800,true)===390*.21*1.15)
  assert.ok(stageSize(pet,78,740,300,true)<145*1.15)
 }
 assert.equal(stageSize(fighters.find(f=>f.sheet==='Goku'),104,1440,800,true),104*1.15)
})

test('18 chiêu Kaiju có tên riêng và vẽ được ở cả hai hướng',()=>{
 const names=new Set()
 for(const pet of fighters.filter(f=>['Godzilla','Ghidorah'].includes(f.sheet)))for(const row of [0,1,2]){
  assert.ok(existsSync('public/assets/duo-'+pet.sheet.toLowerCase()+'-'+row+'-actions.webp'))
  for(const slot of [0,1,2]){
   names.add(moveFor(pet,row,slot).name)
   for(const dir of [-1,1])for(const age of [400,1000,1210,1510]){
    const {calls,info}=draw(pet.sheet,row,age,slot,dir)
    assert.ok(info.frame>=0&&info.frame<16)
    assert.ok(calls.flat().every(v=>typeof v!=='number'||Number.isFinite(v)))
    assert.equal(calls.filter(c=>c[0]==='save').length,calls.filter(c=>c[0]==='restore').length)
   }
  }
 }
 assert.equal(names.size,18)
})

test('Kaiju nhấc, quật, phóng điện và trở về tư thế nghỉ',()=>{
 for(const kind of [0,2]){
  const victim=kind===0
  assert.ok(grapple(grappleDuration*.54,kind,victim).height>.6)
  assert.equal(grapple(grappleDuration*.82,kind,victim).pose,15)
  assert.equal(grapple(grappleDuration,kind,victim).pose,0)
 }
 assert.equal(grapple(900,1,true).bolt,true)
 assert.equal(grapple(900,1,false).bolt,false)
 assert.equal(grapple(grappleDuration,1,true).bolt,false)
})

test('Kaiju đặt chân trước khi tạo sóng, hạ lưng phóng gai và giữ móc tới khi thu hết dây',()=>{
 for(const dir of [-1,1]){
  const sequence=(sheet,row,slot)=>[480,610,875,1210,1480,1830].map(t=>draw(sheet,row,t,slot,dir).info.frame)
  assert.deepEqual(sequence('Godzilla',0,1),[9,10,10,10,10,0])
  assert.deepEqual(sequence('Godzilla',1,1),[10,6,6,6,6,0])
  assert.deepEqual(sequence('Ghidorah',2,0),[10,9,9,9,9,0])
  assert.deepEqual(sequence('Ghidorah',1,0),[7,8,8,14,9,0])
  assert.deepEqual(sequence('Ghidorah',0,0),[9,11,12,13,13,0])
  for(const [sheet,row,reach] of [['Godzilla',0,47],['Godzilla',1,45],['Godzilla',2,44],['Ghidorah',0,43],['Ghidorah',1,34]]){
   const {info}=draw(sheet,row,1210,0,dir)
   assert.ok(Math.abs(info.x+dir*reach*1.07-(128+dir*320))<.001)
  }
 }
})

test('Cosmic Godzilla có bốn chiêu, đập sát đất và thu thế sau khi ra đòn',()=>{
 const godzilla=fighters.find(f=>f.sheet==='Godzilla')
 assert.deepEqual([0,1,2,3].map(i=>moveFor(godzilla,3,i).name),['Gravity Smash','Meteor Shower','Cosmic Singularity','Supernova'])
 for(const name of ['skin-godzilla-3','duo-godzilla-3','duo-godzilla-3-actions'])assert.ok(existsSync('public/assets/'+name+'.webp'))
 for(const dir of [-1,1]){
  const cast=(slot,t)=>draw('Godzilla',3,t,slot,dir)
  for(const [slot,frames] of [[7,8,9,10,0],[6,11,11,11,0],[2,3,3,3,0],[12,13,13,13,0]].entries()){
   assert.deepEqual([450,680,990,1210,1900].map(t=>cast(slot,t).info.frame),frames)
   for(let t=0;t<1990;t+=51){
    const {calls}=cast(slot,t)
    assert.ok(calls.flat().every(v=>typeof v!=='number'||Number.isFinite(v)))
    assert.equal(calls.filter(c=>c[0]==='save').length,calls.filter(c=>c[0]==='restore').length)
   }
  }
  assert.ok(cast(0,910).info.y<260)
  assert.equal(cast(0,1210).info.y,311)
  assert.equal(cast(2,1210).calls.find(c=>c[0]==='drawImage')[1].id,3)
 }
})

test('SpaceGodzilla và Destoroyah dùng đúng ba chiêu ở dạng gốc',()=>{
 for(const [sheet,moves] of [
  ['SpaceGodzilla',['Tia Corona','Địa tinh trồi dậy','Song tinh hội tụ']],
  ['Destoroyah',['Vi oxy','Trảm sừng','Bộc phá lõi ngực']]
 ]){
  const pet=fighters.find(f=>f.sheet===sheet)
  for(const file of [pet.id,'duo-'+sheet.toLowerCase()+'-0'])assert.ok(existsSync('public/assets/'+file+'.webp'))
  for(const [slot,name] of moves.entries()){
   assert.equal(moveFor(pet,0,slot).name,name)
   for(const dir of [-1,1]){
    for(const age of [0,340,609,610,980,1209,1210,1445,1989]){
     const {calls,info}=draw(sheet,0,age,slot,dir)
     if(age===609)assert.equal(info.frame,slot*3+1)
     if(age===610)assert.equal(info.frame,slot*3+2)
     if(age===1989)assert.equal(info.frame,0)
     assert.ok(calls.flat().every(v=>typeof v!=='number'||Number.isFinite(v)))
     assert.equal(calls.filter(c=>c[0]==='save').length,calls.filter(c=>c[0]==='restore').length)
    }
   }
  }
 }
})

test('Mỗi Kaiju mới chạy đủ 8 bước theo quãng đường, hai hướng cùng nhịp',async()=>{
 const {default:sharp}=await import('sharp')
 for(const sheet of ['SpaceGodzilla','Destoroyah']){
  const fighter=fighters.find(f=>f.sheet===sheet)
  const {width,height,hasAlpha}=await sharp('public/assets/duo-'+sheet.toLowerCase()+'-run.webp').metadata()
  assert.deepEqual([width,height,hasAlpha],[768,384,true])
  const art=[],calls=[]
  art[20]={}
  const c=new Proxy({},{get:(_,key)=>key==='drawImage'?(...args)=>calls.push(args):()=>{}})
  for(const dir of [-1,1])for(let step=0;step<=8;step++){
   paintFighter(c,{fighter,art,row:0,pos:{x:210,y:300},size:145,frame:4,dir,time:1000,quality:2,distance:step*.24})
   const [img,x,y]=calls.at(-1)
   assert.equal(img,art[20])
   assert.deepEqual([x,y],[step%4*192,Math.floor(step%8/4)*192])
  }
 }
})
