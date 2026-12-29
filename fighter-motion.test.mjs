import assert from 'node:assert/strict';
import test from 'node:test';
import {MotionPath,bounce,volleyCount,volleyAngle,furyTime,finishHit,finishEnd} from './frontend/fighter-motion.ts';
import {fighters,skins} from './pixel-pets.mjs';
import {formSkill} from './frontend/fighter-kits.ts';
import {approachTime,comboEnd,exchange,meleePose,evades} from './frontend/duel-motion.ts';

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


test('Sáu đòn đổi bên, chỉ báo trúng sau lúc chạm kể cả ở tốc độ khung hình thấp',()=>{
 for(const dt of [16,33,48,70])for(const leader of [0,1]){
  const hits=new Set();
  for(let t=-approachTime;t<=comboEnd;t+=dt){
   const hit=exchange(t,leader);
   if(!hit.contact){assert.equal(hit.flash,-1);continue}
   if(hits.has(hit.index))continue;
   assert.equal(hit.attacker,(leader+hits.size)%2);
   assert.ok(hit.flash>=0&&hit.since<dt);
   hits.add(hit.index);
  }
  assert.equal(hits.size,6);
 }
});

test('Va chạm theo tầm tay, đối thủ lùi sau đòn và hai bên về đúng chỗ',()=>{
 for(const dir of [-1,1])for(const size of [78,104,164]){
  const a={x:250-dir*160,y:300,dir,sheet:'Goku',row:1};
  const d={x:250+dir*160,y:300,dir:-dir,sheet:'Vegeta',row:1};
  const pose=t=>meleePose(d,size,250,false,false,exchange(t,0));
  assert.equal(pose(-approachTime).x,d.x);
  assert.equal(pose(comboEnd).x,d.x);
  assert.equal(pose(171).frame,1);
  assert.equal(pose(172).frame,28);
  const strike=meleePose(a,size,250,true,false,exchange(172,0));
  assert.ok(Math.abs(strike.hitX-(pose(172).x-dir*size*.19))<.001);
  assert.ok((pose(254).x-pose(172).x)*dir>0);
  const ui={...a,row:3};
  assert.ok(evades(ui));
  assert.equal(meleePose(ui,size,250,false,false,exchange(172,1)).frame,35);
 }
});
