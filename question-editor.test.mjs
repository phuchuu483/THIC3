import {sampleText,parseBulkQuestions} from './frontend/bulk-questions.ts';
import {readFileSync} from 'node:fs';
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
    const {id:course}=await request(admin,'/admin/courses',{major,name:'Kiểm tra kiểu câu',size:10});
    const specs=[
      {kind:'choice',labels:['A','B','C'],solution:[1]},
      {kind:'choice',labels:['A','B','C','D'],solution:[3,1]},
      {kind:'matrix',labels:['Đúng','Sai'],rows:['A','B'],solution:[1,0]},
      {kind:'matrix',labels:['Có','Không'],rows:['A'],solution:[0]},
      {kind:'select',labels:['A','B','C'],rows:['X','Y'],solution:[2,0],distinct:true},
      {kind:'select',labels:['A','B'],rows:['X','Y'],solution:[0,0]},
      {kind:'matrix',custom:true,labels:['A','B','C','D','E'],rows:['R1','R2','R3','R4','R5'],solution:[0,3,1,2,4]}
    ];
    const answers=['B','1,3','1,0','0','2,0','0,0','0,3,1,2,4'];
    const payload=(answerSpec,i)=>({course,body:'Câu '+i,explanation:'Giải thích',answerSpec});
    const path='/admin/questions';
    const ids=[];
    for(const [i,spec] of specs.entries()){
      const {id}=await request(admin,path,payload(spec,i));
      ids.push(id);
    }
    for(const invalid of [
      {...specs[0],solution:[]},{...specs[1],solution:[1,1]},{...specs[2],solution:[1]},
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
