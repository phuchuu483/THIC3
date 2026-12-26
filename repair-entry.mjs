// Only generated asset hashes can be discarded. Leave all authored HTML intact.
export function cleanAssetConflict(html) {
  const normalize = block => block
    .replace(/^(\s*<link rel="stylesheet" href="\/style\.css\?v=)[a-f0-9]+(">\s*)$/gm,'$1HASH$2')
    .replace(/^(\s*<link rel="modulepreload" href="\/chunks\/common-)[\w-]+(\.js">\s*)$/gm,'$1HASH$2')
    .replace(/^(\s*<script type="module" src="\/app\.js\?v=)[a-f0-9]+("><\/script>\s*)$/gm,'$1HASH$2');
  const result=html.replace(/^<<<<<<< [^\n]*\n([\s\S]*?)^=======\r?\n([\s\S]*?)^>>>>>>> [^\n]*(?:\n|$)/gm,
    (conflict,left,right)=>normalize(left)===normalize(right)?left:conflict);
  if(/^(?:<{7}|={7}|>{7}|\|{7})/m.test(result)||result.match(/<script type="module"/g)?.length!==1)
    throw Error('Resolve merge conflicts and keep one app entry in public/index.html');
  return result;
}

// The local launcher can recover a merged build without modifying Git's index.
if(import.meta.main){
  const {readFileSync}=await import('node:fs');
  const read=name=>readFileSync(new URL('./public/'+name,import.meta.url),'utf8');
  const html=read('index.html');
  if(cleanAssetConflict(html)!==html){
    process.chdir(import.meta.dirname);
    const {build}=await import('vite');
    console.log('Lumi: rebuilding merged frontend assets...');
    await build({root:import.meta.dirname});
  }
}
