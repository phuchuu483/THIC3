import postcss from 'postcss';
import {transformSync} from 'esbuild';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

export function interfaceStyles(){
 const all=postcss.parse(readFileSync(new URL('./public/style.css',import.meta.url),'utf8'),{from:'public/style.css'});
 const login=all.clone();
 // Keep the original cascade, including media queries, fonts and keyframes.
 login.walkRules(rule=>{
  const selectors=rule.selector;
  if(selectors.trim()===".study-theme::before"){rule.remove();return}
  if(/\.(sky-|guest-|support-|recovery-|student-brand|dialog-|icon|button|loading|lumi-spinner|lumi-update|form-error|login-|lp-lesson-screen)|#(notice|dialog|app)\b/.test(selectors))return;
  if(rule.selectors.every(s=>/\.[a-zA-Z_]/.test(s.replace(/\.study-theme\b/g,''))))rule.remove();
 });
 login.walkAtRules(rule=>{if(rule.nodes?.length===0)rule.remove()});
 const files={};
 function asset(name,root){
  const source=transformSync(root.toString(),{loader:'css',minify:true,legalComments:'none',target:'es2020'}).code;
  const hash=createHash('sha256').update(source).digest('hex').slice(0,12);
  const fileName='chunks/'+name+'-'+hash+'.css';
  files[fileName]=source;
  return '/'+fileName;
 }

 // Keep mixed selectors intact. Drop only rules scoped entirely to another view.
 function view(name,excluded){
  const root=all.clone();
  root.walkRules(rule=>{
   if(rule.selectors.every(s=>excluded.test(s.trim())))rule.remove();
  });
  root.walkAtRules(rule=>{if(rule.nodes?.length===0)rule.remove()});
  return asset(name,root);
 }
 const store=/^\.(?:reward-store|shop-tabs|hv-goods)\b/;
 const shop=all.clone();
 shop.walkRules(rule=>{if(!rule.selectors.every(s=>store.test(s.trim())))rule.remove()});
 shop.walkAtRules(rule=>{if(!rule.nodes?.length)rule.remove()});
 const paths={
  shop:asset('shop',shop),
  login:asset('login',login), full:asset('interface',all),
  study:view('study',/^\.(?:admin-theme\b|admin-(?:layout|panel|sidebar|card|users|table|toolbar|tabs|page)\b|reward-store\b|shop-tabs\b|hv-goods\b)/),
  admin:view('admin',/^\.(?:study-theme\b|sky-login\b)/)
 };
 return {
  name:'lumi-interface-styles',
  config(){return {define:{__LUMI_STYLES__:JSON.stringify(paths)}}},
  generateBundle(){for(const [fileName,source] of Object.entries(files))this.emitFile({type:'asset',fileName,source})}
 };
}
