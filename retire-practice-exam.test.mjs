import test from 'node:test';
import assert from 'node:assert/strict';
import {retirePracticeExam} from './sql/retire-practice-exam.mjs';

test('Retirement preserves balances, EXP, rooms and pending Testing mistakes',async t=>{
 process.env.STUDY_DB=':memory:';
 process.env.HOST='127.0.0.1';
 delete process.env.STUDY_ADMIN_PASSWORD;
 const app=await import('./server.mjs');
 const {db}=app.localStorageContext();
 t.after(()=>app.closeDatabase());
 const one=sql=>db.prepare(sql).get();
 db.exec(`ALTER TABLE course_timing ADD COLUMN mock_minutes INTEGER NOT NULL DEFAULT 60;
 INSERT OR REPLACE INTO course_timing(course,testing_minutes) VALUES(1,1.25);
 INSERT INTO attempts(id,user,course,mode,lesson,signature,questions,answers,marks,position,started,ended,correct)
 VALUES(1,2,1,'testing',1,'a','[{"id":1,"lesson":1,"answer":0},{"id":3,"lesson":1,"answer":1}]','[1,0]','[]',0,10,15,0),
 (2,2,1,'mock',NULL,'b','[{"id":1,"lesson":1,"answer":0},{"id":2,"lesson":1,"answer":0},{"id":3,"lesson":1,"answer":1}]','[null,1,0]','[]',0,20,25,0);
 INSERT INTO mistakes VALUES(2,1,1,1,'{}',NULL),(2,1,2,1,'{}',1);
 INSERT OR REPLACE INTO learner_xp VALUES(2,400,4,0);
 UPDATE point_balance SET amount=750 WHERE owner=2;
 INSERT INTO learning_log(owner,attempt,stamp,title,points,xp,rate,details) VALUES(2,2,25,'Thi thử',300,300,100,'[]');
 INSERT INTO exam_rooms(id,title,course,subject,lesson,opens,starts,ends,total) VALUES(1,'Room',1,'Spark',1,1,10,50,20);
 INSERT INTO exam_seats(room,student,name,questions,answers,submitted,correct) VALUES(1,2,'Test','[]','[]',45,19);
 INSERT OR REPLACE INTO play_config(id,body) VALUES(1,'{"mode":"mock"}');
 BEGIN IMMEDIATE;`);
 assert.deepEqual(retirePracticeExam(db),{removed:1,mistakesRemoved:1});
 assert.equal(one('SELECT testing_minutes FROM course_timing WHERE course=1').testing_minutes,1.25);
 assert.deepEqual(db.prepare('SELECT question,choice FROM mistakes').all().map(x=>[x.question,x.choice]),[[1,1]]);
 assert.equal(one('SELECT amount FROM point_balance WHERE owner=2').amount,750);
 assert.equal(one('SELECT xp FROM learner_xp WHERE owner=2').xp,400);
 assert.equal(one('SELECT correct FROM exam_seats').correct,19);
 assert.equal(one('SELECT attempt FROM learning_log').attempt,null);
 assert.equal(JSON.parse(one('SELECT body FROM play_config').body).mode,'testing');
 assert.deepEqual(retirePracticeExam(db),{removed:0,mistakesRemoved:0});
 db.exec('ROLLBACK');
 assert.equal(one("SELECT count(*) n FROM attempts WHERE mode='mock'").n,1);
});
