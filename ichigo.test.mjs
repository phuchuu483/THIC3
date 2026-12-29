import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fighters,skins,missingSkinRequirement,petSeed} from './pixel-pets.mjs';

test('Ichigo stays solo and unlocks seven upgrades in order',()=>{
 const id='pet-ichigo';
 assert.equal(fighters.find(f=>f.id===id).team,'solo');
 const forms=skins.filter(s=>s.owner===id);
 assert.deepEqual(forms.map(s=>s.name),['Bankai','Vasto Lorde','Mugetsu','True Shikai','Blood Chains','True Bankai','Tensa Zangetsu']);
 const owned=new Set();
 const missing=key=>missingSkinRequirement(key,k=>owned.has(k));
 assert.equal(missing(forms[0].id),'Ichigo');
 owned.add(id);
 for(const [i,s] of forms.entries()){
  assert.equal(s.row,i+1);
  assert.equal(s.id,'skin-ichigo-'+(i+1));
  assert.equal(missing(s.id),undefined);
  if(forms[i+1])assert.equal(missing(forms[i+1].id),s.title);
  owned.add(s.id);
 }
 owned.delete(forms[3].id);
 assert.equal(missing(forms.at(-1).id),forms[3].title);
});

test('Every Ichigo portrait and 32-frame sheet is available',()=>{
 for(let row=0;row<8;row++){
  const id=row?'skin-ichigo-'+row:'pet-ichigo';
  const portrait='/assets/'+id+'.webp';
  assert.ok(petSeed.includes(portrait));
  for(const [path,w,h] of [[portrait,512,512],['/assets/duo-ichigo-'+row+'.webp',640,1280]]){
   const data=readFileSync('public'+path);
   assert.equal(data.toString('ascii',8,16),'WEBPVP8X');
   assert.deepEqual([data.readUIntLE(24,3)+1,data.readUIntLE(27,3)+1],[w,h]);
  }
 }
});
