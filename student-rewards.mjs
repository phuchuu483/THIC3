import {rewardGroup,rewardRule} from './reward-rules.mjs';
const legacyWelcomeCoins=1250;
import { randomUUID } from 'node:crypto';
const productSelect='SELECT *, COALESCE(sale,original) AS price FROM shop_products';
function youtubeVideo(link){
 try{
  const url=new URL(link);
  if(url.protocol!=='https:' || url.username || url.password)return false;
  if(url.hostname==='youtu.be')return /^\/[a-zA-Z0-9_-]{11}\/?$/.test(url.pathname);
  if(!['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com'].includes(url.hostname))return false;
  return url.pathname==='/watch' ? /^[a-zA-Z0-9_-]{11}$/.test(url.searchParams.get('v')||'') :
   /^\/(shorts|embed|live)\/[a-zA-Z0-9_-]{11}\/?$/.test(url.pathname);
 }catch{return false;}
}
export function rewards({clock=Date.now,get,query,run,transact,fail,rewardNotice=()=>{}}) {
 const balance=id=>get('SELECT amount FROM coin_balance WHERE owner=?',id).amount;
 function exchange(user,points,requestId){
  if(!Number.isSafeInteger(points)||points<10||points%10!==0)fail(400,'Số điểm cần đổi phải là bội số của 10.');
  if(typeof requestId!=='string'||!/^[a-z0-9-]{16,64}$/i.test(requestId))fail(400,'Mã giao dịch không hợp lệ.');
  transact(()=>{
   const entry='exchange:'+requestId;
   const prior=get('SELECT amount FROM student_rewards WHERE owner=? AND entry=?',user.id,entry);
   if(prior){
    if(prior.amount!==points/10)fail(409,'Mã giao dịch đã được sử dụng.');
    return;
   }
   if(get('SELECT amount FROM point_balance WHERE owner=?',user.id).amount<points)fail(400,'Số dư điểm chưa đủ.');
   run('INSERT INTO student_rewards(owner,entry,title,amount,created) VALUES(?,?,?,?,?)',user.id,entry,'Đổi '+points+' điểm',points/10,clock());
  });
 }
 function timeline(owner){
  const filter=owner===undefined?'':' WHERE owner=?';
  const args=owner===undefined?[]:[owner,owner];
  return query(`SELECT owner,day,NULL AS adjustment FROM Streak${filter}
   UNION ALL SELECT owner,day,value FROM streak_adjustments${filter}
   ORDER BY owner,day,adjustment`,...args);
 }
<<<<<<< HEAD
 const withStreaks=users=>attachStreaks(users,timeline());
=======
 function withStreaks(users){
  const grouped=new Map();
  for(const row of timeline()){
   if(!grouped.has(row.owner))grouped.set(row.owner,[]);
   grouped.get(row.owner).push(row);
  }
  return users.map(user=>({...user,streak:studyDays(grouped.get(user.id)??[]).current}));
 }
 function studyDays(days){
  const today=Math.floor((clock()+25200000)/86400000);
  let current=0,best=0,previous=-2;
  for(const {day,adjustment} of days){
   current=adjustment ?? (day===previous+1?current+1:1);
   best=Math.max(current,best);
   previous=day;
  }
  return {current:previous<today-1?0:current,best};
 }
>>>>>>> 4c6be7c2240f0921dc2927ee34a41dcf2ebd6d24
 // Count distinct students across eligible courses, including badges earned before linking a bonus.
 function recipientCounts(rows){
  const owners=new Map(rows.map(b=>[b.id,new Set()]));
  const days=new Map();
  for(const d of timeline()){
   if(!days.has(d.owner))days.set(d.owner,[]);
   days.get(d.owner).push(d);
  }
  const best=new Map([...days].map(([id,list])=>[id,studyDays(list).best]));
  const modes=new Map(query(`SELECT owner,course,target,action FROM reward_actions WHERE id IN
   (SELECT MAX(id) FROM reward_actions WHERE course IS NOT NULL GROUP BY owner,course,target)`)
   .map(a=>[a.owner+':'+a.course+':'+a.target,a.action]));
  const progress=query(`SELECT g.user AS owner,c.id AS course,c.name,m.name AS majorName,
   COUNT(CASE WHEN r.entry LIKE 'earn:%:training' THEN 1 END) AS training,
   COUNT(CASE WHEN r.entry LIKE 'earn:%:testing' THEN 1 END) AS testing,COALESCE(SUM(r.amount),0) AS coins
   FROM grants g JOIN users u ON u.id=g.user AND u.role='user' JOIN courses c ON c.id=g.course JOIN majors m ON m.id=c.major
   LEFT JOIN student_rewards r ON r.owner=g.user AND r.course=g.course AND r.amount>0 GROUP BY g.user,c.id`);
  for(const row of progress){
   row.streak=best.get(row.owner)??0;
   const scopes=['all',rewardGroup(row),'course:'+row.course];
   for(const b of rows){
    const mode=modes.get(row.owner+':'+row.course+':'+b.id)??'auto';
    if(mode==='grant'||(mode==='auto'&&b.active&&scopes.includes(b.scope)&&b.metric!=='manual'&&row[b.metric]>=b.goal))
     owners.get(b.id).add(row.owner);
   }
  }
  return rows.map(b=>({...b,recipients:owners.get(b.id).size}));
 }
 function manageProducts(method,id,data,achievement=false){
  const table=achievement?'achievements':'shop_products';
  const select=achievement?'SELECT id,title,image,kind,category,scope,metric,goal,stock,description,youtube,active,archived,version FROM achievements':productSelect;
  const noun=achievement?'thành tích':'sản phẩm';
  const list=()=>{
   const rows=query(select+' WHERE archived=0 ORDER BY rowid DESC');
   if(achievement){
    const bonuses=new Map(query('SELECT * FROM achievement_bonuses').map(b=>[b.badge,b]));
    return recipientCounts(rows).map(b=>({...b,bonusCoins:bonuses.get(b.id)?.coins??0,bonusProduct:bonuses.get(b.id)?.product??null}));
   }
   const sales=new Map(query(`SELECT substr(entry,6) AS product,count(*) AS total FROM student_rewards
    WHERE entry LIKE 'shop:%' AND amount<0 GROUP BY entry`).map(r=>[r.product,r.total]));
   return rows.map(p=>({...p,purchases:sales.get(p.id)??0}));
  };
  if(method==='GET'&&!id)return list();
  if(!(id?['PUT','PATCH','DELETE']:['POST']).includes(method))fail(405,'Thao tác không hợp lệ.');
  return transact(()=>{
   const old=id?get(select+' WHERE id=? AND archived=0',id):null;
   if(id&&!old)fail(404,'Mục này đã bị xóa.');
   if(old && data.version!==old.version)fail(409,'Dữ liệu hoặc tồn kho vừa thay đổi. Hãy tải lại danh sách.');
   if(method==='PATCH'){
    if(typeof data.active!=='boolean')fail(400,'Chọn trạng thái mở hoặc khóa.');
    run('UPDATE '+table+' SET active=?,version=version+1 WHERE id=?',Number(data.active),id);
    return list();
   }
   if(method==='DELETE'){
    if(!achievement&&get('SELECT 1 FROM achievement_bonuses WHERE product=?',id))fail(409,'Hãy gỡ liên kết vật phẩm khỏi thành tích trước khi xóa.');
    if(achievement)run('DELETE FROM achievement_bonuses WHERE badge=?',id);
    run('UPDATE '+table+' SET archived=1,version=version+1 WHERE id=?',id);
    return list();
   }
   function text(value,max){
    if(typeof value!=='string'||value.trim().length>max)fail(400,'Nội dung không hợp lệ hoặc vượt quá '+max+' ký tự.');
    return value.trim();
   }
   const title=text(data.title,100),description=text(data.description??'',1200),youtube=text(data.youtube??'',500);
   const {image,stock}=data;
   if(!title)fail(400,'Nhập tên '+noun+'.');
   if(youtube&&!youtubeVideo(youtube))fail(400,'Hãy nhập đường dẫn video YouTube hợp lệ (https).');
   const asset=typeof image==='string' && /^\/api\/ui-image\/(\d+)$/.exec(image);
   const copied=!old&&typeof data.copyFrom==='string'&&get('SELECT 1 FROM '+table+' WHERE id=? AND image=? AND archived=0',data.copyFrom,image??null);
   if(!image || (!copied && image!==old?.image && (!asset || !get("SELECT 1 FROM ui_assets WHERE id=? AND (url LIKE 'data:image/png;base64,%' OR url LIKE 'kv:%')",Number(asset[1])))))fail(400,'Hãy tải ảnh '+noun+' lên.');
   if(!(achievement&&stock===null)&&(!Number.isSafeInteger(stock)||stock<0||stock>2147483647))fail(400,'Số lượng phải là số nguyên từ 0 đến 2.147.483.647.');
   const kind=achievement?'item':data.kind??old?.kind;
   if(!['item','avatar','game'].includes(kind))fail(400,'Loại sản phẩm không hợp lệ.');
   const category=kind==='item'?text(data.category??old?.category??'',60):'';
   if(!achievement&&['avatar','trò chơi','vật phẩm','đã sở hữu','tất cả'].includes(category.toLocaleLowerCase('vi')))fail(400,'Tên loại đã có trong danh sách.');
   const fields=[title,image,stock,description,youtube,kind,category];
   const columns=['title','image','stock','description','youtube','kind','category'];
   if(achievement){
    const {scope,metric,goal}=data;
    const course=typeof scope==='string'&&/^course:([1-9]\d*)$/.exec(scope);
    if(!['ic3','logistics','all'].includes(scope)&&!(course&&get('SELECT 1 FROM courses WHERE id=?',Number(course[1]))))fail(400,'Phạm vi môn học không hợp lệ.');
    if(!['manual','training','testing','coins','streak'].includes(metric)||!Number.isSafeInteger(goal)||goal<1||goal>2147483647)fail(400,'Điều kiện đạt không hợp lệ.');
    fields.push(scope,metric,goal);
    columns.push('scope','metric','goal');
   }else{
    const {original,sale=null}=data;
    if(!Number.isSafeInteger(original)||original<1||original>2147483647)fail(400,'Giá cũ không hợp lệ.');
    if(sale!==null&&(!Number.isSafeInteger(sale)||sale<1||sale>=original))fail(400,'Giá mới phải lớn hơn 0 và thấp hơn giá cũ.');
    fields.push(original,sale);
    columns.push('original','sale');
   }
   if(!old&&data.copyFrom){
    if(!get('SELECT 1 FROM '+table+' WHERE id=? AND archived=0',data.copyFrom))fail(409,'Bản gốc đã bị xóa.');
    fields.push(0);
    columns.push('active');
   }
   const key=id??randomUUID();
   if(achievement && ('bonusCoins' in data || 'bonusProduct' in data)){
    const {bonusCoins=0,bonusProduct=null}=data;
    if(!Number.isSafeInteger(bonusCoins)||bonusCoins<0||bonusCoins>2147483647||
      (bonusProduct!==null&&(bonusCoins||typeof bonusProduct!=='string'||!get('SELECT 1 FROM shop_products WHERE id=? AND archived=0',bonusProduct))))
     fail(400,'Chọn một vật phẩm hoặc nhập số xu hợp lệ.');
   }
   if(old){
    run('UPDATE '+table+' SET '+columns.map(c=>c+'=?').join(',')+',version=version+1 WHERE id=?',...fields,id);
    if(!achievement&&old.kind==='avatar'&&kind!=='avatar')run('UPDATE student_rewards SET equipped=0 WHERE entry=? AND equipped=1','shop:'+id);
   }else{
    run('INSERT INTO '+table+'('+columns.join(',')+',id) VALUES('+columns.map(()=>'?').join(',')+',?)',...fields,key);
   }
   if(achievement&&('bonusCoins' in data||'bonusProduct' in data)){
    run('DELETE FROM achievement_bonuses WHERE badge=?',key);
    if(data.bonusCoins||data.bonusProduct)run('INSERT INTO achievement_bonuses(badge,coins,product) VALUES(?,?,?)',key,data.bonusCoins??0,data.bonusProduct??null);
   }
   return list();
  });
 }
 function purchase(user,id,wear,price) {
  if(typeof id!=='string')fail(400,'Sản phẩm không hợp lệ.');
  transact(()=>{
   const p=get(productSelect+' WHERE id=?',id);
   if(!p)fail(404,'Không tìm thấy vật phẩm.');
   const key='shop:'+id;
   const owned=get('SELECT 1 FROM student_rewards WHERE owner=? AND entry=?',user.id,key);
   if(wear){
    if(!owned||p.kind!=='avatar')fail(400,'Bạn cần mở khóa avatar trước.');
    run('UPDATE student_rewards SET equipped=0 WHERE owner=? AND equipped=1',user.id);
    run('UPDATE student_rewards SET equipped=1 WHERE owner=? AND entry=?',user.id,key);
   }else if(!owned){
    if(!p.active || p.archived || !p.stock)fail(409,'Sản phẩm đã hết hàng hoặc ngừng bán.');
    if(price!==undefined && price!==p.price)fail(409,'Giá đã thay đổi. Hãy kiểm tra lại trước khi mua.');
    if(balance(user.id)<p.price)fail(400,'Số dư xu chưa đủ.');
    run('UPDATE shop_products SET stock=stock-1,version=version+1 WHERE id=?',id);
    run('INSERT INTO student_rewards(owner,entry,title,amount,created) VALUES(?,?,?,?,?)',user.id,key,p.title,-p.price,clock());
   }
  });
 }
 function badgeItems(owner,course,stats){
  const subject=get('SELECT c.name,m.name AS majorName FROM courses c JOIN majors m ON m.id=c.major WHERE c.id=?',course);
  if(!subject)return [];
  const group=rewardGroup(subject);
  const latest=query(`SELECT id,target,action FROM reward_actions WHERE id IN
    (SELECT MAX(id) FROM reward_actions WHERE owner=? AND course=? GROUP BY target)`,owner,course);
  const defs=query(`SELECT a.*,b.coins AS bonusCoins,b.product AS bonusProduct,p.title AS gift FROM achievements a
    LEFT JOIN achievement_bonuses b ON b.badge=a.id LEFT JOIN shop_products p ON p.id=b.product
    WHERE (a.active=1 AND a.archived=0 AND scope IN ('all',?,?))
    OR a.id IN (SELECT value FROM json_each(?)) ORDER BY a.rowid DESC`,group,'course:'+course,
    JSON.stringify(latest.filter(r=>r.action==='grant').map(r=>r.target)));
  return defs.map(b=>{
   const last=latest.find(r=>r.target===b.id);
   const mode=last?.action??'auto';
   const {goal,metric}=b;
   const rule=rewardRule(metric,goal);
   return {image:b.id,src:b.image,title:b.title,goal,rule,bonus:b.bonusCoins?b.bonusCoins+' xu':b.gift,description:b.description,youtube:b.youtube,
    manual:metric==='manual',current:stats[metric]??0,mode,version:last?.id??0,canGrant:b.stock!==0,
    earned:mode==='grant'||(mode==='auto'&&metric!=='manual'&&stats[metric]>=goal)};
  });
 }
 // Called inside the surrounding transaction. One receipt per student and badge across all courses.
 function deliver(owner,progress){
  if(!progress||!get("SELECT 1 FROM users WHERE id=? AND role='user'",owner))return;
  for(const badge of progress.items){
   if(!badge.earned||!badge.bonus)continue;
   const key='badge:'+badge.image;
   if(get('SELECT 1 FROM student_rewards WHERE owner=? AND entry=?',owner,key))continue;
   const link=get(`SELECT b.* FROM achievement_bonuses b JOIN achievements a ON a.id=b.badge
    WHERE b.badge=? AND a.active=1 AND a.archived=0`,badge.image);
   if(!link)continue;
   const now=clock();
   if(link.product){
    const entry='shop:'+link.product;
    if(!get('SELECT 1 FROM student_rewards WHERE owner=? AND entry=?',owner,entry)){
     const item=get('SELECT title FROM shop_products WHERE id=? AND active=1 AND archived=0 AND stock>0',link.product);
     if(!item){badge.bonus+=' (chờ có hàng)';continue;}
     run('UPDATE shop_products SET stock=stock-1,version=version+1 WHERE id=?',link.product);
     run('INSERT INTO student_rewards(owner,entry,title,amount,created) VALUES(?,?,?,0,?)',owner,entry,item.title,now);
    }
   }
   // No course on bonus entries: bonus coins must not trigger another study-coins badge.
   run('INSERT INTO student_rewards(owner,entry,title,amount,created) VALUES(?,?,?,?,?)',owner,key,'Thành tích · '+badge.title,link.coins,now);
   rewardNotice(owner,'award',badge.title+(badge.bonus?' · '+badge.bonus:''));
  }
 }
 function awardBonuses(owner,course){
  if(course&&get('SELECT 1 FROM achievement_bonuses LIMIT 1'))deliver(owner,badgeProgress(owner,course,studyDays(timeline(owner)).best));
 }
 function adminRewards(owner,course){
  const account=balances(owner);
  const courses=query(`SELECT c.id,c.name,m.name AS majorName FROM courses c JOIN majors m ON m.id=c.major
   JOIN users u ON u.id=? WHERE u.role='admin' OR EXISTS(SELECT 1 FROM grants g WHERE g.user=u.id AND g.course=c.id)
   ORDER BY c.id`,owner);
  const selected=course?courses.find(c=>c.id===course):courses[0];
  if(course&&!selected)fail(409,'Môn học không còn thuộc tài khoản này.');
  const products=query(`SELECT p.id,p.title,p.kind,p.category,p.image,p.stock,p.version,r.created,
   -r.amount AS paid,r.equipped FROM shop_products p LEFT JOIN student_rewards r ON r.owner=? AND r.entry='shop:'||p.id
   WHERE r.entry IS NOT NULL OR (p.active=1 AND p.archived=0 AND p.stock>0) ORDER BY r.created DESC,p.title`,owner);
  const history=query('SELECT username,action,title,subject,refund,created FROM reward_actions WHERE owner=? ORDER BY id DESC',owner);
  return {...account,courses,course:selected?.id??0,products,history,
   badges:selected?badgeProgress(owner,selected.id,studyDays(timeline(owner)).best).items:[]};
 }
 function changeRewards(actor,owner,course,data){
  return transact(()=>{
   const {action,target,version}=data;
   if(typeof target!=='string'||!target||!Number.isSafeInteger(version))fail(400,'Thiếu thông tin thay đổi.');
   const created=clock();
   let title,subject=null,refund=0;
   const isBadge=['grant','deny','auto'].includes(action);
   if(isBadge){
    const view=adminRewards(owner,course);
    const badge=view.badges.find(b=>b.image===target);
    if(!course||!badge||badge.version!==version||action===badge.mode)fail(409,'Huy hiệu đã thay đổi. Hãy tải lại.');
    if(action==='grant'){
     if(badge.earned||!badge.canGrant)fail(409,'Huy hiệu đã đạt hoặc đã hết lượt trao.');
     run('UPDATE achievements SET stock=stock-1,version=version+1 WHERE id=? AND stock IS NOT NULL',target);
    }else if(badge.mode==='grant'){
     run('UPDATE achievements SET stock=stock+1,version=version+1 WHERE id=? AND stock IS NOT NULL',target);
    }
    title=badge.title;
    subject=view.courses.find(c=>c.id===course).name;
   }else{
    const product=get('SELECT * FROM shop_products WHERE id=?',target);
    if(!product||product.version!==version)fail(409,'Sản phẩm đã thay đổi. Hãy tải lại.');
    const entry='shop:'+target;
    const item=get('SELECT * FROM student_rewards WHERE owner=? AND entry=?',owner,entry);
    title=product.title;
    if(action==='gift'){
     if(item||!product.active||product.archived||!product.stock)fail(409,'Đã sở hữu hoặc sản phẩm không còn khả dụng.');
     run('UPDATE shop_products SET stock=stock-1,version=version+1 WHERE id=?',target);
     run('INSERT INTO student_rewards(owner,entry,title,amount,created) VALUES(?,?,?,?,?)',owner,entry,title,0,created);
    }else{
     if(!item||item.created!==data.created)fail(409,'Vật phẩm đã thay đổi. Hãy tải lại.');
     if(action==='take'){
      if(data.refund===true){
       if(item.amount>=0)fail(400,'Không thể hoàn xu cho quà tặng.');
       refund=-item.amount;
       // Refund the original spend without crediting earned coins or leaderboard totals.
       run('UPDATE coin_balance SET amount=amount+? WHERE owner=?',refund,owner);
      }
      run('UPDATE student_rewards SET entry=?,equipped=0 WHERE owner=? AND entry=?','revoked:'+randomUUID(),owner,entry);
      run('UPDATE shop_products SET stock=stock+1,version=version+1 WHERE id=?',target);
     }else if(action==='wear'||action==='default'){
      if(product.kind!=='avatar'||Boolean(item.equipped)!==(action==='default'))fail(409,'Ảnh đại diện đã thay đổi.');
      run('UPDATE student_rewards SET equipped=0 WHERE owner=? AND equipped=1',owner);
      if(action==='wear')run('UPDATE student_rewards SET equipped=1 WHERE owner=? AND entry=?',owner,entry);
     }else fail(400,'Thao tác không hợp lệ.');
    }
   }
   run(`INSERT INTO reward_actions(owner,actor,username,action,target,title,course,subject,refund,created)
     VALUES(?,?,?,?,?,?,?,?,?,?)`,owner,actor.id,actor.username,action,target,title,isBadge?course:null,subject,refund,created);
   if(isBadge&&action!=='deny')awardBonuses(owner,course);
   return adminRewards(owner,course);
  });
 }
 function badgeProgress(owner,course,best) {
  if(!course)return null;
  const totals=get(`SELECT COUNT(CASE WHEN entry LIKE 'earn:%:training' THEN 1 END) AS training,
    COUNT(CASE WHEN entry LIKE 'earn:%:testing' THEN 1 END) AS testing,COALESCE(SUM(amount),0) AS coins
    FROM student_rewards WHERE owner=? AND course=? AND amount>0`,owner,course);
  const stats={...totals,course,streak:best};
  return {...stats,items:badgeItems(owner,course,stats)};
 }
 function dailyMissions(owner, time) {
  const dayMs=86400000, offset=7*3600000;
  const day=Math.floor((time+offset)/dayMs);
  const start=day*dayMs-offset;
  const rows=query(`SELECT id,course,mode,started,ended,
    NOT EXISTS(SELECT 1 FROM json_each(a.answers) WHERE value IS NULL) AS answered
    FROM attempts a WHERE user=? AND ended>=? AND ended<=? ORDER BY ended,id`,owner,start,time);
  const training=rows.find(a=>a.mode==='training'&&a.answered);
  const testing=rows.find(a=>a.mode==='testing');
  // Merge overlapping finished sessions so two simultaneous attempts count once.
  const intervals=rows.slice().sort((a,b)=>a.started-b.started||a.ended-b.ended);
  let end=start,total=0,minutesAward;
  for(const a of intervals){
    total+=Math.max(0,a.ended-Math.max(start,end,a.started));
    end=Math.max(end,a.ended);
    if(!minutesAward&&total>=1800000)minutesAward=a;
  }
  const tasks=[
    {id:'training',title:'Làm ít nhất 1 bài tập',target:1,unit:'bài',reward:5,current:training?1:0,source:training},
    {id:'testing',title:'Hoàn thành 1 bài kiểm tra',target:1,unit:'bài',reward:10,current:testing?1:0,source:testing},
    {id:'minutes',title:'Học tối thiểu 30 phút',target:30,unit:'phút',reward:5,current:Math.min(30,Math.floor(total/60000)),source:minutesAward}
  ];
  const prefix='daily:'+day+':';
  const paid=new Set(query('SELECT entry FROM student_rewards WHERE owner=? AND entry LIKE ?',owner,prefix+'%').map(r=>r.entry));
  const items=tasks.map(({source,...m})=>{
    const entry=prefix+m.id;
    if(source && !paid.has(entry)){
      const earned=run('INSERT OR IGNORE INTO student_rewards(owner,entry,course,title,amount,created) VALUES(?,?,?,?,?,?)',owner,entry,source.course,'Nhiệm vụ ngày · '+m.title,m.reward,source.ended);
      if(earned.changes)rewardNotice(owner,'coins',m.title+' · +'+m.reward+' xu');
    }
    if(paid.has(entry))m.current=m.target;
    return m;
  });
  return {endsAt:start+dayMs,minutes:Math.floor(total/60000),items};
 }
 function experience(owner){
  const xp=get('SELECT amount FROM rank_points WHERE owner=?',owner)?.amount??0;
  const level=Math.min(100,1+Math.floor(xp/100));
  return {xp,level,progress:level===100?100:xp%100};
 }
 function summary(user,course,includeRankings=true){
  const missions=dailyMissions(user.id,clock());
  const id=user.id;
  const streak=studyDays(timeline(id));
  const badges=badgeProgress(id,course,streak.best);
  if(badges?.items.some(b=>b.earned&&b.bonus))transact(()=>deliver(id,badges));
  const products=query(productSelect+" WHERE (active=1 AND archived=0) OR EXISTS(SELECT 1 FROM student_rewards WHERE owner=? AND entry='shop:'||shop_products.id) ORDER BY rowid",id);
  const purchases=query("SELECT entry,equipped FROM student_rewards WHERE owner=? AND entry LIKE 'shop:%'",id);
  const week=Math.floor((clock()+7*3600000+3*86400000)/(7*86400000))*7*86400000-3*86400000-7*3600000;
  const board=includeRankings&&course?query(`SELECT u.id,trim(u.last||' '||u.first) AS name,SUM(r.amount) AS coins,
    (SELECT product.image FROM student_rewards sr JOIN shop_products product ON product.id=substr(sr.entry,6) WHERE sr.owner=u.id AND sr.equipped=1) AS avatar
    FROM student_rewards r JOIN users u ON u.id=r.owner JOIN grants g ON g.user=u.id AND g.course=r.course
    WHERE r.course=? AND r.created>=? AND r.amount>0 AND u.active=1 AND u.role='user'
    GROUP BY u.id ORDER BY coins DESC,u.id`,course,week):[];
  const log=query(`SELECT CASE WHEN amount=0 THEN 'Được tặng · '||title ELSE title END AS title,amount,created FROM student_rewards WHERE owner=? AND NOT (amount=0 AND entry LIKE 'badge:%')
    UNION ALL SELECT 'Hoàn xu · '||title,refund,created FROM reward_actions WHERE owner=? AND refund>0 ORDER BY created DESC LIMIT 30`,id,id);
  const opening=user.opening_coins??legacyWelcomeCoins;
  if(log.length<30&&opening>0)log.push({title:user.opening_coins==null?'Xu chào mừng':'Xu ban đầu',amount:opening,created:user.created});
  const points=get('SELECT amount FROM point_balance WHERE owner=?',id).amount;
  const rankings=includeRankings?query(`SELECT u.id,trim(u.last||' '||u.first) AS name,c.amount AS coins,p.amount AS points,
   (SELECT product.image FROM student_rewards sr JOIN shop_products product ON product.id=substr(sr.entry,6) WHERE sr.owner=u.id AND sr.equipped=1) AS avatar
   FROM users u JOIN rank_coins c ON c.owner=u.id JOIN rank_points p ON p.owner=u.id
   WHERE u.active=1 AND u.role='user' AND (p.amount>0 OR c.amount>0) ORDER BY u.id`):[];
  const subject=course&&get('SELECT c.name,m.name AS majorName FROM courses c JOIN majors m ON m.id=c.major WHERE c.id=?',course);
  const showProgress=subject&&/logistics?|logictics|kho vận|kho hàng|\bic3\b|tin học quốc tế|\bthqt\b/i.test(subject.majorName+' '+subject.name);
  const recent=showProgress?query(`SELECT a.mode,a.lesson,a.ended AS created,r.amount FROM attempts a
    LEFT JOIN student_rewards r ON r.owner=a.user AND r.entry='earn:'||a.course||':'||a.lesson||':'||a.mode AND r.created=a.ended
    WHERE a.user=? AND a.course=? AND a.ended IS NOT NULL ORDER BY a.ended DESC,a.id DESC LIMIT 3`,id,course):undefined;
  const ongoing=showProgress?query(`SELECT lesson,mode,json_array_length(answers) AS total,
    (SELECT count(*) FROM json_each(a.answers) WHERE value IS NOT NULL) AS answered
    FROM attempts a WHERE user=? AND course=? AND ended IS NULL AND mode IN ('training','testing')
    ORDER BY started DESC,id DESC`,id,course):undefined;
  return {experience:experience(id),recent,ongoing,points,streak,rankings,missions,badges,balance:balance(id),products:products.map(p=>({...p,owned:purchases.some(r=>r.entry==='shop:'+p.id),equipped:purchases.some(r=>r.entry==='shop:'+p.id&&r.equipped===1)})),board,log};
 }
 const accounts={points:'point_balance',rankPoints:'rank_points',coins:'coin_balance',rankCoins:'rank_coins'};
 function balances(owner){
  const values=get(`SELECT p.amount AS points,r.amount AS rankPoints,c.amount AS coins,k.amount AS rankCoins
    FROM point_balance p JOIN rank_points r USING(owner) JOIN coin_balance c USING(owner)
    JOIN rank_coins k USING(owner) WHERE p.owner=?`,owner);
  if(!values)fail(404,'Không tìm thấy tài khoản.');
  return {...values,streak:studyDays(timeline(owner)).current};
 }
 function adjust(owner,before,values){
  const current=balances(owner);
  for(const key of Object.keys(current)){
   const value=values?.[key];
   if(!Number.isSafeInteger(value)||value<0||value>2147483647)fail(400,'Hãy nhập số nguyên từ 0 đến 2.147.483.647.');
   if(value===before[key])continue;
   if(current[key]!==before[key])fail(409,'Dữ liệu vừa thay đổi. Hãy bỏ chọn rồi xác thực lại để xem giá trị mới.');
   if(key==='streak'){
    const day=Math.floor((clock()+25200000)/86400000);
    run('INSERT INTO streak_adjustments(owner,day,value) VALUES(?,?,?) ON CONFLICT(owner,day) DO UPDATE SET value=excluded.value',owner,day,value);
   }else{
    run('UPDATE '+accounts[key]+' SET amount=? WHERE owner=?',value,owner);
   }
  }
 }
 return {experience,badgeProgress,bestStreak:id=>studyDays(timeline(id)).best,awardBonuses,adminRewards,changeRewards,manageProducts,balances,adjust,withStreaks,exchange,purchase,summary,dailyMissions};
}

export function attachStreaks(users,days){
  const grouped=new Map();
  for(const row of days){
   if(!grouped.has(row.owner))grouped.set(row.owner,[]);
   grouped.get(row.owner).push(row);
  }
  return users.map(user=>({...user,streak:studyDays(grouped.get(user.id)??[]).current}));
 }
 function studyDays(days){
  const today=Math.floor((Date.now()+25200000)/86400000);
  let current=0,best=0,previous=-2;
  for(const {day,adjustment} of days){
   current=adjustment ?? (day===previous+1?current+1:1);
   best=Math.max(current,best);
   previous=day;
  }
  return {current:previous<today-1?0:current,best};
 }
