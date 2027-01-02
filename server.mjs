import {setupRooms,examRooms} from './exam-rooms.mjs';
import {petSeed} from './pixel-pets.mjs';
import {profileSchema,rewardPeriodIndex} from './profiles.mjs';
import {existsSync,statSync} from 'node:fs';
import {deliverExams,pushChat} from './admin-delivery.mjs';
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import {supportLogin,supportPath,supportRequest,supportStore} from './support-chat.mjs';
import { createHash, randomBytes, scryptSync } from 'node:crypto';
import {sendFile} from './storage/local.mjs';
import {configuredMedia} from './storage/media.mjs';
const media=configuredMedia();
import { createApi,fail } from './api.mjs';
import {localLookup,setupLookup} from './local-account-lookup.mjs';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sampleQuestions } from './seed.mjs';

import {localRelease} from './repair-entry.mjs';
const root = new URL('./', import.meta.url);
// Recheck after a local pull without affecting API requests or the Git index.
let entryStamp, recovered;
async function recoveredEntry(asset){
 if(!['/index.html','/version.json','/app.js'].includes(asset)&&!asset.startsWith('/chunks/'))return;
 const file=name=>new URL('public/'+name,root);
 const stamp=['index.html','version.json','app.js','style.css'].map(name=>statSync(file(name)).mtimeMs).join(':');
 if(stamp!==entryStamp){
  recovered=localRelease(name=>readFileSync(file(name),'utf8'));
  entryStamp=stamp;
 }
 try{return (await recovered)?.[asset]}
 catch(error){if(entryStamp===stamp)entryStamp=undefined;throw error}
}
const defaultFile = fileURLToPath(new URL('data/study.sqlite', root));
// The local lookup demo uses a separate module instance, database and origin.
const lookupDemo=new URL(import.meta.url).search==='?lookup-demo';
const file = lookupDemo?':memory:':process.env.STUDY_DB || defaultFile;
if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
const db = new DatabaseSync(file);
export function localStorageContext(){return {db,file}}
const guestDb=new DatabaseSync(':memory:');
const guestStore=supportStore((sql,...args)=>guestDb.prepare(sql).all(...args));
const guestTimer=setInterval(()=>guestStore.clean(Date.now()),60000);
guestTimer.unref();
export function closeDatabase(){clearInterval(guestTimer);guestDb.close();db.close();}
const searchText=value=>value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replaceAll('đ','d');
db.function('search_text',{deterministic:true},searchText);
db.exec([
 'PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;',
 "CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, username TEXT UNIQUE COLLATE NOCASE, first TEXT NOT NULL, last TEXT NOT NULL, password TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','user')), created INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1);",
 'CREATE TABLE IF NOT EXISTS sessions (key TEXT PRIMARY KEY, user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);',
 'CREATE TABLE IF NOT EXISTS calendar_notes (user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, day TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY(user,day));',
 'CREATE TABLE IF NOT EXISTS chat_messages (id INTEGER PRIMARY KEY, owner INTEGER NOT NULL REFERENCES users(id), sender INTEGER NOT NULL REFERENCES users(id), reply INTEGER NOT NULL, body TEXT NOT NULL, sent INTEGER NOT NULL);',
 'CREATE INDEX IF NOT EXISTS chat_messages_owner ON chat_messages(owner,id);',
 'CREATE TABLE IF NOT EXISTS courses (id INTEGER PRIMARY KEY, name TEXT NOT NULL, size INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1);',
 'CREATE TABLE IF NOT EXISTS course_timing (course INTEGER PRIMARY KEY REFERENCES courses(id) ON DELETE CASCADE, testing_minutes INTEGER);',
 'CREATE TABLE IF NOT EXISTS grants (user INTEGER REFERENCES users(id), course INTEGER REFERENCES courses(id), PRIMARY KEY(user,course));',
 "CREATE TABLE IF NOT EXISTS questions (id INTEGER PRIMARY KEY, course INTEGER REFERENCES courses(id), slot INTEGER NOT NULL, body TEXT NOT NULL, options TEXT NOT NULL, answer INTEGER NOT NULL, explanation TEXT NOT NULL, source TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1, UNIQUE(course,slot));",
 'CREATE TABLE IF NOT EXISTS attempts (id INTEGER PRIMARY KEY, user INTEGER REFERENCES users(id), course INTEGER REFERENCES courses(id), lesson INTEGER, signature TEXT NOT NULL, mode TEXT NOT NULL, questions TEXT NOT NULL, answers TEXT NOT NULL, marks TEXT NOT NULL, position INTEGER NOT NULL, started INTEGER NOT NULL, deadline INTEGER, ended INTEGER, correct INTEGER, percent REAL);',
 'CREATE INDEX IF NOT EXISTS attempts_user_course ON attempts(user,course,mode,ended);',
 'CREATE TABLE IF NOT EXISTS question_id_watermark (singleton INTEGER PRIMARY KEY CHECK(singleton=1), highest_deleted INTEGER NOT NULL);',
 'CREATE TABLE IF NOT EXISTS user_id_watermark (singleton INTEGER PRIMARY KEY CHECK(singleton=1), highest_deleted INTEGER NOT NULL);',
 'CREATE TABLE IF NOT EXISTS course_id_watermark (singleton INTEGER PRIMARY KEY CHECK(singleton=1), highest_deleted INTEGER NOT NULL);',
 'CREATE TABLE IF NOT EXISTS mistakes (user INTEGER REFERENCES users(id), course INTEGER REFERENCES courses(id), question INTEGER, lesson INTEGER, snapshot TEXT NOT NULL, choice INTEGER, PRIMARY KEY(user,course,question));'
].join('\n'));
const query = (sql, ...args) => db.prepare(sql).all(...args);
const get = (sql, ...args) => db.prepare(sql).get(...args);
const run = (sql, ...args) => db.prepare(sql).run(...args);
const json = JSON.stringify;
const parse = JSON.parse;
const now = Date.now;
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);
const localOnly = ['127.0.0.1','localhost','::1'].includes(host);
function syncHash(value) {
 const salt = randomBytes(16).toString('hex');
 return salt + ':' + scryptSync(value, salt, 64).toString('hex');
}
function transact(action) {
 db.exec('BEGIN IMMEDIATE');
 try { const result = action(); db.exec('COMMIT'); return result; }
 catch (error) { db.exec('ROLLBACK'); throw error; }
}

