// This tab keeps its running application until a safe reload. Never cache API data.
const entry=typeof document==='undefined'?null:document.querySelector?.<HTMLScriptElement>('script[type="module"][src^="/app.js"]');
export const currentBuild = new URL(entry?.src||import.meta.url).searchParams.get('v');
type Release = {version:string; mode:'manual'|'idle'|'off'; prefetch:boolean; note:string};
const interval = 5 * 60_000;
const idleTime = 60_000;

async function readRelease(): Promise<Release> {
  const response = await fetch('/version.json',{cache:'no-store',signal:AbortSignal.timeout(10000)});
  if (!response.ok) throw Error('version');
  const r = await response.json();
  if (!/^[a-f0-9]{12}$/.test(r.version) || !['idle','manual','off'].includes(r.mode)
      || typeof r.prefetch !== 'boolean' || typeof r.note !== 'string') throw Error('manifest');
  return r;
}

async function prepare(r:Release) {
  const assets = await Promise.all(['app.js','style.css'].map(async name=>{
    const response = await fetch('/'+name+'?v='+r.version,{cache:'reload',signal:AbortSignal.timeout(20000)});
    if (!response.ok || response.redirected) throw Error('asset');
    return new Uint8Array(await response.arrayBuffer());
  }));
  const combined = new Uint8Array(assets[0].length+assets[1].length);
  combined.set(assets[0]);
  combined.set(assets[1],assets[0].length);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',combined));
  const version = Array.from(digest.slice(0,6),x=>x.toString(16).padStart(2,'0')).join('');
  if (version!==r.version) throw Error('mixed assets');
  // The shared module is needed by every screen. Verify the next copy before reloading.
  const common=new TextDecoder().decode(assets[0]).match(/chunks\/common-[A-Za-z0-9_-]{8}\.js/);
  if(common){
    const module=await fetch('/'+common[0],{signal:AbortSignal.timeout(20000)});
    if(!module.ok || !module.headers.get('content-type')?.includes('javascript'))throw Error('missing module');
    await module.arrayBuffer();
  }
}

