import {createHash} from 'node:crypto';
// Preserve the Vietnamese font hint when merging a build from before it was added.
const fontHint=/^[ \t]*<link rel="preload" href="\/assets\/nunito-vietnamese\.woff2" as="font" type="font\/woff2" crossorigin>\r?\n/m;
export function cleanAssetConflict(html) {
  const normalize = block => block
    .replace(/^(\s*<link rel="stylesheet" (?:data-)?href="\/style\.css\?v=)[a-f0-9]+(">\s*)$/gm,'$1HASH$2')
    .replace(/^(\s*<link rel="modulepreload" href="\/chunks\/common-)[\w-]+(\.js">\s*)$/gm,'$1HASH$2')
    .replace(/^(\s*<script type="module" src="\/app\.js\?v=)[a-f0-9]+("><\/script>\s*)$/gm,'$1HASH$2');
  const result=html.replace(/^<<<<<<< [^\n]*\n([\s\S]*?)^=======\r?\n([\s\S]*?)^>>>>>>> [^\n]*(?:\n|$)/gm,
    (conflict,left,right)=>{
      if(normalize(left)===normalize(right))return left;
      if(fontHint.test(left)===fontHint.test(right))return conflict;
      const [withFont,withoutFont]=fontHint.test(left)?[left,right]:[right,left];
      return normalize(withFont.replace(fontHint,''))===normalize(withoutFont)?withFont:conflict;
    });
  if(/^(?:<{7}|={7}|>{7}|\|{7})/m.test(result)||result.match(/<script type="module"/g)?.length!==1)
    throw Error('Resolve merge conflicts and keep one app entry in public/index.html');
  return result;
}

const markers=/^(?:<{7}|={7}|>{7}|\|{7})/m;
function cleanMetadata(metadata){
  return metadata.replace(/^<<<<<<< [^\n]*\n([\s\S]*?)^=======\r?\n([\s\S]*?)^>>>>>>> [^\n]*(?:\n|$)/gm,
    (_,left,right)=>{
      const a=JSON.parse(left),b=JSON.parse(right);
      if(JSON.stringify({...a,version:null})!==JSON.stringify({...b,version:null}))
        throw Error('Resolve release policy conflict in public/version.json');
      return left;
    });
}

export function needsReleaseBuild(read){
  const html=read('index.html'), metadata=read('version.json');
  const clean=cleanAssetConflict(html);
  JSON.parse(cleanMetadata(metadata));
  return clean!==html||markers.test(metadata)||markers.test(read('app.js'));
}

// The local launcher can recover a merged build without modifying Git's index.
if(import.meta.main){
  const {readFileSync}=await import('node:fs');
  const read=name=>readFileSync(new URL('./public/'+name,import.meta.url),'utf8');
  if(needsReleaseBuild(read)){
    process.chdir(import.meta.dirname);
    const {build}=await import('vite');
    console.log('Lumi: rebuilding merged frontend assets...');
    await build({root:import.meta.dirname});
  }
}

// Resolve only generated version disagreements. Never serve conflict markers,
// guess a release policy or rewrite the working tree on server startup.
export function recoverRelease(read,rebuiltApp) {
  const html=read('index.html'), metadata=read('version.json');
  if(!rebuiltApp&&!markers.test(html)&&!markers.test(metadata))return null;
  const clean=cleanAssetConflict(html);
  const app=rebuiltApp??read('app.js'), css=read('style.css');
  if(markers.test(app)||markers.test(css))throw Error('Unresolved asset conflict. Run npm run build.');
  const version=createHash('sha256').update(app).update(css).digest('hex').slice(0,12);
  const common=app.match(/chunks\/common-[\w-]{8}\.js/)?.[0];
  if(!common)throw Error('Missing common chunk. Run npm run build.');
  const json=cleanMetadata(metadata);
  const entry=clean.replace(/"(\/(?:app\.js|style\.css))\?v=[a-f0-9]+"/g,'"$1?v='+version+'"')
    .replace(/href="\/chunks\/common-[\w-]+\.js"/g,'href="/'+common+'"');
  return {'/index.html':entry,'/version.json':JSON.stringify({...JSON.parse(json),version})+'\n'};
}

// A running local server may see a pull after prestart. Compile generated
// conflicts in memory, keeping the checkout and any user edits untouched.
export async function localRelease(read){
  const app=read('app.js');
  if(!markers.test(app))return recoverRelease(read);
  cleanAssetConflict(read('index.html'));
  JSON.parse(cleanMetadata(read('version.json')));
  if(markers.test(read('style.css')))throw Error('Resolve public/style.css before rebuilding.');
  const {build}=await import('vite');
  const {output}=await build({root:import.meta.dirname,logLevel:'error',build:{write:false}});
  const files=Object.fromEntries(output.map(chunk=>['/'+chunk.fileName,chunk.type==='chunk'?chunk.code:chunk.source]));
  if(!files['/app.js'])throw Error('Missing rebuilt entry');
  return {...files,...recoverRelease(read,files['/app.js'])};
}
