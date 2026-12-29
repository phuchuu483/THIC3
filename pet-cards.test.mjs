import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {fighters,skins,petSeed,petCardName,petCardRequirement,missingSkinRequirement} from './pixel-pets.mjs';

// Resolve the same extensionless local TypeScript imports as Vite.
const hooks=registerHooks({resolve(specifier,context,next){
 if(context.parentURL?.endsWith('/pet-skills.ts')&&/^\.\/\w+$/.test(specifier))return next(specifier+'.ts',context);
 return next(specifier,context);
}});
const {cardDescription}=await import('./frontend/pet-skills.ts');
hooks.deregister();

test('Thẻ khóa ghi đúng bậc liền trước kể cả khi kho trống',()=>{
 const bases=['Goku','Vegeta','Cell Dạng 1','Frieza Final Form','Naruto','Sasuke','Vegeto SSJ2','Black Goku','Gogeta SSJ2','Ichigo Shikai','Kurama','Susanoo','Inuyasha','Sesshomaru'];
 assert.deepEqual(fighters.map(f=>petCardName(f.id)),bases);
 assert.equal(skins.length,38);
 for(const f of fighters){
  let previous=petCardName(f.id);
  assert.equal(petCardRequirement(f.id,()=>false),undefined);
  for(const s of skins.filter(s=>s.owner===f.id)){
   assert.equal(petCardRequirement(s.id,()=>false),previous);
   assert.equal(petCardRequirement(s.id,key=>s.requires.includes(key)),undefined);
   previous=s.name.endsWith(' '+f.name)?s.name:f.name+' '+s.name;
   assert.equal(petCardName(s.id),previous);
  }
 }
 const lostBase=id=>id!=='pet-gogeta';
 assert.equal(petCardRequirement('skin-gogeta-2',lostBase),'Gogeta SSJ2');
 assert.equal(missingSkinRequirement('skin-gogeta-2',()=>false),'Gogeta');
 assert.equal(petCardRequirement('skin-vegeto-2',id=>id!=='skin-vegeto-3'),undefined);
});

test('Mô tả dùng đúng kỹ năng theo dạng, không lặp chiêu hay ghi bậc',()=>{
 const show=(id,description='')=>cardDescription({id,description});
 for(const {id} of [...fighters,...skins]){
  const text=show(id,'Bậc 2 · Mở sau Gogeta · SSJ4.');
  assert.ok(text.trim());
  assert.doesNotMatch(text,/Bậc |Mở sau|undefined/);
  const names=text.split(' · ');
  assert.equal(new Set(names).size,names.length);
 }
 assert.equal(show('skin-gogeta-2'),'Big Bang Kamehameha · God Flare · Divine Sun');
 assert.equal(show('skin-ichigo-7'),'Lam Nguyệt · Thiên Tỏa · Hắc Kiếm Liên Trảm');
 assert.equal(show('skin-frieza-2'),'Black Death Beam · Death Breaker · Black Supernova');
 assert.match(show('skin-goku-3','[Sự kiện] Bậc 3 · Mở sau Goku · SSJ3. Quà Tết'),/\[Sự kiện\] Quà Tết$/);
 assert.equal(show('memory','Mô tả trò chơi'),'Mô tả trò chơi');
});

test('Sasuke mở Susanoo sau Ấn chú cấp 2, độc lập với pet Susanoo',()=>{
 const path=skins.filter(s=>s.owner==='pet-sasuke');
 assert.deepEqual(path.map(s=>[s.id,s.row]),[['skin-sasuke-1',0],['skin-sasuke-2',2]]);
 const owns=new Set(['pet-sasuke','pet-susanoo']);
 assert.equal(missingSkinRequirement(path[1].id,id=>owns.has(id)),'Sasuke · Ấn chú cấp 2');
 owns.delete('pet-susanoo');
 owns.add(path[0].id);
 assert.equal(missingSkinRequirement(path[1].id,id=>owns.has(id)),undefined);
 assert.ok(petSeed.includes("'skin-sasuke-2','Sasuke · Susanoo','/assets/skin-sasuke-2.webp'"));
});
