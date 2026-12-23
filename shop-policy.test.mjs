import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {profileSchema} from './profiles.mjs';
import {manageShop,shopPrices,welcomeBonus} from './shop-policy.mjs';
import {rewards} from './student-rewards.mjs';

const now=Date.UTC(2026,0,5,3);
function fixture(){
 const db=new DatabaseSync(':memory:');
 db.exec(`CREATE TABLE users(id INTEGER PRIMARY KEY,role,active);
 INSERT INTO users VALUES(1,'user',1),(2,'user',1),(3,'admin',1);
 CREATE TABLE attempts(id INTEGER PRIMARY KEY,user,course,lesson,ended,mode,percent);
 CREATE TABLE student_rewards(owner,entry,title,amount,created,course,PRIMARY KEY(owner,entry));
 CREATE TABLE shop_products(id TEXT PRIMARY KEY,title,kind,original,sale,version,active,archived,stock);
 INSERT INTO shop_products VALUES('memory','Trí nhớ','game',250,NULL,1,1,0,5),('tech','Mèo','avatar',150,NULL,1,1,0,5);
 CREATE TABLE coin_balance(owner,amount);
 INSERT INTO coin_balance VALUES(1,500),(2,500);
 CREATE TRIGGER credit AFTER INSERT ON student_rewards BEGIN UPDATE coin_balance SET amount=amount+new.amount WHERE owner=new.owner; END;`);
 for(const sql of profileSchema.filter(s=>s.includes('TABLE IF NOT EXISTS store_')))db.exec(sql);
 const ops={get:(s,...a)=>db.prepare(s).get(...a),query:(s,...a)=>db.prepare(s).all(...a),run:(s,...a)=>db.prepare(s).run(...a),
  fail:(code,msg)=>{throw Error(code+' '+msg)},clock:()=>now,transact:f=>{
   db.exec('BEGIN');try{const r=f();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}
  }};
 const admin=body=>manageShop(ops,now,body,7);
 const set=patch=>admin({cfg:{...admin().cfg,enabled:true,...patch},products:[]});
 const quote=(id,owner=1,time=now)=>shopPrices(ops,owner,time)(ops.get('SELECT *,coalesce(sale,original) price FROM shop_products WHERE id=?',id));
 const buy=(id,price,owner=1)=>rewards(ops).purchase({id:owner},id,false,price);
 return {admin,set,ops,quote,buy};
}
test('Giá mẫu chỉ áp dụng khi lưu, không ghi đè cập nhật mới hoặc lưu nửa bảng giá',()=>{
 const {admin,quote,ops}=fixture();
 const {cfg,products}=admin();
 assert.equal(quote('memory').price,250);
 const rows=products.map(p=>({...p,original:p.suggested,tier:1}));
 assert.throws(()=>admin({cfg,products:[rows[0],{...rows[1],sale:999}]}),/400/);
 assert.equal(quote('memory').price,250);
 admin({cfg,products:rows});
 assert.equal(quote('memory').price,100);
 assert.throws(()=>admin({cfg,products:rows}),/409/);
 assert.equal(ops.get('SELECT amount FROM coin_balance WHERE owner=1').amount,500);
});
test('Ưu đãi không cộng dồn, kiểm tra lại giá và hạn mức khi mua',()=>{
 const {ops,quote,buy,set}=fixture();
 set({quota:1});
 assert.equal(quote('memory').price,175);
 assert.equal(quote('tech').price,120);
 buy('tech',120);
 assert.equal(quote('tech',2).price,150);
 assert.throws(()=>buy('tech',120,2),/409/);
 buy('memory',175);buy('memory',175);
 assert.equal(ops.get('SELECT amount FROM coin_balance WHERE owner=1').amount,205);
 assert.equal(ops.get('SELECT count(*) n FROM store_used').n,2);
 assert.equal(adminStats(),295);
 function adminStats(){return manageShop(ops,now,null,7).stats.purchases}
});
test('Khung giờ Việt Nam, giá giảm sẵn, giới hạn thành tích, loại trừ xu tặng',()=>{
 const {ops,quote,buy,set,admin}=fixture();
 set({start:600,end:660,first:0,cap:1});
 const schedule={};
 shopPrices(ops,1,now-1,schedule);
 assert.equal(schedule.refreshAt,now);
 shopPrices(ops,1,now,schedule);
 assert.equal(schedule.refreshAt,now+3600000);
 assert.equal(quote('memory',1,now-1).price,250);
 assert.equal(quote('memory').price,200);
 assert.equal(quote('memory',1,now+3600000).price,250);
 ops.run("UPDATE shop_products SET sale=100 WHERE id='memory'");
 assert.equal(quote('memory').price,100);
 set({daily:0,first:0,cap:1});
 assert.equal(welcomeBonus(ops.get,1,1),30);
 ops.run("INSERT INTO attempts VALUES(1,1,1,1,?,'testing',100)",now);
 assert.equal(welcomeBonus(ops.get,1,2),0);
 ops.run("INSERT INTO student_rewards VALUES(1,'gift:1','Gift',250,?,NULL),(1,'daily:1','A',40,?,1),(3,'daily:1','B',900,?,1)",now,now,now);
 assert.equal(admin().stats.median,40);
 assert.equal(quote('tech').price,128);
 buy('tech',128);
 ops.run("UPDATE shop_products SET sale=NULL WHERE id='memory'");
 ops.run("INSERT INTO student_rewards VALUES(1,'streak:7','B',0,?,1)",now);
 assert.equal(quote('memory').price,250);
});
