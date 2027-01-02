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

test('Chọn hình và biểu tượng chỉ hiện dấu chấm đúng sai sau khi trả bài',async()=>{
 const {DeviceChoices,PeripheralChoices}=await server.ssrLoadModule('/frontend/device-choices.tsx');
 const labels=['Trên bên trái','Trên bên phải','Dưới bên trái','Dưới bên phải'];
 for(const render of [
  graded=>createElement(PeripheralChoices,{labels,values:[0],expected:graded?[1,2]:[]}),
  ...[[101,labels],[115,Array.from('ABCDEFG',c=>'Vị trí '+c)],[121,Array.from('ABCDE',c=>'Vị trí '+c)]].map(
   ([id,options])=>graded=>createElement(DeviceChoices,{q:{image:'/assets/spark-level1-'+id+'.jpg',options},selected:0,correct:graded?1:undefined}))
 ]){
  const active=renderToStaticMarkup(render(false));
  assert.match(active,/device-choice picked[^>]*aria-pressed="true"/);
  assert.doesNotMatch(active,/device-status|Đã chọn|✓/);
  const review=renderToStaticMarkup(render(true));
  assert.match(review,/device-choice correct/);
  assert.match(review,/device-choice incorrect/);
  assert.match(review,/device-status/);
 }
});

test('Bảng phân loại hai hoặc nhiều cột hiển thị kết quả từng dòng',async()=>{
 const {StructuredAnswer,binarySummary}=await server.ssrLoadModule('/frontend/structured-answer.tsx');
 for(const labels of [['Phần mềm','Phần cứng'],['Phần mềm','Phần cứng','Khác']]){
  const q={id:1,options:['0,0','0,1'],interaction:{kind:'matrix',custom:true,labels,rows:['Email','Chuột']}};
  const render=correct=>renderToStaticMarkup(createElement(StructuredAnswer,{q,selected:0,correct,locked:true}));
  assert.doesNotMatch(render(undefined),/binary-review|br-fix|br-symbol/);
  const review=render(1);
  assert.match(review,/br-row br-right/);
  assert.match(review,/br-row br-wrong/);
  assert.match(review,/Em chọn <b>Phần mềm<\/b> → Đáp án đúng là <strong>Phần cứng<\/strong>/);
  assert.equal(review.match(/br-symbol/g).length,labels.length*2);
  assert.equal(review.match(/br-symbol br-hit/g).length,1);
  assert.equal(review.match(/br-symbol br-miss/g).length,1);
  assert.doesNotMatch(review,/br-symbol br-answer/);
  assert.match(renderToStaticMarkup(binarySummary(q,0,1)),/Đúng 1\/2 ý/);
 }
});

