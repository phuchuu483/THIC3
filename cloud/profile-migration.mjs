import {createHash} from 'node:crypto';
import {petSeed} from '../pixel-pets.mjs';
import {profileTables,profileSchema,rewardPeriodIndex} from '../profiles.mjs';

const statements=[...profileSchema,rewardPeriodIndex,petSeed];
for(const table of Object.keys(profileTables))for(const op of ['INSERT','UPDATE','DELETE']){
 statements.push('CREATE TRIGGER IF NOT EXISTS revision_'+table+'_'+op+' AFTER '+op+' ON '+table+
  ' BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END');
}
// A change to a seed, trigger or schema invalidates the durable marker.
const version=createHash('sha256').update(JSON.stringify(statements)).digest('hex');
const marker='lumi_profile_schema';
const ready=new WeakSet();

export async function ensureProfiles(remote){
 if(ready.has(remote))return;
 const exists=await remote.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?").bind(marker).first();
 if(!exists || !await remote.prepare('SELECT 1 FROM lumi_profile_schema WHERE id=1 AND version=?').bind(version).first()){
  // D1 batch is atomic. A failed migration cannot mark itself complete.
  await remote.batch([
   remote.prepare('CREATE TABLE IF NOT EXISTS lumi_profile_schema(id INTEGER PRIMARY KEY,version TEXT NOT NULL)'),
   ...statements.map(sql=>remote.prepare(sql)),
   remote.prepare('INSERT OR REPLACE INTO lumi_profile_schema(id,version) VALUES(1,?)').bind(version)
  ]);
 }
 ready.add(remote);
}
