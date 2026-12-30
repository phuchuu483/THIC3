import {statSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

test('Gói chủ đề hiển thị đủ nhóm, linh vật, trang phục và giữ các chế độ bị tắt',async()=>{
  const server=await createServer({configFile:false,esbuild:{jsx:'automatic'},server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
  globalThis.location={pathname:'/admin'};
  globalThis.matchMedia=()=>({matches:false});
  try {
    const {ThemeEditor}=await server.ssrLoadModule('/frontend/theme-studio.tsx');
    const {ThemeModules,Scene,themeStyle,ThemeHero}=await server.ssrLoadModule('/frontend/theme-art.tsx');
    assert.equal(themeStyle(),undefined);
    assert.deepEqual(themeStyle('#304cd4'),{'--study-accent':'#304cd4','--study-on-accent':'#fff'});
    assert.equal(themeStyle('#fffaaa')['--study-on-accent'],'#000');
    const preview=renderToStaticMarkup(createElement(ThemeHero,{subject:'Logistics',title:'Kho',theme:{scene:3,mascot:5,color:'#fffaaa'}}));
    assert.match(preview,/background:#fffaaa;color:#000/);
    const data={revision:0,day:'2026-12-15',choices:[],art:[]};
    const props={data,major:1,course:null,courses:[],majors:[{id:1,name:'Tin học Quốc tế'}]};
    const render=()=>renderToStaticMarkup(createElement(ThemeEditor,props));
    const markup=render();
    assert.equal(markup.match(/class="tp-demo"/g)?.length,1);
    assert.doesNotMatch(markup,/tp-preview-modal|tp-full|Nâng cao|data-tab="appearance"/);
    assert.equal(markup.match(/class="tp-art tp-thumb"/g)?.length,4);
    assert.equal(markup.match(/preserveAspectRatio="xMidYMid slice"/g)?.length,4);
    for(const html of [markup,preview]){
      assert.doesNotMatch(html,/tp-place|theme-subjects|tp-bleed|tp-scene-fit/);
      assert.match(html,/class="tp-art tp-view"[^>]+theme-wide-/);
    }
    for(let scene=0;scene<12;scene++){
      const banner=renderToStaticMarkup(createElement(Scene,{scene,className:'tp-view'}));
      const path=`/assets/theme-wide-${scene}.webp`;
      assert.ok(banner.includes(path) && statSync('public'+path).size>0);
      const tile=renderToStaticMarkup(createElement(Scene,{scene,className:'tp-thumb'}));
      const [x,y,w,h]=tile.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
      const row=Math.floor(scene/3), edges=[0,251,509,763,1024];
      assert.ok(x>scene%3*512 && x+w<(scene%3+1)*512);
      assert.ok(y>edges[row] && y+h<edges[row+1]);
    }
    const lab=(scene,mascot=0)=>renderToStaticMarkup(createElement(ThemeHero,{subject:"Tin học quốc tế",title:"IC3 Spark Level 3",theme:{scene,mascot,color:"#8723b8"}}));
    const {skin,kit}=await server.ssrLoadModule('/frontend/festival.ts');
    assert.equal(kit(6),undefined);
    assert.equal(kit(7),undefined);
    assert.equal(skin('/api/ui-image/3'),undefined);
    const names=new Set();
    for(const scene of [0,1,2,3,4,5,8,9,10,11]){
      const name=kit(scene);
      names.add(name);
      assert.ok(name&&lab(scene).includes('data-kit="'+name+'"'));
      assert.ok(lab(scene).includes('/assets/lumi-cat-'+scene+'-v1.webp'));
      assert.doesNotMatch(lab(scene,2),/lumi-cat-/);
      assert.ok(lab(scene,'/custom.webp').includes('/custom.webp'));
      for(const kind of ['kit','cat'])assert.ok(statSync('public/assets/lumi-'+kind+'-'+scene+'-v1.webp').size>0);
      data.choices=[{major:1,settings:{regular:{scene,mascot:0,color:'#156021',auto:false}}}];
      assert.match(render(),/class="kit-sample"/);
    }
    assert.equal(names.size,10);
    data.choices=[];
    assert.match(lab(6),/noel-cat/);
    assert.doesNotMatch(lab(6,3),/noel-cat/);
    assert.match(lab(6,3),/tp-face/);
    const port=renderToStaticMarkup(createElement(ThemeHero,{subject:'Logistics',title:'Kho',theme:{scene:6,mascot:0,color:'#00604b'}}));
    assert.match(port,/theme-wide-6/);
    assert.doesNotMatch(port,/noel-scene/);
    for(const art of ['room','lumi','notes','lessons','ui']){
      assert.ok(statSync('public/assets/noel-'+art+'.webp').size>0);
    }
    assert.match(lab(7),/boo-cat/);
    assert.match(lab(7,3),/tp-face/);
    assert.doesNotMatch(lab(7,3),/boo-cat/);
    for(let scene=0;scene<12;scene++)if(scene!==7)assert.doesNotMatch(lab(scene),/boo-scene/);
    const upload=renderToStaticMarkup(createElement(Scene,{scene:'/custom.webp',className:'tp-thumb'}));
    assert.match(upload,/<img class="tp-art tp-thumb" alt="" src="\/custom.webp"/);
    assert.match(markup,/Phóng to/);
    assert.match(markup,/Khôi phục giao diện gốc/);
    assert.match(markup,/Đang dùng giao diện gốc/);
    assert.doesNotMatch(markup,/Cả IC3 và Logistics/);
    props.majors.push({id:2,name:'Logictics'});
    assert.match(render(),/Cả IC3 và Logistics/);
    assert.match(renderToStaticMarkup(createElement(ThemeEditor,{...props,major:2})),/Toàn ngành Logistics/);
    assert.match(markup,/data-expanded="false"/);
    for(const label of ['4 mùa','Sự kiện','Chủ đề đặc biệt','Mèo','Cún','Thỏ','Gấu trúc','Capybara','Robot','Phù thủy','Phi hành gia','Siêu nhân','Songoku','Naruto','Inuyasha','Sesshomaru','Sasuke'])
      assert.ok(markup.includes(label),label);
    for(let scene=0;scene<12;scene++){
      const sheet='/assets/lumi-friends-'+scene+'-v1.webp';
      assert.ok(statSync('public'+sheet).size>0);
      data.choices=[{major:1,settings:{regular:{scene,mascot:4,color:'#156021',auto:false}}}];
      assert.ok(render().includes(sheet));
      for(let i=0;i<8;i++){
        const html=lab(scene,i+1);
        assert.ok(html.includes(sheet)&&html.includes('data-motion="'+skin(scene)+'"'));
        assert.ok(html.includes('x="'+(-320*(i%4))+'" y="'+(i<4?0:-320)+'"'));
      }
      assert.doesNotMatch(lab(scene,'/custom.webp'),/lumi-friends/);
    }
    for(let scene=0;scene<12;scene++){
      data.choices=[{major:1,settings:{regular:{scene,mascot:13,color:'#156021',auto:false}}}];
      const editor=render();
      assert.doesNotMatch(editor,/lumi-pins/);
      for(let mascot=9;mascot<=13;mascot++){
        const src='/assets/lumi-special-'+mascot+'-'+scene+'-v2.webp';
        assert.ok(statSync('public'+src).size>0&&editor.includes(src));
        for(const subject of ['Tin học quốc tế','Logistics']){
          const html=renderToStaticMarkup(createElement(ThemeHero,{subject,title:'Home',theme:{scene,mascot,color:'#156021'}}));
          assert.ok(html.includes('<img class="tp-face tp-special" alt="" src="'+src+'"'));
          assert.doesNotMatch(html,/lumi-pins/);
        }
      }
    }
    for(let mascot=9;mascot<=13;mascot++){
      const src='/assets/lumi-special-'+mascot+'-v1.webp';
      assert.ok(statSync('public'+src).size>0&&lab('/custom.webp',mascot).includes(src));
      assert.doesNotMatch(lab('/custom.webp',mascot),/lumi-pins/);
    }
    assert.doesNotMatch(lab('/custom.webp',1),/data-motion|lumi-friends/);
    props.courses=[{major:1,id:9,name:'IC3'}];
    data.choices=[{course:9,settings:{regular:{scene:0,mascot:4,color:'#304cd4',auto:false}}}];
    assert.match(render(),/1 môn đang dùng chủ đề riêng/);
    data.choices=[{course:9,settings:{original:true}},{major:1,settings:{regular:{scene:7,mascot:0,color:'#8723b8',auto:false}}}];
    const restored=renderToStaticMarkup(createElement(ThemeEditor,{...props,course:9}));
    assert.match(restored,/Chỉ môn IC3/);
    assert.match(restored,/Đang dùng giao diện gốc/);
    assert.match(restored,/Dùng chủ đề của ngành/);
    assert.doesNotMatch(restored,/boo-scene/);
    const tiles=renderToStaticMarkup(createElement(ThemeModules,{subject:'Logistics',course:3,color:'#116622',flags:{testing:false},widgets:['lessons']}));
    assert.match(tiles,/Training/);
    assert.doesNotMatch(tiles,/Testing|Ôn câu sai|Thi thử/);
  }finally{
    await server.close();
    delete globalThis.location;
    delete globalThis.matchMedia;
  }
});

test('Server trả đúng phiên bản JS và CSS của Gói chủ đề',async()=>{
  process.env.STUDY_DB=':memory:';
  process.env.HOST='127.0.0.1';
  const {createHash}=await import('node:crypto');
  const {createServer}=await import('node:http');
  const {handleRequest}=await import('./server.mjs');
  const server=createServer(handleRequest);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{
    const url='http://127.0.0.1:'+server.address().port;
    const html=await (await fetch(url)).text();
    const hash=createHash('sha256');
    const version=html.match(/app\.js\?v=([0-9a-f]{12})"/)?.[1];
    assert.ok(version);
    for(const name of ['app.js','style.css']){
      const path='/'+name+'?v='+version;
      assert.ok(html.includes(path));
      const res=await fetch(url+path);
      assert.equal(res.status,200);
      const bytes=Buffer.from(await res.arrayBuffer());
      hash.update(bytes);
      let content=bytes.toString();
      if(name==='app.js'){
        const runtime=content.match(/chunks\/app-[\w-]{8}\.js/)[0];
        content+=await (await fetch(url+'/'+runtime)).text();
        const panels=content.match(/chunks\/admin-panels-[\w-]{8}\.js/)?.[0];
        assert.ok(panels);
        const response=await fetch(url+'/'+panels);
        assert.equal(response.status,200);
        assert.match(response.headers.get('cache-control'),/immutable/);
        content+=await response.text();
      }
      assert.ok(content.includes('tp-subject'));
      assert.doesNotMatch(content,/tp-preview-modal|tp-full|Nâng cao|Cấu hình giao diện/);
    }
    assert.equal(hash.digest('hex').slice(0,12),version);
  }finally{server.close()}
});

test('IC3 Halloween giữ đúng hình theo bài, chế độ học và sticker trong chat',async()=>{
  const server=await createServer({configFile:false,esbuild:{jsx:'automatic'},server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
  globalThis.window={addEventListener(){}};
  globalThis.location={pathname:'/study'};
  globalThis.matchMedia=()=>({matches:false});
  try {
    const {CourseHome}=await server.ssrLoadModule('/frontend/course-home.tsx');
    const {SparkMessage,catSticker}=await server.ssrLoadModule('/frontend/spark-chat.tsx');
    const lessons=Array.from({length:6},(_,i)=>({number:i+1,pending:[],count:30,best:0}));
    const course={id:1,name:'IC3 Spark Level 3',size:30};
    const render=(scene,rows=lessons)=>renderToStaticMarkup(createElement(CourseHome,{ic3:true,home:{
      course,lessons:rows,stats:{count:0},ui:{enabled:true,widgets:['lessons'],flags:{testing:false,ranking:false},greeting:'Chào em!',theme:{scene,mascot:0}}
    }}));
    for(const ic3 of [true,false]){
      const restored=renderToStaticMarkup(createElement(CourseHome,{ic3,home:{
        course:ic3?course:{id:2,name:'Quản trị kho hàng và tồn kho'},lessons,stats:{count:0},
        ui:{enabled:true,widgets:['lessons'],flags:{ranking:false,testing:false},greeting:'Chào em!'}
      }}));
      assert.match(restored,ic3?/ic3-hero/:/port-scene/);
      assert.doesNotMatch(restored,/boo-scene|course-theme|tp-hero/);
    }
    assert.equal(render(6).match(/data-lesson-art=/g)?.length,6);
    assert.match(render(6),/noel-scene/);
    const html=render(7);
    assert.equal(html.match(/data-lesson-art=/g)?.length,6);
    assert.match(html,/boo-cat/);
    assert.doesNotMatch(html,/data-mode="testing"/);
    assert.equal(render(1).match(/data-lesson-art=/g)?.length,5);
    assert.match(render(7,[lessons[5]]),/data-lesson-art="5"/);
    const sticker=renderToStaticMarkup(createElement(SparkMessage,{body:'Cảm ơn '+catSticker}));
    assert.match(sticker,/Cảm ơn/);
    assert.match(sticker,/class="spark-cat"/);
    assert.ok(statSync('public/assets/lumi-spells.webp').size>0);
  }finally{delete globalThis.window;await server.close()}
});

for(const scene of [6,7])test('Lumi '+(scene===6?'Giáng sinh':'Halloween')+': lộ trình, ghi chú, kiểm tra, lịch sử và ngưỡng hiệu ứng',async()=>{
  const server=await createServer({configFile:false,esbuild:{jsx:'automatic'},server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
  globalThis.window={addEventListener(){}};
  globalThis.document={fullscreenEnabled:true};
  globalThis.location={pathname:'/study'};
  globalThis.matchMedia=()=>({matches:false});
  try{
    const load=name=>server.ssrLoadModule('/frontend/'+name+'.tsx');
    const {state}=await load('shared');
    const {Spell,updateCountdownWarning}=await load('halloween');
    const {Ic3Roadmap}=await load('ic3-roadmap');
    const {Attempt,History}=await load('student');
    const render=(component,props={})=>renderToStaticMarkup(createElement(component,props));
    const course={id:3,name:'IC3 Spark Level 3',size:30};
    const lessons=Array.from({length:6},(_,i)=>({number:i+1,count:i===5?9:30,pending:[],practiceAnswered:0}));
    const home={course,lessons,bank:159,ui:{enabled:true,flags:{},theme:{scene}}};
    Object.assign(state,{course,home,courses:[course],user:{id:1},lesson:1});
    const path=render(Ic3Roadmap,{home});
    const {PhoneStudy}=await server.ssrLoadModule('/frontend/phone.ts');
    const phone=(view,props={})=>renderToStaticMarkup(createElement(PhoneStudy.Provider,{value:true},createElement(view,props)));
    const phonePath=phone(Ic3Roadmap,{home});
    assert.match(phonePath,/ph-fest-art/);
    const {CourseHome}=await load('course-home');
    const portHome={...home,stats:{count:0},course:{...course,name:'Quản trị kho hàng và tồn kho'},ui:{
      ...home.ui,widgets:['lessons','stats'],greeting:'Chào em!',flags:{ranking:false,daily:false,badges:false},theme:{scene,mascot:0}
    }};
    const portView=phone(CourseHome,{home:portHome,ic3:false});
    assert.match(portView,/data-track="port"/);
    assert.match(portView,/class="port-mobile"/);
    assert.equal(portView.match(/data-port-lesson=/g)?.length,3);
    assert.doesNotMatch(render(CourseHome,{home:portHome,ic3:false}),/class="port-mobile"/);
    const {Voyage}=await load('voyage');
    const mapProps={home:portHome,modes:['training','testing'],tab:'training',search:'',levels:false};
    const mobileMap=phone(Voyage,mapProps);
    assert.match(mobileMap,/class="port-meter"/);
    assert.equal(mobileMap.match(/class="voy-stop"/g)?.length,5);
    assert.match(render(Voyage,mapProps),/class="voy-summary voy-glass"/);
    assert.doesNotMatch(portView,/ph-home|ph-hero/);
    assert.equal(phonePath.match(/class="ph-lesson"/g)?.length,6);
    assert.equal(phonePath.match(/class="ph-actions"/g)?.length,1);
    assert.doesNotMatch(path,/ph-actions/);
    assert.equal(path.match(/data-lesson-art=/g)?.length,6);
    assert.match(path,/data-lesson-art="5"/);
    state.attempt={id:2,mode:'training',course:3,lesson:1,size:1,position:0,questions:[{id:1,body:'Câu hỏi',options:['Một','Hai']}],marks:[],answers:[null]};
    const practice=render(Attempt);
    assert.match(phone(Attempt),/id="practice-notes"/);
    assert.match(practice,/id="practice-notes"/);
    assert.doesNotMatch(practice,/id="countdown"/);
    state.attempt={...state.attempt,mode:'testing',deadline:Date.now()+400000,answers:[1]};
    const exam=render(Attempt);
    assert.doesNotMatch(phone(Attempt),/id="practice-notes"/);
    assert.match(phone(Attempt),/id="countdown"/);
    assert.doesNotMatch(exam,/id="practice-notes"/);
    assert.match(exam,/id="countdown"/);
    assert.match(exam,/choice picked/);
    Object.assign(state,{course:portHome.course,courses:[portHome.course],home:portHome});
    const portExam=phone(Attempt);
    assert.match(portExam,/port-quiz-banner/);
    assert.match(portExam,/id="countdown"/);
    assert.match(portExam,/Tổng quan về kho/);
    assert.doesNotMatch(portExam,/id="practice-notes"/);
    assert.doesNotMatch(render(Attempt),/port-quiz-banner|focus-stage/);
    const originalExam=state.attempt;
    state.attempt={...originalExam,mode:'training',deadline:null};
    const portPractice=phone(Attempt);
    assert.match(portPractice,/id="practice-notes"/);
    assert.doesNotMatch(portPractice,/id="countdown"/);
    assert.doesNotMatch(phonePath,/port-quiz-banner/);
    Object.assign(state,{course,courses:[course],home,attempt:originalExam});
    for(const html of [practice,exam]){
      assert.match(html,/<b class="choice-letter">A<\/b>/);
      assert.doesNotMatch(html,/class="radio"|class="choice-letter">[A-Z]\./);
    }
    const timer={toggleAttribute(name,on){assert.equal(name,'data-urgent');this.urgent=on}};
    for(const n of [301,300,299,0,600]){
      updateCountdownWarning(timer,n);
      assert.equal(timer.urgent,n<=300);
    }
    state.history=[{id:1,mode:'testing',percent:3,size:30,wrong:29,correct:1,ended:Date.now(),duration:2700}];
    Object.assign(state,{historySearch:'',historyPage:0,historyLimit:10});
    const history=render(History);
    assert.match(history,/Lịch sử Testing/);
    assert.match(history,/Ôn lại 29 câu sai/);
    home.ui.theme.scene=1;
    assert.match(render(History),/Lịch sử Testing/);
    assert.equal(render(Spell,{percent:89}),'');
    assert.match(render(Spell,{percent:90}),/boo-spell/);
    assert.ok(statSync('public/assets/boo-notes.webp').size>0);
  }finally{
    for(const key of ['window','document','location','matchMedia'])delete globalThis[key];
    await server.close();
  }
});
