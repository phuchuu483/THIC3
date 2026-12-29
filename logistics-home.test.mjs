import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

test('Trang chủ Logistics tách biệt IC3, ưu tiên bài dở, giữ gói chủ đề và quyền học',async()=>{
  const server=await createServer({configFile:false,esbuild:{jsx:'automatic'},server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
  globalThis.location={pathname:'/study'};
  globalThis.window={addEventListener(){}};globalThis.document={addEventListener(){}};
  globalThis.matchMedia=()=>({matches:false});
  try{
    const {Home}=await server.ssrLoadModule('/frontend/student.tsx');
    const {state}=await server.ssrLoadModule('/frontend/shared.tsx');
    state.user={first:'Hữu',last:'Phúc'};
    const course={id:1,name:'Quản trị kho hàng và tồn kho',majorName:'Logictics'};
    const home={course,stats:{count:1,completionPercent:25,studyHours:1},wrong:[],bank:80,lessons:[1,2,3,4].map(number=>({
      number,count:20,completed:number===1,best:number===1?95:0,tested:number===1,pending:number===4?['testing']:[]
    }))};
    state.course=course;
    state.courses=[course];
    const render=()=>renderToStaticMarkup(createElement(Home,{home}));
    const plain=render();
    assert.match(plain,/wh-hero/);
    assert.match(plain,/Bài 1 · Tổng quan về kho/);
    assert.match(plain,/Bài 2 · Nhập và xuất kho/);
    assert.match(plain,/data-art="0"/);
    assert.match(plain,/id="warehouse-stats"/);
    assert.match(plain,/95%/);
    assert.match(plain,/data-mode="testing" data-lesson="4">▶︎ Tiếp tục học/);
    assert.match(plain,/data-action="history" data-lesson="1"/);
    assert.match(plain,/Nhiệm vụ ngày/);
    const removedPanels=/id="mock-size"|wh-log|ic3-shop|Bài cần hoàn thành|Hoạt động gần đây|Trò chơi và vật phẩm|data-utility="(?:review|exam)"|ocean-(?:review|exam)/;
    assert.doesNotMatch(plain,removedPanels);
    home.ui={enabled:true,widgets:['stats','lessons','extras'],flags:{testing:false,mock:false,review:false},theme:{scene:2,mascot:4,color:'#177544'}};
    const themed=render();
    assert.doesNotMatch(themed,removedPanels);
    assert.doesNotMatch(themed,/port-scene|theme-subjects/);
    assert.match(themed,/tp-view/);
    assert.doesNotMatch(themed,/data-mode="testing"|mock-size|review-overview/);
    assert.match(themed,/data-mode="training" data-lesson="2"/);
    home.lessons=[];
    assert.match(render(),/chưa có bài học/);
    home.ui=null;
    course.name='IC3 Spark';course.majorName='Tin học Quốc tế';
    assert.doesNotMatch(render(),/wh-home/);
    const ic3=render();
    assert.match(ic3,/ic3-hero/);
    assert.doesNotMatch(ic3,removedPanels);
    assert.match(render(),/chưa có bài học/);
    course.name='IC3 Spark Level 3';
    course.size=42;
    home.lessons=[{number:1,count:42,completed:false,best:0,tested:false,pending:['testing']}];
    home.stats.attempts=12;
    home.ui={enabled:true,widgets:['stats','lessons'],flags:{training:false,mock:false},theme:{scene:0,mascot:8,color:'#304cd4'}};
    const spark=render();
    assert.match(spark,/opt-ic3-art-original-[a-f0-9]{12}\.webp/);
    assert.doesNotMatch(spark,removedPanels);
    assert.doesNotMatch(spark,/12 lần/);
    assert.match(spark,/Bài 1 · Kiến thức máy tính/);
    assert.match(spark,/data-mode="testing" data-lesson="1">▶ Tiếp tục học/);
    assert.match(spark,/tp-view/);
    assert.doesNotMatch(spark,/data-mode="training"|mock-size|logistics-hero/);
    home.ui=null;
    course.name='Toán';course.majorName='Toán';
    const generic=render();
    assert.doesNotMatch(generic,/wh-home/);
    assert.doesNotMatch(generic,removedPanels);
  } finally {
    await server.close();
    delete globalThis.location;
    delete globalThis.window;delete globalThis.document;
    delete globalThis.matchMedia;
  }
});
