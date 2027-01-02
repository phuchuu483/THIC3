// New accounts and legacy accounts use the same path. Until the first write,
// rank_points is the read-only legacy snapshot; never recalculate old attempts.
import {plusTables,extraDefaults,liveEvent,validateExtras,protection,economy,makeup} from './learning-plus.mjs';
import {honorDefaults,honorSettings,claimHonor} from './honors.mjs';
import {awardPlay} from './play-policy.mjs';
import {welcomeBonus} from './shop-policy.mjs';
export const progressionTables={
 honor_views:'owner INTEGER REFERENCES users(id) ON DELETE CASCADE,course INTEGER REFERENCES courses(id) ON DELETE CASCADE,period TEXT,start INTEGER,views INTEGER,stamp INTEGER,PRIMARY KEY(owner,course,period,start)',
 ...plusTables,
 learning_policy:'id INTEGER PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL',
 learner_xp:'owner INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,xp INTEGER NOT NULL,level INTEGER NOT NULL,fraction REAL NOT NULL',
 learning_log:'id INTEGER PRIMARY KEY,owner INTEGER REFERENCES users(id) ON DELETE CASCADE,attempt INTEGER UNIQUE REFERENCES attempts(id) ON DELETE SET NULL,stamp INTEGER,title TEXT,points INTEGER,xp INTEGER,rate INTEGER,details TEXT'
};
const dayMs=86400000,offset=25200000;
const dayOf=t=>Math.floor((t+offset)/dayMs);
const bands=[1,5,10,15,20,30,40,50,75];
const defaults={
 honors:honorDefaults,
 ...extraDefaults,
 testing:10,trainingXP:20,trainingCorrect:2,testingXP:10,
 second:50,third:25,later:10,trainingCoins:3,testingCoins:10,levelCoins:0,weekCoins:50,
 costs:[100,150,200,250,350,500,700,1000,1500],
 gifts:[5,10,15,20,30,40,50,75,100].map(level=>({level,coins:level*2,product:''})),
 tasks:[
  ['training','day','Làm Training','bài',1,5,10],
  ['testing','day','Hoàn thành Testing','bài',1,10,10],
  ['minutes','day','Học tập','phút',30,5,10],
  ['correct','day','Trả lời đúng','câu',30,5,10],
  ['perfect','day','Testing đạt 100%','bài',1,10,15],
  ['practice','week','Làm Training ở các bài khác nhau','bài',3,15,25],
  ['passed','week','Đạt 90% ở các bài Testing khác nhau','bài',3,20,30],
  ['fix','day','Sửa câu từng làm sai','câu',5,15,30],
  ['fixWeek','week','Ôn lại câu sai','câu',30,30,80],
  ['improve','day','Vượt điểm Testing tốt nhất','bài',1,15,30],
  ['aces','week','Testing tuyệt đối ở các bài khác nhau','bài',3,50,150],
  ['dayAll','day','Hoàn tất nhiệm vụ ngày','nhóm',1,20,50],
  ['weekAll','week','Hoàn tất nhiệm vụ tuần tự động','nhóm',1,100,200],
  ['trail2','week','Khởi động · Đạt 80%','bài',2,5,10],
  ['trail4','week','Tiến bộ · Đạt 80%','bài',4,10,20],
  ['trail6','week','Chinh phục · Đạt 80%','bài',6,15,30],
  ['days','month','Duy trì ngày học','ngày',15,80,100],
  ['courses','month','Học các môn khác nhau','môn',2,30,50]
 ].map(([id,period,title,unit,target,coins,xp])=>({id,period,title,unit,target,coins,xp,enabled:true}))
};
export function policy(get){
 const row=get('SELECT version,body FROM learning_policy WHERE id=1');
 const saved=row?JSON.parse(row.body):{};
 return {...defaults,...saved,tasks:defaults.tasks.map(t=>{
  const task=saved.tasks?.find(m=>m.id===t.id);
  // Built-in labels follow the current UI even when an older policy was saved.
  return task&&['training','testing','perfect','practice','passed','improve','aces'].includes(t.id)
   ?{...task,title:t.title}:task??t;
 }),version:row?.version??0};
}
function cost(r,level){return r.costs[bands.findLastIndex(min=>level>=min)]}
export function progression({get,query,run,fail,transact,rewardNotice,clock,streak,timeline}){
 function settings(data,actor){
  if(!data)return policy(get);
  return transact(()=>{
   const prev=policy(get);
   if(prev.version!==data.version)fail(409,'Cấu hình vừa thay đổi. Vui lòng tải lại.');
   function int(n,min=0,max=10000){
    if(!Number.isSafeInteger(n)||n<min||n>max)fail(400,'Giá trị phải là số nguyên từ '+min+' đến '+max+'.');
    return n;
   }
   const r={};
   for(const k of Object.keys(defaults))if(typeof defaults[k]==='number')r[k]=int(data[k]);
   if(r.second>100||r.third>r.second||r.later>r.third)fail(400,'Tỷ lệ làm lại phải giảm dần từ 100%.');
   if(!Array.isArray(data.costs)||data.costs.length!==bands.length||!Array.isArray(data.tasks)||!Array.isArray(data.gifts)||data.gifts.length>99)
    fail(400,'Cấu hình thiếu hoặc không hợp lệ.');
   r.costs=data.costs.map(v=>int(v,1,1000000));
   r.tasks=defaults.tasks.map(t=>{
    const x=data.tasks.find(m=>m?.id===t.id)??(t.id.startsWith('trail')?prev.tasks.find(m=>m.id===t.id):undefined);
    if(typeof x?.enabled!=='boolean')fail(400,'Thiếu nhiệm vụ '+t.title);
    return {...t,target:t.id.endsWith('All')?1:int(x.target,1,t.id==='days'?31:t.id==='minutes'?1440:10000),coins:int(x.coins),xp:int(x.xp),enabled:x.enabled};
   });
   const seen=new Set();
   r.gifts=data.gifts.map(g=>{
    const level=int(g?.level,2,100);
    if(seen.has(level))fail(400,'Trùng mốc cấp '+level);
    seen.add(level);
    if(typeof g.product!=='string'||g.product&&!get('SELECT 1 FROM shop_products WHERE id=? AND archived=0',g.product))
     fail(400,'Vui lòng chọn vật phẩm còn trong danh mục.');
    return {level,coins:int(g.coins),product:g.product};
   });
   validateExtras(data,r,int,get,fail);
   r.honors=honorSettings(data.honors===undefined?prev.honors:data.honors,int,fail);
   run('INSERT OR IGNORE INTO learning_versions VALUES(?,?,?,?)',prev.version,JSON.stringify(prev),clock(),'Cấu hình ban đầu');
   run('INSERT INTO learning_versions VALUES(?,?,?,?)',prev.version+1,JSON.stringify(r),clock(),actor);
   run('INSERT INTO learning_policy VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET version=excluded.version,body=excluded.body',prev.version+1,JSON.stringify(r));
   return {...r,version:prev.version+1};
  });
 }
 function state(owner){
  const saved=get('SELECT xp,level,fraction FROM learner_xp WHERE owner=?',owner);
  if(saved)return saved;
  const xp=get('SELECT amount FROM rank_points WHERE owner=?',owner)?.amount??0;
  return {xp,level:Math.min(100,1+Math.floor(xp/100)),fraction:(xp%100)/100};
 }
 function freeze(owner){
  const s=state(owner);
  run('INSERT OR IGNORE INTO learner_xp VALUES(?,?,?,?)',owner,s.xp,s.level,s.fraction);
  return s;
 }
 function experience(owner){
  const {xp,level,fraction}=state(owner);
  return {xp,level,progress:level===100?100:Math.min(99,Math.floor(fraction*100+1e-8))};
 }
 function info(owner,course){
  const r=policy(get),{level,fraction}=state(owner);
  const needed=cost(r,level);
  const rest=protection({get,run,fail},owner,clock(),r);
  const products=new Map(query('SELECT id,title FROM shop_products WHERE archived=0').map(p=>[p.id,p.title]));
  const wrong=course?query('SELECT coalesce((q.slot+c.size-1)/c.size,m.lesson) lesson,count(*) n FROM mistakes m JOIN courses c ON c.id=m.course LEFT JOIN questions q ON q.id=m.question AND q.course=m.course WHERE m.user=? AND m.course=? GROUP BY 1 ORDER BY n DESC',owner,course):[];
  return {road:r.gifts.map(g=>({...g,product:products.get(g.product)||''})),levelCoins:r.levelCoins,costs:r.costs,marks:r.marks.map(m=>({...m,product:products.get(m.product)})),
   event:liveEvent(get,r.event,owner,course,clock()),rest,wrong,honorsEnabled:r.honors.enabled,
   makeup:rest.planned?null:makeup({get,run},owner,timeline(owner),rest.day),
   needed,current:level===100?needed:Math.floor(fraction*needed+1e-8),
   testing:r.testing,trainingXP:r.trainingXP,trainingCorrect:r.trainingCorrect,testingXP:r.testingXP,
   rates:[100,r.second,r.third,r.later],history:query('SELECT stamp,title,points,xp,rate,details FROM learning_log WHERE owner=? AND NOT EXISTS (SELECT 1 FROM attempts a JOIN courses c ON c.id=a.course JOIN majors m ON m.id=c.major WHERE a.id=learning_log.attempt AND m.active=0) ORDER BY id DESC LIMIT 20',owner)};
 }
 function grant(owner,entry,title,amount,time,course=null){
  return run('INSERT OR IGNORE INTO student_rewards(owner,entry,course,title,amount,created) VALUES(?,?,?,?,?,?)',owner,entry,course,title,amount,time).changes;
 }
 function giveItem(owner,id,time){
  const p=get('SELECT id,title FROM shop_products WHERE id=? AND active=1 AND archived=0 AND stock>0 AND id NOT IN (SELECT product FROM store_rules)',id);
  if(!p||!grant(owner,'shop:'+p.id,p.title,0,time))return;
  run('UPDATE shop_products SET stock=stock-1,version=version+1 WHERE id=?',id);
  return p.title;
 }
 function advance(owner,s,amount,r,time,course){
  let rest=amount,level=s.level,fraction=s.fraction;
  while(level<100&&rest>0){
   const required=cost(r,level),remaining=Math.ceil((1-fraction)*required-1e-8);
   if(rest<remaining){fraction+=rest/required;break}
   rest-=remaining;level++;fraction=0;
   const bonus=r.gifts.find(g=>g.level===level);
   const coins=r.levelCoins+(bonus?.coins||0),title='Thăng cấp '+level;
   if(coins)grant(owner,'level:'+level,title,coins,time);
   let text=coins?' · +'+coins+' xu':'';
   if(bonus?.product){
    const item=giveItem(owner,bonus.product,time);
    if(item)text+=' · '+item;
   }
   rewardNotice(owner,'award',title+text,course);
  }
  run('UPDATE learner_xp SET xp=xp+?,level=?,fraction=? WHERE owner=?',amount,level,fraction,owner);
 }
 function missions(owner,time,r=policy(get),source){
  const today=dayOf(time),week=today-(today+3)%7;
  const date=new Date(time+offset);
  const month=Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),1)/dayMs;
  const starts={day:today,week,month};
  const rows=query(`SELECT course,lesson,mode,started,ended,correct,percent,
   NOT EXISTS(SELECT 1 FROM json_each(a.answers) WHERE value IS NULL) answered
   FROM attempts a WHERE NOT EXISTS (SELECT 1 FROM courses c JOIN majors m ON m.id=c.major WHERE c.id=a.course AND m.active=0) AND user=? AND ended BETWEEN ? AND ? ORDER BY started`,owner,Math.min(week,month)*dayMs-offset,time);
  const daily=rows.filter(a=>dayOf(a.ended)===today);
  const weekly=rows.filter(a=>dayOf(a.ended)>=week);
  const monthly=rows.filter(a=>dayOf(a.ended)>=month&&a.answered);
  let end=today*dayMs-offset,total=0;
  for(const a of daily){total+=Math.max(0,a.ended-Math.max(end,a.started));end=Math.max(end,a.ended)}
  const distinct=arr=>new Set(arr.map(a=>a.course+':'+a.lesson)).size;
  const mastered=distinct(weekly.filter(a=>a.lesson!=null&&a.answered&&['testing','training'].includes(a.mode)&&a.percent>=80));
  const counts={
   trail2:mastered,trail4:mastered,trail6:mastered,
   training:daily.filter(a=>a.mode==='training'&&a.answered).length,
   testing:daily.filter(a=>a.mode==='testing').length,
   minutes:Math.floor(total/60000),correct:daily.reduce((n,a)=>n+a.correct,0),
   perfect:daily.filter(a=>a.mode==='testing'&&a.percent===100).length,
   practice:distinct(weekly.filter(a=>a.mode==='training'&&a.answered)),
   passed:distinct(weekly.filter(a=>a.mode==='testing'&&a.percent>=90)),
   fix:get('SELECT count(*) n FROM learning_fixes WHERE course NOT IN (SELECT c.id FROM courses c JOIN majors m ON m.id=c.major WHERE m.active=0) AND owner=? AND day=?',owner,today)?.n??0,
   fixWeek:get('SELECT count(DISTINCT question) n FROM learning_fixes WHERE course NOT IN (SELECT c.id FROM courses c JOIN majors m ON m.id=c.major WHERE m.active=0) AND owner=? AND day BETWEEN ? AND ?',owner,week,today)?.n??0,
   improve:get(`SELECT count(*) n FROM attempts a WHERE NOT EXISTS (SELECT 1 FROM courses c JOIN majors m ON m.id=c.major WHERE c.id=a.course AND m.active=0) AND a.user=? AND mode='testing' AND a.ended BETWEEN ? AND ?
    AND a.percent>(SELECT max(p.percent) FROM attempts p WHERE p.user=a.user AND p.course=a.course AND p.mode=a.mode AND p.lesson=a.lesson AND (p.ended<a.ended OR (p.ended=a.ended AND p.id<a.id)))`,owner,today*dayMs-offset,time)?.n??0,
   aces:distinct(weekly.filter(a=>a.mode==='testing'&&a.percent===100)),
   days:new Set(monthly.map(a=>dayOf(a.ended))).size,courses:new Set(monthly.map(a=>a.course)).size
  };
  const prefixes={day:'daily:',week:'weekly:',month:'monthly:'};
  const active=r.tasks.filter(t=>t.enabled);
  const keys=active.map(t=>prefixes[t.period]+starts[t.period]+':'+t.id);
  const receipts=query(`SELECT r.entry,m.active FROM student_rewards r LEFT JOIN courses c ON c.id=r.course
   LEFT JOIN majors m ON m.id=c.major WHERE r.owner=? AND r.entry IN (SELECT value FROM json_each(?))`,owner,JSON.stringify(keys));
  const paid=new Set(receipts.map(r=>r.entry));
  const hidden=new Set(receipts.filter(r=>r.active===0).map(r=>r.entry));
  const awards=[];
  const all=active.map((t,i)=>{
   const combo=t.id.endsWith('All');
   if(combo){
    const required=active.filter(other=>other.period===t.period&&other!==t&&!other.id.startsWith('trail'));
    counts[t.id]=required.length&&required.every(other=>paid.has(keys[active.indexOf(other)]))?1:0;
   }
   const current=paid.has(keys[i])?t.target:Math.min(t.target,counts[t.id]);
   const title=t.title+' · '+t.target+' '+t.unit;
   if(source&&(combo||!!source.fix===t.id.startsWith('fix'))&&current>=t.target&&!paid.has(keys[i])&&grant(owner,keys[i],'Nhiệm vụ · '+title,t.coins,time,source.course)){
    paid.add(keys[i]);awards.push(t);
    rewardNotice(owner,'coins',title+' · +'+t.coins+' xu · +'+t.xp+' EXP',source.course);
   }
   return {...t,title,current,reward:t.coins,paid:paid.has(keys[i])};
  });
  return {endsAt:(today+1)*dayMs-offset,minutes:counts.minutes,items:all.filter((t,i)=>!hidden.has(keys[i])&&t.period==='day'),extra:all.filter((t,i)=>!hidden.has(keys[i])&&t.period!=='day'),awards};
 }
 function settle(a,correct,size,answered,time,s){
  const r=policy(get),{user:owner,course,mode,lesson}=a,perfect=correct===size;
  const since=get('SELECT coalesce(max(rowid),0) n FROM student_rewards').n;
  if(answered)protection({get,run,fail},owner,time,r,'auto');
  // settle runs once inside the transaction that closes the attempt.
  const recovery=answered&&mode==='training'&&lesson!=null
   ?makeup({get,run},owner,timeline(owner),dayOf(time),true):null;
  const prior=get(`SELECT count(*) n, count(CASE WHEN percent=100 THEN 1 END) perfect FROM attempts
   WHERE user=? AND course=? AND mode=? AND lesson IS ? AND id<>? AND ended BETWEEN ? AND ?`,
   owner,course,mode,lesson,a.id,dayOf(time)*dayMs-offset,time);
  const n=perfect&&mode!=='training'?prior.perfect:prior.n;
  const rate=[100,r.second,r.third,r.later][Math.min(3,n)];
  const training=mode==='training',factor=perfect?2:1;
  const points=training?0:Math.floor(correct*r[mode]*factor*rate/100);
  // The existing SQLite trigger has already credited the legacy points. Apply
  // only the difference inside the same transaction (also replayed on D1).
  if(!training){
   const legacy=get('SELECT points FROM attempt_points WHERE id=?',a.id).points;
   if(points!==legacy)for(const table of ['point_balance','rank_points'])
    run('UPDATE '+table+' SET amount=amount+? WHERE owner=?',points-legacy,owner);
  }
  const title=(training?'Training':'Testing')+(lesson?' · Bài '+lesson:'');
  if(lesson!=null&&((training&&answered)||(mode==='testing'&&correct*100>=size*90)))
   grant(owner,'earn:'+course+':'+lesson+':'+mode,title,training?r.trainingCoins:r.testingCoins,time,course);
  const base=training?(answered?r.trainingXP+correct*r.trainingCorrect:0):correct*r[mode+'XP']*factor;
  if(answered&&lesson!=null){
   const welcome=welcomeBonus(get,owner,a.id);
   if(welcome)grant(owner,'welcome:lesson','Hoàn thành bài đầu tiên',welcome,time,course);
  }
  const study=Math.floor(base*rate/100);
  const {awards}=missions(owner,time,r,a);
  const days=streak(owner).current;
  if(recovery&&recovery.done===recovery.target)recovery.restored=days;
  if(answered&&(mode==='testing'&&perfect||(s.newDay||recovery?.restored)))
   awardPlay(get,run,owner,time,mode==='testing'&&perfect,(s.newDay||recovery?.restored)?days:0);
  if(answered&&days>0&&(s.newDay||recovery?.restored)){
   const mark=r.marks.find(m=>m.days===days);
   if(mark&&grant(owner,'streak:'+days,'Chuỗi '+days+' ngày',mark.coins,time)){
    if(mark.product)giveItem(owner,mark.product,time);
    awards.push({...mark,title:'Chuỗi '+days+' ngày'});
   }
  }
  const event=liveEvent(get,r.event,owner,course,time);
  if(event){
   if(event.pet&&answered&&(mode==='testing'||mode==='training')){
    const item=giveItem(owner,r.event.pet,time);
    if(item){
     const title=event.name+' · Nhận '+item;
     awards.push({title,xp:0,coins:0});
     rewardNotice(owner,'award',title+' · Bật tại Trang chủ → Cài đặt → Nhân vật.',course);
    }
   }
   const day=dayOf(time);
   const used=get('SELECT xp,coins FROM learning_boost WHERE owner=? AND day=?',owner,day);
   const earned=get('SELECT coalesce(sum(amount),0) n FROM student_rewards WHERE owner=? AND rowid>? AND entry LIKE ?',owner,since,'earn:%').n;
   const xp=Math.min(Math.max(0,event.xpCap-(used?.xp??0)),Math.round(study*(event.xp-1)));
   const coins=Math.min(Math.max(0,event.coinCap-(used?.coins??0)),Math.round(earned*(event.coins-1)));
   if(xp||coins){
    run('INSERT INTO learning_boost VALUES(?,?,?,?) ON CONFLICT(owner,day) DO UPDATE SET xp=xp+excluded.xp,coins=coins+excluded.coins',owner,day,xp,coins);
    if(coins)grant(owner,'event:'+a.id+':'+a.started,event.name,coins,time,course);
    awards.push({title:event.name,xp,coins});
   }
  }
  const xp=study+awards.reduce((total,t)=>total+t.xp,0);
  advance(owner,s,xp,r,time,course);
  const details=['Làm bài +'+study,...awards.map(t=>t.title+' +'+t.xp)].join(' · ');
  run('INSERT INTO learning_log(owner,attempt,stamp,title,points,xp,rate,details) VALUES(?,?,?,?,?,?,?,?)',owner,a.id,time,title,points,xp,rate,details);
  return ()=>{
   const prizes=query('SELECT entry,title,amount FROM student_rewards WHERE owner=? AND rowid>? AND (amount>0 OR entry LIKE ?)',owner,since,'shop:%');
   const data={from:s.level,to:experience(owner),base:training?0:correct*r[mode],study,awards:awards.map(({title,xp})=>({title,xp})),prizes,recovery};
   run('INSERT INTO learning_receipts VALUES(?,?)',a.id,JSON.stringify(data));
  };
 }
 function fix(owner,course,question){
   const time=clock();
   if(!run('INSERT OR IGNORE INTO learning_fixes VALUES(?,?,?,?)',owner,dayOf(time),course,question).changes)return;
   const r=policy(get),s=freeze(owner);
   const {awards}=missions(owner,time,r,{course,fix:true});
   if(!awards.length)return;
   const xp=awards.reduce((n,t)=>n+t.xp,0);
   advance(owner,s,xp,r,time,course);
   run('INSERT INTO learning_log(owner,stamp,title,points,xp,rate,details) VALUES(?,?,?,0,?,100,?)',owner,time,'Ôn câu sai',xp,awards.map(t=>t.title).join(' · '));
   return {xp,coins:awards.reduce((n,t)=>n+t.coins,0),level:experience(owner).level,from:s.level};
  }
  const rest=(owner,data)=>{
   if(!['free','freeze','restore','shield'].includes(data.kind))fail(400,'Lựa chọn bảo vệ chuỗi không hợp lệ.');
   return transact(()=>protection({get,run,fail},owner,clock(),policy(get),data.kind,data));
  };
  const admin=(days=30)=>({stats:economy(query,get,clock(),days),rooms:query('SELECT name FROM club_rooms ORDER BY name'),courses:query('SELECT c.id,c.name FROM courses c JOIN majors m ON m.id=c.major WHERE m.active=1'),majors:query('SELECT id,name FROM majors WHERE active=1'),
   history:query('SELECT * FROM learning_versions ORDER BY version DESC LIMIT 30').map(v=>({...v,body:JSON.parse(v.body)}))});
 const honor=(owner,course)=>transact(()=>claimHonor({get,query,run},owner,course,clock(),policy(get).honors));
 return {settings,freeze,experience,info,missions,settle,fix,rest,admin,honor};
}
