import {attachStreaks} from '../student-rewards.mjs';
export const equippedAvatar = '(SELECT p.image FROM student_rewards sr JOIN shop_products p ON p.id=substr(sr.entry,6) WHERE sr.owner=users.id AND sr.equipped=1 LIMIT 1) AS avatar';
export const eventPrefix='HV-event:';
// A hidden notification stays unread so it can be restored when the major reopens.
export const visibleNotice=`NOT EXISTS (
 SELECT 1 FROM courses nc JOIN majors nm ON nm.id=nc.major
 WHERE nm.active=0 AND nc.id=CASE
 WHEN n.training_note IS NOT NULL THEN (SELECT course FROM training_notes WHERE id=n.training_note)
 WHEN n.history_id IS NULL AND substr(n.body,1,${eventPrefix.length})='${eventPrefix}' AND json_valid(substr(n.body,${eventPrefix.length+1}))
 THEN json_extract(substr(n.body,${eventPrefix.length+1}),'$.course') END)`;
export const onlineSql = 'active=1 AND seen>? AND EXISTS (SELECT 1 FROM sessions WHERE user=users.id AND expires>?)';

// Only delivered messages between active classmates who are still friends.
export const friendCountsSQL=`(SELECT json_group_object(author,n) FROM (
 SELECT p.author,COUNT(*) n FROM club_marks m
 JOIN club_posts p ON p.id=m.post AND p.peer=m.owner AND p.hidden=0 AND p.kind='chat'
 JOIN club_people viewer ON viewer.id=m.owner AND viewer.room=p.room
 JOIN club_people sender ON sender.id=p.author AND sender.room=p.room
 JOIN users authorUser ON authorUser.id=p.author AND authorUser.active=1
 JOIN club_links l ON l.room=p.room AND l.a=min(p.author,p.peer) AND l.b=max(p.author,p.peer) AND l.state='friend'
 WHERE m.owner=u.id AND m.kind='unread' GROUP BY p.author ORDER BY p.author
))`;

// Plans share the same SQL and response formatting on SQLite and D1.
// Only explicitly matched read-only routes bypass the transactional adapter.
function matchesRead(url){
 const path=url.pathname, params=url.searchParams;
 const thread=/^\/api\/admin\/chats\/(\d+)$/.exec(path);
 const pending=path==='/api/admin/training-notes' && params.has('count');
 if(!pending&&!thread&&!['/api/admin/activity','/api/admin/dashboard','/api/notices','/api/admin/chats','/api/chat/unread','/api/admin/chat-unread','/api/chat','/api/ranking'].includes(path))return null;
 return {thread,pending};
}
export function readPlan(url,user,fail,withClasses=false){
 const match=matchesRead(url);
 if(!match)return;
 const {thread,pending}=match;
 if(url.pathname.startsWith('/api/admin/') && user.role!=='admin')fail(403,'Trang này dành cho Admin.');
 return read(url,user,fail,thread,pending,withClasses);
}

export function localRead(plan,query){
 let step=plan.next();
 while(!step.done)step=plan.next(query(...step.value));
 return step.value;
}
function* get(...args){return (yield args)[0]}
function* query(...args){return yield args}

