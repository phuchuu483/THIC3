import test from 'node:test';
import assert from 'node:assert/strict';
import {skins,orderedPetProducts,missingSkinRequirement,checkSkinPurchase} from './pixel-pets.mjs';

const base='pet-vegeto',ssj4='skin-vegeto-1',god='skin-vegeto-3',blue='skin-vegeto-2';

test('Vegeto keeps product IDs while cycling SSJ4, God, Blue',()=>{
 const forms=skins.filter(s=>s.owner===base);
 assert.deepEqual(forms.map(s=>[s.id,s.name,s.row]),[[ssj4,'SSJ4',1],[god,'SSJ God',3],[blue,'SSJ Blue',2]]);
 const inventory=new Set([base,ssj4]);
 const get=(_sql,_user,entry)=>inventory.has(entry.slice(5));
 const fail=(code,message)=>{assert.equal(code,409);throw Error(message)};
 assert.throws(()=>checkSkinPurchase(blue,1,get,fail),/SSJ God/);
 checkSkinPurchase(god,1,get,fail);
 inventory.add(god);
 checkSkinPurchase(blue,1,get,fail);
 inventory.delete(god);
 inventory.add(blue);
 const owns=id=>inventory.has(id);
 assert.equal(missingSkinRequirement(blue,owns),undefined);
 inventory.delete(ssj4);
 assert.equal(missingSkinRequirement(blue,owns),'Vegeto · SSJ4');
});

test('Existing store rows show the new sequence without changing other products',()=>{
 const products=[{id:base,title:'Vegeto'},{id:'other'},{id:ssj4,description:'Bậc 1 · Mở sau Vegeto.'},
  {id:blue,description:'Bậc 2 · Mở sau Vegeto · SSJ4.',owned:true},
  {id:god,description:'Bậc 3 · Mở sau Vegeto · SSJ Blue.'}];
 const list=orderedPetProducts(products);
 assert.deepEqual(list.map(p=>p.id),[base,'other',ssj4,god,blue]);
 assert.equal(list[0].title,'Vegeto · SSJ2');
 assert.equal(list[2].description,'Bậc 1 · Mở sau Vegeto · SSJ2.');
 assert.equal(list[3].description,'Bậc 2 · Mở sau Vegeto · SSJ4.');
 assert.equal(list[4].description,'Bậc 3 · Mở sau Vegeto · SSJ God.');
 assert.equal(list[4].owned,true);
 assert.deepEqual(orderedPetProducts(list),list);
});
