import test from 'node:test';
import assert from 'node:assert/strict';
import {syntheticTrial} from './storage/run-verified.mjs';
import {inMemory} from './storage/verified-trial.mjs';
import {stagePilot,selectPilot,checkPilot} from './storage/pilot76.mjs';

test('D1 pilot excludes stale, admin, unpaired and local selections',()=>{
 const rows=syntheticTrial();
 rows[0].role='admin';
 rows[2].stale=true;
 rows[4].identity='collision';
 const {records}=selectPilot(rows);
 assert.equal(records.length,27);
 assert.doesNotMatch(JSON.stringify(records),/sample|username|owner|uid|demo/);
 assert.ok(records.every(r=>r.summary.coins===11&&r.attempts[0].correct===9));
});
test('Pilot rolls back changed review, rechecks copies and never overwrites',async t=>{
 const pg=await inMemory();
 t.after(()=>pg.close());
 const plan=selectPilot(syntheticTrial());
 let i=0;
 await assert.rejects(stagePilot(pg,async()=>({...plan,token:String(++i)})),/Review changed/);
 assert.equal((await stagePilot(pg,async()=>plan)).created,true);
 assert.equal((await stagePilot(pg,async()=>plan)).created,false);
 await assert.rejects(stagePilot(pg,async()=>({...plan,records:plan.records.slice(1)})),/differs/);
 await checkPilot(pg,plan.records);
});