for(const sql of profileSchema)db.exec(sql);
// LAN Agent events stay on the local teacher server.
db.exec(`CREATE TABLE IF NOT EXISTS station_departures(
 station TEXT NOT NULL REFERENCES play_stations(id) ON DELETE CASCADE,
 event TEXT NOT NULL, stamp INTEGER NOT NULL, received INTEGER NOT NULL,
 PRIMARY KEY(station,event));
 CREATE INDEX IF NOT EXISTS station_departure_time ON station_departures(stamp,station);`);
db.exec(readFileSync(new URL('storage/exchange.sql',root),'utf8'));
// Some restored databases have settlement triggers but no supporting view.
db.exec(`CREATE VIEW IF NOT EXISTS attempt_points AS
 SELECT id,user,correct * CASE WHEN correct=json_array_length(questions) THEN 20 ELSE 10 END AS points
 FROM attempts WHERE ended IS NOT NULL AND mode='testing'`);
if (!get('SELECT id FROM users LIMIT 1')) {
 const custom = lookupDemo?randomBytes(32).toString('hex'):process.env.STUDY_ADMIN_PASSWORD;
 if (!localOnly && (!custom || custom.length < 12)) {
  throw new Error('Thiết lập STUDY_ADMIN_PASSWORD (tối thiểu 12 ký tự) hoặc khởi tạo dữ liệu khi chạy loopback.');
 }
 transact(() => {
  const admin = custom || '1';
  run("INSERT INTO users(username,first,last,password,role,created) VALUES ('admin','Phúc Hữu','Đặng',?,'admin',?)", syncHash(admin), now());
  const course = Number(run('INSERT INTO courses(name,size) VALUES (?,?)','Quản trị kho hàng và tồn kho',20).lastInsertRowid);
  if (!custom) {
   const user = Number(run("INSERT INTO users(username,first,last,password,role,created) VALUES ('user','Minh An','Nguyễn',?,'user',?)", syncHash('UserLocal2026!'), now()).lastInsertRowid);
   run('INSERT INTO grants VALUES (?,?)', user, course);
  }
  sampleQuestions.forEach(([body,options,answer,explanation,source],i) =>
   run('INSERT INTO questions(course,slot,body,options,answer,explanation,source) VALUES (?,?,?,?,?,?,?)',course,i+1,body,json(options),answer,explanation,source));
 });
} else if (localOnly && file === defaultFile && !process.env.STUDY_ADMIN_PASSWORD) {
 // Upgrade only the original demo credential on the default local database.
 const admin = get("SELECT id,password FROM users WHERE username='admin' AND role='admin'");
 if (admin && /^[a-f0-9]{32}:[a-f0-9]{128}$/.test(admin.password)) {
  const [salt, digest] = admin.password.split(':');
  if (scryptSync('AdminLocal2026!', salt, 64).toString('hex') === digest) {
   transact(() => {
    const result = run('UPDATE users SET password=? WHERE id=? AND password=?', syncHash('1'), admin.id, admin.password);
    if (result.changes) run('DELETE FROM sessions WHERE user=?', admin.id);
   });
  }
 }
}

