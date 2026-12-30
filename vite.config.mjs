import {cleanAssetConflict} from './repair-entry.mjs';
import postcss from 'postcss';
import {defineConfig} from 'vite';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';

// The Node server and Pages serve the same checked-in HTML and fixed filenames.
// Change both request URLs together whenever either part of the UI changes.
function versionInterface(_,bundle) {
  const file=name=>new URL('./public/'+name,import.meta.url);
  postcss.parse(readFileSync(file('style.css'),'utf8'),{from:'public/style.css'});
  const hash=createHash('sha256');
  for(const name of ['app.js','style.css']) hash.update(readFileSync(file(name)));
  const version=hash.digest('hex').slice(0,12);
  const policy=JSON.parse(readFileSync(new URL('./release.json',import.meta.url),'utf8'));
  if(!['idle','manual','off'].includes(policy.mode)||typeof policy.prefetch!=='boolean'||typeof policy.note!=='string')
    throw new Error('Invalid release.json');
  writeFileSync(file('version.json'),JSON.stringify({...policy,version})+'\n');
  const original=readFileSync(file('index.html'),'utf8');
  const html=cleanAssetConflict(original);
  const common=Object.keys(bundle).find(name=>name.startsWith('chunks/common-'));
  if(!common)throw Error('Missing shared module');
  for(const chunk of Object.values(bundle)){
    if(chunk.type==='chunk' && chunk.imports.includes('app.js'))throw Error('A lazy module imports the app entry');
  }
  const next=html.replace(/<link rel="modulepreload" href="\/chunks\/common-[^"]+">\s*/g,'')
    .replace('<script type="module"', '<link rel="modulepreload" href="/'+common+'">\n <script type="module"')
    .replace(/"(\/(?:app\.js|style\.css))(?:\?v=[a-f0-9]+)?"/g, '"$1?v='+version+'"');
  if(next!==original)writeFileSync(file('index.html'),next);
}

export default defineConfig({
 plugins:[{name:'version-hoc-vui-interface',apply:'build',writeBundle:versionInterface}],
 esbuild: {jsx: 'automatic'},
 publicDir: false,
 build: {
  outDir: 'public',
  emptyOutDir: false,
  rollupOptions: {input: 'frontend/app.tsx', output: {entryFileNames: 'app.js',chunkFileNames:'chunks/[name]-[hash].js',
    manualChunks(id){
      if(id.includes('/node_modules/') || /frontend\/(shared|character-preview|character-catalog|reward-conditions|pet-skills|pet-roster|rewards|student|admin-model|admin-header-tools|admin-icons|admin-drafts|question-bank|major-directory|studio-model|reload-position|product-price|updates)\.tsx?$/.test(id))return 'common';
    }}}
 },
 define: {'process.env.NODE_ENV': JSON.stringify('production')}
});
