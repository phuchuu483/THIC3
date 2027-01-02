import test from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {fighters,skins,missingSkinRequirement,canDuel} from './pixel-pets.mjs'
import {bankaiPhase,byakuyaMorph,paintByakuya} from './frontend/byakuya.ts'
import {formSkill,skillCount} from './frontend/fighter-kits.ts'

const fighter=fighters.find(p=>p.sheet==='Byakuya')
const path=skins.filter(s=>s.owner===fighter.id)
test('Byakuya mở lần lượt ba dạng, dùng bốn ảnh thẻ và một atlas trong suốt',async()=>{
 assert.deepEqual(path.map(s=>s.name),['Shikai','Bankai','Shūkei Hakuteiken'])
 const owned=new Set()
 for(const item of [fighter,...path]){
  const {width,height,hasAlpha}=await sharp('public/assets/'+item.id+'.webp').metadata()
  assert.deepEqual([width,height,hasAlpha],[320,320,true])
  if(item.owner){
   assert.ok(missingSkinRequirement(item.id,()=>false))
   assert.equal(missingSkinRequirement(item.id,id=>owned.has(id)),undefined)
  }
  owned.add(item.id)
 }
 const atlas=sharp('public/assets/byakuya-motion.webp')
 const {width,height,hasAlpha}=await atlas.metadata()
 assert.deepEqual([width,height,hasAlpha],[1024,1024,true])
 for(let i=0;i<16;i++){
  const alpha=await atlas.clone().extract({left:i%4*256,top:(i>>2)*256,width:256,height:256}).extractChannel(3).raw().toBuffer()
  assert.ok(alpha.includes(0)&&alpha.includes(255))
 }
})
test('Bankai chỉ trồi kiếm sau khi đã buông và chìm kiếm, rồi phân tán thành hoa',()=>{
 assert.equal(byakuyaMorph(1,2),2350)
 assert.equal(bankaiPhase(.22).gather,1)
 assert.equal(bankaiPhase(.24).open,false)
 assert.equal(bankaiPhase(.25).open,true)
 let last=bankaiPhase(0)
 for(let i=1;i<=100;i++){
  const p=bankaiPhase(i/100)
  for(const key of ['gather','drop','rise','scatter'])assert.ok(p[key]>=last[key])
  if(p.drop>0)assert.ok(p.open)
  if(p.rise>0)assert.equal(p.drop,1)
  if(p.scatter>0)assert.equal(p.rise,1)
  last=p
 }
 assert.equal(last.scatter,1)
})
test('Byakuya có 12 chiêu, 16 tư thế và giữ cân bằng canvas ở cả hai hướng',()=>{
 const names=new Set(),frames=new Set()
 let balance=0
 const c=new Proxy({save(){balance++},restore(){balance--},drawImage(_,x,y){frames.add(y/64+x/256)}},{
  get:(o,k)=>o[k]??((...args)=>{
   for(const v of args)if(typeof v==='number')assert.ok(Number.isFinite(v))
   return {addColorStop(){}}
  })})
 for(const dir of [-1,1])for(let row=0;row<4;row++){
  const opts={fighter,art:[{}],pos:{x:230,y:300},size:150,dir,row,time:500,quality:2,frame:0}
  assert.equal(skillCount('Byakuya',row),3)
  for(let i=0;i<=100;i++)paintByakuya(c,{...opts,morph:i/100,from:(row+3)%4,to:row})
  for(const frame of [0,4,5,6,7,9,30,31])paintByakuya(c,{...opts,frame,distance:frame>=4&&frame<=7?(frame-4)*.24:undefined})
  for(let slot=0;slot<3;slot++){
   names.add(formSkill('Byakuya',row,slot).name)
   for(let age=0;age<1990;age+=25){
    const r=paintByakuya(c,{...opts,shot:{age,slot,target:{x:230+dir*185,y:120}}})
    assert.ok(Number.isFinite(r.x+r.y))
    assert.equal(balance,0)
   }
  }
 }
 assert.equal(names.size,12)
 assert.equal(frames.size,16)
})

test('Byakuya và Ichigo chỉ đấu với nhau, không phụ thuộc thứ tự chọn',()=>{
 const ichigo=fighters.find(p=>p.sheet==='Ichigo')
 assert.ok(ichigo)
 for(const other of fighters){
  assert.equal(canDuel(fighter,other),other===ichigo)
  assert.equal(canDuel(other,fighter),other===ichigo)
  assert.equal(canDuel(ichigo,other),other===fighter)
  assert.equal(canDuel(other,ichigo),other===fighter)
 }
})
