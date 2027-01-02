import {eventPrefix} from './cloud/reads.mjs';
import {onlineCommunity} from './cloud/live-presence.mjs';
import {randomUUID} from 'node:crypto';
const owner='INTEGER REFERENCES users(id) ON DELETE CASCADE';
export const communityTables={
 club_rooms:'name TEXT PRIMARY KEY',
 club_people:'id '+owner+" PRIMARY KEY,room TEXT NOT NULL,status TEXT DEFAULT 'online',muted INTEGER DEFAULT 0",
 club_links:'room TEXT,a '+owner+',b '+owner+',sender INTEGER,state TEXT,hello TEXT,stamp INTEGER,PRIMARY KEY(room,a,b)',
 club_posts:'id TEXT PRIMARY KEY,room TEXT,author '+owner+',peer '+owner+',course INTEGER,root TEXT,parent TEXT,kind TEXT,body TEXT,photo TEXT,bot TEXT,stamp INTEGER,hidden INTEGER DEFAULT 0,pinned INTEGER DEFAULT 0,helpful INTEGER DEFAULT 0',
 club_marks:'owner '+owner+',post TEXT REFERENCES club_posts(id) ON DELETE CASCADE,kind TEXT,PRIMARY KEY(owner,post,kind)',
 club_flags:'id TEXT PRIMARY KEY,post TEXT,owner '+owner+',reason TEXT,stamp INTEGER,closed INTEGER DEFAULT 0,UNIQUE(post,owner)',
 club_config:'id INTEGER PRIMARY KEY,data TEXT'
};
import {policy} from './progression.mjs';
const day=86400000;
const clean=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d');
const greetings=['Chào bạn! Cùng ôn bài IC3 nhé!','Chào bạn! Mình cùng học nhé!','Cùng chinh phục Logistics nhé!'];
function coach(body){
 const q=clean(body);
 if(/do vui|thach dau/.test(q))return 'Đố vui · Phím tắt nào dùng để dán? A. Ctrl + C   B. Ctrl + V   C. Ctrl + X. Cùng trả lời rồi hỏi @Lumi đáp án nhé!';
 if(/dap an/.test(q))return 'Đáp án câu đố dán nội dung là B · Ctrl + V.';
 if(/chup|screenshot/.test(q))return 'Nhấn Windows + Shift + S, kéo chọn vùng cần chụp rồi nhấn Ctrl + V để dán ảnh.';
 if(/kho|logistics|fifo/.test(q))return 'Hãy thử sắp các kiện hàng theo ngày nhập. Với FIFO, kiện vào trước sẽ ra trước.';
 if(/mat khau/.test(q))return 'Hãy dùng mật khẩu dài, khó đoán và giữ riêng cho mình. Đừng gửi mật khẩu qua chat nhé!';
 if(/sao chep|copy|dan/.test(q))return 'Chọn nội dung, nhấn Ctrl + C để sao chép và Ctrl + V để dán.';
 if(/luu/.test(q))return 'Thử nhấn Ctrl + S để lưu tệp. Nhớ chọn đúng thư mục nhé!';
 return 'Mình có thể gợi ý về chụp màn hình, sao chép, lưu tệp, mật khẩu và FIFO. Gõ @Lumi đố vui để thử sức nhé!';
}
import {rankingQuery,boardPeriod} from './cloud/reads.mjs';
export function community({get,query,run,fail,now,notifyChat,access,wallet,guard},user,url,d){
 const me=user.id,admin=user.role==='admin',t=now(),act=d?.action;
 const check=(ok,msg='Thao tác không hợp lệ.',code=400)=>{if(!ok)fail(code,msg)};
 const text=(s,n)=>{check(typeof s==='string'&&s.trim()&&s.length<=n);return s.trim()};
 const cfg=JSON.parse(get('SELECT data FROM club_config WHERE id=1')?.data||'{"enabled":true,"bot":true,"strict":false,"review":false,"gifts":false,"words":""}');
 const write=(sql,...args)=>run(sql,...args);
 const updateUnread=(recipient,id,visible)=>{
  if(!recipient)return;
  if(visible)write("INSERT OR IGNORE INTO club_marks VALUES(?,?,'unread')",recipient,id);
  else write("DELETE FROM club_marks WHERE owner=? AND post=? AND kind='unread'",recipient,id);
  notifyChat(new Set([recipient]),'friend-chat');
 };
 const one=(id)=>get('SELECT * FROM club_posts WHERE id=?',id);
 const online=()=>new Set(query(...onlineCommunity(t)).map(p=>p.id));
 const invitePrefix=eventPrefix+'{"kind":"friend","sender":';
 const peopleSql="SELECT u.id,trim(u.last||' '||u.first) name,p.room,p.muted FROM users u LEFT JOIN club_people p ON p.id=u.id WHERE u.active=1";
 if(url.searchParams.has('admin')){
  check(admin,'Chỉ dành cho quản trị viên.',403);
  if(!d&&url.searchParams.has('presence'))return [...online()];
  // Legacy rooms already identify feeds, friendships and chat. Keep those exact keys.
  const rooms=()=>query("SELECT name FROM club_rooms UNION SELECT room FROM club_people WHERE room<>'' UNION SELECT room FROM club_posts UNION SELECT room FROM club_links").map(r=>r.name);
  const roomKey=name=>name.normalize('NFC').replace(/\s+/g,' ').trim().toLocaleLowerCase('vi');
  if(!d){
   const active=online();
   return {cfg,rooms:rooms().sort((a,b)=>a.localeCompare(b,'vi',{numeric:true})),people:query(peopleSql+' ORDER BY name').map(p=>({...p,online:active.has(p.id)})),items:query(`SELECT p.*,f.reason,f.id flag FROM club_posts p LEFT JOIN club_flags f ON f.post=p.id AND f.closed=0
   WHERE f.id IS NOT NULL OR p.hidden=2 OR (p.peer IS NULL AND p.root IS NULL AND p.hidden<>3)
   ORDER BY (f.id IS NOT NULL) DESC,p.hidden=2 DESC,p.stamp DESC LIMIT 80`)};
  }
  if(act==='createRooms'){
   check(Array.isArray(d.names)&&d.names.length>0&&d.names.length<=100,'Mỗi lần tạo từ 1 đến 100 lớp.');
   const known=new Set(rooms().map(roomKey));
   const names=d.names.map(value=>{
    const name=text(value,40).normalize('NFC').replace(/\s+/g,' ');
    check(!known.has(roomKey(name)),'Tên lớp bị trùng: '+name);
    known.add(roomKey(name));
    return name;
   });
   write('INSERT INTO club_rooms(name) SELECT value FROM json_each(?)',JSON.stringify(names));
  }else if(act==='assign'){
   check(Array.isArray(d.ids)&&d.ids.length>0&&d.ids.length<=1000&&d.ids.every(Number.isSafeInteger));
   const requested=typeof d.room==='string'&&!d.room.trim()?'':text(d.room,40);
   const name=requested&&(rooms().find(r=>roomKey(r)===roomKey(requested))||requested);
   check(get('SELECT count(*) n FROM users WHERE active=1 AND id IN (SELECT value FROM json_each(?))',JSON.stringify(d.ids))?.n===d.ids.length,'Danh sách đã thay đổi. Hãy tải lại trước khi xếp lớp.');
   // A pending invitation belongs to one class only.
   const moving="SELECT id FROM club_people WHERE room<>? AND id IN (SELECT value FROM json_each(?))";
   const selection=JSON.stringify(d.ids);
   write(`WITH moving AS (${moving}) DELETE FROM user_notices WHERE history_id IS NULL AND training_note IS NULL
    AND instr(body,?)=1 AND (recipient IN moving OR CASE WHEN json_valid(substr(body,?)) THEN json_extract(substr(body,?), '$.sender') END IN moving)`,
    name,selection,invitePrefix,eventPrefix.length+1,eventPrefix.length+1);
   write(`WITH moving AS (${moving}) DELETE FROM club_links WHERE state='pending' AND (a IN moving OR b IN moving)`,name,selection);
   // Preserve an existing class even after its last member is moved.
   write("INSERT OR IGNORE INTO club_rooms(name) SELECT DISTINCT room FROM club_people WHERE room<>'' AND id IN (SELECT value FROM json_each(?))",JSON.stringify(d.ids));
   if(name)write('INSERT OR IGNORE INTO club_rooms(name) VALUES(?)',name);
   write("INSERT INTO club_people(id,room) SELECT id,? FROM users WHERE id IN (SELECT value FROM json_each(?)) ON CONFLICT(id) DO UPDATE SET room=excluded.room",name,JSON.stringify(d.ids));
  }else if(act==='config'){
   const {enabled,bot,strict,review,gifts,words}=d.cfg||{};
   check([enabled,bot,strict,review,gifts].every(v=>typeof v==='boolean')&&typeof words==='string'&&words.length<=500);
   write('INSERT OR REPLACE INTO club_config VALUES(1,?)',JSON.stringify({enabled,bot,strict,review,gifts,words}));
  }else if(act==='mute')write('UPDATE club_people SET muted=1-muted WHERE id=?',Number(d.target));
  else{
   const p=one(text(d.id,60));check(p);
   if(act==='pin'){check(!p.peer&&!p.root&&!p.hidden);write('UPDATE club_posts SET pinned=1-pinned WHERE id=?',p.id)}
   else if(act==='resolve')write('UPDATE club_flags SET closed=1 WHERE post=?',p.id);
   else {check(p.hidden!==3&&['hide','approve'].includes(act));write('UPDATE club_posts SET hidden=? WHERE id=?',act==='hide'?1:0,p.id);if(p.peer&&(p.hidden||act==='hide'))updateUnread(p.peer,p.id,act==='approve');write('UPDATE club_flags SET closed=1 WHERE post=?',p.id)}
  }
  return {ok:true};
 }
 const self=get('SELECT * FROM club_people WHERE id=?',me);
 const room=self?.room;
 const exam=id=>get("SELECT 1 FROM attempts WHERE user=? AND ended IS NULL AND mode='testing' AND (deadline IS NULL OR deadline>? ) LIMIT 1",id,t);
 const lock=!cfg.enabled?'Cộng đồng đang tạm đóng.':!room?'Bạn chưa được xếp lớp. Hãy nhờ giáo viên thêm bạn vào lớp.':exam(me)?'Chế độ tập trung · Hãy hoàn tất bài Testing trước khi vào Cộng đồng.':'';
 if(!d&&url.searchParams.has('student')){
  const id=Number(url.searchParams.get('student')),course=Number(url.searchParams.get('course'));
  const board=url.searchParams.get('board');
  check(Number.isSafeInteger(id)&&id>0&&Number.isSafeInteger(course)&&course>0);
  const subject=access(user,course);
  const person=get(`SELECT trim(u.last||' '||u.first) name,p.room,lp.title,r.amount coins
   FROM users u LEFT JOIN club_people p ON p.id=u.id LEFT JOIN lumi_profiles lp ON lp.owner=u.id
   LEFT JOIN rank_coins r ON r.owner=u.id WHERE u.id=? AND u.active=1`,id);
  const same=!!room&&room===person?.room;
  const relation=same?get('SELECT state FROM club_links WHERE room=? AND a=? AND b=?',room,Math.min(id,me),Math.max(id,me))?.state:null;
  const unavailable='Không thể xem hồ sơ này.';
  check(person&&relation!=='block',unavailable,404);
  const placement=period=>{
   const [sql,...args]=rankingQuery(course,period,me,true,t);
   return get('SELECT position,coins FROM ('+sql+') WHERE id=?',...args,id);
  };
  const weekly=placement('week');
  if(board){
   check(boardPeriod.test(board)||['week','points','coins'].includes(board));
   check(id===me||(board==='week'||board==='week-coins-course'?weekly:placement(board)),unavailable,404);
  }else check(!lock&&same,unavailable,404);
  // Read only. Never issue a reward or load private profile fields on a visit.
  const streak=wallet.streak(id);
  const shared=id===me||get('SELECT 1 FROM grants WHERE user=? AND course=?',id,course);
  const stats=shared?wallet.badgeProgress(id,course,streak.best):null;
  return {name:person.name,title:person.title,room:same?room:undefined,
   greetings:board&&same&&!lock&&!relation&&id!==me?greetings:undefined,
   ...wallet.experience(id),streak,coins:person.coins??0,
   balance:id===me||relation==='friend'?get('SELECT amount FROM coin_balance WHERE owner=?',id)?.amount??0:undefined,
   subject:subject.name,weekly:weekly??null,stats:stats?{training:stats.training,testing:stats.testing,
    badges:stats.items.filter(b=>b.earned).map(({title,src})=>({title,src}))}:null};
 }
 if(lock&&!d)return {lock};
 check(!lock,lock,403);
 const links=query('SELECT * FROM club_links WHERE room=? AND (a=? OR b=?)',room,me,me);
 const link=id=>links.find(l=>(l.a===me?l.b:l.a)===id);
 const friend=id=>link(id)?.state==='friend';
 const blocked=id=>link(id)?.state==='block';
 const allowed=id=>id===me||(!blocked(id)&&get('SELECT 1 FROM club_people p JOIN users u ON u.id=p.id WHERE p.id=? AND p.room=? AND u.active=1',id,room));
 const view=p=>p&&p.room===room&&!p.hidden&&allowed(p.author)&&(!p.peer||((p.peer===me||p.author===me)&&friend(p.peer===me?p.author:p.peer)&&allowed(p.peer)))&&(!p.root||view(one(p.root)));
 const today=Math.floor((t+25200000)/day),week=today-(today+3)%7;
 const weekDays=()=>get('SELECT count(*) n FROM Streak WHERE owner=? AND day BETWEEN ? AND ?',me,week,today)?.n||0;
 const {weekCoins}=policy(get);
 const reward='community-week:'+week;
 const score=id=>get('SELECT COUNT(*) n FROM club_posts WHERE author=? AND helpful=1 AND hidden=0',id)?.n||0;
 const peer=d?.target??Number(url.searchParams.get('peer'));
 if(!d){
  if(peer){
   check(friend(peer)&&allowed(peer),'Chưa kết bạn.',403);
   if(url.searchParams.has('version')){
    const rows=query('SELECT id,hidden FROM club_posts WHERE room=? AND ((author=? AND peer=?) OR (author=? AND peer=?)) AND (hidden=0 OR (author=? AND hidden=2)) ORDER BY stamp DESC,id DESC LIMIT 40',room,me,peer,peer,me,me);
    if(rows.reverse().map(x=>x.id+':'+x.hidden).join(',')===url.searchParams.get('version'))return null;
   }
   return query('SELECT * FROM club_posts WHERE room=? AND ((author=? AND peer=?) OR (author=? AND peer=?)) AND (hidden=0 OR (author=? AND hidden=2)) ORDER BY stamp DESC,id DESC LIMIT 40',room,me,peer,peer,me,me).reverse();
  }
  const active=online();
  const people=query(`SELECT u.id,trim(u.last||' '||u.first) name,p.status,lp.title,r.amount xp,e.level savedLevel FROM club_people p JOIN users u ON u.id=p.id
   LEFT JOIN lumi_profiles lp ON lp.owner=u.id LEFT JOIN learner_xp e ON e.owner=u.id LEFT JOIN rank_points r ON r.owner=u.id WHERE p.room=? AND u.active=1 ORDER BY name`,room)
   .filter(p=>!blocked(p.id)||link(p.id).sender===me).map(p=>{
    const l=link(p.id),show=friend(p.id)||p.id===me;
    return {id:p.id,name:p.name,relation:l?.state==='pending'?(l.sender===me?'sent':'received'):l?.state,hello:l?.hello,
     ...(show?{title:p.title,level:p.savedLevel??Math.min(100,1+Math.floor((p.xp||0)/100)),status:p.id!==me&&!active.has(p.id)?'offline':p.status}:{})};
   });
  const visible=new Set(people.filter(p=>!blocked(p.id)).map(p=>p.id));
  const posts=query(`SELECT p.*,(SELECT count(*) FROM club_marks m WHERE m.post=p.id AND m.kind='like') likes,
   EXISTS(SELECT 1 FROM club_marks m WHERE m.post=p.id AND m.owner=? AND m.kind='like') liked,
   EXISTS(SELECT 1 FROM club_marks m WHERE m.post=p.id AND m.owner=? AND m.kind='save') saved
   FROM club_posts p WHERE room=? AND peer IS NULL AND (hidden=0 OR (hidden=2 AND author=?)) ORDER BY pinned DESC,stamp DESC LIMIT 150`,me,me,room,me).filter(p=>visible.has(p.author));
  const latest=query(`SELECT author,peer,body,stamp FROM (SELECT author,peer,body,stamp,row_number() OVER(PARTITION BY CASE WHEN author=? THEN peer ELSE author END ORDER BY stamp DESC) n FROM club_posts WHERE room=? AND peer IS NOT NULL AND hidden=0 AND (author=? OR peer=?)) WHERE n=1`,me,room,me,me).filter(p=>friend(p.author===me?p.peer:p.author)&&visible.has(p.author)&&visible.has(p.peer));
  return {room,people,posts:posts.filter(p=>!p.root||(posts.some(r=>r.id===p.root&&!r.hidden)&&(!p.parent||posts.some(r=>r.id===p.parent&&!r.hidden)))),latest,greetings,bot:cfg.bot,gifts:cfg.gifts,muted:self.muted,days:weekDays(),weekCoins,earned:!!get('SELECT 1 FROM student_rewards WHERE owner=? AND entry=?',me,reward),points:score(me),
   products:cfg.gifts?query('SELECT id,title,coalesce(sale,original) price FROM shop_products WHERE active=1 AND archived=0 AND stock>0 AND id NOT IN (SELECT product FROM store_rules) AND coalesce(sale,original) BETWEEN 1 AND 100'):[],
   results:query('SELECT a.id,c.name,a.percent,a.mode,a.lesson FROM attempts a JOIN courses c ON c.id=a.course JOIN majors m ON m.id=c.major AND m.active=1 WHERE a.user=? AND a.ended IS NOT NULL ORDER BY a.ended DESC LIMIT 10',me)};
 }
 if(act==='readChat'){
  const through=one(text(d.through,60));
  check(through&&through.kind==='chat'&&through.author===peer&&through.peer===me&&view(through),'Tin nhắn không còn khả dụng.',403);
  write(`DELETE FROM club_marks WHERE owner=? AND kind='unread' AND post IN (
   SELECT id FROM club_posts WHERE room=? AND author=? AND peer=? AND hidden=0 AND kind='chat'
   AND (stamp,id)<=(?,?))`,me,room,peer,me,through.stamp,through.id);
  notifyChat(new Set([me]),'friend-read');
  return {};
 }
 if(act==='status'){
  check(['online','study','offline'].includes(d.status));write('UPDATE club_people SET status=? WHERE id=?',d.status,me);return {};
 }
 if(act==='flag'){
  const p=one(text(d.id,60));check(view(p)&&p.author!==me);
  write('INSERT OR IGNORE INTO club_flags VALUES(?,?,?,?,?,0)',randomUUID(),p.id,me,text(d.reason,90),t);return {};
 }
 if(!['block','remove','reject','cancel','unblock'].includes(act))check(!self.muted,'Bạn đang bị hạn chế tương tác.',403);
 if(act==='claim'){
  check(weekCoins>0&&weekDays()>=7&&!get('SELECT 1 FROM student_rewards WHERE owner=? AND entry=?',me,reward));
  write('INSERT INTO student_rewards(owner,entry,title,amount,created) VALUES(?,?,?,?,?)',me,reward,'7 ngày chăm học',weekCoins,t);return {};
 }
 if(['invite','accept','cancel','reject','remove','block','unblock','gift'].includes(act)){
  check(Number.isSafeInteger(peer)&&peer!==me);
  const l=link(peer),a=Math.min(me,peer),b=Math.max(me,peer);
  if(act==='unblock')check(blocked(peer)&&l.sender===me);
  else check(allowed(peer),'Không thể kết nối với tài khoản này.',403);
  if(act==='gift'){
   check(cfg.gifts&&friend(peer),'Không thể tặng quà.',403);
   check(!get("SELECT 1 FROM student_rewards WHERE owner=? AND entry LIKE 'club-send:%' AND created>=?",me,t-86400000),'Mỗi ngày chỉ được tặng một lần.');
   const item=d.product?get('SELECT id,title,coalesce(sale,original) price FROM shop_products WHERE id=? AND active=1 AND archived=0 AND stock>0 AND id NOT IN (SELECT product FROM store_rules)',text(d.product,80)):null;
   const n=item?item.price:d.coins;
   check((!d.product||item)&&Number.isInteger(n)&&n>0&&n<=100&&get('SELECT amount FROM coin_balance WHERE owner=?',me)?.amount>=n,'Kiểm tra lại số xu và vật phẩm.');
   const key=item?'shop:'+item.id:'club-receive:'+randomUUID();
   check(!item||!get('SELECT 1 FROM student_rewards WHERE owner=? AND entry=?',peer,key),'Bạn ấy đã có vật phẩm này.');
   if(item)write('UPDATE shop_products SET stock=stock-1,version=version+1 WHERE id=?',item.id);
   write('INSERT INTO student_rewards(owner,entry,title,amount,created) VALUES(?,?,?,?,?),(?,?,?,?,?)',me,'club-send:'+randomUUID(),'Tặng bạn',-n,t,peer,key,item?.title||'Quà từ bạn',item?0:n,t);
   write("INSERT INTO club_posts(id,room,author,peer,kind,body,stamp) VALUES(?,?,?,?,'gift',?,?)",randomUUID(),room,me,peer,'🎁 Đã tặng '+(item?.title||n+' xu'),t);return {};
  }
  if(d.invitedAt!==undefined)check(l?.state==='pending'&&l.sender===peer&&l.stamp===d.invitedAt,'Lời mời không còn hiệu lực.');
  if(act==='invite'||act==='block'){
   if(act==='invite'){
    check(!l&&d.agree===true&&greetings.includes(d.hello),'Hãy xác nhận cam kết ứng xử.');
    const name=[user.last,user.first].filter(Boolean).join(' ').trim()||user.username;
    const body=name+' đã gửi cho bạn lời mời kết bạn.\n'+d.hello;
    write('INSERT INTO user_notices(recipient,body,sent) VALUES(?,?,?)',peer,eventPrefix+JSON.stringify({kind:'friend',sender:me,body}),t);
   }
   write('INSERT OR REPLACE INTO club_links VALUES(?,?,?,?,?,?,?)',room,a,b,me,act==='block'?'block':'pending',act==='block'?'':d.hello,t);
  }else if(act==='accept'){
   check(l?.state==='pending'&&l.sender===peer);write("UPDATE club_links SET state='friend' WHERE room=? AND a=? AND b=?",room,a,b);
  }else{
   check(act==='unblock'||(act==='remove'&&friend(peer))||(l?.state==='pending'&&((l.sender===me&&act==='cancel')||(l.sender===peer&&act==='reject'))));
   write('DELETE FROM club_links WHERE room=? AND a=? AND b=?',room,a,b);
  }
  if(act==='invite')notifyChat(peer,'notice');
  if(l?.state==='pending'){
   const recipient=l.sender===me?peer:me;
   write('DELETE FROM user_notices WHERE recipient=? AND sent=? AND history_id IS NULL AND training_note IS NULL AND instr(body,?)=1',
    recipient,l.stamp,invitePrefix+l.sender+',');
   notifyChat(recipient,'notice');
  }
  return {};
 }
 if(['like','save','helpful','delete'].includes(act)){
  const p=one(text(d.id,60));check(view(p),'Nội dung không còn khả dụng.',403);
  if(act==='delete'){check(p.author===me);write('UPDATE club_posts SET hidden=3 WHERE id=? OR root=? OR parent=?',p.id,p.id,p.id);updateUnread(p.peer,p.id,false);return {}}
  check(!p.peer);
  if(act==='helpful'){
   check(p.root&&one(p.root)?.author===me&&p.author!==me&&!p.helpful);
   write('UPDATE club_posts SET helpful=0 WHERE root=?',p.root);
   write('UPDATE club_posts SET helpful=1 WHERE id=?',p.id);
   if(score(p.author)>=2)write("INSERT OR IGNORE INTO lumi_awards VALUES(?,'f9',0,'community')",p.author);
  }else if(d.on)write('INSERT OR IGNORE INTO club_marks VALUES(?,?,?)',me,p.id,act);
  else write('DELETE FROM club_marks WHERE owner=? AND post=? AND kind=?',me,p.id,act);
  return {};
 }
 check(['post','comment','chat'].includes(act));
 const root=act==='comment'?one(text(d.root,60)):null;
 if(act==='comment'){
  check(view(root)&&!root.peer&&!root.root);
  if(d.parent){const parent=one(text(d.parent,60));check(view(parent)&&parent.root===root.id&&!parent.parent)}
 }
 if(act==='chat')check(Number.isInteger(peer)&&friend(peer)&&allowed(peer)&&!exam(peer),'Bạn chưa kết bạn hoặc bạn ấy đang thi.',403);
 const photo=d.photo||'';
 check(typeof photo==='string'&&(!photo||(/^data:image\/webp;base64,UklGR[A-Za-z0-9+/=]+$/.test(photo)&&photo.length<=75000)),'Ảnh quá lớn hoặc không hợp lệ.');
 let body=d.body?text(d.body,1200):photo?'📷 Ảnh':'';
 let kind=act==='post'&&['Hỏi đáp','Mẹo học tập','Chia sẻ'].includes(d.kind)?d.kind:act;
 if(act==='post'&&d.attempt){
  const result=get('SELECT a.percent,c.name FROM attempts a JOIN courses c ON a.course=c.id WHERE a.id=? AND a.user=? AND a.ended IS NOT NULL',d.attempt,me);
  check(result);body='🏆 '+result.name+' · '+Math.round(result.percent)+'%\n'+body;kind='Thành tích';
 }
 let course=null;
 if(act==='chat'&&d.challenge){
  const c=get('SELECT c.id,c.name FROM courses c JOIN grants g ON g.course=c.id AND g.user=? JOIN grants h ON h.course=c.id AND h.user=? WHERE c.active=1 AND NOT EXISTS (SELECT 1 FROM majors WHERE id=c.major AND active=0) AND EXISTS(SELECT 1 FROM questions WHERE course=c.id AND active=1) ORDER BY c.id LIMIT 1',me,peer);
  check(c,'Hai bạn chưa có môn học chung.');
  course=c.id;body='🏁 Cùng Training môn '+c.name+' nhé!';
 }
 check(body,'Hãy nhập nội dung.');
 const normal=clean(body).replace(/[\u200b-\u200d\ufeff]/g,'');
 const spam=get('SELECT count(*) n FROM club_posts WHERE author=? AND stamp>?',me,t-10000);
 check(spam?.n<6,'Bạn gửi quá nhanh. Hãy đợi vài giây nhé!',429);
 const threat=/giet may|danh may|xu ly may|tu tu di|dap chet/.test(normal);
 const rude=/\b(ngu|do dien|do ngoc|oc cho|dm|dmm|dit me|cut di|mat day|vai lon|do khung)\b|de vay ma.*khong biet/.test(normal)||cfg.words.split(',').some(w=>w.trim()&&normal.includes(clean(w.trim())))||(cfg.strict&&/\b(may|tao|ga qua|do te)\b/.test(normal));
 if(!threat){
  check(!rude,'Thử nói thân thiện hơn nhé! Ví dụ “Mình cùng làm lại nhé!”');
  check(!/(?:\d[ .+-]*){9,}|\S+@\S+\.\S+|https?:\/\/|dia chi nha|mat khau cua (minh|toi) la/.test(normal),'Hãy bỏ thông tin riêng tư và đường dẫn trước khi gửi.');
 }
 let decision;
 if(guard&&!guard.observedId){
  const side=id=>Number(id>Math.min(me,peer));
  const input=threat||course||(!d.body&&photo)?{skip:true}:{
   room,me,peer,content:body,sender:side(me),
   turns:[],refs:[]
  };
  if(!input.skip){
   const rows=query(`SELECT id,author,body,stamp,EXISTS(SELECT 1 FROM club_flags WHERE post=club_posts.id AND reason='Guardian · SUPPORT') support FROM club_posts WHERE room=? AND hidden=0 AND kind='chat'
    AND course IS NULL AND body<>'' AND NOT (photo<>'' AND body='📷 Ảnh')
    AND ((author=? AND peer=?) OR (author=? AND peer=?)) AND stamp BETWEEN ? AND ?
    ORDER BY stamp DESC,id DESC LIMIT 40`,room,me,peer,peer,me,t-3600000,t);
   const encoder=new TextEncoder();
   let size=encoder.encode(JSON.stringify(body)).length+1024;
   for(const r of rows){
    const turn={sender:side(r.author),text:r.body,at:r.stamp,support:!!r.support};
    size+=encoder.encode(JSON.stringify(turn)).length+20;
    if(size>128*1024)break;
    input.turns.unshift(turn);input.refs.unshift(r.id);
   }
   input.turns.forEach((turn,i)=>turn.id=i+1);
  }
  if(guard.prepare)return input;
  check(JSON.stringify(input)===JSON.stringify(guard.input),'Hội thoại đã thay đổi. Hãy gửi lại tin.',409);
  decision=guard.decision;
  for(const item of decision?.recalls||[]){
   const author=item.sender===input.sender?me:peer;
   const recipient=author===me?peer:me;
   write("UPDATE club_posts SET hidden=1 WHERE id=? AND room=? AND author=? AND peer=? AND kind='chat' AND hidden=0",item.post,room,author,recipient);
   updateUnread(recipient,item.post,false);
   write('INSERT OR IGNORE INTO club_flags VALUES(?,?,?,?,?,0)',randomUUID(),item.post,null,('Guardian · Thu hồi · '+item.reason).slice(0,160),t);
  }
 }
 const recalled=decision?.recalls?.length||0;
 const recallNotice=recalled?'Guardian đã thu hồi '+recalled+' tin trước đó. ':'';
 const id=guard?.observedId||decision?.id||randomUUID();
 const bot=cfg.bot&&!threat&&/(^|\s)@lumi\b/i.test(body)?coach(body):'';
 const hidden=threat?1:decision?.hold?(decision.action==='REVIEW'?2:1):photo||(!admin&&cfg.review&&act!=='chat')?2:0;
 write('INSERT INTO club_posts(id,room,author,peer,root,parent,kind,body,photo,bot,stamp,hidden,course) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',
  id,room,me,act==='chat'?peer:null,root?.id||null,root&&d.parent||null,kind,body,photo,bot,t,hidden,course);
 if(act==='chat'&&!hidden)updateUnread(peer,id,true);
 if(decision?.hold||decision?.action==='SUPPORT'){
  write('INSERT INTO club_flags VALUES(?,?,?,?,?,0)',randomUUID(),id,me,'Guardian · '+decision.action,t);
  return {id,recalled,notice:recallNotice+(decision.action==='SUPPORT'?'Hãy liên hệ người lớn tin cậy để được hỗ trợ.':hidden===2?'Guardian đang chờ giáo viên duyệt.':'Guardian đã giữ tin nhắn để giáo viên kiểm tra.')};
 }
 if(threat)write('INSERT INTO club_flags VALUES(?,?,?,?,?,0)',randomUUID(),id,me,'Lumi · Cần kiểm tra lời đe dọa',t);
 return {id,recalled,notice:recallNotice||(threat?'Tin chưa gửi. Lumi đã báo giáo viên.':hidden?'Đang chờ giáo viên duyệt.':'')};
}