transact(()=>{
 db.exec(readFileSync(new URL('cloud/live-attempt-tabs.sql',root),'utf8'));
 db.exec(readFileSync(new URL('cloud/subject-ui.sql',root),'utf8'));
 db.exec(readFileSync(new URL('cloud/studio-art.sql',root),'utf8'));
 db.exec(readFileSync(new URL('cloud/chat-unread.sql',root),'utf8'));
 db.exec(readFileSync(new URL('cloud/user-notices.sql',root),'utf8'));
 db.exec(readFileSync(new URL('cloud/notice-history.sql',root),'utf8'));
 if (!get("SELECT 1 FROM pragma_table_info('user_notices') WHERE name='history_id'")) db.exec(readFileSync(new URL('cloud/notice-edit.sql',root),'utf8'));
 db.exec(readFileSync(new URL('cloud/gift-codes.sql',root),'utf8'));
 if (!get("SELECT 1 FROM pragma_table_info('users') WHERE name='chat_allowed'")) db.exec(readFileSync(new URL('cloud/chat-permission.sql',root),'utf8'));
 if (!get("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='training_bookmarks'")) db.exec(readFileSync(new URL('cloud/training-bookmarks.sql',root),'utf8'));
 if (!get("SELECT 1 FROM pragma_table_info('courses') WHERE name='major'")) db.exec(readFileSync(new URL('cloud/majors.sql',root),'utf8'));
 if (!get("SELECT 1 FROM pragma_table_info('majors') WHERE name='active'")) db.exec(readFileSync(new URL('cloud/major-status.sql',root),'utf8'));
 if(!get("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='student_rewards'")) db.exec(readFileSync(new URL('cloud/student-rewards.sql',root),'utf8'));
 db.exec(rewardPeriodIndex);
 if(!get("SELECT 1 FROM sqlite_schema WHERE type='trigger' AND name='wallet_exam_points'")) db.exec(readFileSync(new URL('cloud/student-wallet.sql',root),'utf8'));
 if(!get("SELECT 1 FROM pragma_table_info('users') WHERE name='opening_coins'")) db.exec(readFileSync(new URL('cloud/account-opening.sql',root),'utf8'));
 db.exec(readFileSync(new URL('cloud/shop-products.sql',root),'utf8'));
 if(!get("SELECT 1 FROM pragma_table_info('shop_products') WHERE name='active'")) db.exec(readFileSync(new URL('cloud/shop-settings.sql',root),'utf8'));
 db.exec(petSeed);
 db.exec(readFileSync(new URL('cloud/training-notes.sql',root),'utf8'));
 if(!get("SELECT 1 FROM pragma_table_info('user_notices') WHERE name='training_note'")) db.exec(readFileSync(new URL('cloud/training-note-links.sql',root),'utf8'));
 db.exec(readFileSync(new URL('cloud/achievements.sql',root),'utf8'));
 db.exec(readFileSync(new URL('cloud/reward-actions.sql',root),'utf8'));
 db.exec(readFileSync(new URL('cloud/streak-adjustments.sql',root),'utf8'));
 if(!get("SELECT 1 FROM pragma_table_info('users') WHERE name='email'")) db.exec(readFileSync(new URL('cloud/admin-alerts.sql',root),'utf8'));
 db.exec(readFileSync(new URL('cloud/exam-push.sql',root),'utf8'));
 db.exec(readFileSync(new URL('cloud/major-ui.sql',root),'utf8'));
});

