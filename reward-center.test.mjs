import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {rewards} from './student-rewards.mjs';
import {profileSchema} from './profiles.mjs';

function fixture(){
 const db=new DatabaseSync(':memory:');
 for(const sql of profileSchema.filter(s=>s.startsWith('CREATE TABLE IF NOT EXISTS store_')))db.exec(sql);
 db.exec(`CREATE TABLE users(id INTEGER PRIMARY KEY,role TEXT);
 INSERT INTO users VALUES(1,'user'),(2,'user'),(3,'admin');
 CREATE TABLE majors(id INTEGER PRIMARY KEY,name TEXT,active DEFAULT 1);
 INSERT INTO majors(id,name) VALUES(1,'Tin học quốc tế'),(2,'Logistics');
 CREATE TABLE courses(id INTEGER PRIMARY KEY,major INTEGER,name TEXT);
 INSERT INTO courses VALUES(1,1,'IC3'),(2,1,'IC3 Spark'),(3,2,'Kho hàng');
 CREATE TABLE grants(user INTEGER,course INTEGER);
 INSERT INTO grants VALUES(1,1),(1,2),(2,1);
 CREATE TABLE Streak(owner INTEGER,day INTEGER);
 CREATE TABLE attempts(user INTEGER,course INTEGER,lesson INTEGER,mode TEXT,ended INTEGER,answers TEXT,percent INTEGER);
 CREATE TABLE coin_balance(owner INTEGER PRIMARY KEY,amount INTEGER);
 INSERT INTO coin_balance VALUES(1,500),(2,500);
 INSERT INTO Streak VALUES(1,10),(2,10),(3,10);`);
 for(const file of ['shop-products','shop-settings','achievements','achievements','student-rewards','reward-actions','streak-adjustments'])
  db.exec(readFileSync(new URL('./cloud/'+file+'.sql',import.meta.url),'utf8'));
 const get=(sql,...args)=>db.prepare(sql).get(...args);
 const run=(sql,...args)=>db.prepare(sql).run(...args);
 const transact=fn=>{
  db.exec('BEGIN');
  try{const result=fn();db.exec('COMMIT');return result}
  catch(e){db.exec('ROLLBACK');throw e}
 };
 const api=rewards({get,run,query:(sql,...args)=>db.prepare(sql).all(...args),transact,
  fail:(status,message)=>{throw Object.assign(Error(message),{status})}});
 const list=(badge=true)=>api.manageProducts('GET',null,{},badge);
 const link=patch=>api.manageProducts('PUT','streak',{...list().find(b=>b.id==='streak'),goal:1,...patch},true);
 return {api,get,run,list,link,award:(id=1,course=1)=>transact(()=>api.awardBonuses(id,course))};
}
test('Quà xu chỉ trao một lần qua nhiều môn và không tính vào xu học tập',()=>{
 const {get,run,list,link,award}=fixture();
 assert.throws(()=>link({bonusCoins:20,bonusProduct:'tech'}),{status:400});
 assert.throws(()=>link({bonusProduct:'missing'}),{status:400});
 link({bonusCoins:50});
 assert.equal(list().find(b=>b.id==='streak').recipients,2);
 award(1,3);award(3);
 assert.equal(get('SELECT count(*) n FROM student_rewards').n,0);
 run("INSERT INTO reward_actions(owner,actor,username,action,target,title,course,created) VALUES(2,3,'admin','deny','streak','Test',1,0)");
 award(2);award();award();award(1,2);
 assert.equal(list().find(b=>b.id==='streak').recipients,1);
 assert.deepEqual({...get('SELECT count(*) n,sum(amount) total,count(course) linked FROM student_rewards')},{n:1,total:50,linked:0});
});
test('Quà vật phẩm chờ bổ sung hàng, không trừ kho hai lần, không tính là lượt mua',()=>{
 const {api,get,run,list,link,award}=fixture();
 link({bonusProduct:'tech'});
 const item=()=>list(false).find(p=>p.id==='tech');
 assert.throws(()=>api.manageProducts('DELETE','tech',{version:item().version}),{status:409});
 run("UPDATE shop_products SET stock=0 WHERE id='tech'");
 award();
 assert.equal(get('SELECT count(*) n FROM student_rewards').n,0);
 run("UPDATE shop_products SET stock=3 WHERE id='tech'");
 award();award(1,2);
 assert.equal(item().stock,2);
 assert.equal(item().purchases,0);
 api.purchase({id:2},'tech',false,150);
 award(2);
 assert.equal(item().stock,1);
 assert.equal(item().purchases,1);
 assert.equal(get("SELECT count(*) n FROM student_rewards WHERE entry='shop:tech'").n,2);
 const copy=api.manageProducts('POST',null,{...item(),copyFrom:'tech',title:'Bản sao'})[0];
 assert.notEqual(copy.id,'tech');
 assert.equal(copy.image,item().image);
 assert.equal(copy.active,0);
 assert.equal(copy.purchases,0);
});
