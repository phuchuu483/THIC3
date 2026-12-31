// Standalone loopback preview. Never load Hybrid settings or the school's database.
import {createServer} from 'node:http';
import {randomBytes,scryptSync} from 'node:crypto';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {homedir} from 'node:os';

export async function preview(){
 Object.assign(process.env,{HOST:'127.0.0.1',STUDY_DB:':memory:',LUMI_LOCAL_LOOKUP:'1',STUDY_SECURE_COOKIE:'0'});
 delete process.env.STUDY_ADMIN_PASSWORD;
 const {handleRequest,localStorageContext,closeDatabase}=await import('./server.mjs');
 const {db,file}=localStorageContext();
 if(file!==':memory:')throw Error('Preview must use a fresh memory database');
 const demo={};
 for(const username of ['admin','user']){
  const value=randomBytes(10).toString('base64url'),salt=randomBytes(16).toString('hex');
  const login=username==='user'?'minhan.demo':username;
  db.prepare('UPDATE users SET username=?, password=? WHERE username=?').run(login,salt+':'+scryptSync(value,salt,64).toString('hex'),username);
  demo[login]=value;
 }
 db.exec("INSERT INTO lookup_classes SELECT id,'3/1' FROM users WHERE username='minhan.demo'");
 const server=createServer((req,res)=>{
  if(!/^127\.0\.0\.1:\d+$/.test(req.headers.host||'')){res.writeHead(403);res.end();return}
  return handleRequest(req,res);
 });
 server.on('close',closeDatabase);
 return {server,db,demo};
}

if(import.meta.main){
 const {server,demo,db}=await preview();
 const password=randomBytes(10).toString('base64url'),salt=randomBytes(16).toString('hex');
 const id=db.prepare(`INSERT INTO users(username,first,last,password,role,created)
   VALUES('giahan.demo','Gia Hân','Trần',?,'user',?)`).run(salt+':'+scryptSync(password,salt,64).toString('hex'),Date.now()).lastInsertRowid;
 db.prepare("INSERT INTO lookup_classes VALUES(?,'4/2')").run(id);
 db.prepare("INSERT INTO grants SELECT ?,course FROM grants WHERE user=(SELECT id FROM users WHERE username='minhan.demo')").run(id);
 const demoOnly=process.argv.includes('--temporary-demo');
 const port=demoOnly?3108:3107;
 const origin='http://127.0.0.1:'+port;
 const pin=demoOnly?'2468':String(randomBytes(2).readUInt16BE()%10000).padStart(4,'0');
 server.listen(port,'127.0.0.1',async()=>{
  const result=await fetch(origin+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({username:'giahan.demo',password,action:'set-pin',pin,confirm:pin})});
  if(!result.ok)throw Error('Preview PIN setup failed');
  db.prepare('DELETE FROM sessions WHERE user=?').run(id);
  if(demoOnly){console.log('Lumi preview: '+origin);return}
  const folder=join(homedir(),'.lumi-preview');
  mkdirSync(folder,{recursive:true,mode:0o700});
  writeFileSync(join(folder,'lookup-local.txt'),[
   'Lumi • http://127.0.0.1:3107 • Chỉ dùng cho bản thử hiện tại',
   'Học sinh Nguyễn Minh An · Lớp 3/1',
   ...Object.entries(demo).map(([name,pwd])=>name+'    '+pwd),
   'Học sinh Trần Gia Hân · Lớp 4/2',
   'giahan.demo    '+password+'    PIN ban đầu '+pin
  ].join('\n'),{mode:0o600});
  console.log('Lumi preview: http://127.0.0.1:3107');
 });
}
