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

import {formSkill} from './frontend/fighter-kits.ts';
import {existsSync} from 'node:fs';
test('Mỗi dạng Buu và Broly có hình, hoạt ảnh và ba chiêu riêng',()=>{
 const moves=new Set();
 for(const f of fighters.filter(p=>['Buu','Broly'].includes(p.sheet))){
  for(const {id,row} of [{id:f.id,row:0},...skins.filter(s=>s.owner===f.id)]){
   for(const asset of [id,'duo-'+f.sheet.toLowerCase()+'-'+row]){
    assert.ok(existsSync(new URL('./public/assets/'+asset+'.webp',import.meta.url)),asset);
   }
   for(const slot of [0,1,2])moves.add(formSkill(f.sheet,row,slot).name);
  }
 }
 assert.equal(moves.size,30);
});
