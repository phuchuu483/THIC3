import {sampleText,parseBulkQuestions} from './frontend/bulk-questions.ts';
import {existsSync,readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';

test('Tạo, sửa và chấm các kiểu câu hỏi', async () => {
  process.env.STUDY_DB = ':memory:';
  process.env.HOST = '127.0.0.1';
  delete process.env.STUDY_ADMIN_PASSWORD;
  const { handleRequest } = await import('./server.mjs');
  const server = createServer(handleRequest);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const login = async (username, password) => {
    const r = await fetch(origin + '/api/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    assert.equal(r.status, 200);
    return r.headers.get('set-cookie').split(';')[0];
  };
  const request = async (cookie, path, body, status = 200, method = body ? 'POST' : 'GET') => {
    const r = await fetch(origin + '/api' + path, {
      method,
      headers: { cookie, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    const result = await r.json();
    assert.equal(r.status, status, JSON.stringify(result));
    return result;
  };
  try {
    const admin=await login('admin','1');
    const major=(await request(admin,'/admin/data')).courses[0].major;
    const courseData={major,name:'Kiểm tra kiểu câu'};
    for(const size of [19,20.5,51])await request(admin,'/admin/courses',{...courseData,size},400);
    const {id:course}=await request(admin,'/admin/courses',{...courseData,size:20});
    for(const size of [19,51,50,20])await request(admin,'/admin/courses/'+course,{...courseData,size},size===19||size===51?400:200,'PUT');
    const specs=[
      {kind:'choice',labels:['A','B','C'],solution:[1]},
      {kind:'choice',labels:['A','B','C','D'],solution:[3,1]},
      {kind:'matrix',labels:['Đúng','Sai'],rows:['A','B'],solution:[1,0]},
      {kind:'matrix',labels:['Có','Không'],rows:['A'],solution:[0]},
      {kind:'select',labels:['A','B','C'],rows:['X','Y'],solution:[2,0],distinct:true},
      {kind:'select',labels:['A','B'],rows:['X','Y'],solution:[0,0]},
      {kind:'select',distinct:true,puzzle:true,labels:['Y','Z','X'],rows:['One','Two','Three'],solution:[2,0,1]},
      {kind:'matrix',custom:true,labels:['A','B','C','D','E'],rows:['R1','R2','R3','R4','R5'],solution:[0,3,1,2,4]}
    ];
    const answers=['B','1,3','1,0','0','2,0','0,0','2,0,1','0,3,1,2,4'];
    const payload=(answerSpec,i)=>({course,body:'Câu '+i,explanation:'Giải thích',answerSpec});
    const path='/admin/questions';
    const ids=[];
    for(const [i,spec] of specs.entries()){
      const {id}=await request(admin,path,payload(spec,i));
      ids.push(id);
    }
    const readSkill=async()=> (await request(admin,'/admin/data')).questions.find(q=>q.id===ids[0]).skill;
    const setSkill=(skill,status=200)=>request(admin,path+'/'+ids[0],{...payload(specs[0],0),skill},status,'PUT');
    await setSkill(5);
    assert.equal(await readSkill(),5);
    await setSkill(8,400);
    assert.equal(await readSkill(),5);
    await setSkill(0);
    assert.equal(await readSkill(),0);
    for(const invalid of [
      {...specs[0],solution:[]},{...specs[1],solution:[1,1]},{...specs[2],solution:[1]},
      {...specs[4],puzzle:true},{...specs[6],rows:['One','One','Three']},{...specs[6],distinct:false},
      {...specs[4],solution:[1,1]},{...specs[4],solution:[0,3]},
      {...specs[2],rows:Array(27).fill('A'),solution:Array(27).fill(0)}
    ])await request(admin,path,payload(invalid,1),400);
    for(const mode of ['training','testing','mock']){
      let prior=ids.map((id,i)=>({id,options:specs[i].labels}));
      for(let round=0;round<(mode==='mock'?1:3);round++){
        const start=()=>request(admin,'/attempts',{course,mode,lesson:1});
        const a=await start();
        assert.equal(a.questions.length,specs.length);
        const expected=[];
        for(const [index,q] of a.questions.entries()){
          const i=ids.indexOf(q.id),spec=specs[i];
          if(spec.puzzle)assert.equal(q.interaction.puzzle,true);
          const visible=q.interaction?.labels??q.options;
          const prev=prior.find(p=>p.id===q.id);
          const before=prev.interaction?.labels??prev.options;
          if(mode==='training')assert.equal(q.id,ids[index]);
          if(mode==='testing')assert.notEqual(q.id,prior[index].id);
          if(spec.kind==='matrix'&&!spec.custom)assert.deepEqual(visible,spec.labels);
          else if(mode!=='mock')assert.ok(visible.every((v,j)=>v!==before[j]));
          const rows=q.interaction?.rows??[];
          const beforeRows=prev.interaction?.rows??spec.rows;
          if(mode!=='mock'&&rows.length>1)assert.ok(rows.every((v,j)=>v!==beforeRows[j]));
          const ordered=rows.length?rows.map(row=>spec.solution[spec.rows.indexOf(row)]):spec.solution;
          const positions=ordered.map(n=>visible.indexOf(spec.labels[n]));
          if(q.interaction?.kind==='multi')positions.sort((a,b)=>a-b);
          const correct=q.interaction?q.options.indexOf(positions.join(',')):positions[0];
          expected.push(correct);
          assert.ok(correct>=0);
          if(mode==='training')assert.equal(q.answer,correct);
          else assert.equal(q.answer,undefined);
          const choice=i===1&&mode==='testing'?(correct+1)%q.options.length:correct;
          await request(admin,'/attempts/'+a.id,{index,choice},200,'PATCH');
          if(index===0){
            const resumed=await start();
            assert.equal(resumed.id,a.id);
            assert.equal(resumed.answers[0],choice);
            const layout=q=>[q.id,q.options,q.interaction];
            assert.deepEqual(resumed.questions.map(layout),a.questions.map(layout));
          }
        }
        const result=await request(admin,'/attempts/'+a.id+'/submit',{});
        assert.equal(result.correct,mode==='testing'?specs.length-1:specs.length);
        assert.deepEqual(result.questions.map(q=>q.answer),expected);
        prior=a.questions;
      }
    }
    for(const mode of ['training','testing','mock']){
      const a=await request(admin,'/attempts',{course,mode,lesson:1});
      const url='/attempts/'+a.id;
      const index=a.questions.findLastIndex(q=>q.interaction?.kind==='matrix');
      const choice=mode==='training'?a.questions[index].answer:0;
      const partial=await request(admin,url,{position:index,index,choice},200,'PATCH');
      assert.equal(partial.position,index);
      assert.equal(partial.answers[index],choice);
      if(mode!=='training')await request(admin,url,{index,choice:null},200,'PATCH');
      const result=await request(admin,url+'/submit',{});
      assert.equal(result.answers.filter(x=>x===null).length,a.size-(mode==='training'?1:0));
      assert.equal(result.wrong,a.size-result.correct);
      assert.equal(result.correct,mode==='training'?1:0);
      const saved=await request(admin,url);
      assert.deepEqual(saved.answers,result.answers);
      assert.equal(saved.wrong,result.wrong);
    }
    for(const [i,spec] of specs.entries()){
      await request(admin,path+'/'+ids[i],payload(specs[(i+1)%specs.length],i),200,'PUT');
    }
    const after=(await request(admin,'/admin/data')).questions.filter(q=>q.course===course);
    for(const [i,q] of after.entries())assert.equal(q.options[q.answer],answers[(i+1)%answers.length]);
    assert.equal(after[0].interaction.limit,2);
    assert.equal(after.at(-1).interaction,undefined);
    const large={...specs.at(-1),rows:['R0','R1','R2','R3','R4','R5','R6'],solution:[0,1,2,3,4,0,1]};
    await request(admin,path+'/'+ids[0],payload(large,0),200,'PUT');
    const attempt=await request(admin,'/attempts',{course,mode:'training',lesson:1});
    const q=attempt.questions[0];
    assert.ok(q.interaction.compact);
    const code=q.interaction.rows.reduce((v,row)=>v*5+q.interaction.labels.indexOf(large.labels[large.solution[large.rows.indexOf(row)]]),0);
    assert.equal(q.answer,code);
    await request(admin,'/attempts/'+attempt.id,{index:0,choice:code},200,'PATCH');
    for(let index=1;index<attempt.questions.length;index++)await request(admin,'/attempts/'+attempt.id,{index,choice:attempt.questions[index].answer},200,'PATCH');
    assert.equal((await request(admin,'/attempts/'+attempt.id+'/submit',{})).correct,specs.length);
    const bank=JSON.parse(readFileSync(new URL('./data/ic3-spark-level-3.json',import.meta.url),'utf8')).flat();
    const spark=(await request(admin,'/admin/courses',{major,name:'IC3 Spark Level 3',size:42})).id;
    const questions=bank.map(q=>({
      body:q.body,explanation:q.explanation,
      answerSpec:{kind:q.kind==='multi'||!q.kind?'choice':q.kind,labels:q.labels,rows:q.rows??[],solution:q.solution,
        distinct:q.kind==='select'&&q.labels.length===q.rows.length&&new Set(q.solution).size===q.rows.length}
    }));
    for(let i=0;i<questions.length;i+=10)await request(admin,path+'/bulk',{course:spark,questions:questions.slice(i,i+10)});
    const saved=(await request(admin,'/admin/data')).questions.filter(q=>q.course===spark);
    assert.equal(saved.length,bank.length);
    for(const [i,q] of saved.entries()){
      const source=bank[i];
      assert.equal(q.options[q.answer],source.kind?source.solution.join(','):source.labels[source.solution[0]]);
      if(source.kind)assert.deepEqual(q.interaction.labels,source.labels);
    }
    for(let lesson=1;lesson<=4;lesson++){
      const attempt=await request(admin,'/attempts',{course:spark,mode:'training',lesson});
      if(lesson===4){
        for(const index of [24,25,26])await request(admin,'/attempts/'+attempt.id,{index,choice:0},200,'PATCH');
      }
      const offset=(lesson-1)*42;
      assert.equal(attempt.questions.length,Math.min(42,bank.length-offset));
      for(const [i,q] of attempt.questions.entries()){
        const source=bank[offset+i];
        assert.equal(q.id,saved[offset+i].id);
        const expected=source.solution.map(n=>source.labels[n]);
        const result=q.interaction?q.options[q.answer].split(',').map(n=>q.interaction.labels[Number(n)]):[q.options[q.answer]];
        if(source.kind==='multi'){result.sort();expected.sort();}
        if(source.kind==='matrix'||source.kind==='select'){
          assert.deepEqual(q.interaction.rows.map((r,j)=>[r,result[j]]).sort(),source.rows.map((r,j)=>[r,expected[j]]).sort());
        }else assert.deepEqual(result,expected);
      }
    }
    const roadmap=async()=> (await request(admin,'/courses/'+spark)).lessons;
    assert.deepEqual((await roadmap()).map(l=>l.practiceAnswered),[0,0,0,3]);
    await request(admin,'/admin/courses/'+spark,{major,name:'IC3 Spark Level 3',size:30},200,'PUT');
    const regrouped=await roadmap();
    assert.deepEqual(regrouped.map(l=>l.count),[30,30,30,30,30,9]);
    assert.deepEqual(regrouped.map(l=>l.practiceAnswered),[0,0,0,0,0,3]);
    assert.equal(regrouped[5].firstSlot,151);
    assert.equal(regrouped[5].lastSlot,159);
    assert.deepEqual(regrouped[0].pending,[]);
    const resized=await request(admin,'/attempts',{course:spark,mode:'training',lesson:1});
    assert.equal(resized.questions.length,30);
    assert.equal((await request(admin,'/attempts',{course:spark,mode:'training',lesson:1})).id,resized.id);
    const repeat=await request(admin,'/attempts',{course:spark,mode:'training',lesson:6});
    await request(admin,'/attempts/'+repeat.id,{index:0,choice:0},200,'PATCH');
    await request(admin,'/attempts/'+repeat.id+'/submit',{});
    assert.equal((await roadmap())[5].practiceAnswered,3);
    for(const level of [1,2]){
      await request(admin,'/admin/courses/'+spark,{major,name:'IC3 Spark Level '+level,size:30},200,'PUT');
      const last=(await roadmap())[5];
      assert.deepEqual([last.firstSlot,last.lastSlot,last.practiceAnswered],[151,159,3]);
    }
    await request(admin,'/admin/courses/'+spark,{major,name:'IC3 Spark Level 3',size:30},200,'PUT');
    const learnerData={fullName:'Test Spark',username:'sparksteps',role:'user',password:'TestSpark123',confirm:'TestSpark123',grants:[spark]};
    await request(admin,'/admin/users',learnerData);
    const student=await login(learnerData.username,learnerData.password);
    const enter=(mode,lesson,status=200)=>request(student,'/attempts',{course:spark,lesson,mode},status);
    const progress=async()=> (await request(student,'/courses/'+spark)).lessons;
    for(const level of [1,2,3]){
      await request(admin,'/admin/courses/'+spark,{major,name:'IC3 Spark Level '+level,size:30},200,'PUT');
      assert.equal((await progress())[1].lockedBy,1);
      await enter('training',2,403);
      await enter('testing',2,403);
    }
    const train=await enter('training',1);
    const solution=new Map(train.questions.map(q=>[q.id,q]));
    const submit=async(a,n)=>{
      for(let index=0;index<n;index++){
        const q=a.questions[index],key=solution.get(q.id);
        let choice;
        if(!q.interaction)choice=q.options.indexOf(key.options[key.answer]);
        else{
          const spec=q.interaction,src=key.interaction;
          const mapped=key.options[key.answer].split(',').map(v=>spec.labels.indexOf(src.labels[v]));
          choice=q.options.indexOf((spec.kind==='multi'?mapped.sort((a,b)=>a-b):spec.rows.map(r=>mapped[src.rows.indexOf(r)])).join(','));
        }
        assert.ok(choice>=0);
        await request(student,'/attempts/'+a.id,{index,choice},200,'PATCH');
      }
      return request(student,'/attempts/'+a.id+'/submit',{});
    };
    assert.equal((await submit(train,30)).correct,30);
    assert.equal((await progress())[0].best,0);
    await enter('training',2,403);
    assert.equal((await submit(await enter('testing',1),21)).percent,70);
    await enter('testing',2,403);
    assert.equal((await submit(await enter('testing',1),22)).correct,22);
    await submit(await enter('testing',1),0);
    const levels=await progress();
    assert.ok(levels[0].best>70);
    assert.equal(levels[0].completed,false);
    assert.equal((await submit(await enter('testing',1),27)).percent,90);
    assert.equal((await progress())[0].completed,true);
    assert.equal(levels[1].lockedBy,undefined);
    assert.equal(levels[2].lockedBy,2);
    await enter('training',2);
    await enter('testing',2);
    await enter('training',3,403);
    const batch=path+'/batch';
    const copies=[];
    for(const spec of specs.slice(0,2)){
      const {id}=await request(admin,path,{...payload(spec,42),copyFrom:ids[0]});
      assert.ok(!ids.includes(id));
      copies.push(id);
    }
    const selected=async()=> (await request(admin,'/admin/data')).questions.filter(q=>copies.includes(q.id));
    await request(admin,batch,{operation:'lock',ids:copies});
    assert.deepEqual((await selected()).map(q=>q.active),[0,0]);
    await request(admin,batch,{operation:'open',ids:copies});
    assert.deepEqual((await selected()).map(q=>q.active),[1,1]);
    await request(admin,batch,{operation:'delete',ids:[copies[0],copies[0]]},400);
    await request(admin,batch,{operation:'delete',ids:[copies[0],99999999]},409);
    assert.equal((await selected()).length,2);
    await request(admin,batch,{operation:'delete',ids:copies});
    assert.equal((await selected()).length,0);
    assert.ok((await request(admin,path,payload(specs[0],43))).id>Math.max(...copies));
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Mẫu hàng loạt, định dạng cũ và lỗi ghi rõ số câu',()=>{
 const file=readFileSync(new URL('./mau-nhap-cau-hoi.txt',import.meta.url),'utf8');
 assert.equal(file.trim().replaceAll('\r\n','\n'),sampleText);
 const rows=parseBulkQuestions(file);
 assert.equal(rows.length,6);
 assert.equal(rows[0].answer,0);
 assert.equal(rows[0].source,'Tin học cơ bản');
 assert.deepEqual(rows.slice(1).map(q=>q.answerSpec.solution),[[0,2],[0,1],[0,1],[1,2,0],[0,3,1,2,4]]);
 assert.equal(rows[4].answerSpec.distinct,true);
 assert.throws(()=>parseBulkQuestions(sampleText.replace('A, C','A, A')),/Câu 2/);
 assert.throws(()=>parseBulkQuestions(sampleText.replace('Đúng, Sai','Sai')),/Câu 3/);
 assert.throws(()=>parseBulkQuestions(sampleText.replace('B, C, A','B, C, B')),/Câu 5/);
 const repeat=sampleText.replace('Không lặp: Có','Không lặp: Không').replace('B, C, A','B, C, B');
 assert.deepEqual(parseBulkQuestions(repeat)[4].answerSpec.solution,[1,2,1]);
 assert.equal(parseBulkQuestions('Câu cũ\nA) Trái\nB) Phải\nĐáp án: b\nGiải thích: Ví dụ')[0].answer,1);
});

test('Ngân hàng câu hỏi, tìm kiếm không dấu, lọc theo ID, xem thử và giữ cột ngành khi lọc',async()=>{
  const {createServer}=await import('vite');
  const {createElement}=await import('react');
  const {renderToStaticMarkup}=await import('react-dom/server');
  const server=await createServer({configFile:false,esbuild:{jsx:'automatic'},server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
  globalThis.location={pathname:'/admin'};
  globalThis.window=globalThis.document={addEventListener(){}};
  globalThis.matchMedia=()=>({matches:false});
  try{
    const {state}=await server.ssrLoadModule('/frontend/shared.tsx');
    const {filterBank,QuestionBank,QuestionPreview,shortQuestion}=await server.ssrLoadModule('/frontend/question-bank.tsx');
    const q={id:36,slot:2,body:'Đây là câu hỏi',active:1,lesson:1,course:1,courseName:'IC3',majorName:'Tin học',options:['A','B'],answer:0};
    const scoped=[q,{...q,id:360,slot:1,body:'Câu khác',active:0}];
    state.adminData={majors:[{id:1,name:q.majorName}],courses:[{id:1,major:1,name:q.courseName}],questions:scoped};
    for(const search of ['36','ID: 36','day la cau hoi']){
      state.search=search;
      assert.deepEqual(filterBank(scoped).map(row=>row.id),[36]);
    }
    state.search='';
    state.questionStatus='0';
    assert.deepEqual(filterBank(scoped).map(row=>row.id),[360]);
    state.questionStatus='';
    const render=()=>renderToStaticMarkup(createElement(QuestionBank,{scoped}));
    function checkMajor(html){
      assert.match(html,/<th class="bank-major" scope="col">Ngành học<\/th>/);
      assert.equal(html.match(/class="bank-meta bank-major"><span>Tin học<\/span>/g)?.length,2);
    }
    checkMajor(render());
    state.questionMajor=1;
    const byMajor=render();
    checkMajor(byMajor);
    assert.match(byMajor,/<th>Môn học<\/th>/);
    state.questionCourse=1;
    const html=render();
    checkMajor(html);
    assert.doesNotMatch(html,/<th>Môn học<\/th>/);
    assert.match(html,/>STT ↑/);
    assert.match(html,/<td>1<\/td>.*?data-id="360"/);
    assert.match(html,/<td>2<\/td>.*?data-id="36"/);
    const prefix='Em hãy chọn Có nếu là lợi ích của việc cộng tác';
    assert.equal(shortQuestion(prefix+' và chọn Không nếu không phải.'),prefix+'...');
    assert.equal(shortQuestion('Câu ngắn?'),'Câu ngắn?');
    state.limit=1;state.tablePage=1;
    assert.match(render(),/<td>2<\/td>.*?data-id="36"/);
    state.questionAscending=false;
    assert.match(render(),/<td>1<\/td>.*?data-id="360"/);
    state.tablePage=0;state.search='day la';
    assert.match(render(),/<td>1<\/td>.*?data-id="36"/);
    for(const action of ['preview-question','copy-question','edit-item','delete-item','toggle-status'])assert.ok(html.includes('data-action="'+action+'"'));
    const preview=(initial,ascending)=>renderToStaticMarkup(createElement(QuestionPreview,{questions:scoped,initial,ascending}));
    const first=preview(0,true);
    assert.match(first,/Câu trả lời/);
    assert.match(first,/Câu 1<\/small>/);
    assert.match(first,/data-step="-1" disabled/);
    assert.match(first,/data-action="close-modal"/);
    assert.doesNotMatch(first,/Làm lại/);
    assert.match(preview(1,true),/data-step="1" disabled/);
    assert.match(preview(1,false),/Câu 1<\/small>/);
    assert.ok(existsSync('public/assets/question-kitten.webp'));
    state.questionAscending=true;state.search='';state.limit=10;
    const bank=Array.from({length:159},(_,i)=>({...q,id:500+((i*7)%159),slot:i+1,lesson:1+Math.floor(i/30),body:'Vị trí '+(i+1)}));
    bank.sort((a,b)=>a.id-b.id);
    const ordered=filterBank(bank);
    assert.deepEqual(ordered.map(q=>q.slot),Array.from({length:159},(_,i)=>i+1));
    const renderBank=()=>renderToStaticMarkup(createElement(QuestionBank,{scoped:bank}));
    assert.match(renderBank(),/<td>1<\/td><td class="bank-text"><button title="Vị trí 1"/);
    state.tablePage=3;
    assert.match(renderBank(),/<td>31<\/td><td class="bank-text"><button title="Vị trí 31"/);
    const previewBank=(initial,ascending)=>renderToStaticMarkup(createElement(QuestionPreview,{questions:filterBank(bank),initial,ascending}));
    assert.match(previewBank(0,true),/Câu 1<\/small>.*Bài 1.*Vị trí 1</);
    state.questionAscending=false;state.tablePage=0;
    assert.match(previewBank(158,false),/Câu 1<\/small>.*Bài 1.*Vị trí 1</);
    assert.match(renderBank(),/<td>159<\/td><td class="bank-text"><button title="Vị trí 159"/);
    for(const [file,component] of [['course-directory','CourseDirectory'],['major-directory','MajorDirectory']]){
      const module=await server.ssrLoadModule('/frontend/'+file+'.tsx');
      assert.match(renderToStaticMarkup(createElement(module[component],{data:state.adminData})),/class="directory-search"/);
    }
    assert.match(html,/class="directory-search"/);
  }finally{
    await server.close();
    for(const key of ['location','window','document','matchMedia'])delete globalThis[key];
  }
});

test('Xem trước chỉ đóng khi bấm ngoài khung, không đóng khi bấm nội dung hoặc mép',async()=>{
  const {outsideDialog}=await import('./frontend/admin-drafts.ts');
  const dialog={getBoundingClientRect:()=>({left:40,top:20,right:840,bottom:600})};
  const outside=(clientX,clientY,target=dialog)=>outsideDialog({clientX,clientY,target},dialog);
  assert.equal(outside(40,20),false);
  assert.equal(outside(840,600),false);
  assert.equal(outside(300,50),false);
  assert.equal(outside(39,200),true);
  assert.equal(outside(120,601),true);
  assert.equal(outside(10,10,{}),false);
});
