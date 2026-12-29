import test from 'node:test';
import assert from 'node:assert/strict';
import {canDuel, fighters, pendingFighters} from './pixel-pets.mjs';

for(const [id,count,partners] of [
 ['pet-majin-buu',6,['Vegeto','Goku','Vegeta']],
 ['pet-broly',4,['Gogeta','Goku','Vegeta']]
]){
 test(id+' uses a single inventory ID and matches only its three rivals in either order',()=>{
  const p=pendingFighters.find(item=>item.id===id);
  assert.equal(new Set(p.forms).size,count);
  assert.equal(fighters.some(f=>f.id===id),false);
  const candidates=[...fighters,...pendingFighters];
  for(const reverse of [true,false]){
   const matches=candidates.filter(q=>reverse?canDuel(q,p):canDuel(p,q));
   assert.deepEqual(matches.map(q=>q.sheet).sort(),partners.sort());
  }
 });
}
