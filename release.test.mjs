import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const read=path=>readFileSync(new URL(path,import.meta.url));
const policy=JSON.parse(read('release.json'));
const manifest=JSON.parse(read('public/version.json'));

test('Release metadata matches the deployed policy and both assets',()=>{
  const version=createHash('sha256').update(read('public/app.js')).update(read('public/style.css')).digest('hex').slice(0,12);
  assert.deepEqual(manifest,{...policy,version});
  const html=read('public/index.html').toString();
  for(const asset of ['app.js','style.css'])assert.ok(html.includes('/'+asset+'?v='+version+'"'));
});

test('Release polling stays independent of the API and bypasses static caches',()=>{
  assert.match(read('public/_headers').toString(),/^\/version\.json\s+Cache-Control: no-store$/m);
  assert.ok(['idle','manual','off'].includes(manifest.mode));
  assert.equal(typeof manifest.prefetch,'boolean');
  assert.equal(typeof manifest.note,'string');
});
