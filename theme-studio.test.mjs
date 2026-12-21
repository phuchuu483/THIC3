import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {subjectStudio} from './subject-ui.mjs';

function setup(){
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
  return {db,api,path,post,view,select};
}

test('Chủ đề theo ngành, môn, ảnh tải lên và lịch chung không làm mất gói riêng',()=>{
  const {db,api,path,post,view,select}=setup();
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

test('Khôi phục giao diện gốc từng môn, từng ngành và đồng thời IC3 với Logistics',()=>{
  const {db,api,path,post,view}=setup();
  try {
    db.exec("INSERT INTO majors VALUES(3); INSERT INTO courses VALUES(4,3); INSERT INTO ui_assets VALUES(9999,'Test','data:image/png;base64,AA==')");
    const config={enabled:true,widgets:['lessons'],flags:{testing:false},color:'#734abd'};
    db.prepare('INSERT INTO major_ui_configs(major,published) VALUES(1,?)').run(JSON.stringify(config));
    let data=api.route(path,'GET');
    function save(patch){data=post({revision:data.revision,...patch})}
    const restore=(majors,course=null)=>save({action:'restore',majors,course});
    const event={start:data.day,end:data.day,scene:7};
    save({action:'add',asset:9999,kind:'animal',name:'Mèo'});
    save({all:true,scene:9,auto:true});
    save(event);
    save({course:1,scene:2});
    save({course:1,...event});
    assert.equal(view(1).scene,7);
    assert.throws(()=>restore([1],3),{status:400});
    assert.throws(()=>restore([1,999]),{status:400});
    assert.throws(()=>restore([1,2],1),{status:400});
    assert.throws(()=>post({action:'restore',majors:[1],revision:0}),{status:409});
    assert.equal(view(1).scene,7);
    restore([1],1);
    assert.deepEqual(api.published(1),config);
    assert.equal(view(2).scene,7);
    save({course:1,...event});
    assert.equal(view(1).scene,7);
    save({action:'cancel',course:1});
    assert.equal(view(1),null);
    save({action:'reset',course:1});
    assert.equal(view(1).scene,7);
    save({course:2,scene:5});
    const third=view(4);
    restore([1]);
    assert.equal(view(1),null);
    assert.equal(view(2),null);
    assert.ok(view(3));
    save({scene:6});
    save({major:2,course:3,...event});
    restore([1,2]);
    assert.deepEqual([view(1),view(2),view(3)],[null,null,null]);
    assert.deepEqual(view(4),third);
    assert.deepEqual(api.published(1),config);
    assert.equal(data.art.length,1);
    assert.equal(data.choices.length,1);
    save({major:2,scene:11});
    assert.equal(view(3).scene,11);
  } finally {db.close()}
});

test('Lưu và áp dụng 5 nhân vật đặc biệt mới, từ chối mã ngoài danh sách',()=>{
  const {db,post,view}=setup();
  try{
    assert.throws(()=>post({mascot:14}),{status:400});
    for(let mascot=9;mascot<=13;mascot++){
      post({mascot,revision:mascot-9,scene:7});
      assert.equal(view().mascot,mascot);
      assert.equal(view().scene,7);
    }
  }finally{db.close()}
});
