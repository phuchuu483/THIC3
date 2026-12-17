import test from 'node:test';
import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {browseGames,gameCatalog,filterGames,gameAction,gameLauncher} from './frontend/game-catalog.ts';

const product=(patch={})=>({id:'memory',title:'Game trí nhớ',kind:'game',image:'/assets/hv-memory.webp',stock:2,original:100,sale:null,price:100,description:'',youtube:'',active:1,category:'',archived:0,version:1,owned:false,equipped:false,...patch});

test('featured cards are previews, never fictitious purchases or ownership',()=>{
 const rows=gameCatalog([]);
 assert.deepEqual(rows.map(e=>e.title),['Stickman Hook','Subway Dash 3D','Neon Dash','Drive Mad','Arena Survivor','Block Blast & 2048']);
 assert.deepEqual(rows.map(e=>e.cover),[0,1,2,3,4,5]);
 for(const row of rows){assert.equal(row.product,undefined);assert.equal(gameAction(row,100000).enabled,false);assert.equal(gameLauncher(row),undefined)}
 assert.equal(filterGames(rows,'mine','').length,0);
 assert.ok(statSync(new URL('./public/assets/lumi-game-covers.webp',import.meta.url)).size>0);
});

test('real titles replace previews, correct aliases, future games and ownership',()=>{
 const rows=gameCatalog([product({id:'a',title:'Arena Survivor',owned:true}),product({id:'b',title:'Drive Mad'}),product({id:'c',title:'New Game'}),product({id:'d',title:'Other',kind:'item'}),product({id:'e',title:'Inactive',active:0}),product({id:'f',title:'Archived owned',archived:1,owned:true})]);
 assert.equal(rows.length,8);
 assert.equal(rows.find(e=>e.key==='a').cover,4);
 assert.equal(rows.find(e=>e.key==='b').cover,3);
 assert.equal(rows.find(e=>e.key==='c').genre,'other');
 assert.deepEqual(filterGames(rows,'mine','').map(e=>e.key),['a','f']);
 assert.deepEqual(filterGames(rows,'racing','').map(e=>e.key),['b']);
 assert.equal(filterGames(rows,'all','giải đố').length,1);
 assert.equal(filterGames(rows,'all','  neon DASH  ')[0].title,'Neon Dash');
 assert.equal(gameAction(rows.find(e=>e.key==='a'),100).enabled,false);
});

test('memory entitlement retains real price, stock, ownership and playable state',()=>{
 const entry=patch=>gameCatalog([product(patch)]).find(e=>e.key==='memory');
 assert.equal(gameAction(entry({}),99).label,'Chưa đủ xu');
 assert.equal(gameAction(entry({}),100).action,'purchase');
 assert.equal(gameAction(entry({stock:0}),100).label,'Hết hàng');
 assert.equal(gameAction(entry({owned:true,stock:0,active:0,archived:1}),0).action,'play');
 assert.equal(gameLauncher(entry({owned:true})),'memory');
});

test('large library pages are complete, bounded and sortable with combined filters',()=>{
 const entries=gameCatalog(Array.from({length:103},(_,i)=>product({id:'g'+i,title:'Đường đua '+(i+1),owned:i%2===0})));
 const page=n=>browseGames(entries,'other','duong dua',true,'az',n);
 assert.equal(page(1).total,52);
 assert.equal(page(1).pages,5);
 assert.equal(page(999).current,5);
 assert.equal(page(5).rows.length,4);
 assert.deepEqual([1,2,3,4,5].flatMap(n=>page(n).rows.map(e=>e.key)),Array.from({length:52},(_,i)=>'g'+2*i));
 assert.equal(browseGames(entries,'other','',false,'za',1).rows[0].key,'g102');
 assert.equal(browseGames(entries,'action','',true,'az',3).rows.length,0);
 assert.equal(browseGames(gameCatalog([product()]),'all','',false,'recommended',1).rows[0].key,'memory');
});

test('six configured products launch by stable ID, with one entitlement per game',async()=>{
 const {games}=await import('./public/arcade/registry.js');
 const {DatabaseSync}=await import('node:sqlite');
 const {readFileSync}=await import('node:fs');
 const db=new DatabaseSync(':memory:');
 for(const file of ['shop-products','shop-settings','arcade','arcade'])
  db.exec(readFileSync(new URL('./cloud/'+file+'.sql',import.meta.url),'utf8'));
 const items=db.prepare("SELECT *,original AS price FROM shop_products WHERE kind='game' AND id!='memory'").all();
 assert.equal(items.length,6);
 const entries=gameCatalog(items);
 assert.equal(entries.length,6);
 for(const [i,g] of games.entries()){
  const e=entries[i];
  assert.equal(e.title,g.title);
  assert.equal(gameLauncher(e),g.id);
  assert.equal(gameAction(e,e.product.price).action,'purchase');
  assert.equal(gameAction(e,0).enabled,false);
  assert.equal(gameAction({...e,product:{...e.product,owned:true}},0).action,'play');
  assert.equal(gameCatalog([{...e.product,title:'Tên mới'}]).find(row=>row.key===g.id).cover,i);
  assert.ok(statSync(new URL('./public/arcade/modules/'+g.id+'.js',import.meta.url)).size>0);
 }
 db.close();
});
