import assert from 'node:assert/strict';
import {test,after} from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createServer} from 'vite';

const server=await createServer({configFile:false,esbuild:{jsx:'automatic'},
  server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
after(()=>server.close());
globalThis.location={pathname:'/study'};
globalThis.window={addEventListener(){}};
globalThis.document={addEventListener(){}};
globalThis.history={};
globalThis.matchMedia=()=>({matches:true});
const {state}=await server.ssrLoadModule('/frontend/shared.tsx');
const {studyNavigation,StudyResult}=await server.ssrLoadModule('/frontend/study-ui.tsx');

test('IC3 opens on Home with a visible sidebar even on narrow displays',async()=>{
  assert.equal(state.page,'home');
  assert.equal(state.collapsed,false);
  assert.deepEqual(studyNavigation(state.page,true),{active:false,expanded:false,enter:true});
  assert.deepEqual(studyNavigation('lessons',true),{active:true,expanded:true,enter:false});
  assert.equal(studyNavigation('shop',true).active,false);
  assert.equal(studyNavigation('home',false).enter,false);
  const {takePosition}=await server.ssrLoadModule('/frontend/reload-position.ts');
  state.user={id:1};
  state.course={id:4};
  globalThis.sessionStorage={getItem:()=>JSON.stringify({user:1,course:4,admin:false,desktop:true,collapsed:true,folded:[],page:'lessons'}),removeItem(){}};
  const original=performance.getEntriesByType;
  try{
    performance.getEntriesByType=()=>[{type:'reload'}];
    assert.equal(takePosition().page,'lessons');
    assert.equal(state.collapsed,false);
  }finally{performance.getEntriesByType=original}
});

function result(mode,correct,review=true,theme={color:'#2266ff'}){
  const attempt={id:42,mode,lesson:3,correct,size:10,wrong:10-correct,percent:correct*10,duration:65,points:20};
  return renderToStaticMarkup(createElement(StudyResult,{attempt,course:'IC3 Spark Level 3',theme,review}));
}
test('Training uses course colors and avoids exam rewards and pass criteria',()=>{
  const view=result('training',7);
  for(const label of ['Training','70%','7 / 10','01:05','--study-accent:#2266ff','close-modal'])assert.ok(view.includes(label),label);
  assert.doesNotMatch(view,/điểm|review-attempt|Chưa đạt/);
});
test('Testing keeps pass threshold, review permission and perfect score bonus',()=>{
  assert.match(result('testing',8),/Chưa đạt/);
  assert.match(result('testing',9),/Đã qua bài/);
  assert.match(result('testing',9),/review-attempt.*data-id="42"/);
  assert.doesNotMatch(result('testing',8,false),/review-attempt/);
  const perfect=result('testing',10,true,{scene:7});
  assert.match(perfect,/nhân đôi điểm/);
  assert.match(perfect,/boo-spell/);
  assert.doesNotMatch(perfect,/review-attempt/);
});
