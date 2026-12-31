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
  state.loginCheck=()=>{
    const input={value:'',matches:()=>true};
    const login={contains:el=>el===input,querySelectorAll:()=>[input]};
    document.querySelector=q=>q==='form[data-form="login"]'?login:null;
    document.querySelectorAll=q=>q==='audio,video'?[]:[input];
    document.activeElement=input;
    return {input,ready:ms=>{now+=ms;return window.lumiRestartSafe()},reason:()=>window.lumiRestartState(true)};
  };
  state.advance=async ms=>{
    now+=ms;
    timers.get(ms===15000?15000:2000)();
    await new Promise(resolve=>setTimeout(resolve,25));
  };
  return state;
}
test('Teacher request shortens idle wait but preserves forms and blocked pages',()=>{
 const s=tab();
 const {input,ready,reason}=s.loginCheck();
 assert.equal(reason(),'activity');
 assert.equal(ready(3100),false);
 assert.equal(reason(),'ready');
 input.value='draft';
 assert.equal(reason(),'form');
 s.allowed=false;
 assert.equal(reason(),'busy');
});
test('Agent may restart on an empty focused login after a minute, never during data entry',()=>{
 const {input,ready}=tab().loginCheck();
 assert.equal(ready(59000),false);
 assert.equal(ready(1000),true);
 input.value='demo';
 assert.equal(ready(60000),false);
});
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
