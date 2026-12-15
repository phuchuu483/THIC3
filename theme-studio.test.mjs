import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {subjectStudio} from './subject-ui.mjs';

test('Chủ đề theo ngành, môn, ảnh tải lên và lịch chung không làm mất gói riêng',()=>{
  const db=new DatabaseSync(':memory:');
  db.exec('CREATE TABLE majors(id INTEGER PRIMARY KEY);CREATE TABLE courses(id INTEGER PRIMARY KEY,major INTEGER);CREATE TABLE users(id INTEGER PRIMARY KEY);INSERT INTO majors VALUES(1),(2);INSERT INTO courses VALUES(1,1),(2,1),(3,2)');
  for(const file of ['subject-ui','major-ui'])db.exec(readFileSync(new URL('./cloud/'+file+'.sql',import.meta.url),'utf8'));
  const api=subjectStudio({
    run:(sql,...args)=>db.prepare(sql).run(...args),
    get:(sql,...args)=>db.prepare(sql).get(...args),
    query:(sql,...args)=>db.prepare(sql).all(...args),
    transact:cb=>cb(),fail:(status,msg)=>{throw Object.assign(Error(msg),{status})}
  });
  const path='/api/admin/ui/themes';
  const select={action:'apply',major:1,course:null,scene:0,mascot:4,color:'#245332',auto:false,start:'',end:'',all:false,revision:0};
  const post=patch=>api.route(path,'POST',{...select,...patch});
  const view=(id=1)=>api.published(id)?.theme??null;
  for(const file of ['spring','summer','autumn','winter','scenes','subjects']){
    assert.equal(readFileSync(new URL('./public/assets/theme-'+file+'.webp',import.meta.url)).toString('ascii',8,12),'WEBP');
  }
  assert.throws(()=>post({mascot:'https://example.org/a.png'}),{status:400});
  assert.throws(()=>post({start:'2026-02-30',end:'2026-12-25'}),{status:400});
  db.exec("INSERT INTO ui_assets VALUES(9999,'Test','data:image/png;base64,AA==')");
  post({action:'add',name:'Linh vật mới',kind:'animal',asset:9999});
  assert.throws(()=>post({}),{status:409});
  post({revision:1,color:'#304cd4',mascot:'/api/ui-image/9999'});
  assert.equal(view().mascot,'/api/ui-image/9999');
  post({revision:2,course:1,mascot:8});
  assert.equal(view(1).color,select.color);
  assert.equal(view(2).color,'#304cd4');
  assert.equal(view().mascot,8);
  assert.equal(view(2).mascot,'/api/ui-image/9999');
  assert.equal(view(3),null);
  const {day}=api.route(path,'GET');
  post({revision:3,all:true,start:day,end:day,mascot:5});
  assert.equal(view().mascot,5);
  post({revision:4,all:true,action:'cancel'});
  assert.equal(view().mascot,8);
  post({revision:5,all:true});
  assert.equal(view().mascot,4);
  assert.equal(view(3).mascot,4);
  post({revision:6,action:'reset'});
  assert.equal(view(),null);
  db.close();
});
test('Mốc đổi mùa và ưu tiên lịch theo giờ Việt Nam',async()=>{
  const {resolveTheme,localDay}=await import('./theme-studio.mjs');
  assert.equal(localDay(Date.parse('2026-12-31T17:00:00Z')),'2027-01-01');
  const regular={auto:true,scene:0,mascot:4};
  const event={auto:false,scene:4,mascot:2,start:'2027-02-01',end:'2027-02-08'};
  for(const [month,scene] of [['01',3],['03',0],['06',1],['09',2],['12',3]]){
    assert.equal(resolveTheme({regular},'2027-'+month+'-20').scene,scene);
  }
  assert.equal(resolveTheme({regular,event},event.start).mascot,2);
  assert.equal(resolveTheme({regular,event},event.end).mascot,2);
  assert.equal(resolveTheme({regular,event},'2027-02-09').mascot,4);
});
