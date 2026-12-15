import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

test('Gói chủ đề hiển thị đủ nhóm, linh vật, trang phục và giữ các chế độ bị tắt',async()=>{
  const server=await createServer({configFile:false,esbuild:{jsx:'automatic'},server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true}});
  globalThis.location={pathname:'/admin'};
  globalThis.matchMedia=()=>({matches:false});
  try {
    const {ThemeEditor}=await server.ssrLoadModule('/frontend/theme-studio.tsx');
    const {ThemeModules}=await server.ssrLoadModule('/frontend/theme-art.tsx');
    const data={revision:0,day:'2026-12-15',choices:[],art:[]};
    const props={data,major:1,course:null,courses:[],majors:[{id:1,name:'Tin học Quốc tế'}]};
    const render=()=>renderToStaticMarkup(createElement(ThemeEditor,props));
    const markup=render();
    assert.equal(markup.match(/class="tp-demo"/g)?.length,1);
    assert.doesNotMatch(markup,/tp-full|Nâng cao|data-tab="appearance"/);
    assert.match(markup,/Toàn màn hình/);
    for(const label of ['4 mùa','Sự kiện','Chủ đề đặc biệt','Mèo','Cún','Thỏ','Gấu trúc','Capybara','Robot','Phù thủy','Phi hành gia','Siêu nhân'])
      assert.ok(markup.includes(label),label);
    for(const [scene,outfit] of ['spring','summer','autumn','winter'].entries()){
      data.choices=[{major:1,settings:{regular:{scene,mascot:4,color:'#156021',auto:false}}}];
      assert.ok(render().includes('theme-'+outfit+'.webp'));
    }
    const tiles=renderToStaticMarkup(createElement(ThemeModules,{subject:'Logistics',course:3,color:'#116622',flags:{testing:false},widgets:['lessons']}));
    assert.match(tiles,/Training/);
    assert.doesNotMatch(tiles,/Testing|Ôn câu sai|Thi thử/);
  }finally{
    await server.close();
    delete globalThis.location;
    delete globalThis.matchMedia;
  }
});
