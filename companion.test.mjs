import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement as h} from 'react';
import {renderToStaticMarkup as render} from 'react-dom/server';
import {createServer} from 'vite';

test('Linh vật theo môn đồng bộ giữa lộ trình, ghi chú, chat và kết quả',async()=>{
  const server=await createServer({configFile:false,esbuild:{jsx:'automatic'},server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
  globalThis.location={pathname:'/study'};
  globalThis.window={addEventListener(){}};
  globalThis.matchMedia=()=>({matches:false});
  try{
    const load=name=>server.ssrLoadModule('/frontend/'+name+'.tsx');
    const {state}=await load('shared');
    const {Companion}=await load('companion');
    const {Mascot}=await load('theme-art');
    const {Ic3Roadmap}=await load('ic3-roadmap');
    const {SparkMessage,catSticker}=await load('spark-chat');
    const {StudyResult}=await load('study-ui');
    const course={id:1,name:'IC3 Spark Level 3',size:30};
    const home={course,bank:30,lessons:[{number:1,count:30,pending:[]}],ui:{enabled:true,flags:{}}};
    Object.assign(state,{admin:false,course,home,courses:[course],user:{id:1}});
    const fallback=()=>render(h(Companion,null,'original'));
    assert.equal(fallback(),'original');
    for(const scene of [...Array(12).keys(),'/api/ui-image/1']){
      for(const mascot of [...Array(14).keys(),'/api/ui-image/2']){
        home.ui.theme={scene,mascot};
        const expected=render(h(Mascot,home.ui.theme)).replace(/^.*?(?=<(?:svg|img|span) )/,'');
        assert.ok(fallback().includes(expected),scene+' '+mascot);
      }
    }
    for(const [scene,mascot,src] of [[3,11,'lumi-special-11-3-v2.webp'],[7,4,'lumi-friends-7-v1.webp'],[6,13,'lumi-special-13-6-v2.webp'],[2,'/api/ui-image/9','/api/ui-image/9']]){
      home.ui.theme={scene,mascot};
      for(const el of [h(Ic3Roadmap,{home}),h(SparkMessage,{body:catSticker}),h(StudyResult,{attempt:{mode:'training',size:1,correct:1,percent:100,duration:10},course:course.name,theme:home.ui.theme})]){
        const html=render(el);
        assert.ok(html.includes(src),src);
        assert.doesNotMatch(html,/lumi-cat-|noel-lumi|boo-cat|art-banner/);
      }
    }
    state.admin=true;
    assert.equal(fallback(),'original');
    state.admin=false;state.course={id:2};
    assert.equal(fallback(),'original');
  }finally{await server.close()}
});
