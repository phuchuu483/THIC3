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

test('Immutable images match their fingerprints and the browser loads one shared runtime',()=>{
  const css=read('public/style.css').toString(), entry=read('public/app.js').toString();
  const runtime=read('public/'+entry.match(/chunks\/app-[\w-]{8}\.js/)[0]).toString();
  const chunks=new Set((entry+runtime).match(/chunks\/[a-z-]+-[\w-]{8}\.js/g));
  const common=Array.from(chunks).find(name=>name.startsWith('chunks/common-'));
  assert.ok(common && read('public/index.html').toString().includes('rel="modulepreload" href="/'+common+'"'));
  assert.ok([...chunks].some(name=>name.startsWith('chunks/game-shop-')));
  let all=css+entry;
  for(const name of chunks){
    const code=read('public/'+name).toString();
    assert.doesNotMatch(code,/from["']\.\.\/app\.js/);
    all+=code;
  }
  const images=new Set(all.match(/\/assets\/opt-[a-z0-9-]+-[a-f0-9]{12}\.webp/g));
  assert.ok(images.size>0);
  for(const path of images){
    const bytes=read('public'+path);
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
    assert.ok(path.endsWith('-'+createHash('sha256').update(bytes).digest('hex').slice(0,12)+'.webp'),path);
  }
});

test('No unresolved Git conflicts in application or published entry files',()=>{
  const files=['api.mjs','student-rewards.mjs','functions/api/[[route]].js','frontend/app.tsx',
    'frontend/profile.tsx','public/index.html','public/app.js','public/style.css','public/version.json'];
  for(const file of files){
    const marker=/^(?:<{7} |>{7} |={7}\r?$)/m.exec(read(file).toString());
    assert.ok(!marker,'Unresolved Git conflict in '+file);
  }
});

test('Login and profile base styles apply outside phone breakpoints',async()=>{
  const {default:postcss}=await import('postcss');
  const css=postcss.parse(read('public/style.css'),{from:'public/style.css'});
  for(const selector of ['.sky-login','.pf-page.lp']){
    assert.ok(css.nodes.some(node=>node.type==='rule'&&node.selector===selector),
      'Expected a top-level style for '+selector);
  }
});