export function startUpdates(allowed:()=>boolean, idleAllowed:()=>boolean, notify:(s:string)=>void) {
  if (!currentBuild || window.top!==window) return;
  const box=document.createElement('aside');
  box.className='lumi-update';
  box.hidden=true;
  box.setAttribute('aria-label','Bản cập nhật Lumi');
  const title=document.createElement('strong');
  title.textContent='Lumi có phiên bản mới';
  const detail=document.createElement('p');
  detail.setAttribute('role','status');
  const later=document.createElement('button'), apply=document.createElement('button');
  later.textContent='Để sau';
  apply.textContent='Cập nhật ngay';
  box.append(title,detail,later,apply);
  document.body.append(box);

  let pending:Release|undefined, ready='', checking=false, loading=false;
  let lastInput=Date.now(), lastCheck=0, deferUntil=0, shownAt=0;
  let refreshTimer:number|undefined;
  const active=()=>{lastInput=Date.now();};
  window.addEventListener('focus',active);
  for(const event of ['pointerdown','pointermove','keydown','input','wheel','touchstart','focusin','scroll'])
    window.addEventListener(event,active,{capture:true,passive:true});
  const edited=new WeakSet<Element>();
  document.addEventListener('input',event=>{
    if(event.target instanceof Element)edited.add(event.target);
  },true);
  function blocked(agent=false,requested=false){
    if(document.hidden)return 'hidden';
    if(!navigator.onLine)return 'network';
    if(document.fullscreenElement)return 'fullscreen';
    if(!allowed())return 'busy';
    if(Array.from(document.querySelectorAll<HTMLMediaElement>('audio,video')).some(el=>!el.paused && !el.ended))return 'media';
    // A cleared login form may retain both focus and input events indefinitely.
    // Never discard a partially entered account, PIN, recovery form or other draft.
    const login=agent&&document.querySelector('form[data-form="login"]');
    if(login&&(document.querySelector('.lookup-card')||
      Array.from(login.querySelectorAll<HTMLInputElement>('input')).some(el=>el.type==='checkbox'?el.checked:!!el.value)))return 'form';
    const cleared=login&&(requested||Date.now()-lastInput>=60000);
    const emptyLoginField=(el:Element|null)=>!!(cleared&&el&&login&&login.contains(el)&&el.matches('input'));
    const dirty=Array.from(document.querySelectorAll('input,textarea,select,[contenteditable]')).some(el=>edited.has(el)&&!emptyLoginField(el));
    if(document.querySelector('dialog[open], [aria-modal="true"], iframe:focus'))return 'dialog';
    if(dirty)return 'form';
    if(!emptyLoginField(document.activeElement)&&document.activeElement?.matches('textarea, input, select, [contenteditable="true"]'))return 'focus';
    return '';
  }
  const safe=()=>!blocked();
  function restartState(requested=false){
    if(loading)return 'loading';
    if(document.querySelector('.lp-lesson-screen, [data-exam], [data-study-page="attempt"]'))return 'lesson';
    return blocked(true,requested)||(Date.now()-lastInput<(requested?3000:10000)?'activity':'ready');
  }
  // Native Agent checks this again immediately before handing off to a signed update.
  Object.assign(window,{lumiRestartSafe:()=>restartState()==='ready',lumiRestartState:restartState});
  function refresh(){
    window.clearTimeout(refreshTimer);
    if(!pending || document.hidden || !navigator.onLine){box.hidden=true;return;}
    const delay=deferUntil-Date.now();
    refreshTimer=window.setTimeout(refresh,delay>0?delay:2000);
    if(delay>0 || !safe()){box.hidden=true;return;}
    if(box.hidden)shownAt=Date.now();
    box.hidden=false;
    const message=(pending.note || 'Cập nhật để sử dụng các cải tiến mới nhất.')+
      (pending.mode==='idle' && idleAllowed()?' Lumi sẽ tự cập nhật sau 60 giây không thao tác.':'');
    if(detail.textContent!==message)detail.textContent=message;
    if(!loading && !checking && pending.mode==='idle' && idleAllowed() && document.hasFocus()
      && Date.now()-Math.max(lastInput,shownAt)>idleTime)void activate(true);
  }
  async function activate(auto:boolean){
    if(!pending || loading || checking || !safe())return;
    const target=pending, input=lastInput;
    loading=apply.disabled=later.disabled=true;
    try{
      if(ready!==target.version){await prepare(target);ready=target.version;}
      const [latest,html]=await Promise.all([readRelease(),fetch(location.href,{cache:'no-store',signal:AbortSignal.timeout(10000)})]);
      if(latest.version!==target.version || latest.mode==='off' || latest.mode!==target.mode){
        pending=undefined;
        lastCheck=0;
        return;
      }
      if(!html.ok || html.redirected)throw Error('navigation');
      const source=await html.text();
      if(!['app.js','style.css'].every(name=>source.includes('/'+name+'?v='+target.version+'"')))throw Error('mixed HTML');
      if(!safe() || (auto && (lastInput!==input || !idleAllowed() || !document.hasFocus())))return;
      const key='lumi:reload:'+latest.version;
      if(auto && Date.now()-Number(sessionStorage.getItem(key))<interval){deferUntil=Date.now()+interval;return;}
      sessionStorage.setItem(key,String(Date.now()));
      location.reload();
    }catch{
      notify('Chưa thể cập nhật. Lumi vẫn giữ phiên bản hiện tại.');
      active();
    }finally{
      loading=apply.disabled=later.disabled=false;
      active();
    }
  }
  async function check(manual=false){
    if(checking || loading || document.hidden || !navigator.onLine){
      if(manual)notify(navigator.onLine?'Đang kiểm tra phiên bản…':'Kiểm tra kết nối Internet.');
      return;
    }
    checking=true;
    lastCheck=Date.now();
    try{
      const release=await readRelease();
      if(release.mode==='off'||release.version===currentBuild){
        pending=undefined;
        if(manual)notify(release.mode==='off'?'Đang tạm dừng cập nhật.':'Lumi đang dùng phiên bản mới nhất.');
      }else{
        if(pending?.version!==release.version || manual){deferUntil=0;shownAt=Date.now();}
        pending=release;
        if(manual&&!safe())notify('Có bản mới. Hãy lưu nội dung và đóng trình soạn thảo trước khi cập nhật.');
        const connection=(navigator as Navigator & {connection?:{saveData:boolean}}).connection;
        if(release.prefetch && ready!==release.version && !connection?.saveData && safe()
          && document.hasFocus() && (manual || Date.now()-lastInput>=10000)){
          await prepare(release);
          ready=release.version;
        }
      }
    }catch{
      pending=undefined;
      if(manual)notify('Không kiểm tra được bản cập nhật. Vui lòng thử lại.');
    }finally{checking=false;refresh();}
  }
  later.onclick=()=>{deferUntil=Date.now()+30*60_000;refresh();};
  apply.onclick=()=>void activate(false);
  window.addEventListener('lumi-check',()=>void check(true));
  window.addEventListener('online',()=>void check());
  window.addEventListener('offline',refresh);
  document.addEventListener('visibilitychange',()=>{
    active();
    if(!document.hidden && Date.now()-lastCheck>60_000)void check();
    refresh();
  });
  // Keep initial rendering free of release downloads and wake only when needed.
  window.setTimeout(()=>{if(!lastCheck)void check();},15000);
  window.setInterval(()=>void check(),interval);
}