test('Xem từng ý Có/Không và Đúng/Sai chỉ sau khi có đáp án',async()=>{
 const {StructuredAnswer,binarySummary}=await server.ssrLoadModule('/frontend/structured-answer.tsx');
 for(const labels of [['Không','Có'],['Sai','Đúng']]){
  for(const compact of [true,false]){
   const q={id:8,options:compact?[]:['0,0,0','0,1,0','1,1,1'],interaction:{
    kind:'matrix',compact,rows:['Một','Hai','Ba'],labels}};
   const selected=compact?2:1;
   const render=props=>renderToStaticMarkup(createElement(StructuredAnswer,{q,selected,...props}));
   const badge=value=>renderToStaticMarkup(binarySummary(q,value,0));
   const review=render({locked:true,correct:0});
   assert.equal((review.match(/br-row br-right/g)||[]).length,2);
   assert.equal((review.match(/br-row br-wrong/g)||[]).length,1);
   assert.equal((review.match(/br-symbol br-unused/g)||[]).length,3);
   assert.doesNotMatch(review,/class="[^"]*\bempty\b/);
   assert.match(review,/br-symbol br-miss/);
   assert.doesNotMatch(review,/br-symbol br-answer/);
   assert.equal(render({locked:true,correct:0,selected:null}).match(/br-symbol br-answer/g).length,3);
   assert.ok(review.includes('Em chọn <b>'+labels[1]+'</b> → Đáp án đúng là <strong>'+labels[0]+'</strong>'));
   assert.match(badge(selected),/Đúng 2\/3 ý/);
   assert.match(badge(0),/Đúng 3\/3 ý/);
   assert.match(badge(compact?7:2),/Đúng 0\/3 ý/);
   assert.match(badge(null),/Chưa trả lời/);
   assert.equal((render({locked:true,correct:0,selected:null}).match(/br-row br-blank/g)||[]).length,3);
   assert.equal(binarySummary(q,selected,undefined),null);
   for(const locked of [false,true]){
    const hidden=render({locked});
    assert.match(hidden,/class="br-table"/);
    assert.doesNotMatch(hidden,/binary-review|Đáp án đúng|br-fix/);
    assert.equal((hidden.match(/role="radio"/g)||[]).length,6);
   }
   q.interaction.custom=true;
   assert.match(badge(selected),/2\/3/);
   assert.match(render({locked:true,correct:0}),/binary-review/);
  }
 }
});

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
  globalThis.sessionStorage={getItem:()=>JSON.stringify({user:1,course:4,admin:false,desktop:true,collapsed:true,folded:[],controls:{},page:'lessons'}),removeItem(){}};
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
  assert.doesNotMatch(view,/điểm|review-attempt|Chia sẻ với lớp|data-action="community"/);
  assert.match(view,/Chưa đạt/);
  assert.match(result('training',8,true,{scene:6,mascot:2}),/retry.webp/);
  assert.match(result('training',9),/Đã hoàn thành Training/);
  assert.doesNotMatch(result('training',9),/Chưa đạt|retry.webp/);
});
test('Testing keeps pass threshold, review permission and perfect score bonus',()=>{
  assert.match(result('testing',8),/Chưa đạt/);
  assert.doesNotMatch(result('testing',8),/Chia sẻ với lớp|data-action="community"/);
  assert.match(result('testing',9),/Đã qua bài/);
  assert.match(result('testing',9),/review-attempt.*data-id="42"/);
  assert.doesNotMatch(result('testing',8,false),/review-attempt/);
  const perfect=result('testing',10,true,{scene:7});
  assert.match(perfect,/nhân đôi điểm/);
  assert.match(perfect,/boo-spell/);
  assert.doesNotMatch(perfect,/review-attempt/);
});

test('Spark levels share the roadmap and show actual progress on short final lessons',async()=>{
  const {Ic3Roadmap}=await server.ssrLoadModule('/frontend/ic3-roadmap.tsx');
  for(const [level,bank] of [[1,98],[2,159],[3,159]]){
    const total=Math.ceil(bank/30);
    const lessons=Array.from({length:total},(_,i)=>({
      number:i+1,firstSlot:i*30+1,lastSlot:Math.min(bank,(i+1)*30),count:Math.min(30,bank-i*30),
      practiceAnswered:4,best:75,pending:i===total-1?['training']:[]
    }));
    const home={course:{id:level,name:'IC3 Spark Level '+level,size:30},bank,lessons};
    const html=renderToStaticMarkup(createElement(Ic3Roadmap,{home}));
    const locked=renderToStaticMarkup(createElement(Ic3Roadmap,{home:{...home,lessons:[{...lessons[1],lockedBy:1}]}}));
    assert.equal(locked.match(/<button[^>]*disabled[^>]*data-action="start"/g)?.length,2);
    assert.match(locked,/Đạt trên 70% Testing ở Bài 1/);
    assert.ok(html.includes('data-action="lesson-notes" data-lesson="'+total+'"'));
    assert.doesNotMatch(html,/road-reader/);
    for(const text of ['roadmap spark-road','Tiến độ Testing','75%',bank+' câu hỏi','Đã hoàn thành 0/'+total+' bài',
      'Câu '+lessons.at(-1).firstSlot+'–'+bank,'4/'+lessons.at(-1).count+' câu đã làm','Ghi chú','Training','Testing',
      'Lịch sử làm bài','Đạt từ 90% Testing để hoàn thành bài học.'])assert.ok(html.includes(text),text);
  }
});

