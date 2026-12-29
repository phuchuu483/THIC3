import assert from 'node:assert/strict';
import test from 'node:test';
import {MotionPath,bounce,volleyCount,volleyAngle,furyTime,finishHit,finishEnd} from './frontend/fighter-motion.ts';
import {fighters,skins} from './pixel-pets.mjs';
import {formSkill} from './frontend/fighter-kits.ts';

test('Vòng kéo hai chiều ưu tiên cơn giận, không nhận nhầm lắc ngang',()=>{
 for(const direction of [-1,1]){
  const path=new MotionPath();
  for(let j=0;j<=40;j++)path.add(200+80*Math.cos(j*Math.PI/20),200+direction*75*Math.sin(j*Math.PI/20),j*20);
  assert.equal(path.spun,true);
  assert.equal(path.velocity(801),undefined);
 }
 const path=new MotionPath();
 for(let j=0;j<50;j++)path.add(j%2?10:180,50,j*16);
 assert.equal(path.spun,false);
 assert.ok(path.velocity(786));
 assert.equal(path.velocity(1000),undefined);
});

test('Đủ mười phát khác hướng kể cả khi tốc độ khung hình thấp',()=>{
 for(const dt of [16,33,48,70]){
  const counts=new Set();
  for(let t=0;t<=furyTime;t+=dt)counts.add(volleyCount(t));
  assert.deepEqual([...counts],Array.from({length:11},(_,i)=>i));
 }
 assert.equal(new Set(Array.from({length:10},(_,i)=>volleyAngle(i))).size,10);
 assert.ok(finishHit<finishEnd);
});

test('Ném sang trái hoặc phải đều nảy, mất tốc độ và dừng trong khung',()=>{
 for(const dir of [1,-1])for(const dt of [16,33,70]){
  const pos={x:235,y:290},flight={v:{x:dir*3.3,y:-1.2},time:0,bounces:0};
  while(!bounce(pos,flight,dt,470,95,730,45)){
   assert.ok(pos.x>=45&&pos.x<=425&&pos.y>=95&&pos.y<=730);
   assert.ok(flight.time<3700)
  }
  assert.ok(flight.bounces>=2);
  assert.ok(Math.abs(flight.v.x)<.5);
 }
});

test('Mỗi dạng có ba chiêu, đúng thứ tự bậc cũ trong kho',()=>{
 for(const fighter of fighters.filter(p=>['Goku','Vegeta','Vegeto','Rose','Cell','Susanoo','Kurama'].includes(p.sheet))){
  const first=['Vegeta','Goku'].includes(fighter.sheet)?-1:0;
  const rows=[first,...skins.filter(s=>s.owner===fighter.id).map(s=>s.row)];
  const names=rows.flatMap(r=>[0,1,2].map(i=>formSkill(fighter.sheet,r,i).name));
  assert.equal(new Set(names).size,rows.length*3);
 }
});

test('Asura và Indra cần đúng nhân vật gốc, có 20 hướng bắn riêng',async()=>{
 const {missingSkinRequirement,petSeed}=await import('./pixel-pets.mjs');
 const {volleySize}=await import('./frontend/fighter-motion.ts');
 for(const sheet of ['Kurama','Susanoo']){
  const owner='pet-'+sheet.toLowerCase();
  const skin=skins.find(s=>s.owner===owner);
  assert.equal(missingSkinRequirement(skin.id,()=>false),sheet);
  assert.equal(missingSkinRequirement(skin.id,id=>id===owner),undefined);
  assert.ok(petSeed.includes('/assets/'+skin.id+'.webp'));
  const count=volleySize(sheet,skin.row);
  assert.equal(count,20);
  assert.equal(volleySize(sheet,0),10);
  assert.equal(volleyCount(3000,count),20);
  assert.equal(new Set(Array.from({length:count},(_,i)=>volleyAngle(i,count)%(2*Math.PI))).size,20);
 }
});
