import {defineConfig} from 'vite';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';

// The Node server and Pages serve the same checked-in HTML and fixed filenames.
// Change both request URLs together whenever either part of the UI changes.
function versionInterface() {
  const file=name=>new URL('./public/'+name,import.meta.url);
  const hash=createHash('sha256');
  for(const name of ['app.js','style.css']) hash.update(readFileSync(file(name)));
  const version=hash.digest('hex').slice(0,12);
  const policy=JSON.parse(readFileSync(new URL('./release.json',import.meta.url),'utf8'));
  if(!['idle','manual','off'].includes(policy.mode)||typeof policy.prefetch!=='boolean'||typeof policy.note!=='string')
    throw new Error('Invalid release.json');
  writeFileSync(file('version.json'),JSON.stringify({...policy,version})+'\n');
  const html=readFileSync(file('index.html'),'utf8');
  const next=html.replace(/"(\/(?:app\.js|style\.css))(?:\?v=[a-f0-9]+)?"/g, '"$1?v='+version+'"');
  if(next!==html)writeFileSync(file('index.html'),next);
}

export default defineConfig({
 plugins:[{name:'version-hoc-vui-interface',apply:'build',writeBundle:versionInterface}],
 esbuild: {jsx: 'automatic'},
 publicDir: false,
 build: {
  outDir: 'public',
  emptyOutDir: false,
  rollupOptions: {input: 'frontend/app.tsx', output: {entryFileNames: 'app.js'}}
 },
 define: {'process.env.NODE_ENV': JSON.stringify('production')}
});
