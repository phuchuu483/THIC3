import {fighters} from './pixel-pets.mjs';
const day=86400000;
export const localDay=t=>Math.floor((t+25200000)/day);
const owner='owner INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE';
export const plusTables={
 learning_versions:'version INTEGER PRIMARY KEY,body TEXT NOT NULL,stamp INTEGER,actor TEXT',
 learning_receipts:'attempt INTEGER PRIMARY KEY REFERENCES attempts(id) ON DELETE CASCADE,body TEXT NOT NULL',
 learning_fixes:owner+',day INTEGER,course INTEGER,question INTEGER,PRIMARY KEY(owner,day,course,question)',
 learning_boost:owner+',day INTEGER,xp INTEGER,coins INTEGER,PRIMARY KEY(owner,day)',
 learning_rest:owner+',day INTEGER,kind TEXT,PRIMARY KEY(owner,day,kind)',
 learning_makeups:owner+',gap_end INTEGER NOT NULL,done INTEGER NOT NULL,PRIMARY KEY(owner,gap_end)'
};
export const marks=[[3,10,20],[7,0,100],[14,80,150],[30,150,300],[60,300,500],[100,500,1000],[365,2000,3000]];
export const extraDefaults={
 event:{name:'Cuối tuần học vui',start:'',end:'',scope:'all',xp:2,coins:1.5,xpCap:1000,coinCap:50,enabled:false},
 marks:marks.map(([days,coins,xp])=>({days,coins,xp,product:''})),
 freezePrice:100,shieldPrice:150,restorePrice:250
};
export function validateExtras(data,r,int,get,fail){
 const e=data.event;
 if(!e||typeof e.enabled!=='boolean'||typeof e.name!=='string'||!e.name.trim()||e.name.length>80||
  ![e.xp,e.coins].every(n=>Number.isFinite(n)&&n>=1&&n<=5)||
  ![e.start,e.end].every(d=>d===''||typeof d==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(d)&&Number.isFinite(Date.parse(d+'+07:00')))||
  typeof e.scope!=='string'||e.enabled&&(!e.start||!e.end||e.end<=e.start))fail(400,'Kiểm tra tên, khoảng thời gian và hệ số sự kiện (1–5).');
 if(e.scope!=='all'){
  const [type,...parts]=e.scope.split(':'),id=parts.join(':');
  const sql=type==='room'?'SELECT 1 FROM club_rooms WHERE name=?':type==='major'?'SELECT 1 FROM majors WHERE id=?':type==='course'?'SELECT 1 FROM courses WHERE id=?':null;
  if(!sql||!get(sql,id))fail(400,'Phạm vi sự kiện không tồn tại.');
 }
 const pet=e.pet??'';
 if(typeof pet!=='string'||pet&&(!fighters.some(f=>f.id===pet)||!get("SELECT 1 FROM shop_products WHERE id=? AND archived=0 AND kind='item'",pet)))fail(400,'Nhân vật sự kiện không hợp lệ.');
 r.event={pet,name:e.name.trim(),enabled:e.enabled,scope:e.scope,start:e.start,end:e.end,xp:e.xp,coins:e.coins,xpCap:int(e.xpCap,0,1000000),coinCap:int(e.coinCap)};
 r.marks=marks.map(([days])=>{
  const row=data.marks?.find?.(x=>x?.days===days);
  const product=row?.product??'';
  if(typeof product!=='string'||product&&!get('SELECT 1 FROM shop_products WHERE id=? AND archived=0',product))fail(400,'Vật phẩm chuỗi học không hợp lệ.');
  return {days,product,coins:days===7?0:int(row?.coins),xp:int(row?.xp)};
 });
}
export function liveEvent(get,e,id,course,time){
 if(!e.enabled||time<Date.parse(e.start+'+07:00')||time>=Date.parse(e.end+'+07:00'))return null;
 if(e.scope!=='all'&&e.scope!=='course:'+course&&
   !(e.scope.startsWith('major:')&&e.scope==='major:'+get('SELECT major FROM courses WHERE id=?',course)?.major)&&
   !(e.scope.startsWith('room:')&&e.scope==='room:'+get('SELECT room FROM club_people WHERE id=?',id)?.room))return null;
 const pet=e.pet&&get(`SELECT title FROM shop_products WHERE id=? AND stock>0 AND active=1 AND archived=0 AND id NOT IN (SELECT product FROM store_rules)
   AND NOT EXISTS(SELECT 1 FROM student_rewards WHERE owner=? AND entry='shop:'||shop_products.id)`,e.pet,id)?.title;
 return {pet,name:e.name,end:Date.parse(e.end+'+07:00'),xp:e.xp,coins:e.coins,xpCap:e.xpCap,coinCap:e.coinCap};
}
export function economy(query,get,time,days=30){
 const today=localDay(time),start=(today-days+1)*day-25200000;
 const flows=query(`SELECT CAST((created+25200000)/86400000 AS INTEGER) day,
  SUM(max(0,amount)) earned,SUM(max(0,-amount)) spent FROM student_rewards WHERE created>=? GROUP BY 1 ORDER BY 1`,start);
 const bands=query(`SELECT coalesce(e.level,min(100,1+CAST(r.amount/100 AS INTEGER))) level,count(*) n
 FROM users u JOIN rank_points r ON r.owner=u.id LEFT JOIN learner_xp e ON e.owner=u.id WHERE u.role='user' GROUP BY 1 ORDER BY 1`);
 const source=query(`SELECT CASE WHEN entry LIKE 'exchange:%' THEN 'Đổi điểm' WHEN entry LIKE 'gift:%' THEN 'Gift code'
 WHEN entry LIKE 'daily:%' OR entry LIKE 'weekly:%' OR entry LIKE 'monthly:%' THEN 'Nhiệm vụ'
 WHEN entry LIKE 'level:%' THEN 'Thăng cấp' WHEN entry LIKE 'earn:%' THEN 'Làm bài' ELSE 'Khác' END name,
 sum(amount) n FROM student_rewards WHERE created>=? AND amount>0 GROUP BY 1 ORDER BY 2 DESC`,today*day-25200000);
 return {days,flows,bands,source,today,total:get("SELECT coalesce(sum(c.amount),0) n FROM coin_balance c JOIN users u ON c.owner=u.id WHERE u.role='user'").n,
  top:query("SELECT title name,substr(min(entry),6) product,count(*) n FROM student_rewards WHERE entry LIKE 'shop:%' AND amount<0 AND created>=? GROUP BY title ORDER BY n DESC,title LIMIT 5",start),
  tasks:query("SELECT title name,count(*) n FROM student_rewards WHERE (entry LIKE 'daily:%' OR entry LIKE 'weekly:%' OR entry LIKE 'monthly:%') AND created>=? GROUP BY title ORDER BY n DESC,title LIMIT 6",start),
  xp:get("SELECT coalesce(round(avg(coalesce(e.xp,r.amount))),0) n FROM rank_points r JOIN users u ON u.id=r.owner LEFT JOIN learner_xp e ON e.owner=r.owner WHERE u.role='user'").n,
  alerts:query("SELECT u.username name,sum(l.xp) n FROM learning_log l JOIN users u ON l.owner=u.id WHERE l.stamp>=? GROUP BY l.owner HAVING n>=3000 ORDER BY n DESC LIMIT 10",today*day-25200000)};
}
// Only the latest interruption is recoverable. An adjustment already contains
// the carried count, so never cross it or override an admin's decision.
export function makeup({get,run},owner,days,today,credit=false){
 let i=days.length-1;
 while(i>=0&&days[i].day>today)i--;
 if(i<0)return null;
 let end=today-1;
 if(days[i].day>=end){
  let cursor=days[i].day;
  while(i>=0&&days[i].day===cursor){
   if(days[i].adjustment!=null)return null;
   i--;cursor--;
  }
  end=cursor;
 }
 if(i<0)return null;
 const target=end-days[i].day;
 let previous=0;
 for(let day=days[i].day;i>=0&&days[i].day===day;i--,day--){
  if(days[i].adjustment!=null){previous+=days[i].adjustment;break}
  previous++;
 }
 if(!previous||target<1)return null;
 let done=get('SELECT done FROM learning_makeups WHERE owner=? AND gap_end=?',owner,end)?.done??0;
 if(done>=target)return null;
 if(credit){
  done++;
  run('INSERT INTO learning_makeups(owner,gap_end,done) VALUES(?,?,?) ON CONFLICT(owner,gap_end) DO UPDATE SET done=excluded.done',owner,end,done);
  if(done===target)run('INSERT INTO streak_adjustments(owner,day,value) VALUES(?,?,?)',owner,end,previous);
 }
 return {previous,target,done};
}
// Protection extends continuity without registering an actual study day.
export function protection({get,run,fail},id,time,r,action,expected){
 const d=localDay(time);
 const rows=get(`SELECT sum(kind='shield')-sum(kind='used') stocked,
 count(CASE WHEN kind='free' AND day>? THEN 1 END) used,
 count(CASE WHEN kind='freeze' AND day>? THEN 1 END) frozen,
 count(CASE WHEN kind='restore' AND day>? THEN 1 END) restored,
 count(CASE WHEN kind IN ('free','freeze') AND day=? THEN 1 END) planned,
 count(CASE WHEN kind IN ('free','freeze') AND day=? THEN 1 END) scheduled,
 EXISTS(SELECT 1 FROM Streak WHERE owner=? AND day=?) prior,
 EXISTS(SELECT 1 FROM Streak WHERE owner=? AND day=?) yesterday,
 EXISTS(SELECT 1 FROM streak_adjustments WHERE owner=? AND day=?) adjusted,
 EXISTS(SELECT 1 FROM Streak WHERE owner=? AND day=? UNION ALL SELECT 1 FROM streak_adjustments WHERE owner=? AND day=?) today
 FROM learning_rest WHERE owner=?`,d-30,d-7,d-30,d-1,d,id,d-2,id,d-1,id,d-1,id,d,id,d,id);
 const missed=!!rows?.prior&&!rows.yesterday&&!rows.adjusted;
 const planned=!!rows?.planned;
 const shield=!!rows?.stocked;
 const choice=missed?(planned?'planned':shield?'used':null):null;
 const prices={free:0,freeze:r.freezePrice,shield:r.shieldPrice,restore:r.restorePrice};
 const canPlan=!!rows?.yesterday&&!rows.today&&!rows.scheduled;
 const allowed={free:canPlan&&!rows?.used,freeze:canPlan&&!rows?.frozen,shield:!shield,restore:missed&&!choice&&!rows?.restored};
 if(!action)return {prices,allowed,shield,planned:choice!==null,day:d};
 if(action==='auto'&&!choice)return;
 const kind=action==='auto'?choice:action;
 if(action!=='auto'&&(!Object.hasOwn(allowed,action)||!allowed[action]||expected?.day!==d||expected?.price!==prices[action]))
  fail(409,'Điều kiện bảo vệ chuỗi đã thay đổi. Hãy tải lại.');
 const price=prices[kind]||0;
 if(price>get('SELECT amount FROM coin_balance WHERE owner=?',id).amount)fail(400,'Không đủ xu.');
 if(!run('INSERT OR IGNORE INTO learning_rest VALUES(?,?,?)',id,d,kind).changes)fail(409,'Hôm nay đã dùng tính năng này.');
 if(price)run('INSERT INTO student_rewards(owner,entry,title,amount,created) VALUES(?,?,?,?,?)',id,'rest:'+kind+':'+d,
  {freeze:'Đóng băng chuỗi',shield:'Lá chắn chuỗi',restore:'Khôi phục chuỗi'}[kind],-price,time);
 if(['planned','used','restore'].includes(kind)){
  const prior=get(`WITH days AS (SELECT day,NULL val FROM Streak WHERE owner=? UNION ALL SELECT day,value FROM streak_adjustments WHERE owner=?),
   seq AS (SELECT day,MAX(val) val,day+row_number() OVER(ORDER BY day DESC) grp FROM days WHERE day<=? GROUP BY day)
   SELECT coalesce((SELECT val+?-day FROM seq WHERE grp=? AND val IS NOT NULL ORDER BY day DESC LIMIT 1),count(*)) n
   FROM seq WHERE grp=?`,id,id,d-2,d-2,d-1,d-1);
  run('INSERT INTO streak_adjustments(owner,day,value) VALUES(?,?,?)',id,d-1,prior.n);
 }
}
