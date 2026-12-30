import test from 'node:test';
import assert from 'node:assert/strict';
import {canDuel, fighters, skins, petSeed} from './pixel-pets.mjs';

for(const [id,count,partners] of [
 ['pet-majin-buu',6,['Vegeto','Goku','Vegeta']],
 ['pet-broly',4,['Gogeta','Goku','Vegeta']]
]){
 test(id+' uses a single inventory ID and matches only its three rivals in either order',()=>{
  const p=fighters.find(item=>item.id===id);
  const forms=skins.filter(s=>s.owner===id);
  assert.equal(forms.length+1,count);
  for(const entry of [p,...forms])assert.ok(petSeed.includes("'"+entry.id+"'"));
  const candidates=fighters;
  for(const reverse of [true,false]){
   const matches=candidates.filter(q=>reverse?canDuel(q,p):canDuel(p,q));
   assert.deepEqual(matches.map(q=>q.sheet).sort(),partners.toSorted());
  }
 });
}

import {formSkill,skillCount} from './frontend/fighter-kits.ts';
import {existsSync} from 'node:fs';
test('Mỗi dạng Buu và Broly có hình, hoạt ảnh và các chiêu riêng',()=>{
 const moves=new Set();
 for(const f of fighters.filter(p=>['Buu','Broly'].includes(p.sheet))){
  for(const {id,row} of [{id:f.id,row:0},...skins.filter(s=>s.owner===f.id)]){
   for(const asset of [id,'duo-'+f.sheet.toLowerCase()+'-'+row,'combat-'+f.sheet.toLowerCase()+'-'+row]){
    assert.ok(existsSync(new URL('./public/assets/'+asset+'.webp',import.meta.url)),asset);
   }
   for(let slot=0;slot<skillCount(f.sheet,row);slot++)moves.add(formSkill(f.sheet,row,slot).name);
  }
 }
 assert.equal(moves.size,31);
});

test('Tư thế và hiệu ứng của 31 chiêu Buu, Broly không trùng nhau',async()=>{
 const {registerHooks}=await import('node:module');
 const hook=registerHooks({resolve(id,context,next){
  return next(id==='./ninjaSkills'?id+'.ts':id,context);
 }});
 try{
  const {combat,combatMove}=await import('./frontend/majin-combat.ts');
  const traces=new Set();
  for(const [sheet,count] of [['Buu',6],['Broly',4]]){
   for(let row=0;row<count;row++)for(let slot=0;slot<skillCount(sheet,row);slot++){
    const skill=formSkill(sheet,row,slot);
    assert.ok(combatMove(skill.name),skill.name);
    const trace=[];
    const ctx=new Proxy({globalAlpha:1},{get(obj,k){
     if(k in obj)return obj[k];
     if(k==='createRadialGradient')return ()=>({addColorStop(){}});
     return (...args)=>trace.push([k,...args]);
    }});
    for(const age of [500,865,1160,1360]){
     combat(ctx,{height:256},{height:256},skill,age,300,-48,age,false);
    }
    const key=JSON.stringify(trace);
    assert.ok(!traces.has(key),skill.name);
    traces.add(key);
   }
  }
  assert.equal(traces.size,31);
 }finally{hook.deregister()}
});

test('Kid Buu thêm Kamehameha và giữ thứ tự ba chiêu cũ',()=>{
 assert.deepEqual([0,1,2,3].map(slot=>formSkill('Buu',5,slot).name),
  ['Vanishing Ball','Đột kích điên cuồng','Planet Burst','Kamehameha']);
 assert.equal(skillCount('Buu',4),3);
});

test('Hai bạn có đủ mười bộ đồ, ba kỹ năng mỗi dạng và không có đối thủ',()=>{
 const seen=new Set();
 for(const f of fighters.filter(p=>p.team==='friends')){
  assert.ok(fighters.every(q=>!canDuel(f,q)&&!canDuel(q,f)));
  const key=f.sheet.toLowerCase();
  for(let row=0;row<=4;row++){
   const image=row?'outfit-'+key+'-'+row:'friend-'+key;
   assert.ok(existsSync(new URL('./public/assets/'+image+'.webp',import.meta.url)));
   assert.equal(skillCount(f.sheet,row),3);
   for(let slot=0;slot<3;slot++)seen.add(formSkill(f.sheet,row,slot).name);
  }
 }
 assert.equal(seen.size,30);
 for(const sheet of ['friends-closet','friends-actions','friends-motion','friends-air'])
  assert.ok(existsSync(new URL('./public/assets/'+sheet+'.webp',import.meta.url)));
});
