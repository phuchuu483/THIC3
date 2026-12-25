import {createCipheriv,createDecipheriv,randomBytes,randomUUID,hkdfSync} from 'node:crypto';
import {createReadStream,createWriteStream,constants,existsSync} from 'node:fs';
import {appendFile,copyFile,lstat,mkdir,mkdtemp,open,readFile,readdir,rename,rm,unlink,writeFile} from 'node:fs/promises';
import {pipeline} from 'node:stream/promises';
import {join,resolve} from 'node:path';
import {execFile,spawn} from 'node:child_process';
import {promisify} from 'node:util';
import {createServer} from 'node:net';
import {rootCertificates} from 'node:tls';
import {credentials} from './pg-credential.mjs';

const magic=Buffer.from('LUMIPG01');
async function key(home){
 const master=await readFile(join(home,'recovery.key'));
 if(master.length!==32)throw Error('Missing recovery key');
 return hkdfSync('sha256',master,magic,'Lumi PostgreSQL archive',32);
}
export async function seal(home,source,file){
 const iv=randomBytes(12),header=Buffer.concat([magic,iv]);
 const cipher=createCipheriv('aes-256-gcm',await key(home),iv);
 cipher.setAAD(header);
 const out=createWriteStream(file,{flags:'wx',mode:0o600});
 out.write(header);
 await pipeline(createReadStream(source),cipher,out);
 await appendFile(file,cipher.getAuthTag());
}
export async function unseal(home,file,target){
 const handle=await open(file,'r'),header=Buffer.alloc(20),tag=Buffer.alloc(16);
 let size;
 try{
  size=(await handle.stat()).size;
  if(size<=36)throw Error('Incomplete archive');
  await handle.read(header,0,20,0);
  await handle.read(tag,0,16,size-16);
 }finally{await handle.close()}
 if(!header.subarray(0,8).equals(magic))throw Error('Invalid format');
 const cipher=createDecipheriv('aes-256-gcm',await key(home),header.subarray(8));
 cipher.setAAD(header);cipher.setAuthTag(tag);
 await pipeline(createReadStream(file,{start:20,end:size-17}),cipher,createWriteStream(target,{flags:'wx',mode:0o600}));
}
async function work(home,fn){
 const dir=await mkdtemp(join(home,'pg-work-'));
 try{return await fn(dir)}finally{
  if(existsSync(join(dir,'db','postmaster.pid')))throw Error('Temporary PostgreSQL shutdown not confirmed');
  await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:250});
 }
}
async function command(home,tool,args,config={}){
 const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^PG|TOKEN|PASSWORD|SECRET|DATABASE_URL|LUMI_/i.test(k)));
 if(tool==='pg_ctl'){
  // A running Windows postmaster can inherit execFile pipes and keep them open.
  return new Promise((ok,fail)=>{
   const p=spawn(join(home,'tools17','pgsql','bin','pg_ctl.exe'),args,{env,windowsHide:true,stdio:'ignore'});
   p.once('error',fail);
   p.once('exit',code=>code===0?ok():fail(Error('pg_ctl '+args.at(-1)+' failed')));
  });
 }
 try{
  const {stdout}=await promisify(execFile)(join(home,'tools17','pgsql','bin',tool+'.exe'),args,{
   env:{...env,PGCONNECT_TIMEOUT:'15',PGCLIENTENCODING:'UTF8',...config},
   windowsHide:true,timeout:600000,maxBuffer:4000000});
  return stdout.trim();
 }catch(e){
  const reason=['certificate verify failed','no pg_hba.conf','password authentication failed','could not translate host name','could not connect','permission denied','does not exist','Access is denied','could not open','timeout','administrator','invalid locale','could not load','could not create','could not start','could not change permissions','could not execute','could not find','encoding','not supported'].find(x=>e.stderr?.includes(x));
  throw Error(tool+' failed '+(reason||e.code||'unknown'));
 }
}
const sql=(home,env,query)=>command(home,'psql',['-X','-w','-At','-v','ON_ERROR_STOP=1','-c',query],env);
async function sandbox(home,dir,fn){
 const server=createServer();
 await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok));
 const port=String(server.address().port);
 await new Promise(ok=>server.close(ok));
 const data=join(dir,'db'),pw=join(dir,'pw');
 const cfg={PGUSER:'lumi_verify',PGPASSWORD:randomBytes(32).toString('hex'),PGHOST:'127.0.0.1',PGPORT:port,PGDATABASE:'postgres',PGSSLMODE:'disable'};
 await writeFile(pw,cfg.PGPASSWORD+'\n',{flag:'wx',mode:0o600});
 await command(home,'initdb',['-D',data,'-U',cfg.PGUSER,'--auth=scram-sha-256','--pwfile='+pw,'--locale=C','-E','UTF8']);
 await unlink(pw);
 await command(home,'pg_ctl',['-D',data,'-l',join(dir,'verify.log'),'-o','-h 127.0.0.1 -p '+port,'-w','start']);
 try{return await fn(cfg)}
 finally{await command(home,'pg_ctl',['-D',data,'-m','fast','-w','stop'])}
}
const dump=(home,cfg,path)=>command(home,'pg_dump',['--no-password','--format=custom','--no-owner','--no-acl','--file',path],cfg);
async function restore(home,cfg,path){
 await command(home,'createdb',['-w','lumi_restored'],cfg);
 const target={...cfg,PGDATABASE:'lumi_restored'};
 await command(home,'pg_restore',['-w','--exit-on-error','--single-transaction','--no-owner','--no-acl','--no-tablespaces','-d',target.PGDATABASE,path],target);
 const tables=Number(await sql(home,target,"SELECT count(*) FROM pg_tables WHERE schemaname NOT IN ('pg_catalog','information_schema')"));
 if(!Number.isSafeInteger(tables))throw Error('Invalid restore');
 return {tables,target};
}
export async function verifyPostgres({home,file,inspect}){
 return work(home,async dir=>{
  const path=join(dir,'restore.dump');
  await unseal(home,file,path);
  return sandbox(home,dir,async cfg=>{
   const {tables,target}=await restore(home,cfg,path);
   if(inspect)await inspect(target);
   return {tables};
  });
 });
}
export async function exercisePilot(home,run){
 return work(home,dir=>sandbox(home,dir,async cfg=>{
  const inspect=await run(cfg);
  const raw=join(dir,'pilot.dump'),archive=join(dir,'pilot.pgenc'),out=join(dir,'verify.dump');
  await dump(home,cfg,raw);
  await seal(home,raw,archive);
  await unseal(home,archive,out);
  const {target}=await restore(home,cfg,out);
  return inspect(target);
 }));
}
export async function exercise(home){
 return work(home,dir=>sandbox(home,dir,async cfg=>{
  await sql(home,cfg,`CREATE TABLE learners(id integer primary key, points integer default 0);
   CREATE TABLE scores(id integer primary key, owner integer references learners, score integer);
   CREATE FUNCTION reward() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN UPDATE learners SET points=points+NEW.score WHERE id=NEW.owner;RETURN NEW;END; $$;
   CREATE TRIGGER score AFTER INSERT ON scores FOR EACH ROW EXECUTE FUNCTION reward();
   INSERT INTO learners(id) SELECT generate_series(1,60);
   INSERT INTO scores SELECT id,id,id*10 FROM learners;`);
  const raw=join(dir,'sample.dump'),archive=join(dir,'sample.pgenc'),out=join(dir,'verify.dump');
  await dump(home,cfg,raw);await seal(home,raw,archive);await unseal(home,archive,out);
  const {target}=await restore(home,cfg,out);
  if(await sql(home,target,'SELECT count(*) FROM learners l JOIN scores s ON l.id=s.owner WHERE l.points=s.score AND s.score=l.id*10')!=='60')throw Error('Data mismatch');
  await sql(home,target,'INSERT INTO scores VALUES(61,1,5)');
  if(await sql(home,target,'SELECT points FROM learners WHERE id=1')!=='15')throw Error('Trigger failed');
  if(await sql(home,target,"SELECT count(*) FROM pg_constraint WHERE conrelid='scores'::regclass AND contype='f' AND convalidated")!=='1')throw Error('FK missing');
  return 60;
 }));
}
export async function backupPostgres({home,folder,limit=1000000000,inspect}){
 if(!Number.isSafeInteger(limit)||limit<1||!(await lstat(folder)).isDirectory())throw Error('Invalid backup settings');
 const cfg=await credentials(home);
 return work(home,async dir=>{
  const raw=join(dir,'neon.dump'),sealed=join(dir,'archive'),ca=join(dir,'roots.pem');
  await writeFile(ca,rootCertificates.join('\n'));
  await dump(home,{PGHOST:cfg.host,PGUSER:cfg.user,PGPASSWORD:cfg.password,PGDATABASE:cfg.database,
   PGSSLMODE:'verify-full',PGSSLROOTCERT:ca,PGOPTIONS:'-c default_transaction_read_only=on'},raw);
  await seal(home,raw,sealed);
  const bytes=(await lstat(sealed)).size;
  const root=join(folder,'LumiPG-v1');
  await mkdir(root,{recursive:true});
  if(!(await lstat(root)).isDirectory())throw Error('Invalid destination');
  let used=bytes;
  for(const name of await readdir(root))used+=(await lstat(join(root,name))).size;
  if(used>limit)throw Error('Postgres budget exceeded');
  const name=new Date().toISOString().replaceAll(':','-')+'-'+randomUUID()+'.pgenc';
  const file=join(root,name),part=file+'.part';
  await copyFile(sealed,part,constants.COPYFILE_EXCL);
  try{
   const {tables}=await verifyPostgres({home,file:part,inspect});
   await rename(part,file);
   return {name,bytes,tables,used,limit};
  }finally{await unlink(part).catch(()=>{})}
 });
}
if(import.meta.main){
 const home=join(process.env.LOCALAPPDATA,'LumiBackup');
 try{
  if(process.argv[2]==='exercise')console.log('Verified fake records, FK and trigger:',await exercise(home));
  else if(process.argv[2]==='verify')console.log('Recovered:',await verifyPostgres({home,file:resolve(process.argv[3])}));
  else throw Error('Expected exercise or verify');
 }catch(e){console.error(e.message);process.exitCode=1}
}