test('Christmas IC3 shows a course banner, real lesson totals and actions without the course switcher',async()=>{
  const {Ic3Roadmap}=await server.ssrLoadModule('/frontend/ic3-roadmap.tsx');
  const render=(scene,flags={})=>renderToStaticMarkup(createElement(Ic3Roadmap,{
    coursePicker:createElement('button',null,'Đổi khóa học'),
    home:{course:{name:'IC3 Spark Level 3',id:1},bank:9,ui:{enabled:true,theme:{scene,mascot:0},flags},
      lessons:[{number:1,firstSlot:1,lastSlot:9,count:9,practiceAnswered:4,pending:['training']}]}
  }));
  const html=render(6);
  assert.match(html,/<b>Ghi chú<\/b>/);
  for(const label of ['Training','Testing','Lịch sử làm bài','Đạt từ 90% Testing để hoàn thành bài học.'])
    assert.ok(html.includes(label),label);
  assert.match(html,/1 bài học · 9 câu hỏi/);
  assert.match(html,/Bài 1 · Câu 1–9/);
  assert.match(html,/4\/9 câu đã làm/);
  assert.match(html,/Tiếp tục/);
  assert.doesNotMatch(html,/Đổi khóa học/);
  assert.doesNotMatch(render(6,{training:false}),/data-action="lesson-notes"/);
  assert.doesNotMatch(render(6,{testing:false}),/data-mode="testing"/);
  assert.doesNotMatch(render(7),/Đổi khóa học/);
});

