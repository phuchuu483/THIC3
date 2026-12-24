import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes} from 'node:crypto';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtemp,rm,mkdir,readFile,writeFile,readdir} from 'node:fs/promises';
import {backupDatabase,restoreDatabase} from './storage/database.mjs';

test('SQLite WAL snapshot, recovery, overwrite protection, quota and tamper handling',async t=>{
 const home=await mkdtemp(join(tmpdir(),'lumi-db-test-'));
 const folder=join(home,'drive'),dbPath=join(home,'study.sqlite'),target=join(home,'restored.sqlite');
 const key=randomBytes(32),keyFile=join(home,'recovery.key');
 const db=new DatabaseSync(dbPath);
 t.after(async()=>{db.close();await rm(home,{force:true,recursive:true})});
 await mkdir(folder);
 db.exec("PRAGMA journal_mode=WAL;CREATE TABLE users(id INTEGER);CREATE TABLE attempts(id INTEGER, note TEXT);INSERT INTO attempts VALUES(1,'dummy student')");
 const opts={home,folder,dbPath};
 await assert.rejects(backupDatabase(opts),{code:'ENOENT'});
 await writeFile(keyFile,key);
 await assert.rejects(backupDatabase({...opts,limit:1}),/budget/);
 const {name}=await backupDatabase(opts);
 const file=join(folder,'LumiDB-v1',name),data=await readFile(file);
 assert.deepEqual(await readdir(join(folder,'LumiDB-v1')),[name]);
 assert.ok(!data.includes('dummy student'));
 db.exec("INSERT INTO attempts VALUES(2,'later')");
 await restoreDatabase({home,file,target});
 const copy=new DatabaseSync(target,{readOnly:true});
 try{assert.equal(copy.prepare('SELECT count(*) n FROM attempts').get().n,1)}finally{copy.close()}
 await assert.rejects(restoreDatabase({home,file,target:dbPath}));
 assert.equal(db.prepare('SELECT count(*) n FROM attempts').get().n,2);
 await writeFile(keyFile,randomBytes(32));
 await assert.rejects(restoreDatabase({home,file}));
 await writeFile(keyFile,key);
 data[30]^=1;
 await writeFile(file,data);
 await assert.rejects(restoreDatabase({home,file}));
 assert.ok(!(await readdir(home)).some(x=>x.startsWith('verify-')));
});
