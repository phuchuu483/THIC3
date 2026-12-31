import test from 'node:test';
import assert from 'node:assert/strict';
import {preview} from './preview-account-lookup.mjs';

test('Class and mode totals span pages and match selection and export',async t=>{
 const {server,db,demo}=await preview();
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>server.close());
 async function request(path,cookie='',data){
  const res=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{
   method:data?'POST':'GET',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(data)
  });
  assert.equal(res.status,200,path);
  return path==='login'?res.headers.get('set-cookie').split(';')[0]:res.json();
 }
 const login=(username,extra)=>request('login','',{username,password:demo[username],...extra});
 const admin=await login('admin',{action:'password'});
 const student=await login('minhan.demo',{action:'set-pin',pin:'4826',confirm:'4826'});
 const course=(await request('admin/data',admin)).courses[0].id;
 for(let i=0;i<8;i++){
  const attempt=await request('attempts',student,{mode:i===7?'training':'testing',course,lesson:1});
  if(i<7)await request('attempts/'+attempt.id+'/submit',student,{});
 }
 const get=(params,selection=false)=>request('admin/submissions'+(selection?'/selection':'')+'?'+params,admin);
 const params='status=done&room=3%2F1&mode=testing&limit=6';
 const page=await get('monitor=1&'+params);
 assert.equal(page.rows.length,6);
 assert.equal(page.total,7);
 assert.equal(page.rows[0].room,'3/1');
 assert.equal(page.lessons[0].maxSize,page.rows[0].size);
 assert.deepEqual(page.facets,[{room:'3/1',mode:'testing',amount:7}]);
 assert.equal((await get(params,true)).length,7);
 assert.equal((await get('export=1&'+params)).length,7);
 assert.equal((await get('status=done&room=5%2F1',true)).length,0);
 const active=await get('monitor=1&status=active');
 assert.deepEqual(active.facets,[{room:'3/1',mode:'training',amount:1}]);
 db.exec('DELETE FROM lookup_classes');
 assert.equal((await get(params,true)).length,0);
 assert.equal((await get('room=none&status=done')).total,7);
});
