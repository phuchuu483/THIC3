import test from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {detectiveRounds,rangedSlot,clashAge} from './frontend/detective-duel.ts'
import {kidContact} from './frontend/kid.ts'
import {conanContact,paintConan} from './frontend/conan.ts'
import {fighters,canDuel} from './pixel-pets.mjs'

test('Only owned disguises rotate, starting with equipped forms',()=>{
 for(const list of [[0],[0,1],[0,1,2]])for(const wings of [[0],[0,1]]){
  for(const c of list)for(const k of wings){
   const pairs=detectiveRounds(list,wings,c,k)
   assert.deepEqual(pairs[0],[c,k])
   assert.equal(new Set(pairs.map(String)).size,list.length*wings.length)
   for(const [a,b] of pairs)assert.ok(list.includes(a)&&wings.includes(b))
  }
 }
 for(const id of ['pet-conan','pet-kid']){
  const p=fighters.find(f=>f.id===id)
  assert.deepEqual(fighters.filter(f=>canDuel(f,p)).map(f=>f.id),[id==='pet-conan'?'pet-kid':'pet-conan'])
 }
})
test('Distance changes opener and prevents immediate repeats, all five finishers meet at 1210 ms',()=>{
 for(const d of [2,5]){
  const first=rangedSlot(d,0)
  assert.equal(first,d===2?0:1)
  assert.equal(rangedSlot(d,0,first),1-first)
 }
 for(const [a,b] of detectiveRounds([0,1,2],[0,1],0,0)){
  for(const t of [kidContact(b,2),conanContact(a,2)]){
   assert.equal(clashAge(0,t,1210),0)
   assert.ok(clashAge(1209,t,1210)<t)
   assert.equal(clashAge(1210,t,1210),t)
   assert.equal(clashAge(1290,t,1210),t+80)
  }
 }
})
test('24 alpha cells, six alternating steps, board push and brake at both speeds',async()=>{
 const atlas=sharp('public/assets/conan-stride.webp')
 const {width,height,hasAlpha}=await atlas.metadata()
 assert.deepEqual([width,height,hasAlpha],[1344,768,true])
 for(let i=0;i<24;i++){
  const alpha=await atlas.clone().extract({left:i%6*224,top:Math.floor(i/6)*192,width:224,height:192}).extractChannel(3).raw().toBuffer()
  assert.ok(alpha.some(n=>n>200))
  assert.equal(alpha[0],0)
 }
 const g=new Proxy({},{get:()=>()=>{}})
 for(const row of [0,1,2])for(const dir of [-1,1])for(const rate of [1,.5]){
  const frames=new Set()
  for(let time=0;time<=3000;time+=rate*10){
   const distance=time*.0025
   const p=paintConan(g,{art:[{},{},{}],row,dir,frame:4,time,distance,remaining:7.5-distance,pos:{x:194,y:320},size:90})
   assert.deepEqual([p.x,p.y],[194,320])
   frames.add(p.frame)
  }
  const start=[0,12,6][row]
  assert.deepEqual([...frames].sort((a,b)=>a-b),Array.from({length:row===1?5:6},(_,j)=>j+start))
 }
})
