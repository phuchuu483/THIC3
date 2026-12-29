import {portalName} from './play-embed.mjs';
import {createHash,randomBytes,randomUUID} from 'node:crypto';

const hash=s=>createHash('sha256').update(s).digest('hex');
export const pilotProof=(secret,time)=>hash('lumi-desktop:'+secret+':'+Math.floor(time/15000));
// Set only by the local LAN launcher, never from a request or a browser flag.
let localPlayTrial;
export function configurePlayTrial(config){localPlayTrial=config}
export function inPlayTrial(station,owner,time){
 return !!(station&&localPlayTrial&&station.id===localPlayTrial.station&&owner===localPlayTrial.owner&&
  station.until_ms===localPlayTrial.until&&time<station.until_ms);
}
const invalid=(fail)=>fail(403,'Máy chưa đăng ký hoặc mã đã bị thu hồi.');
// Only the local, IP-filtered TLS listener can submit pairing requests.
const waiting=new Map();
export function candidates(time){
 for(const [id,p] of waiting)if(time-p.seen>45000)waiting.delete(id);
 return [...waiting.values()].map(({id,name,ip,code})=>({id,name,ip,code}));
}
export function enroll({get,run,fail},authorization,name,ip,time){
 const key=/^LumiDesktop ([a-f0-9]{64})$/.exec(authorization||'')?.[1];
 if(!key||!ip||!/^[-a-zA-Z0-9_.]{1,48}$/.test(name))invalid(fail);
 const secret=hash(key);
 if(get('SELECT 1 FROM play_stations WHERE secret=?',secret))return {approved:true};
 // Only the IP-filtered classroom listener passes the local transaction writer.
 if(run&&!get('SELECT 1 FROM lan_enrollment WHERE ip=? OR secret=?',ip,secret)
    &&!get('SELECT 1 FROM play_stations WHERE name=? COLLATE NOCASE',name)){
  const id=randomUUID();
  run('INSERT INTO play_stations(id,name,secret) VALUES(?,?,?)',id,name,secret);
  run('INSERT INTO play_auto(station) VALUES(?)',id);
  run('INSERT INTO lan_enrollment(ip,secret) VALUES(?,?)',ip,secret);
  return {approved:true};
 }
 candidates(time);
 const old=[...waiting.values()].find(p=>p.secret===secret);
 if(old&&(old.ip!==ip||old.name!==name))waiting.delete(old.id);
 else if(old){old.seen=time;return {approved:false}}
 if(waiting.size>=120||[...waiting.values()].some(p=>p.ip===ip))fail(429,'Đã có yêu cầu từ máy này.');
 const id=randomUUID();
 waiting.set(id,{id,ip,name,secret,seen:time,code:hash('pair:'+key).slice(0,8).toUpperCase()});
 return {approved:false};
}
export function stationAdmin({run,get,fail},data,now){
 const {action,id,owner}=data;
 if(action==='approve'||action==='approveMany'){
  candidates(now);
  const ids=action==='approve'?[id]:data.ids;
  if(!Array.isArray(ids)||!ids.length||ids.length>60||new Set(ids).size!==ids.length)fail(400,'Chọn từ 1 đến 60 máy khác nhau.');
  const batch=ids.map(i=>waiting.get(i)),names=new Set();
  for(const p of batch){
   if(!p)fail(409,'Danh sách đã thay đổi. Hãy kiểm tra và chọn lại máy.');
   if(names.has(p.name.toLowerCase())||get('SELECT 1 FROM play_stations WHERE name=? COLLATE NOCASE OR secret=?',p.name,p.secret))fail(409,'Tên máy đã dùng hoặc trùng đăng ký: '+p.name);
   names.add(p.name.toLowerCase());
  }
  for(const p of batch){
   run('INSERT INTO play_stations(id,name,secret) VALUES(?,?,?)',p.id,p.name,p.secret);
   run('INSERT INTO play_auto(station) VALUES(?)',p.id);
  }
  for(const p of batch)waiting.delete(p.id);
  return {ok:true,approved:batch.length};
 }
 if(action==='resumeAll'){
  run('UPDATE play_auto SET enabled=1');
  return {ok:true};
 }
 if(action==='add'){
  const name=typeof data.name==='string'?data.name.trim():'';
  if(!name||name.length>48)fail(400,'Tên máy từ 1 đến 48 ký tự.');
  if(get('SELECT 1 FROM play_stations WHERE name=?',name))fail(409,'Tên máy đã được dùng.');
  const secret=randomBytes(32).toString('hex');
  run('INSERT INTO play_stations(id,name,secret) VALUES(?,?,?)',randomUUID(),name,hash(secret));
  return {secret};
 }
 if(action==='lockAll'){
  run('UPDATE play_auto SET enabled=0');
  run('UPDATE play_stations SET owner=NULL,until_ms=0');
  return {ok:true};
 }
 if(typeof id!=='string'||!get('SELECT id FROM play_stations WHERE id=?',id))fail(404,'Không tìm thấy máy.');
 if(action==='allowExit'||action==='denyExit'){
  if(action==='denyExit')run('DELETE FROM station_exit WHERE station=?',id);
  else{
   if(!/^[a-f0-9]{32}$/.test(data.instance??''))fail(400,'Phiên Agent không hợp lệ.');
   // Zero marks an explicit grant for this launch only. Preserve expiry of older grants.
   run('INSERT OR REPLACE INTO station_exit(station,instance,until_ms) VALUES(?,?,0)',id,data.instance);
  }
  return {ok:true};
 }
 if(action==='auto'){
  run('INSERT OR REPLACE INTO play_auto(station,enabled) VALUES(?,1)',id);
  return {ok:true};
 }
 if(action==='lock'||action==='rotate')run('UPDATE play_auto SET enabled=0 WHERE station=?',id);
 if(action==='assign')run('DELETE FROM play_auto WHERE station=?',id);
 if(action==='rotate'){
  const secret=randomBytes(32).toString('hex');
  run('UPDATE play_stations SET secret=? WHERE id=?',hash(secret),id);
  run('DELETE FROM station_pulse WHERE id=?',id);
  return {secret};
 }
 if(action==='remove')run('DELETE FROM play_stations WHERE id=?',id);
 else if(action==='lock')run('UPDATE play_stations SET owner=NULL,until_ms=0 WHERE id=?',id);
 else if(action==='assign'){
  if(!Number.isSafeInteger(owner)||!get("SELECT 1 FROM users WHERE id=? AND active=1 AND role='user'",owner))fail(400,'Học sinh không hợp lệ.');
  if(get('SELECT id FROM play_stations WHERE owner=? AND until_ms>? AND id<>?',owner,now,id))fail(409,'Học sinh đã được gán cho máy khác.');
  run('UPDATE play_stations SET owner=NULL,until_ms=0 WHERE owner=?',owner);
  run('UPDATE play_stations SET owner=?,until_ms=? WHERE id=?',owner,now+60*60000,id);
 }else fail(400,'Thao tác không hợp lệ.');
 return {ok:true};
}

