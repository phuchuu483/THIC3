import {DatabaseSync,backup} from 'node:sqlite';
import {createCipheriv,createDecipheriv,randomBytes,randomUUID} from 'node:crypto';
import {createReadStream,createWriteStream,constants} from 'node:fs';
import {appendFile,copyFile,lstat,mkdir,mkdtemp,open,readFile,readdir,rename,rm,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {createGzip,createGunzip} from 'node:zlib';

const magic=Buffer.from('LUMIDB01'),tagLength=16,headerLength=magic.length+12;
async function keyAt(home){
 const key=await readFile(join(home,'recovery.key'));
 if(key.length!==32)throw Error('Invalid recovery key');
 return key;
}
async function workspace(home,operation){
 const dir=await mkdtemp(join(home,'verify-'));
 try{return await operation(dir)}
 finally{await rm(dir,{recursive:true,force:true})}
}
async function unpack(file,dir,key){
 const handle=await open(file,'r');
 const header=Buffer.alloc(headerLength),tag=Buffer.alloc(tagLength);
 let size;
 try{
  size=(await handle.stat()).size;
  if(size<=headerLength+tagLength)throw Error('Incomplete snapshot');
  await handle.read(header,0,header.length,0);
  await handle.read(tag,0,tag.length,size-tagLength);
 }finally{await handle.close()}
 if(!header.subarray(0,magic.length).equals(magic))throw Error('Unknown snapshot');
 const decrypt=createDecipheriv('aes-256-gcm',key,header.subarray(magic.length),{authTagLength:tagLength});
 decrypt.setAAD(header);decrypt.setAuthTag(tag);
 const compressed=join(dir,'verified.gz'),dbFile=join(dir,'restored.sqlite');
 await pipeline(createReadStream(file,{start:headerLength,end:size-tagLength-1}),decrypt,
  createWriteStream(compressed,{flags:'wx',mode:0o600}));
 await pipeline(createReadStream(compressed),createGunzip(),createWriteStream(dbFile,{flags:'wx',mode:0o600}));
 const db=new DatabaseSync(dbFile,{readOnly:true});
 try{
  if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Invalid database');
  db.prepare('SELECT id FROM attempts LIMIT 0').all();
  db.prepare('SELECT id FROM users LIMIT 0').all();
 }finally{db.close()}
 return dbFile;
}
export async function restoreDatabase({home,file,target}){
 const key=await keyAt(home);
 await workspace(home,async dir=>{
  const checked=await unpack(file,dir,key);
  if(target)await copyFile(checked,target,constants.COPYFILE_EXCL);
 });
}
export async function backupDatabase({home,dbPath,folder,limit=1_000_000_000}){
 const key=await keyAt(home);
 if(!Number.isSafeInteger(limit)||limit<1)throw Error('Invalid database budget');
 if(!(await lstat(folder)).isDirectory())throw Error('Drive missing');
 const root=join(folder,'LumiDB-v1');
 await mkdir(root,{recursive:true});
 if(!(await lstat(root)).isDirectory())throw Error('Invalid target');
 return workspace(home,async dir=>{
  const raw=join(dir,'source.sqlite'),sealed=join(dir,'sealed');
  const db=new DatabaseSync(dbPath,{readOnly:true});
  try{await backup(db,raw,{rate:128})}finally{db.close()}
  const iv=randomBytes(12),header=Buffer.concat([magic,iv]);
  const cipher=createCipheriv('aes-256-gcm',key,iv);
  cipher.setAAD(header);
  const out=createWriteStream(sealed,{flags:'wx',mode:0o600});
  out.write(header);
  await pipeline(createReadStream(raw),createGzip({level:4}),cipher,out);
  await appendFile(sealed,cipher.getAuthTag());
  const bytes=(await lstat(sealed)).size;
  let used=bytes;
  for(const name of await readdir(root))used+=(await lstat(join(root,name))).size;
  if(used>limit)throw Error('Database backup budget exceeded');
  const name=new Date().toISOString().replaceAll(':','-')+'-'+randomUUID()+'.lumi';
  const file=join(root,name),part=file+'.part';
  try{
   await copyFile(sealed,part,constants.COPYFILE_EXCL);
   await unpack(part,dir,key);
   await rename(part,file);
  }finally{await unlink(part).catch(()=>{})}
  return {name,bytes,used,limit};
 });
}
