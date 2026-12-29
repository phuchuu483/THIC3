import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fighters,skins,missingSkinRequirement,petSeed} from './pixel-pets.mjs';

test('Cell unlocks exactly two upgrades and can duel either classic rival',()=>{
 const cell=fighters.find(p=>p.id==='pet-cell');
 assert.deepEqual(fighters.filter(p=>p.team===cell.team&&p!==cell).map(p=>p.sheet),['Goku','Vegeta']);
 const upgrades=skins.filter(s=>s.owner===cell.id);
 assert.deepEqual(upgrades.map(s=>[s.id,s.row,s.name]),[
  ['skin-cell-1',1,'Dạng 2'],['skin-cell-2',2,'Super Perfect Cell']
 ]);
 const owned=new Set();
 const missing=()=>missingSkinRequirement(upgrades[1].id,key=>owned.has(key));
 assert.equal(missing(),'Cell');
 owned.add(cell.id);
 assert.equal(missing(),'Cell · Dạng 2');
 owned.add(upgrades[0].id);
 assert.equal(missing(),undefined);
});

test('Cell portraits and all three 4 × 8 pose sheets ship with the store',()=>{
 for(const [id,name] of [['pet-cell','cell'],['skin-cell-1','cell2'],['skin-cell-2','cell-super']]){
  const path='/assets/'+id+'.webp';
  assert.ok(petSeed.includes(path));
  assert.equal(readFileSync('public'+path).toString('ascii',8,12),'WEBP');
  const atlas=readFileSync('public/assets/duo-'+name+'.webp');
  assert.equal(atlas.toString('ascii',12,16),'VP8X');
  assert.deepEqual([atlas.readUIntLE(24,3)+1,atlas.readUIntLE(27,3)+1],[640,1280]);
 }
});