// The device response never contains names, cookies, identifiers or other stations.
const select=`SELECT m.id,m.name,m.owner,m.until_ms,p.stamp,a1.instance,a1.stamp agentStamp,x.instance exitInstance,x.until_ms exitUntil,s.expires,s.id ticket,s.device,(SELECT station FROM play_windows WHERE id=s.id) bound,s.title,s.game,c.room,
 (SELECT enabled FROM play_auto WHERE station=m.id) automatic,
 EXISTS(SELECT 1 FROM attempts a WHERE a.user=m.owner AND a.mode IN ('testing','mock') AND a.ended IS NULL AND (a.deadline IS NULL OR a.deadline>?)) testing,
 (SELECT json_extract(body,'$.enabled') FROM play_config WHERE id=1) enabled,
 (SELECT value FROM play_config,json_each(body,'$.games') WHERE play_config.id=1 AND json_extract(value,'$.id')=s.game LIMIT 1) definition,
 EXISTS(SELECT 1 FROM play_config,json_each(body,'$.locked') WHERE play_config.id=1 AND value=coalesce(c.room,'')) locked
 FROM play_stations m LEFT JOIN station_pulse p ON p.id=m.id
 LEFT JOIN station_agent a1 ON a1.id=m.id LEFT JOIN station_exit x ON x.station=m.id
 LEFT JOIN club_people c ON c.id=m.owner
 LEFT JOIN play_sessions s ON s.owner=m.owner AND s.stopped IS NULL AND s.expires>?
 AND EXISTS(SELECT 1 FROM play_login l JOIN sessions t ON l.login=t.key JOIN users u ON u.id=t.user
 WHERE l.id=s.id AND u.active=1 AND u.role='user' AND t.user=m.owner AND t.expires>?)`;
