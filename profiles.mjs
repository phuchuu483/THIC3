import {levelTitles} from './level-titles.mjs';
import {randomUUID} from 'node:crypto';
import {communityTables} from './community.mjs';
import {progressionTables} from './progression.mjs';
// Installed after the wallet migration on a new local database.
export const rewardPeriodIndex='CREATE INDEX IF NOT EXISTS reward_period ON student_rewards(created,owner,amount,course)';
export const profileTables={
 password_requests:"owner INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,request_id TEXT UNIQUE NOT NULL,ticket TEXT UNIQUE NOT NULL,binding TEXT NOT NULL,state TEXT NOT NULL,created INTEGER NOT NULL,expires INTEGER NOT NULL,subscription TEXT,reviewer INTEGER",
 student_pins:'owner INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,binding TEXT NOT NULL,pin_hash TEXT NOT NULL,misses INTEGER NOT NULL DEFAULT 0 CHECK(misses BETWEEN 0 AND 5)',
 store_rules:'product TEXT PRIMARY KEY,body TEXT NOT NULL,settled INTEGER NOT NULL DEFAULT 0',
 store_issues:'id INTEGER PRIMARY KEY,product TEXT NOT NULL,owner INTEGER REFERENCES users(id) ON DELETE SET NULL,channel TEXT NOT NULL,stamp INTEGER NOT NULL',
 store_requests:'product TEXT,owner INTEGER REFERENCES users(id) ON DELETE CASCADE,stamp INTEGER NOT NULL,PRIMARY KEY(product,owner)',
 store_goal:'owner INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,product TEXT NOT NULL',
 store_policy:'id INTEGER PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL',
 store_used:'owner INTEGER REFERENCES users(id) ON DELETE CASCADE,source TEXT,product TEXT,stamp INTEGER,amount INTEGER,PRIMARY KEY(owner,source)',
 play_stations:'id TEXT PRIMARY KEY,name TEXT UNIQUE COLLATE NOCASE NOT NULL,secret TEXT UNIQUE NOT NULL,owner INTEGER UNIQUE REFERENCES users(id) ON DELETE SET NULL,until_ms INTEGER NOT NULL DEFAULT 0',
 play_auto:'station TEXT PRIMARY KEY REFERENCES play_stations(id) ON DELETE CASCADE,enabled INTEGER NOT NULL DEFAULT 1',
 station_exit:'station TEXT PRIMARY KEY REFERENCES play_stations(id) ON DELETE CASCADE,instance TEXT NOT NULL,until_ms INTEGER NOT NULL',
 play_windows:'id TEXT PRIMARY KEY REFERENCES play_sessions(id) ON DELETE CASCADE,station TEXT REFERENCES play_stations(id) ON DELETE CASCADE',
 play_login:'id TEXT PRIMARY KEY REFERENCES play_sessions(id) ON DELETE CASCADE,login TEXT NOT NULL',
 play_config:'id INTEGER PRIMARY KEY,body TEXT NOT NULL',
 play_perks:'owner INTEGER REFERENCES users(id) ON DELETE CASCADE,source TEXT,kind TEXT,value INTEGER,expires INTEGER,used TEXT,PRIMARY KEY(owner,source)',
 play_tickets:'id TEXT PRIMARY KEY REFERENCES play_sessions(id) ON DELETE CASCADE,units INTEGER,refund INTEGER DEFAULT 0,reason TEXT,kind TEXT',
 play_assets:'id TEXT PRIMARY KEY,body TEXT NOT NULL',
 play_credit:'owner INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,minutes INTEGER NOT NULL',
 play_sessions:'id TEXT PRIMARY KEY,owner INTEGER REFERENCES users(id) ON DELETE CASCADE,device TEXT,started INTEGER,expires INTEGER,stopped INTEGER,minutes INTEGER,price INTEGER,game TEXT,title TEXT',
 ...progressionTables,
 ...communityTables,
 lumi_profiles:'owner INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,frame TEXT,cover TEXT,title TEXT,pins TEXT',
 lumi_frames:'id TEXT PRIMARY KEY,definition TEXT NOT NULL',
 lumi_awards:'owner INTEGER REFERENCES users(id) ON DELETE CASCADE,frame TEXT,expires INTEGER,source TEXT,PRIMARY KEY(owner,frame)',
 lumi_logins:'id INTEGER PRIMARY KEY,owner INTEGER REFERENCES users(id) ON DELETE CASCADE,device TEXT,stamp INTEGER,fingerprint TEXT'
};
export const profileSchema=Object.entries(profileTables).map(([name,cols])=>'CREATE TABLE IF NOT EXISTS '+name+' ('+cols+')').concat([
 'CREATE TABLE IF NOT EXISTS station_pulse(id TEXT PRIMARY KEY REFERENCES play_stations(id) ON DELETE CASCADE,stamp INTEGER NOT NULL)',
 'CREATE TABLE IF NOT EXISTS station_agent(id TEXT PRIMARY KEY REFERENCES play_stations(id) ON DELETE CASCADE,instance TEXT NOT NULL,stamp INTEGER NOT NULL)',
 'CREATE TABLE IF NOT EXISTS lan_enrollment(ip TEXT PRIMARY KEY,secret TEXT UNIQUE NOT NULL)',
 'CREATE INDEX IF NOT EXISTS sessions_by_user_expiry ON sessions(user,expires)',
 'CREATE INDEX IF NOT EXISTS attempts_pending_deadline ON attempts(deadline) WHERE ended IS NULL',
 'CREATE INDEX IF NOT EXISTS logins_by_owner_recent ON lumi_logins(owner,id DESC)',
 'CREATE INDEX IF NOT EXISTS recovery_by_state_expiry ON password_requests(state,expires)',
 'CREATE INDEX IF NOT EXISTS play_owner ON play_sessions(owner,started DESC)',
 'CREATE INDEX IF NOT EXISTS play_expiry ON play_sessions(expires)',
 'CREATE INDEX IF NOT EXISTS issue_product ON store_issues(product,id)',
 'CREATE INDEX IF NOT EXISTS store_recent ON store_used(stamp,source)',
 // Ephemeral activity is independent of profile revisions and study snapshots.
 'CREATE TABLE IF NOT EXISTS club_activity(session_key TEXT,tab TEXT,interacted INTEGER NOT NULL,PRIMARY KEY(session_key,tab),FOREIGN KEY(session_key,tab) REFERENCES live_study_tabs(session_key,tab) ON DELETE CASCADE)',
 'CREATE INDEX IF NOT EXISTS learning_owner_log ON learning_log(owner,id DESC)',
 'CREATE INDEX IF NOT EXISTS learning_attempt_score ON learning_log(attempt,owner)',
 'CREATE INDEX IF NOT EXISTS honor_course_scores ON attempts(course,ended,user)',
 'CREATE INDEX IF NOT EXISTS learning_ended ON attempts(user,ended)',
 'CREATE INDEX IF NOT EXISTS club_feed ON club_posts(room,peer,pinned DESC,stamp DESC)',
 'CREATE INDEX IF NOT EXISTS club_chat ON club_posts(room,author,peer,stamp DESC)',
 'CREATE INDEX IF NOT EXISTS club_rate ON club_posts(author,stamp)',
 'CREATE INDEX IF NOT EXISTS club_reactions ON club_marks(post,kind)',
 'CREATE INDEX IF NOT EXISTS club_roster ON club_people(room)'
]);
const day=86400000;
const seeds=['Tân binh','Khám phá','Học giả','Tinh anh','Kim cương','Cao thủ','Thách đấu','Huyền thoại','Thần thoại','Đặc sứ Lumi','Quán quân','Á quân','Ngôi sao','Đêm bí ngô','Giáng sinh','Phú quý','Bất diệt','Hoàn mỹ'];
const levels=[1,5,10,15,20,30,40,50,100];
const defaults=seeds.map((name,i)=>({id:'f'+i,name,art:i,level:levels[i]||0,rank:i>=10&&i<=12?i-9:0,start:i===13?'2026-10-24':i===14?'2026-12-20':'',end:i===13?'2026-10-31':i===14?'2026-12-25':'',image:''}));
const titles=['','Nhà thám hiểm','Cao thủ IC3','Chuyên gia Logistics','Người truyền cảm hứng'];
export function profiles({clock=Date.now,get,query,run,transact,fail,rewardNotice,wallet,digest,notifyChat,eventPrefix}){
 const invalid=()=>fail(400,'Tùy chọn hồ sơ không hợp lệ.');
 function catalog(){
  const byId=new Map(defaults.map(f=>[f.id,f]));
  for(const r of query('SELECT * FROM lumi_frames'))byId.set(r.id,JSON.parse(r.definition));
  return [...byId.values()];
 }
 function login(owner,key,agent=''){
  const browser=/Edg/.test(agent)?'Edge':/Firefox/.test(agent)?'Firefox':/Chrome|CriOS/.test(agent)?'Chrome':/Safari/.test(agent)?'Safari':'Trình duyệt';
  const platform=agent.match(/Android|iPhone|iPad|Windows|Mac OS|Linux/i)?.[0]||'Khác';
  run('INSERT INTO lumi_logins(owner,device,stamp,fingerprint) VALUES(?,?,?,?)',owner,browser+' · '+platform,clock(),digest(key));
  run('DELETE FROM lumi_logins WHERE owner=? AND id NOT IN (SELECT id FROM lumi_logins WHERE owner=? ORDER BY id DESC LIMIT 30)',owner,owner);
 }
 function manage(data){
  if(data)transact(()=>{
   const {action,id}=data;
   const old=catalog().find(f=>f.id===id);
   if(action==='edit'){
    const {name,image,level,rank,start,end}=data;
    if((id&&!old)||typeof name!=='string'||!name.trim()||name.length>50||typeof image!=='string'||(!old&&!image))invalid();
    if(image&&(!/^\/api\/ui-image\/\d+$/.test(image)||!get('SELECT id FROM ui_assets WHERE id=?',Number(image.split('/').pop()))))invalid();
    if(!Number.isInteger(level)||level<0||level>100||![0,1,2,3].includes(rank))invalid();
    if(typeof start!=='string'||typeof end!=='string')invalid();
    if(start||end){
      for(const d of [start,end])if(!/^\d{4}-\d\d-\d\d$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d)invalid();
      if(start>end)invalid();
    }
    if(Number(!!level)+Number(!!rank)+Number(!!start)>1)invalid();
    const frame={id:old?.id||randomUUID(),name:name.trim(),art:old?.art??0,image,level,rank,start,end};
    run('INSERT INTO lumi_frames VALUES(?,?) ON CONFLICT(id) DO UPDATE SET definition=excluded.definition',frame.id,JSON.stringify(frame));
    return;
   }
   if(!old||!['grant','revoke'].includes(action)||!Number.isInteger(data.days)||data.days<0||data.days>3650)invalid();
   const all=data.owner==='all';
   if(!all&&(!Number.isSafeInteger(data.owner)||!get("SELECT id FROM users WHERE role='user' AND id=?",data.owner)))invalid();
   const expires=action==='revoke'?-1:data.days?clock()+data.days*day:0;
   const where="role='user'"+(all?'':' AND id=?');
   const args=all?[]:[data.owner];
   run('INSERT INTO lumi_awards(owner,frame,expires,source) SELECT id,?,?,? FROM users WHERE '+where+
    ' ON CONFLICT(owner,frame) DO UPDATE SET expires=CASE WHEN excluded.expires=-1 OR lumi_awards.expires=-1 THEN excluded.expires      WHEN excluded.expires=0 OR lumi_awards.expires=0 THEN 0 ELSE MAX(excluded.expires,lumi_awards.expires) END,source=excluded.source',id,expires,'admin',...args);
   if(action==='revoke')run('UPDATE lumi_profiles SET frame=NULL WHERE frame=? AND owner IN (SELECT id FROM users WHERE '+where+')',id,...args);
   else {
    const body=eventPrefix+JSON.stringify({kind:'frame',frame:id,body:'Bạn được tặng khung '+old.name+'. Mở bộ sưu tập để trang bị.'});
    run('INSERT INTO user_notices(recipient,body,sent) SELECT id,?,? FROM users WHERE '+where,body,clock(),...args);
   }
   notifyChat(all?new Set(query("SELECT id FROM users WHERE role='user'").map(u=>u.id)):data.owner,'notice');
  });
  return {frames:catalog(),users:query("SELECT id,username,first,last FROM users WHERE role='user' ORDER BY first"),awards:query('SELECT owner,frame,expires FROM lumi_awards')};
 }
 function unlock(user,course,perfect){
  const id=user.id,time=clock();
  const {xp,level}=wallet.experience(id);
  const existing=new Map(query('SELECT * FROM lumi_awards WHERE owner=?',id).map(r=>[r.frame,r]));
  const today=new Date(time+7*3600000).toISOString().slice(0,10);
  const offset=7*3600000+3*day,week=Math.floor((time+offset)/(7*day))*7*day-offset;
  const ranks=user.role==='user'?query(`WITH scores AS (
    SELECT r.course,r.owner,SUM(r.amount) coins FROM student_rewards r JOIN grants g ON g.user=r.owner AND g.course=r.course
    JOIN users u ON u.id=r.owner JOIN courses c ON c.id=r.course JOIN majors m ON m.id=c.major AND m.active=1 WHERE u.active=1 AND u.role='user' AND r.created>=? AND r.created<? AND r.amount>0 GROUP BY r.course,r.owner
   ), ranked AS (SELECT owner,ROW_NUMBER() OVER(PARTITION BY course ORDER BY coins DESC,owner) pos FROM scores)
   SELECT DISTINCT pos FROM ranked WHERE owner=? AND pos<=3`,week-7*day,week,id).map(x=>x.pos):[];
  const streak=wallet.balances(id).streak;
  const frames=catalog().map(f=>{
   let row=existing.get(f.id);
   const rule=f.level?'Cấp '+f.level:f.rank?'Top '+f.rank+' tuần':f.start?f.start+' – '+f.end:
     f.id==='f16'?'Chuỗi 100 ngày':f.id==='f17'?'100% mọi bài Testing trong môn':'Admin trao tặng';
   const earned=f.level?level>=f.level:f.rank?ranks.includes(f.rank):f.start?today>=f.start&&today<=f.end:
     f.id==='f16'?wallet.bestStreak(id)>=100:f.id==='f17'?perfect:false;
   const source=f.rank?'week:'+week:f.start?'event:'+f.start:'earned';
   if(earned&&(!row||row.expires>0)){
    run('INSERT INTO lumi_awards VALUES(?,?,0,?) ON CONFLICT(owner,frame) DO UPDATE SET expires=0,source=excluded.source',id,f.id,source);
    row={expires:0};
    if(!f.level)rewardNotice(id,'award','Đã mở khung '+f.name);
   }
   return {...f,rule,gift:row?.source==='admin'&&row.expires>=0,owned:!!row&&(row.expires===0||row.expires>time),expires:row?.expires??null};
  });
  return {frames,xp,level,streak};
 }
 function availableTitles(id,level){
  const unlocked=Object.entries(levelTitles).filter(([min])=>level>=Number(min)).map(([,name])=>name);
  const friendly=get("SELECT 1 FROM lumi_awards WHERE owner=? AND source='community' AND expires=0",id);
  return [...titles,...unlocked,...(friendly?['Bạn tốt Lumi']:[])];
 }
 function read(user,course,perfect){
  const id=user.id;
  const profile=get('SELECT * FROM lumi_profiles WHERE owner=?',id);
  const items=transact(()=>unlock(user,course,perfect));
  const keys=new Set(query('SELECT key FROM sessions WHERE user=? AND expires>?',id,clock()).map(r=>digest(r.key)));
  const events=query('SELECT * FROM lumi_logins WHERE owner=? ORDER BY id DESC LIMIT 30',id)
    .map(r=>({device:r.device,stamp:r.stamp,active:keys.has(r.fingerprint),current:r.fingerprint===digest(user.sessionKey)}));
  const summary=wallet.summary(user,course,false,{ownedOnly:true});
  const badges=summary.badges?.items.filter(b=>b.earned)||[];
  const pins=(JSON.parse(profile?.pins||'{}')[course]||[]).filter(id=>badges.some(b=>b.image===id));
  return {...items,learning:summary.learning,events,titles:availableTitles(id,items.level),frame:items.frames.find(f=>f.owned&&f.id===profile?.frame)?.id||'',
   cover:profile?.cover??'orbit',title:profile?.title||'',pins,
   points:summary.points,balance:summary.balance,avatars:summary.products.filter(p=>p.owned&&p.kind==='avatar'),
   badges};
 }
 function save(id,p){
  if(!Number.isSafeInteger(p.course)||typeof p.frame!=='string'||!availableTitles(id,wallet.experience(id).level).includes(p.title)||!['','lab','sea','sky','space','orbit'].includes(p.cover))invalid();
  if(p.frame&&!get('SELECT 1 FROM lumi_awards WHERE owner=? AND frame=? AND (expires=0 OR expires>?)',id,p.frame,clock()))fail(403,'Khung chưa mở khóa hoặc đã hết hạn.');
  if(p.avatar!==undefined){
   if(p.avatar!==''&&!get("SELECT 1 FROM student_rewards r JOIN shop_products p ON r.entry='shop:'||p.id WHERE r.owner=? AND p.id=? AND p.kind='avatar'",id,p.avatar))fail(403,'Bạn chưa sở hữu avatar này.');
   run("UPDATE student_rewards SET equipped=CASE WHEN entry=? THEN 1 ELSE 0 END WHERE owner=? AND (equipped=1 OR entry=?)",'shop:'+p.avatar,id,'shop:'+p.avatar);
  }
  const pins=JSON.parse(get('SELECT pins FROM lumi_profiles WHERE owner=?',id)?.pins||'{}');
  const earned=wallet.badgeProgress(id,p.course,wallet.bestStreak(id))?.items.filter(b=>b.earned).map(b=>b.image)||[];
  if(!Array.isArray(p.pins)||p.pins.length>3||new Set(p.pins).size!==p.pins.length||!p.pins.every(k=>earned.includes(k)))invalid();
  pins[p.course]=p.pins;
  run('INSERT INTO lumi_profiles VALUES(?,?,?,?,?) ON CONFLICT(owner) DO UPDATE SET frame=excluded.frame,cover=excluded.cover,title=excluded.title,pins=excluded.pins',id,p.frame,p.cover,p.title,JSON.stringify(pins));
 }
 function directory(){
  const frames=catalog();
  return query(`SELECT p.owner,p.frame,p.title,a.expires,(SELECT s.image FROM student_rewards r JOIN shop_products s ON r.entry='shop:'||s.id WHERE r.owner=p.owner AND r.equipped=1) avatar
    FROM lumi_profiles p LEFT JOIN lumi_awards a ON a.owner=p.owner AND a.frame=p.frame`).map(r=>{
    const f=r.expires===0||r.expires>clock()?frames.find(f=>f.id===r.frame):null;
    return {owner:r.owner,avatar:r.avatar,title:r.title,expires:r.expires,frame:f?{art:f.art,image:f.image,name:f.name}:null};
  });
 }
 return {login,manage,read,save,directory};
}
