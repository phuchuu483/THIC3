import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {DatabaseSync} from 'node:sqlite';
import {migrate} from './storage/postgres.mjs';
import {mirror} from './storage/mirror.mjs';
import {mediaStore,audit} from './storage/media.mjs';
import {localStore} from './storage/local.mjs';
import {mkdtemp,rm,writeFile,mkdir,readFile,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

test('Postgres staging verifies all values, rejects conflicting writes and rolls back failed verification',async t=>{
 const db=new DatabaseSync(':memory:'),pg=new PGlite();
 t.after(async()=>{db.close();await pg.close()});
 db.exec(`CREATE TABLE users(id INTEGER PRIMARY KEY,name TEXT COLLATE NOCASE UNIQUE);
 CREATE TABLE attempts(id INTEGER PRIMARY KEY,owner INTEGER REFERENCES users(id),duration INTEGER);
 CREATE TABLE ui_assets(id INTEGER PRIMARY KEY,url TEXT UNIQUE);
 INSERT INTO users VALUES(9007199254740993,'HọcSinh');
 INSERT INTO attempts VALUES(1,9007199254740993,2.5);`);
 db.prepare('INSERT INTO ui_assets VALUES(1,?)').run('abc'.repeat(30000));
 const result=await migrate(db,pg,'lumi_stage_test');
 assert.equal(result.rows,3);
 assert.equal(result.foreignKeys,1);
 await assert.rejects(pg.query("INSERT INTO lumi_stage_test.users VALUES(2,'họcsinh')"),{code:'23505'});
 await assert.rejects(pg.query('INSERT INTO lumi_stage_test.ui_assets SELECT 2,url FROM lumi_stage_test.ui_assets'),{code:'23505'});
 await assert.rejects(migrate(db,pg,'lumi_stage_test'));
 const bad={async query(sql,args){
  const r=await pg.query(sql,args);
  if(sql.startsWith('FETCH'))r.rows.pop();
  return r;
 }};
 await assert.rejects(migrate(db,bad,'lumi_stage_bad'),/Verification failed/);
 assert.equal((await pg.query("SELECT to_regnamespace('lumi_stage_bad') AS n")).rows[0].n,null);
 assert.equal(db.prepare('SELECT count(*) n FROM users').get().n,1);
});
test('Postgres preserves balances, identity watermark, scoring, indexes and cascading keys',async t=>{
 const db=new DatabaseSync(':memory:'),pg=new PGlite();
 t.after(async()=>{db.close();await pg.close()});
 db.exec(`CREATE TABLE users(id INTEGER PRIMARY KEY AUTOINCREMENT,amount INTEGER NOT NULL DEFAULT 0 CHECK(amount>=0),
 role TEXT DEFAULT 'user' CHECK(role IN ('admin','user')), config TEXT CHECK(json_valid(config)));
 CREATE TABLE attempts(id INTEGER PRIMARY KEY,user INTEGER REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
 correct INTEGER,questions TEXT,ended INTEGER,mode TEXT);
 CREATE INDEX recent ON attempts(user,id DESC) WHERE ended IS NOT NULL;
 CREATE INDEX custom ON attempts(lower(mode));
 CREATE VIEW attempt_points AS SELECT id,user,correct * CASE WHEN correct=json_array_length(questions) THEN 20 ELSE 10 END AS points FROM attempts WHERE ended IS NOT NULL AND mode IN ('testing','mock');
 INSERT INTO users(id,config) VALUES(3,'{}'),(100,'{}');
 DELETE FROM users WHERE id=100;
 INSERT INTO attempts VALUES(1,3,2,'[1,2]',1,'testing'),(2,3,1,'[1,2]',1,'mock'),(3,3,2,'[1,2]',1,'training');`);
 const result=await migrate(db,pg,'lumi_stage_rules');
 assert.equal(result.views,1);
 assert.equal(result.indexes,1);
 assert.deepEqual(result.manualIndexes,['custom']);
 assert.equal(result.checks,3);
 await pg.query('SET search_path TO lumi_stage_rules');
 const rows=async sql=>(await pg.query(sql)).rows;
 assert.deepEqual(await rows("INSERT INTO users(config) VALUES('{}') RETURNING id::int,amount::int,role"),[{id:101,amount:0,role:'user'}]);
 await assert.rejects(rows('UPDATE users SET amount=-1'),{code:'23514'});
 await assert.rejects(rows("UPDATE users SET role='other'"),{code:'23514'});
 await assert.rejects(rows("UPDATE users SET config='bad'"),{code:'22P02'});
 assert.deepEqual(await rows('SELECT points::int FROM attempt_points ORDER BY id'),[{points:40},{points:10}]);
 await rows('UPDATE users SET id=4 WHERE id=3');
 assert.equal((await rows('SELECT * FROM attempts WHERE "user"=4')).length,3);
 await rows('DELETE FROM users WHERE id=4');
 assert.equal((await rows('SELECT * FROM attempts')).length,0);
 assert.equal(db.prepare('SELECT count(*) AS n FROM attempts').get().n,3);
});

test('Drive fallback shares 60 lookups, verifies files, preserves local overrides and rejects damaged content',async t=>{
 const root=await mkdtemp(join(tmpdir(),'lumi-media-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const dir=join(root,'assets'),folder=join(root,'drive'),cache=join(root,'cache');
 await mkdir(dir);await mkdir(folder);
 const file=join(dir,'video.mp4'),url=pathToFileURL(file);
 await writeFile(file,'123456789');
 const {snapshot}=await mirror({dir,folder,apply:true});
 assert.equal((await audit(folder,dir)).snapshot,snapshot);
 const store=mediaStore({snapshot,folder,cache},localStore({threshold:1}));
 await rm(file);
 const rows=await Promise.all(Array.from({length:60},()=>store.get(url)));
 assert.ok(rows.every(r=>r.file.href===rows[0].file.href));
 assert.equal(await readFile(rows[0].file,'utf8'),'123456789');
 const objects=join(folder,'LumiMedia-v1','objects');
 await writeFile(join(objects,(await readdir(objects))[0]),'000000000');
 await assert.rejects(mediaStore({folder,snapshot,cache:join(root,'new')}).get(url),{code:'ENOENT'});
 await writeFile(file,'local');
 assert.equal((await store.get(url)).size,5);
});
