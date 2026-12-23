import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createServer} from 'vite';

test('Hồ sơ hiển thị 5 mốc liên tiếp trong giới hạn 1–100 và khóa đúng cấp',async()=>{
 const server=await createServer({configFile:false,esbuild:{jsx:'automatic'},server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
 globalThis.location={pathname:'/study'};
 globalThis.window={addEventListener(){}};
 globalThis.matchMedia=()=>({matches:false});
 try{
  const {LevelTrail}=await server.ssrLoadModule('/frontend/journey.tsx');
  for(const [level,first,locked] of [[1,1,4],[2,1,3],[50,48,2],[99,96,1],[100,96,0]]){
   const html=renderToStaticMarkup(createElement(LevelTrail,{level,remaining:45,open(){}}));
   assert.deepEqual([...html.matchAll(/<b>Cấp (\d+)<\/b>/g)].map(m=>Number(m[1])),Array.from({length:5},(_,i)=>first+i));
   assert.equal(html.match(/data-locked="true"/g)?.length||0,locked);
   assert.equal(html.match(/aria-current="step"/g)?.length,1);
   assert.ok(html.includes(level===100?'Đã đạt cấp tối đa':'Còn 45 EXP đến cấp '+(level+1)));
  }
 }finally{await server.close()}
});