function routed(game,row){
 return row.bound===row.id&&portalName(game.url)&&(!game.room||game.room===row.room);
}
function policy(row,time){
 const closed={host:null,ttl:0};
 const trial=row.device?.startsWith('trial:')&&inPlayTrial(row,row.owner,time);
 if(!row.enabled||row.locked||(row.testing&&!trial)||row.until_ms<=time||!row.expires)return closed;
 const game=JSON.parse(row.definition||'null');
 if(row.automatic!=null&&(row.automatic!==1||row.bound!==row.id||game?.kind!=='desktop'))return closed;
 if(game?.kind==='desktop'&&game.active&&routed(game,row)){
  const remaining=Math.min(row.until_ms,row.expires)-time;
  const host=portalName(game.url)==='Poki'?'poki.com':'www.crazygames.com';
  return {host,ttl:Math.min(12000,remaining),remaining,ticket:row.ticket};
 }
 if(!game?.active||portalName(game.url)||game.kind!=='web'||(game.room&&game.room!==row.room))return closed;
 const url=new URL(game.url);
 if(url.protocol!=='https:'||url.port||!/^([a-z0-9-]+\.)+[a-z]{2,63}$/.test(url.hostname))return closed;
 return {host:url.hostname,ttl:Math.max(0,Math.min(12000,row.until_ms-time,row.expires-time))};
}
export async function stationRead({rows,write,fail},time,authorization,admin=false,instance=null){
 if(admin){
  const list=await rows(select+' ORDER BY m.name',time,time,time);
  return list.map(r=>({id:r.id,name:r.name,automatic:r.automatic,owner:r.until_ms>time?r.owner:null,until:r.until_ms,
   instance:r.agentStamp>time-20000?r.instance:null,exitAllowed:(r.exitUntil===0||r.exitUntil>time)&&r.exitInstance===r.instance,
   online:r.stamp>time-20000,testing:!!r.testing,host:policy(r,time).host}));
 }
 const desktop=authorization?.startsWith('LumiDesktop ');
 const token=/^(?:Bearer|LumiDesktop) ([a-f0-9]{64})$/.exec(authorization||'')?.[1];
 if(!token)invalid(fail);
 const [r]=await rows(select+' WHERE m.secret=?',time,time,time,hash(token));
 if(!r)invalid(fail);
 if(!r.stamp||time-r.stamp>=10000)await write('INSERT INTO station_pulse(id,stamp) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET stamp=excluded.stamp',r.id,time);
 const current=policy(r,time);
 if(desktop&&/^[a-f0-9]{32}$/.test(instance??'')){
  if(instance!==r.instance||time-r.agentStamp>=8000)
   await write('INSERT OR REPLACE INTO station_agent(id,instance,stamp) VALUES(?,?,?)',r.id,instance,time);
  current.exitAllowed=instance===r.exitInstance&&(r.exitUntil===0||r.exitUntil>time);
  // Older clients understand only a finite duration. Renew only while granted.
  current.exitFor=current.exitAllowed?15000:0;
 }
 if(desktop)return {...current,station:r.name,stationId:r.id,proof:pilotProof(hash(token),time)};
 return current.ticket?{host:null,ttl:0}:current;
}
