import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

test('Quản trị viên đứng trước học sinh khi lọc, sắp xếp và phân trang',async t=>{
 const server=await createServer({configFile:false,esbuild:{jsx:'automatic'},server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
 globalThis.location={pathname:'/admin'};
 globalThis.window=globalThis.document={addEventListener(){}};
 globalThis.matchMedia=()=>({matches:false});
 try{
  const {UserDirectory}=await server.ssrLoadModule('/frontend/user-directory.tsx');
  const {state}=await server.ssrLoadModule('/frontend/shared.tsx');
  const {takePosition}=await server.ssrLoadModule('/frontend/reload-position.ts');
  state.user={id:1};
  t.mock.method(performance,'getEntriesByType',()=>[{type:'reload'}]);
  const users=['admin','user','admin','user'].map((role,i)=>({
   role,id:i+1,first:'An',last:'Lê',username:'u'+(i+1),active:i<2?1:0,points:i,coins:i,streak:i
  }));
  function render(options={},limit=10){
   const filters={role:'',status:'',search:'',page:0,sort:'',ascending:false,...options};
   globalThis.sessionStorage={removeItem(){},getItem:()=>JSON.stringify({user:1,admin:true,controls:{'users.filters':filters,'users.limit':limit}})};
   takePosition();
   const html=renderToStaticMarkup(createElement(UserDirectory,{data:{users}}));
   const edits=[...html.matchAll(/<button[^>]*data-action="edit-item"[^>]*>/g)];
   const names=[...html.matchAll(/<small>u(\d+)<\/small>/g)];
   assert.equal(edits.length,names.length);
   edits.forEach(([tag],i)=>{
    assert.match(tag,/class="live-person"/);
    assert.ok(tag.includes('data-id="'+names[i][1]+'"'));
   });
   return names.map(m=>Number(m[1]));
  }
  assert.deepEqual(render(),[1,3,2,4]);
  assert.deepEqual(render({},2),[1,3]);
  assert.deepEqual(render({page:1},2),[2,4]);
  assert.deepEqual(render({status:'locked'}),[3,4]);
  assert.deepEqual(render({role:'user'}),[2,4]);
  const {PinQueue}=await server.ssrLoadModule('/frontend/account-lookup.tsx');
  const queue={count:1,rows:[{id:'demo',username:'demo',name:'An',room:'3/1',created:1,existing:true}]};
  function section(name,grant=''){
   globalThis.sessionStorage={removeItem(){},getItem:()=>JSON.stringify({user:1,admin:true,controls:{'users.section':name,'users.grant':grant}})};
   takePosition();
   const data={users:users.map(u=>({...u,grants:u.id===2?[5]:[]})),courses:[{name:'IC3 Spark Level 1',active:1,id:5}]};
   return renderToStaticMarkup(createElement(PinQueue.Provider,{value:queue},createElement(UserDirectory,{data})));
  }
  for(const tab of ['Danh sách','Quản lý lớp','Quyền học tập','Yêu cầu PIN'])assert.ok(section('list').includes(tab));
  assert.doesNotMatch(section('classes'),/<small>u[13]<\/small>/);
  assert.match(section('access','5'),/<small>u2<\/small>/);
  assert.doesNotMatch(section('access','5'),/<small>u4<\/small>/);
  assert.match(section('access','none'),/<small>u4<\/small>/);
  assert.match(section('pins'),/Cấp lại PIN/);
  assert.match(section('pins'),/Xem yêu cầu/);
  for(const sort of ['points','coins','streak']){
   assert.deepEqual(render({sort}),[3,1,4,2]);
   assert.deepEqual(render({sort,ascending:true}),[1,3,2,4]);
  }
 }finally{
  await server.close();
  for(const key of ['location','window','document','matchMedia','sessionStorage'])delete globalThis[key];
 }
});