const alertsEnv=new URL('./.env.alerts',root);
if(import.meta.main && existsSync(alertsEnv))process.loadEnvFile(alertsEnv);
const delivery={rows:query,write:(sql,...args)=>run(sql,...args).changes};
function flushMail(){
 if(import.meta.main)void deliverExams(delivery,process.env).catch(()=>console.warn('Mail queue unavailable'));
}
function queuePush(id){
 if(import.meta.main)void pushChat(delivery,process.env,id).catch(()=>console.warn('Push unavailable'));
}
setupRooms(db);
const lookupEnabled=localOnly&&process.env.LUMI_LOCAL_LOOKUP==='1';
if(lookupEnabled)setupLookup(db);
if(lookupDemo&&lookupEnabled){
 const username='giahan.demo',password=syncHash(randomBytes(32).toString('hex'));
 const id=Number(run("INSERT INTO users(username,first,last,password,role,created) VALUES (?,'Gia Hân','Trần',?,'user',?)",username,password,now()).lastInsertRowid);
 run('INSERT INTO grants SELECT ?,id FROM courses',id);
 run("INSERT INTO lookup_classes VALUES(?,'4/2')",id);
 const binding=createHash('sha256').update(json([id,username,password])).digest('hex');
 run('INSERT INTO student_pins(owner,binding,pin_hash,misses) VALUES(?,?,?,0)',id,binding,syncHash('2468'));
}
const {api,userOf,expireAll,pruneDeletedQuestions}=createApi({roomFactory:examRooms,query,get,run,transact,notifyChat,queuePush,env:process.env,
 lookupFactory:lookupEnabled?localLookup:undefined,
 mirrored:id=>!!get('SELECT 1 FROM lumi_mirrors WHERE owner=?',id),secureCookie:process.env.STUDY_SECURE_COOKIE==='1'});
