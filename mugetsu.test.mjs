import test from 'node:test'
import assert from 'node:assert/strict'
import {blackMoon,gatherMoon,moonPath} from './frontend/mugetsu.ts'

test('Hắc nguyệt giữ gốc đuôi ở tay và chạm đúng điểm thả theo cả hai hướng',()=>{
 for(const size of [78,119.6,170])for(const [x,y] of [[389,10],[10,840],[245,730],[250,782],[249,781],[250,24],[1280,690]]){
  const dir=x>=250?1:-1,scale=size/100
  const dx=(x-250)*dir/scale,dy=(y-782)/scale
  let previous=0
  for(let i=0;i<=60;i++){
   const p=moonPath(dx,dy,i/60)
   assert.ok(p.length>=previous)
   previous=p.length
   assert.ok(Math.abs(p.x-p.length*Math.cos(p.angle)-16)<1e-8)
   assert.ok(Math.abs(p.y-p.length*Math.sin(p.angle)+42)<1e-8)
   if(i===60){
    assert.ok(Math.abs(250+dir*scale*p.x-x)<1e-8)
    assert.ok(Math.abs(782+scale*p.y-y)<1e-8)
   }
  }
 }
})

test('Hắc nguyệt cân bằng canvas kể cả cự ly bằng 0 và khi hai chiêu va chạm',()=>{
 let depth=0
 const ctx=new Proxy({save(){depth++},restore(){depth--},globalAlpha:1},{
  get:(obj,k)=>obj[k]??((...args)=>{
   for(const v of args)if(typeof v==='number')assert.ok(Number.isFinite(v))
   return {addColorStop(){}}
  })})
 for(const q of [0,1,2])for(const clash of [false,true]){
  for(let t=0;t<2000;t+=35){
   if(t<610)gatherMoon(ctx,t/610,t,q)
   else for(const [x,y] of [[16,-42],[1,-10],[900,-350]]){
    blackMoon(ctx,x,y,Math.min(1,(t-610)/600),Math.max(0,(t-1210)/780),t,q,clash)
   }
   assert.equal(depth,0)
  }
 }
})
