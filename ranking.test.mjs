import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';

test('Bảng xếp hạng theo kỳ và lời mời cùng lớp',async t=>{
 const midday=Date.UTC(2026,11,23,5);
 t.mock.method(Date,'now',()=>midday);
 const dir=await mkdtemp(join(tmpdir(),'lumi-xp-'));
 process.env.STUDY_DB=join(dir,'test.sqlite');
 process.env.STUDY_ADMIN_PASSWORD=randomUUID();
 process.env.HOST='127.0.0.1';
 const {handleRequest,closeDatabase}=await import('./server.mjs');
 const db=new DatabaseSync(process.env.STUDY_DB);
 const server=createServer(handleRequest);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(async()=>{server.closeAllConnections();server.close();db.close();closeDatabase();await rm(dir,{recursive:true,force:true})});
 async function call(cookie,path,body,status=200,method=body?'POST':'GET'){
  const res=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{method,headers:{cookie,'content-type':'application/json'},body:JSON.stringify(body)});
  const data=await res.json();
  assert.equal(res.status,status,path+' '+JSON.stringify(data).slice(0,160));
  return path==='login'?res.headers.get('set-cookie').split(';')[0]:data;
 }
 const admin=await call('','login',{username:'admin',password:process.env.STUDY_ADMIN_PASSWORD});
 const course=(await call(admin,'admin/data')).courses[0].id;
 const password=randomUUID();
 await call(admin,'admin/users',{username:'leveltest',password,confirm:password,fullName:'Trần Văn An',role:'user',grants:[course],coins:500});
 let user=await call('','login',{username:'leveltest',password});
 const owner=db.prepare("SELECT id FROM users WHERE username='leveltest'").get().id;
 const otherPassword=randomUUID();
 await call(admin,'admin/users',{username:'rankpeer',password:otherPassword,confirm:otherPassword,fullName:'Mai Anh',role:'user',grants:[course],coins:50});
 const peer=db.prepare("SELECT id FROM users WHERE username='rankpeer'").get().id;
 const record=db.prepare('INSERT INTO student_rewards(owner,entry,title,amount,created,course) VALUES(?,?,?,?,?,?)');
 for(const [id,old,current] of [[owner,5,20],[peer,10,15]]){
  record.run(id,'previous','Test',old,midday-7*86400000,course);
  record.run(id,'today','Test',current,midday,course);
 }
 const rows=period=>call(user,'ranking?all=1&levels=1&course='+course+'&period='+period);
 const weekly=await rows('week-coins-course');
 assert.deepEqual(weekly.map(p=>[p.id,p.position,p.previousPosition,p.coins]),[[owner,1,2,20],[peer,2,1,15]]);
 assert.equal((await rows('month-coins-course'))[0].coins,25);
 assert.equal((await rows('total-coins-global'))[0].previousPosition,null);
 for(const time of ['week','month','total'])for(const scope of ['global','course']){
  assert.deepEqual(await rows(time+'-points-'+scope),[]);
 }
 const a=await call(user,'attempts',{course,mode:'testing',lesson:1});
 db.prepare('UPDATE attempts SET ended=?,correct=1,percent=3 WHERE id=?').run(midday,a.id);
 assert.equal((await rows('month-points-course'))[0].coins,10);
 db.prepare("INSERT INTO learning_log(owner,attempt,stamp,points) VALUES(?,?,?,?)").run(owner,a.id,midday,6);
 assert.equal((await rows('week-points-global'))[0].coins,6);
 const major=db.prepare('SELECT major FROM courses WHERE id=?').get(course).major;
 const addCourse=m=>db.prepare("INSERT INTO courses(major,name,size,active) VALUES(?,?,30,1)").run(m,randomUUID()).lastInsertRowid;
 const second=addCourse(major);
 const extraMajor=db.prepare('INSERT INTO majors(name) VALUES(?)').run(randomUUID()).lastInsertRowid;
 const third=addCourse(extraMajor);
 for(const id of [second,third])db.prepare('INSERT INTO grants(user,course) VALUES(?,?)').run(owner,id);
 record.run(owner,'second','Test',7,midday,second);
 record.run(owner,'third','Test',50,midday,third);
 assert.equal((await rows('week-coins-major'))[0].coins,27);
 assert.equal((await rows('week-coins-global'))[0].coins,77);
 const before=await rows('total-coins-global');
 const notify=db.prepare('INSERT INTO user_notices(recipient,body,sent) VALUES(?,?,?)');
 const hidden=notify.run(owner,'HV-event:'+JSON.stringify({kind:'lesson',course:third,body:'Hidden'}),midday).lastInsertRowid;
 const through=notify.run(owner,'General',midday).lastInsertRowid;
 const toggle=active=>call(admin,'admin/majors/'+extraMajor,{active},200,'PATCH');
 await toggle(false);
 assert.equal((await rows('week-coins-global'))[0].coins,27);
 assert.equal((await rows('total-coins-global'))[0].coins,before[0].coins-50);
 assert.ok(!(await call(user,'notices?list=1')).items.some(n=>n.id===hidden));
 await call(user,'notices/read',{all:true,through});
 assert.equal((await call(user,'notices')).unread,0);
 await toggle(true);
 assert.deepEqual(await rows('total-coins-global'),before);
 assert.equal((await call(user,'notices?list=1')).items.find(n=>n.id===hidden).seen,0);
 const profile=()=>call(user,'community?student='+peer+'&course='+course+'&board=week-coins-course');
 assert.equal((await profile()).greetings,undefined);
 db.prepare("INSERT INTO club_people(id,room) VALUES(?,'5.5'),(?,'5.5')").run(owner,peer);
 const greeting=(await profile()).greetings[0];
 const invite={action:'invite',target:peer,hello:greeting,agree:true};
 await call(user,'community',{...invite,agree:false},400);
 await call(user,'community',invite);
 assert.equal((await profile()).greetings,undefined);
 assert.equal(db.prepare("SELECT count(*) n FROM user_notices WHERE recipient=? AND body LIKE '%friend%'").get(peer).n,1);
});
