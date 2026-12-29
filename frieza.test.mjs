import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {canDuel,fighters,skins,missingSkinRequirement,petSeed} from './pixel-pets.mjs';

test('Frieza matches Goku or Vegeta in either roster order',()=>{
 const frieza=fighters.find(p=>p.sheet==='Frieza');
 for(const p of fighters){
  const rival=['Goku','Vegeta'].includes(p.sheet);
  assert.equal(canDuel(frieza,p),rival);
  assert.equal(canDuel(p,frieza),rival);
 }
});

test('Frieza unlocks Final, Golden then Black and uses full action sheets',()=>{
 const base='pet-frieza',gold='skin-frieza-1',black='skin-frieza-2';
 assert.ok(petSeed.includes('Frieza · Final Form'));
 const forms=skins.filter(s=>s.owner===base);
 assert.deepEqual(forms.map(s=>[s.id,s.row,s.name]),[[gold,1,'Golden Frieza'],[black,2,'Black Frieza']]);
 const owned=new Set();
 const missing=()=>missingSkinRequirement(black,id=>owned.has(id));
 assert.equal(missing(),'Frieza');
 owned.add(base);
 assert.equal(missing(),'Frieza · Golden Frieza');
 owned.add(gold);
 assert.equal(missing(),undefined);
 for(const row of [0,1,2]){
  const atlas=readFileSync('public/assets/duo-frieza-'+row+'.webp');
  assert.equal(atlas.toString('ascii',8,16),'WEBPVP8X');
  assert.deepEqual([atlas.readUIntLE(24,3)+1,atlas.readUIntLE(27,3)+1],[640,1280]);
 }
});
