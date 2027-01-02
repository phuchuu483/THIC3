import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

test('Tổng quan tách tài khoản admin, giữ lối tắt và giới hạn tính năng máy giáo viên',async()=>{
 const server=await createServer({configFile:false,esbuild:{jsx:'automatic'},server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
 globalThis.location={pathname:'/admin',hostname:'127.0.0.1'};
 globalThis.window=globalThis.document={addEventListener(){}};
 globalThis.matchMedia=()=>({matches:false});
 try{
  const {AdminDashboard}=await server.ssrLoadModule('/frontend/admin-dashboard.tsx');
  const {state}=await server.ssrLoadModule('/frontend/shared.tsx');
  const data={users:[{role:'admin'},{role:'user'}],courses:[{name:'IC3 Spark Level 1',id:7}],questions:[]};
  const render=()=>renderToStaticMarkup(createElement(AdminDashboard,{data,api:async()=>{throw Error('unexpected API')}}));
  state.user={role:'admin',localGrades:true,examRooms:true};
  const local=render();
  assert.match(local,/data-tab="stations" data-target="updates"/);
  const {Stations}=await server.ssrLoadModule('/frontend/stations.tsx');
  for(const initialView of ['live','activity','devices','updates']){
   const screen=renderToStaticMarkup(createElement(Stations,{initialView,api:async()=>{throw Error('unexpected API')}}));
   assert.ok(screen.includes('data-station-view="'+initialView+'"'));
   for(const name of ['Trực tiếp','Hoạt động học sinh','Quản lý thiết bị','Cập nhật Agent'])assert.ok(screen.includes(name));
   assert.equal(screen.includes('Đăng ký máy'),initialView==='devices');
  }
  assert.match(local,/Học sinh<strong>1<\/strong>/);
  for(const item of ['data-tab="stations"','data-target="create"','Xếp loại Testing','Cần xử lý','data-target="notes"','Bài làm gần đây','Hộp thư','Đối soát dữ liệu','Thêm câu hỏi'])
    assert.ok(local.includes(item),item);
  state.user={role:'admin'};
  location.hostname='example.test';
  assert.doesNotMatch(render(),/Máy kết nối|Đối soát dữ liệu|Xếp loại Testing|Tạo ca thi/);
 }finally{
  await server.close();
  for(const key of ['location','window','document','matchMedia'])delete globalThis[key];
 }
});
