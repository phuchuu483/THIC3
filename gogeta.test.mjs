import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {canDuel,fighters,skins,missingSkinRequirement,petSeed} from './pixel-pets.mjs';
import {gogetaSkill,gogetaCast} from './frontend/gogeta.ts';

test('Gogeta unlocks in order and fights all three fusion rivals',()=>{
 const base=fighters.find(p=>p.sheet==='Gogeta');
 assert.deepEqual(fighters.filter(p=>canDuel(base,p)).map(p=>p.sheet),['Vegeto','Rose','Broly']);
 assert.ok(petSeed.includes('Gogeta · SSJ2'));
 const forms=skins.filter(s=>s.owner===base.id);
 assert.deepEqual(forms.map(s=>s.name),['SSJ4','SSJ God','SSJ Blue']);
 const owned=new Set([base.id]);
 for(const s of forms){
  assert.equal(missingSkinRequirement(s.id,id=>owned.has(id)),undefined);
  owned.add(s.id);
 }
 owned.delete('skin-gogeta-2');
 assert.equal(missingSkinRequirement('skin-gogeta-3',id=>owned.has(id)),'Gogeta · SSJ God');
});
test('Four full sheets, twelve distinct moves and mirrored hand positions',()=>{
 const names=new Set();
 for(let row=0;row<4;row++){
  const atlas=readFileSync('public/assets/duo-gogeta-'+row+'.webp');
  assert.deepEqual([atlas.readUIntLE(24,3)+1,atlas.readUIntLE(27,3)+1],[640,1280]);
  for(const mode of ['near','far','hold']){
   const skill=gogetaSkill(row,mode);
   names.add(skill.name);
   const left=gogetaCast(skill,160,-1),right=gogetaCast(skill,160,1);
   assert.equal(left.x,-right.x);
   assert.equal(left.y,right.y);
   assert.equal(skill.color,['#ffb000','#ce1741','#ff241c','#009fff'][row]);
   if(row===2&&mode==='near')assert.equal(skill.name,'Big Bang Kamehameha');
  }
 }
 assert.equal(names.size,12);
});
