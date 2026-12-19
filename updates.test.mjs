import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {runInNewContext} from 'node:vm';

const code=stripTypeScriptTypes(readFileSync('frontend/updates.ts','utf8'))
  .replaceAll('export ','').replace('import.meta.url','"https://example.org/"');
const version=createHash('sha256').update('jscss').digest('hex').slice(0,12);
function tab(){
  let now=1_000_000;
  const events={},timers=new Map();
  const state={reloads:0,allowed:true,home:true,playing:false,mixed:false,interrupt:false};
  const window={addEventListener:(k,f)=>events[k]=f,setInterval(){},
    setTimeout:(f,t)=>{timers.set(t,f);return t},clearTimeout:t=>timers.delete(t)};
  window.top=window;
  const document={...window,hasFocus:()=>true,body:{append:box=>state.box=box},
    querySelector:q=>q.startsWith('script')?{src:'https://example.org/app.js?v=111111111111'}:null,
    querySelectorAll:q=>q==='audio,video'?[{paused:!state.playing}]:[],
    createElement:()=>({setAttribute(){},append(...args){this.children=args}})};
  const location={href:'https://example.org/study',reload:()=>state.reloads++};
  async function fetch(url){
    if(url==='/version.json')return Response.json({mode:'idle',prefetch:false,note:'',version});
    if(url===location.href){
      if(state.interrupt){now++;events.keydown();}
      return new Response('/app.js?v='+version+'"/style.css?v='+version+'"');
    }
    return new Response(state.mixed?'bad':url.startsWith('/app')?'js':'css');
  }
  const start=runInNewContext(code+'\nstartUpdates',{window,document,navigator:{onLine:true},location,
    fetch,AbortSignal,URL,crypto:webcrypto,TextDecoder,Date:{now:()=>now},sessionStorage:{getItem(){},setItem(){}}});
  start(()=>state.allowed,()=>state.home,()=>{});
  state.advance=async ms=>{
    now+=ms;
    timers.get(ms===15000?15000:2000)();
    await new Promise(resolve=>setTimeout(resolve,25));
  };
  return state;
}
test('reload only after idle on home',async()=>{
  const s=tab();
  await s.advance(15000);
  s.home=false;
  await s.advance(61000);
  assert.equal(s.reloads,0);
  s.home=true;
  await s.advance(2000);
  assert.equal(s.reloads,1);
});
for(const change of [{allowed:false},{playing:true},{interrupt:true},{mixed:true}]){
  test('keep current page for '+JSON.stringify(change),async()=>{
    const s=tab();
    await s.advance(15000);
    Object.assign(s,change);
    await s.advance(61000);
    assert.equal(s.reloads,0);
  });
}