if (get('SELECT 1 FROM question_id_watermark LIMIT 1')) transact(pruneDeletedQuestions);
const chatListeners=new Map();
function listenToChat(res,user) {
 res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','X-Accel-Buffering':'no'});
 res.write(': connected\n\n');
 chatListeners.set(res,user.sessionKey);
 const pulse=setInterval(()=>res.write(': keep-alive\n\n'),25000);
 res.on('close',()=>{ clearInterval(pulse); chatListeners.delete(res); });
}
let progressTimer;
function notifyChat(owner,change='changed') {
 // Batch simultaneous answers from a classroom into one admin refresh.
 if(change==='submission-progress'){
  if(!progressTimer&&chatListeners.size)progressTimer=setTimeout(()=>{
   progressTimer=undefined;
   notifyChat(null,'monitor-progress');
  },800).unref();
  return;
 }
 if(change==='submission')flushMail();
 for (const [res,key] of chatListeners) {
  const viewer=get('SELECT u.id,u.role FROM sessions s JOIN users u ON u.id=s.user WHERE s.key=? AND s.expires>? AND u.active=1',key,now());
  if (!viewer) res.end();
  else if (owner instanceof Set ? owner.has(viewer.id) : viewer.id===owner || viewer.role==='admin') res.write('data: '+change+'\n\n');
 }
}
async function requestBody(req,video=false,presentation=false) {
 let size=0;
 const parts=[];
 for await (const part of req) {
  size+=part.length;
  if (size>(video?1048576:presentation?350_000:100_000)) fail(413,'Dữ liệu quá lớn.');
  parts.push(part);
 }
 if(video)return {action:'vp8',key:req.headers['x-lumi-cast'],bytes:Buffer.concat(parts)};
 try {
  const body=parse(Buffer.concat(parts).toString('utf8'));
  if (!body||typeof body!=='object'||Array.isArray(body)) throw Error();
  return body;
 } catch { fail(400,'Dữ liệu không hợp lệ.'); }
}
const mime={ glb:'model/gltf-binary',woff2:'font/woff2',json:'application/json; charset=utf-8',webmanifest:'application/manifest+json',html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',gif:'image/gif',svg:'image/svg+xml',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',png:'image/png',mp4:'video/mp4',webm:'video/webm',ogg:'audio/ogg',wav:'audio/wav' };
export async function handleRequest(req,res,backend) {
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Referrer-Policy','same-origin');
 res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self'; media-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
 try {
  const url=new URL(req.url,'http://local');
  const isAPI=url.pathname.startsWith('/api/');
  if (isAPI) {
   res.setHeader('Cache-Control','no-store');
   const user=backend?null:userOf(req);
   if(req.lumiStudentLan&&user?.role==='admin')fail(403,'Kênh LAN chỉ dành cho học sinh.');
   if (url.pathname==='/api/chat/events' && req.method==='GET') {
    if(backend)return await backend.listen(req,res);
    if (!user) fail(401,'Bạn cần đăng nhập.');
    return listenToChat(res,user);
   }
   const write=!['GET','HEAD'].includes(req.method);
   if (write && ((req.headers.origin && new URL(req.headers.origin).host!==req.headers.host) || req.headers['sec-fetch-site']==='cross-site')) fail(403,'Yêu cầu ngoài website bị từ chối.');
   const presentation=!backend&&user?.role==='admin'&&req.method==='POST'&&url.pathname==='/api/admin/stations/present';
   const video=presentation&&req.headers['content-type']==='video/vp8';
   if (write && !video && !/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')) fail(415,'Yêu cầu cần dữ liệu JSON.');
   const body=write?await requestBody(req,video,presentation):{};
   if(supportPath(url.pathname)){
    const actor=backend&&url.pathname==='/api/admin/support'?await backend.user(req):user;
    const result=await supportRequest({path:url.pathname,method:req.method,cookie:req.headers.cookie||'',
     admin:actor?.role==='admin'&&!req.lumiStudentLan,secure:!!req.socket.encrypted,ip:req.socket.remoteAddress||'local',
     body,fail,dispatch:input=>guestStore.handle(input),
     notify:message=>{if(!backend)void pushChat(delivery,process.env,message).catch(()=>console.warn('Support push unavailable'))}});
    if(result.cookie)res.setHeader('Set-Cookie',result.cookie);
    res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'});
    return res.end(json(result.data));
   }
   const result=backend?await backend.request(req,res,url,body):await api(req,res,url,user,body);
   if(res.headersSent)return;
   if(url.pathname.startsWith('/api/ui-image/')) {res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'private, max-age=3600'});return res.end(Buffer.from(result.png,'base64'));}
   res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'});
   return res.end(json(result));
  }
  if (!['GET','HEAD'].includes(req.method)) fail(405,'Phương thức không hỗ trợ.');
  const route=url.pathname;
  if (route==='/admin'||route.startsWith('/admin/')) {
   const user=backend?await backend.user(req):userOf(req);
   if (!user || user.role!=='admin') { res.writeHead(303,{Location:user?'/study':supportLogin(url)}); return res.end(); }
  }
  const staticPath=/^\/(?:chunks\/(?:admin|study|shop|interface|login)-[a-f0-9]{12}\.css|chunks\/[a-z0-9-]+-[a-zA-Z0-9_-]{8}\.js|assets\/course-ui-(?:book|search|copy|plus|other|filter)\.svg|ui-preview\.html|version\.json|app\.js|sw\.js|manifest\.webmanifest|style\.css|assets\/[A-Za-z0-9-]+\.(?:gif|jpe?g|webp|png|mp4|webm|ogg|wav|glb|woff2))$/.test(route)?route:null;
  if (!staticPath && !['/','/index.html','/admin','/study'].includes(route) && !route.startsWith('/admin/')) fail(404,'Không tìm thấy trang.');
  const asset=staticPath || '/index.html';
  if(asset==='/ui-preview.html') res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'");
  const immutable=asset.startsWith('/chunks/')||/^\/assets\/opt-[a-z0-9-]+-[a-f0-9]{12}\.webp$/.test(asset);
  const policy=immutable?'public, max-age=31536000, immutable':
    asset.startsWith('/assets/')?'public, max-age=3600':asset==='/version.json'?'no-store':'no-cache';
  const body=await recoveredEntry(asset);
  if(body){
   res.writeHead(200,{'Content-Type':mime[asset.split('.').at(-1)],'Cache-Control':'no-store','Content-Length':Buffer.byteLength(body)});
   return res.end(req.method==='HEAD'?undefined:body);
  }
  try {return await sendFile(req,res,new URL('public'+asset,root),mime[asset.split('.').at(-1)],policy,asset.startsWith('/assets/')?media:undefined)}
  catch(e){
   if(res.headersSent||res.destroyed)return res.destroy();
   if(e.code==='ENOENT')fail(404,'Không tìm thấy tài nguyên.');
   throw e;
  }
 } catch (error) {
  if(error.message==='LUMI_CENTRAL_WALLET')error={status:409,message:'Ví này được quản lý trên web Lumi. Hãy mở trang web chính để giao dịch.'};
  if (!error.status) console.error(backend?'PostgreSQL request failed '+(error.code||error.name):error);
  res.writeHead(error.status||500,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  return res.end(json({error:error.status?error.message:'Có lỗi trên máy chủ. Vui lòng thử lại.'}));
 }
}
if (import.meta.main) {
 const server=createServer(handleRequest);
 server.listen(port,host,()=>console.log('Ôn tập Quản trị kho hàng: http://'+host+':'+server.address().port));
 setInterval(()=>{
  try {
   expireAll();
   flushMail();
  } catch (error) { console.error(error); }
 },15_000).unref();
}