function* read(url,user,fail,chatRoute,pending,withClasses){
 const path=url.pathname, now=Date.now;
 if(path==='/api/admin/activity'){
  const users=yield* query('SELECT id,seen,('+onlineSql+') AS online, (SELECT amount FROM point_balance WHERE owner=users.id) AS points, (SELECT amount FROM coin_balance WHERE owner=users.id) AS coins, '+equippedAvatar+' FROM users',now()-90_000,now());
  const days=yield* query(`SELECT owner,day,NULL AS adjustment FROM Streak
   UNION ALL SELECT owner,day,value FROM streak_adjustments ORDER BY owner,day,adjustment`);
  return attachStreaks(users,days);
 }
  if(path==='/api/admin/dashboard'){
   // Bucket submissions by calendar day in Vietnam, irrespective of server timezone.
   const day=86400000, offset=7*3600000;
   const today=Math.floor((now()+offset)/day);
   const daily=yield* query(`SELECT CAST((ended+?)/? AS INTEGER) AS day,COUNT(*) AS total
<<<<<<< HEAD
    FROM attempts a JOIN courses c ON c.id=a.course JOIN majors m ON m.id=c.major AND m.active=1 WHERE ended>=? AND ended<? GROUP BY 1`,offset,day,(today-29)*day-offset,(today+1)*day-offset);
   const recent=yield* query(`SELECT a.id,u.first,u.last,u.username,c.name AS course,a.ended,a.percent
    FROM attempts a JOIN users u ON u.id=a.user JOIN courses c ON c.id=a.course
    WHERE a.ended IS NOT NULL AND NOT EXISTS (SELECT 1 FROM majors WHERE id=c.major AND active=0) ORDER BY a.ended DESC,a.id DESC LIMIT 4`);
=======
    FROM attempts WHERE ended>=? AND ended<? GROUP BY 1`,offset,day,(today-29)*day-offset,(today+1)*day-offset);
   const recent=yield* query(`SELECT a.id,u.first,u.last,u.username,c.name AS course,a.ended,a.percent,
    a.lesson,a.mode,json_array_length(a.questions) AS size,
    (SELECT COUNT(*) FROM json_each(a.answers) WHERE value IS NOT NULL) AS answered,
    ${withClasses?'lc.room':'NULL'} AS room
    FROM attempts a JOIN users u ON u.id=a.user JOIN courses c ON c.id=a.course
    ${withClasses?'LEFT JOIN lookup_classes lc ON lc.owner=a.user':''}
    WHERE a.ended IS NOT NULL ORDER BY a.ended DESC,a.id DESC LIMIT 4`);
>>>>>>> 0d1c7072e70187689a219707295ee53f246be23b
   return {today,daily,recent};
  }
 if(pending)return yield* get('SELECT COUNT(*) AS pending FROM training_notes t JOIN courses c ON c.id=t.course JOIN majors m ON m.id=c.major WHERE reply IS NULL AND m.active=1');
 if(path==='/api/ranking'){
  const course=Number(url.searchParams.get('course'));
  if(!Number.isSafeInteger(course)||course<1||!(yield* get(`SELECT 1 FROM courses c WHERE c.id=? AND c.active=1 AND NOT EXISTS (SELECT 1 FROM majors WHERE id=c.major AND active=0)
    AND (?='admin' OR EXISTS(SELECT 1 FROM grants WHERE user=? AND course=c.id))`,course,user.role,user.id)))
    fail(404,'Không tìm thấy môn học được cấp quyền.');
  return yield* query(...rankingQuery(course,url.searchParams.get('period'),user.id,url.searchParams.has('all'),Date.now(),url.searchParams.has('levels')));
 }
 if (path==='/api/notices') {
  const {unread,through}=yield* get(`SELECT COUNT(*) AS unread,MAX(id) AS through FROM user_notices n WHERE recipient=? AND seen=0 AND ${visibleNotice}`,user.id);
  const limit=url.searchParams.get('limit')==='100'?100:50;
  const before=Number(url.searchParams.get('before'));
  const filter=url.searchParams.get('filter');
  const center=url.searchParams.has('center');
  const items=url.searchParams.has('list') ? (yield* query(`SELECT n.id,n.body,n.sent,n.seen,n.training_note AS trainingNote,n.history_id,
   t.code AS ticketCode,t.reward,coalesce(o.end,t.expires) AS expires,
   CASE WHEN t.history IS NULL THEN NULL
    WHEN (SELECT count(*) FROM gift_claims WHERE gift=t.gift AND owner=n.recipient)>=coalesce(o.perUser,1) THEN 'used'
    WHEN coalesce(o.end,t.expires,'')<>'' AND coalesce(o.end,t.expires)<date('now','+7 hours') THEN 'expired'
    WHEN g.id IS NULL OR g.active<>1 OR coalesce(o.archived,0)=1 THEN 'locked'
    WHEN o.start>date('now','+7 hours') THEN 'pending'
    WHEN g.quantity<=(SELECT count(*) FROM gift_claims WHERE gift=g.id) THEN 'empty'
    ELSE 'active' END AS status
   FROM user_notices n LEFT JOIN gift_tickets t ON t.history=n.history_id
   LEFT JOIN gift_codes g ON g.id=t.gift AND g.code=t.code
   LEFT JOIN gift_options o ON o.gift=g.id
   WHERE n.recipient=? AND ${visibleNotice} AND (?=0 OR n.id<?)
   ${filter==='gift'?`AND (t.history IS NOT NULL OR (n.history_id IS NULL AND n.body LIKE 'HV-event:{"kind":"frame",%'))`:filter==='unread'?'AND n.seen=0':''}
   ORDER BY ${center?'':'n.seen,'}n.id DESC LIMIT ?`,user.id,before?1:0,Number.isSafeInteger(before)?before:0,limit+1))
   .map(({ticketCode,reward,expires,status,history_id,...item})=>{
    if(ticketCode)return {...item,ticket:{code:ticketCode,reward,expires,status,available:status==='active',name:[user.last,user.first].filter(Boolean).join(' ').trim()||user.username}};
    if(!history_id&&!item.trainingNote&&item.body.startsWith(eventPrefix)){
     try{
      const event=JSON.parse(item.body.slice(eventPrefix.length));
      if(event.kind==='friend'&&Number.isSafeInteger(event.sender)&&typeof event.body==='string')
       return {...item,kind:'friend',sender:event.sender,body:event.body};
      if(event.kind==='frame'&&typeof event.frame==='string'&&typeof event.body==='string')
       return {...item,kind:'frame',frame:event.frame,body:event.body};
      if(['award','coins','lesson'].includes(event.kind)&&typeof event.body==='string')
       return {...item,kind:event.kind,body:event.body,course:event.kind==='lesson'?event.course:undefined};
     }catch{/* Keep legacy plain text. */}
    }
    return item;
   }) : [];
  return {unread,through,items:items.slice(0,limit),more:items.length>limit};
 }
 if (path==='/api/admin/chats') {
  return yield* query(`WITH unread AS (
    SELECT msg.owner,COUNT(*) AS total FROM chat_unread r
    JOIN chat_messages msg ON msg.id=r.message WHERE r.viewer=? AND msg.reply=0 GROUP BY msg.owner
   ) SELECT u.id,u.username,u.first,u.last,m.body,m.reply,m.sent,m.id AS latest,COALESCE(unread.total,0) AS unread
    FROM users u LEFT JOIN chat_messages m ON m.id=(SELECT MAX(id) FROM chat_messages WHERE owner=u.id)
    LEFT JOIN unread ON unread.owner=u.id
    WHERE u.role='user' OR m.id IS NOT NULL ORDER BY m.id DESC,u.last,u.first,u.id`,user.id);
 }
 if (path==='/api/chat/unread' || path==='/api/admin/chat-unread') {
  const admin=path==='/api/admin/chat-unread';
  if(!admin&&url.searchParams.has('friends')){
   const row=yield* get(`SELECT (SELECT COUNT(*) FROM chat_unread r JOIN chat_messages m ON m.id=r.message WHERE r.viewer=u.id AND m.reply=1) unread,${friendCountsSQL} friends FROM users u WHERE u.id=?`,user.id);
   return {unread:row.unread,friends:JSON.parse(row.friends)};
  }
  return yield* get('SELECT COUNT(*) AS unread FROM chat_unread r JOIN chat_messages m ON m.id=r.message WHERE r.viewer=? AND m.reply=?',user.id,Number(!admin));
 }

 const owner=chatRoute?Number(chatRoute[1]):user.id;
 if(!Number.isSafeInteger(owner)) fail(404,'Không tìm thấy tài khoản.');
 const account=yield* get('SELECT role,chat_allowed FROM users WHERE id=?',owner);
 if (!account) fail(404,'Không tìm thấy tài khoản.');
 const chatAllowed=account.role!=='user' || Boolean(account.chat_allowed);
 const after=Number(url.searchParams.get('after')||0);
 if(!Number.isSafeInteger(after)||after<0)fail(400,'Mốc tin nhắn không hợp lệ.');
 const messages=yield* query('SELECT id,reply,body,sent,sender FROM chat_messages WHERE owner=? AND id>? ORDER BY id',owner,after);
 if (!url.searchParams.has('thread')) return messages;
 const admin=chatRoute?null:yield* get(`SELECT users.first,users.last,(${onlineSql}) AS online FROM users WHERE users.role='admin' AND users.active=1
  ORDER BY (SELECT MAX(m.id) FROM chat_messages m WHERE m.owner=? AND m.sender=users.id AND m.reply=1) DESC,users.id LIMIT 1`,now()-90_000,now(),owner);
 return {messages,chatAllowed,adminOnline:Boolean(admin?.online),canManageChat:Boolean(chatRoute && account.role==='user'),adminName:admin?[admin.last,admin.first].join(' '):null};
}

// Extended periods are opt-in. Keep the lightweight home podium and legacy clients unchanged.
// Preserve manual adjustments while excluding the portion from locked majors.
export function visibleTotals(points){
 const hidden=points
  ? "SELECT a.user owner,sum(coalesce(l.points,p.points)) amount FROM attempts a LEFT JOIN learning_log l ON l.attempt=a.id AND l.owner=a.user LEFT JOIN attempt_points p ON p.id=a.id WHERE a.mode='testing' AND a.ended IS NOT NULL"
  : "SELECT a.owner,sum(a.amount) amount FROM student_rewards a WHERE a.amount>0 AND a.entry NOT LIKE 'play-refund:%'";
 return 'SELECT r.owner,max(0,r.amount-coalesce(h.amount,0)) amount FROM '+(points?'rank_points':'rank_coins')+' r LEFT JOIN ('+hidden+
  ' AND a.course IN (SELECT c.id FROM courses c JOIN majors m ON m.id=c.major WHERE m.active=0) GROUP BY 1) h ON h.owner=r.owner';
}
export const boardPeriod=/^(week|month|total)-(points|coins)-(course|major|global)$/;
function filteredTotals(course,period,time){
 const [,window,metric,scope]=period.match(boardPeriod);
 const local=scope!=='global',timed=window!=='total';
 if(!timed&&!local)return {sql:'SELECT owner,amount coins,NULL previous FROM ('+visibleTotals(metric==='points')+') WHERE amount>0',args:[]};
 const day=86400000,tz=7*3600000,date=new Date(time+tz);
 const week=Math.floor((time+tz+3*day)/(7*day))*7*day-tz-3*day;
 const month=i=>Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+i,1)-tz;
 const start=window==='week'?week:month(0),prior=window==='week'?week-7*day:month(-1);
 const points=metric==='points',owner=points?'a.user':'a.owner',stamp=points?'a.ended':'a.created';
 const source=points?`attempts a LEFT JOIN learning_log l ON l.attempt=a.id AND l.owner=a.user
   LEFT JOIN attempt_points p ON p.id=a.id AND l.points IS NULL`:'student_rewards a';
 const sql=`SELECT owner,SUM(CASE WHEN current THEN amount ELSE 0 END) coins,
  SUM(CASE WHEN NOT current THEN amount ELSE 0 END) previous FROM (
   SELECT ${owner} owner,${points?'coalesce(l.points,p.points)':'a.amount'} amount,
    ${timed?stamp+'>=?':'1'} AS current FROM ${source}
    ${local?'JOIN grants g ON g.user='+owner+' AND g.course=a.course':''}
    WHERE ${points?"a.mode='testing' AND a.ended IS NOT NULL":"a.amount>0 AND a.entry NOT LIKE 'play-refund:%'"}
     ${scope==='major'?'AND a.course IN (SELECT id FROM courses WHERE major=(SELECT major FROM courses WHERE id=?) AND active=1)':local?'AND a.course=?':'AND NOT EXISTS (SELECT 1 FROM courses c JOIN majors m ON m.id=c.major WHERE c.id=a.course AND m.active=0)'} ${timed?'AND '+stamp+' BETWEEN ? AND ?':''}
  ) GROUP BY owner`;
 return {sql,args:[...(timed?[start]:[]),...(local?[course]:[]),...(timed?[prior,time]:[])]};
}
export function rankingQuery(course,period,viewer,all,time=Date.now(),levels=false){
 const day=86400000, offset=7*3600000+3*day;
 const week=Math.floor((time+offset)/(7*day))*7*day-offset;
 const weekly=period==='week';
 const filter=boardPeriod.test(period)?filteredTotals(course,period,time):null;
 const totals=filter?filter.sql:weekly?`SELECT r.owner,SUM(r.amount) AS coins FROM student_rewards r
   JOIN grants g ON g.user=r.owner AND g.course=r.course
   WHERE r.course=? AND r.created>=? AND r.amount>0 GROUP BY r.owner`:
   `SELECT owner,amount AS coins FROM (${visibleTotals(period==='points')}) WHERE amount>0`;
 return [`WITH totals AS (${totals}), ranked AS (
   SELECT u.id,trim(u.last||' '||u.first) AS name,t.coins,
   ${filter?'CASE WHEN t.previous>0 THEN ROW_NUMBER() OVER (ORDER BY t.previous DESC,u.id) END AS previousPosition,':''}
   ROW_NUMBER() OVER (ORDER BY t.coins DESC,u.id) AS position
   FROM totals t JOIN users u ON t.owner=u.id WHERE u.active=1 AND u.role='user'
 ) SELECT ranked.*, ${levels?'coalesce((SELECT level FROM learner_xp WHERE owner=ranked.id),(SELECT min(100,1+CAST(amount/100 AS INTEGER)) FROM rank_points WHERE owner=ranked.id)) level,':''} CASE WHEN position<=3 THEN
   (SELECT p.image FROM student_rewards sr JOIN shop_products p ON p.id=substr(sr.entry,6)
    WHERE sr.owner=ranked.id AND sr.equipped=1 LIMIT 1) END AS avatar
   FROM ranked WHERE coins>0 ${all?'':'AND (position<=3 OR id=?)'} ORDER BY position`,
   ...(filter?filter.args:weekly?[course,week]:[]),...(all?[]:[viewer])];
}

export async function directRead(db,key,url,fail){
 const session=url.pathname==='/api/session'&&!url.searchParams.has('notesMonth')&&url.searchParams.get('study')!=='1';
 if(!session&&!matchesRead(url))return;
 const time=Date.now();
 // Resolve the session and small sidebar counters in one authenticated D1 query.
 const path=url.pathname;
 const admin=path.startsWith('/api/admin/');
 const counter=path==='/api/chat/unread'||path==='/api/admin/chat-unread';
 const pending=path==='/api/admin/training-notes';
 const notices=path==='/api/notices'&&!url.searchParams.has('list');
 if(counter||pending||notices){
  const friends=counter&&!admin&&url.searchParams.has('friends');
  const fields=counter
   ? '(SELECT COUNT(*) FROM chat_unread r JOIN chat_messages m ON m.id=r.message WHERE r.viewer=u.id AND m.reply=?) AS unread'+(friends?', '+friendCountsSQL+' AS friends':'')
   : pending ? 'CASE WHEN u.role=\'admin\' THEN (SELECT COUNT(*) FROM training_notes t JOIN courses c ON c.id=t.course JOIN majors m ON m.id=c.major WHERE reply IS NULL AND m.active=1) END AS pending'
   : `(SELECT COUNT(*) FROM user_notices n WHERE recipient=u.id AND seen=0 AND ${visibleNotice}) AS unread,(SELECT MAX(id) FROM user_notices n WHERE recipient=u.id AND seen=0 AND ${visibleNotice}) AS through`;
  const row=await db.prepare(`SELECT u.role,${fields} FROM sessions s JOIN users u ON s.user=u.id
    WHERE s.key=? AND s.expires>? AND u.active=1`).bind(...(counter?[Number(!admin)]:[]),key,time).first();
  if(!row)fail(401,'Phiên đăng nhập đã kết thúc.');
  if(admin&&row.role!=='admin')fail(403,'Trang này dành cho Admin.');
  if(notices)return {unread:row.unread,through:row.through,items:[],more:false};
  if(friends)return {unread:row.unread,friends:JSON.parse(row.friends)};
  return pending?{pending:row.pending}:{unread:row.unread};
 }
 if(session){
  // Count the authenticated viewer as present on this heartbeat, even after inactivity.
  const row=await db.prepare(`SELECT u.id,u.role,u.first,u.last,u.username,u.email,u.seen,
    (SELECT json_array(COUNT(*),COUNT(*) FILTER (WHERE id=u.id OR (${onlineSql})))
     FROM users WHERE active=1) AS counts
    FROM sessions s JOIN users u ON s.user=u.id WHERE s.key=? AND s.expires>? AND u.active=1`)
    .bind(time-90000,time,key,time).first();
  if(!row)return {user:null};
  const {seen,counts,...profile}=row;
  const [total,online]=JSON.parse(counts);
  if(seen<time-20000)await db.prepare('UPDATE users SET seen=? WHERE id=? AND seen<?').bind(time,profile.id,time-20000).run();
  return {user:profile,presence:{online,offline:total-online}};
 }
 const user=await db.prepare(`SELECT u.id,u.role,u.first,u.last,u.username,u.email,u.seen
   FROM sessions s JOIN users u ON s.user=u.id WHERE s.key=? AND s.expires>? AND u.active=1`).bind(key,time).first();
 if(!user)fail(401,'Phiên đăng nhập đã kết thúc.');
 const plan=readPlan(url,user,fail);
 let step=plan.next();
 while(!step.done){
  const [sql,...args]=step.value;
  const stmt=db.prepare(sql);
  const {results}=await (args.length?stmt.bind(...args):stmt).all();
  step=plan.next(results);
 }
 return step.value;
}
