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
export function stationAdmin({run,get,fail},data,now){
 const {action,id,owner}=data;
 if(action==='add'){
  const name=typeof data.name==='string'?data.name.trim():'';
  if(!name||name.length>48)fail(400,'Tên máy từ 1 đến 48 ký tự.');
  if(get('SELECT 1 FROM play_stations WHERE name=?',name))fail(409,'Tên máy đã được dùng.');
  const secret=randomBytes(32).toString('hex');
  run('INSERT INTO play_stations(id,name,secret) VALUES(?,?,?)',randomUUID(),name,hash(secret));
  return {secret};
 }
 if(action==='lockAll'){
  run('UPDATE play_stations SET owner=NULL,until_ms=0');
  return {ok:true};
 }
 if(typeof id!=='string'||!get('SELECT id FROM play_stations WHERE id=?',id))fail(404,'Không tìm thấy máy.');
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
const select=`SELECT m.id,m.name,m.owner,m.until_ms,p.stamp,s.expires,s.id ticket,s.device,(SELECT station FROM play_windows WHERE id=s.id) bound,s.title,s.game,c.room,
 EXISTS(SELECT 1 FROM attempts a WHERE a.user=m.owner AND a.mode IN ('testing','mock') AND a.ended IS NULL AND (a.deadline IS NULL OR a.deadline>?)) testing,
 (SELECT json_extract(body,'$.enabled') FROM play_config WHERE id=1) enabled,
 (SELECT value FROM play_config,json_each(body,'$.games') WHERE play_config.id=1 AND json_extract(value,'$.id')=s.game LIMIT 1) definition,
 EXISTS(SELECT 1 FROM play_config,json_each(body,'$.locked') WHERE play_config.id=1 AND value=coalesce(c.room,'')) locked
 FROM play_stations m LEFT JOIN station_pulse p ON p.id=m.id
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
export async function stationRead({rows,write,fail},time,authorization,admin=false){
 if(admin){
  const list=await rows(select+' ORDER BY m.name',time,time,time);
  return list.map(r=>({id:r.id,name:r.name,owner:r.until_ms>time?r.owner:null,until:r.until_ms,
   online:r.stamp>time-20000,testing:!!r.testing,host:policy(r,time).host}));
 }
 const desktop=authorization?.startsWith('LumiDesktop ');
 const token=/^(?:Bearer|LumiDesktop) ([a-f0-9]{64})$/.exec(authorization||'')?.[1];
 if(!token)invalid(fail);
 const [r]=await rows(select+' WHERE m.secret=?',time,time,time,hash(token));
 if(!r)invalid(fail);
 if(!r.stamp||time-r.stamp>=10000)await write('INSERT INTO station_pulse(id,stamp) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET stamp=excluded.stamp',r.id,time);
 const current=policy(r,time);
 if(desktop)return {...current,station:r.name,proof:pilotProof(hash(token),time)};
 return current.ticket?{host:null,ttl:0}:current;
}
