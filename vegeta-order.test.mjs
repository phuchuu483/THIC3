import test from 'node:test';
import assert from 'node:assert/strict';
import {skins,orderedPetProducts,missingSkinRequirement,checkSkinPurchase} from './pixel-pets.mjs';

const base='pet-vegeta',id=n=>'skin-vegeta-'+n;
const sequence=[1,2,3,5,6,4].map(id);

test('Vegeta unlocks God and Blue before Ultra Ego while keeping legacy IDs',()=>{
 const forms=skins.filter(s=>s.owner===base);
 assert.deepEqual(forms.map(s=>s.id),sequence);
 assert.deepEqual(forms.map(s=>s.row),[0,1,2,4,5,3]);
 assert.deepEqual(forms.map(s=>s.name),['SSJ2','SSJ3','SSJ4','SSJ God','SSJ Blue','Ultra Ego']);
 const owned=new Set([base,id(1),id(2),id(3)]);
 const get=(_sql,_user,entry)=>owned.has(entry.slice(5));
 const fail=(code,message)=>{assert.equal(code,409);throw Error(message)};
 const buy=n=>checkSkinPurchase(id(n),1,get,fail);
 assert.throws(()=>buy(4),/SSJ God/);
 assert.throws(()=>buy(6),/SSJ God/);
 buy(5);
 owned.add(id(5));
 assert.throws(()=>buy(4),/SSJ Blue/);
 buy(6);
 owned.add(id(6));
 buy(4);
 owned.add(id(4));
 owned.delete(id(5));
 owned.delete(id(6));
 const missing=()=>missingSkinRequirement(id(4),key=>owned.has(key));
 assert.equal(missing(),undefined);
 assert.throws(()=>buy(6),/SSJ God/);
 owned.delete(id(3));
 assert.equal(missing(),'Vegeta · SSJ4');
});

test('Existing Vegeta rows keep ownership and custom descriptions',()=>{
 const rows=[1,2,3,4,0,5,6].map(n=>({id:n?id(n):'other'}));
 Object.assign(rows[3],{owned:true,description:'Bậc 4 · Mở sau Vegeta · SSJ4.'});
 const list=orderedPetProducts(rows);
 assert.deepEqual(list.map(p=>p.id),[...sequence,'other']);
 assert.equal(list[5].owned,true);
 assert.equal(list[5].description,'Bậc 6 · Mở sau Vegeta · SSJ Blue.');
 assert.deepEqual(orderedPetProducts(list),list);
 rows[3].description='Custom';
 assert.equal(orderedPetProducts(rows)[5].description,'Custom');
});