test('Spark LV1 matching handles swaps, incomplete answers, grading and the question sidebar',async()=>{
  const {Attempt}=await server.ssrLoadModule('/frontend/student.tsx');
  const {pairDefinition}=await server.ssrLoadModule('/frontend/matching-puzzle.tsx');
  const {encodeChoice}=await import('./answer-code.mjs');
  const rows=['Phần cứng (Hardware)','Chương trình (Program)','Công nghệ di động (Mobile)','Thiết bị (Device)'];
  const labels=['Chỉ dẫn','Thiết bị','Bộ phận hữu hình','Di động'];
  const q={id:12,body:'Ghép nối',interaction:{kind:'select',distinct:true,rows,labels},
    options:['2,0,3,1','0,2,3,1'],answer:0,explanation:'Đã ghép đủ.'};
  let values=[-1,-1,-1,-1];
  for(const [i,v] of [[1,2],[0,0],[2,3],[0,2]]){
    values=pairDefinition(values,i,v);
    assert.equal(encodeChoice(q,values),-1);
  }
  assert.deepEqual(values,[2,0,3,-1]);
  assert.deepEqual(pairDefinition(values,0,-1),[-1,0,3,-1]);
  const correct=encodeChoice(q,pairDefinition(values,3,1));
  assert.equal(correct,0);
  const course={id:5,name:'IC3 Spark Level 1',size:30};
  const attempt={id:1,mode:'training',course:5,lesson:1,size:30,position:11,
    questions:Array.from({length:30},(_,i)=>({...q,id:i+1})),answers:Array(30).fill(null),marks:[]};
  Object.assign(state,{course,courses:[course],home:{course,ui:{flags:{}}},attempt,user:{id:1}});
  const view=()=>renderToStaticMarkup(createElement(Attempt));
  const initial=view();
  assert.match(initial,/attempt-side.*navigator.*id="practice-notes"/s);
  assert.match(initial,/class="note-title"/);
  assert.doesNotMatch(initial,/note-toggle|Thu gọn ghi chú/);
  assert.doesNotMatch(initial,/focus-list|puzzle-slot right/);
  assert.equal(initial.match(/class="number-key /g)?.length,30);
  assert.equal(initial.match(/class="puzzle-card"/g)?.length,4);
  attempt.answers[11]=correct;
  assert.equal(view().match(/puzzle-slot filled right/g)?.length,4);
  assert.doesNotMatch(view(),/Kết quả đúng/);
  attempt.answers[11]=1;
  assert.equal(view().match(/puzzle-slot filled wrong/g)?.length,2);
  assert.match(view(),/Em chọn.*Kết quả đúng/s);
  assert.equal(view().match(/class="puzzle-solution"/g)?.length,4);
  attempt.mode='testing';
  delete q.answer;
  assert.doesNotMatch(view(),/practice-notes|filled wrong|filled right|puzzle-solution/);
  const media=globalThis.matchMedia;
  try{
    globalThis.matchMedia=()=>({matches:false});
    assert.match(view(),/focus-list/);
    assert.doesNotMatch(view(),/attempt-side/);
  }finally{globalThis.matchMedia=media}
});

test('LV1 lessons 2–4 use shuffled diagram indices without revealing Testing answers',async()=>{
  const {readFileSync}=await import('node:fs');
  const bank=JSON.parse(readFileSync(new URL('./data/ic3-spark-level-1.json',import.meta.url))).flat();
  const {choices}=await server.ssrLoadModule('/frontend/student.tsx');
  const {isDevicePuzzle}=await server.ssrLoadModule('/frontend/matching-puzzle.tsx');
  let diagrams=0;
  for(const [i,item] of bank.entries()){
    if(i<30)continue;
    if(item.kind==='select'){
      assert.ok(isDevicePuzzle({interaction:{kind:'select',distinct:true,rows:item.rows,labels:item.labels}}));
    }
    if(!item.image||item.kind)continue;
    diagrams++;
    const q={id:i+1,body:item.body,image:item.image,options:item.labels.slice().reverse()};
    const answer=q.options.indexOf(item.labels[item.solution[0]]);
    const view=renderToStaticMarkup(choices(q,answer,null,'choose'));
    assert.equal((view.match(/class="lv-target/g)||[]).length,q.options.length);
    assert.doesNotMatch(view,/lv-check[^>]*>×|class="lv-target[^"]*(incorrect|correct)/);
    for(let n=0;n<q.options.length;n++)assert.ok(view.includes('data-index="'+n+'"'));
    const graded=renderToStaticMarkup(choices(q,answer,{answer},'read-only',true));
    assert.match(graded,new RegExp('class="lv-target[^"]* correct"[^>]*data-index="'+answer+'"'));
  }
  assert.equal(diagrams,11);
});

for(const level of [2,3])test('Spark LV'+level+' keeps Testing keys hidden for visual, matching and ordering questions',async()=>{
  const {readFileSync}=await import('node:fs');
  const bank=JSON.parse(readFileSync(new URL('./data/ic3-spark-level-'+level+'.json',import.meta.url))).flat();
  const {choices}=await server.ssrLoadModule('/frontend/student.tsx');
  const previous=state.course;
  state.course={id:4+level,name:'IC3 Spark Level '+level};
  let diagrams=0,puzzles=0,matrices=0;
  try{
    for(const [i,item] of bank.entries()){
      const {body,image,kind,labels,rows=[],solution}=item;
      const distinct=kind==='select'&&rows.length===labels.length&&new Set(solution).size===rows.length;
      const q={id:i+1,body,image,options:kind?[solution.join(',')]:labels.slice().reverse(),
        interaction:kind?{kind,labels,rows,distinct,limit:item.limit}:undefined};
      const html=renderToStaticMarkup(choices(q,null,null,'choose'));
      assert.doesNotMatch(html,/puzzle-solution|lv-check|lv-target (correct|incorrect)|answer-mark is-right/);
      if(distinct){
        puzzles++;
        assert.equal(html.match(/class="puzzle-card"/g)?.length,rows.length);
        assert.match(html,/level3-puzzle/);
      }else if(kind==='matrix'){
        matrices++;
        assert.equal(html.match(/role="radio"/g)?.length,labels.length*rows.length);
        assert.match(html,/binary-answer/);
        assert.ok(html.indexOf('>'+labels[0]+'</th>')<html.indexOf('>'+labels[1]+'</th>'));
      }else if((level===2?[45,49,52,53,54]:[27,110]).includes(i+1)){
        diagrams++;
        assert.equal(html.match(/class="lv-target/g)?.length,labels.length);
        const answer=q.options.indexOf(labels[solution[0]]);
        assert.match(renderToStaticMarkup(choices(q,answer,{answer},'read-only',true)),
          new RegExp('class="lv-target[^"]* correct"[^>]*data-index="'+answer+'"'));
      }else assert.doesNotMatch(html,/level3-puzzle|lv-browser3|lv-reactions/);
    }
    assert.deepEqual([diagrams,puzzles,matrices],level===2?[5,13,33]:[2,24,39]);
  }finally{state.course=previous}
});

test('Admin matching pairs survive editing and render as cards outside Spark too',async()=>{
  const {QuestionEditor,questionPayload,questionType}=await server.ssrLoadModule('/frontend/question-editor.tsx');
  const {QuestionPreview}=await server.ssrLoadModule('/frontend/question-bank.tsx');
  const pairs=[{left:'Bàn phím',right:'Nhập văn bản'},{left:'Loa',right:'Phát âm thanh'}];
  const payload=pairs=>questionPayload(JSON.stringify({format:'matching',pairs}));
  const {solution,...interaction}=payload(pairs);
  assert.throws(()=>payload([pairs[0],pairs[0]]),/trùng/);
  assert.throws(()=>payload(pairs.slice(1)),/2–7/);
  assert.throws(()=>payload([...pairs,{left:' ',right:'Chữ'}]),/Nhập đủ/);
  const item={id:100,body:'Ghép thiết bị',interaction,options:['0,1','1,0'],answer:1,lesson:1};
  assert.deepEqual(solution,[1,0]);
  assert.equal(questionType(item),'matching');
  assert.equal(questionType({...item,interaction:{...interaction,puzzle:false}}),'select');
  const html=renderToStaticMarkup(createElement(QuestionEditor,{item}));
  assert.match(html,/Thêm cặp/);
  assert.match(html,/Bàn phím<\/textarea>.*Nhập văn bản<\/textarea>.*Loa<\/textarea>.*Phát âm thanh<\/textarea>/s);
  const view=renderToStaticMarkup(createElement(QuestionPreview,{questions:[item],initial:0,ascending:true}));
  assert.equal(view.match(/class="puzzle-card"/g)?.length,2);
  assert.doesNotMatch(view,/puzzle-solution/);
});

test('Course shelf displays supplied progress, missing reports and completion without changing lesson locks',async()=>{
  const {CourseShelf}=await server.ssrLoadModule('/frontend/course-shelf.tsx');
  const {Ic3Roadmap}=await server.ssrLoadModule('/frontend/ic3-roadmap.tsx');
  const courses=[1,2,3].map(id=>({id,major:1,majorName:'Tin học quốc tế',name:'IC3 Spark Level '+id}));
  const values=[0,100,undefined];
  const coursePicker=createElement(CourseShelf,{courses,user:7,selected:1,
    group:(items,card)=>items.map(c=>card(c,values[c.id-1],null))});
  const home={course:courses[0],bank:9,lessons:[{number:2,count:9,lockedBy:1,pending:[],best:50}]};
  const html=renderToStaticMarkup(createElement(Ic3Roadmap,{home,coursePicker}));
  assert.match(html,/Môn học của em/);
  assert.match(html,/Tiến độ IC3 Spark Level 1" max="100" value="0"/);
  assert.match(html,/Tiến độ IC3 Spark Level 2" max="100" value="100"/);
  assert.match(html,/Chưa có dữ liệu tiến độ/);
  assert.equal(html.match(/🏆 Hoàn thành/g)?.length,1);
  assert.equal(html.match(/<button[^>]*disabled[^>]*data-action="start"/g)?.length,2);
  assert.match(html,/Điểm Testing cao nhất bài 2/);
});

test('Saved missions use Training and Testing labels without resetting policy values',async()=>{
  const {policy}=await import('./progression.mjs');
  const tasks=['training','testing'].map((id,i)=>({id,title:i?'Hoàn thành kiểm tra':'Làm bài tập',target:4,coins:17,xp:21,enabled:false}));
  const saved={version:9,body:JSON.stringify({tasks})};
  const current=policy(()=>saved);
  assert.equal(current.version,9);
  for(const task of tasks)assert.deepEqual(current.tasks.find(t=>t.id===task.id),
    {...task,title:task.id==='training'?'Làm Training':'Hoàn thành Testing'});
});
