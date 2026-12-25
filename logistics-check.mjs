// Run after npm run build. CHROME_PATH may point to another Chromium installation.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
process.env.STUDY_DB = ':memory:';
process.env.HOST = '127.0.0.1';
// Only the in-memory loopback server sees these per-run credentials.
const adminPassword=crypto.randomUUID(), studentPassword=crypto.randomUUID();
process.env.STUDY_ADMIN_PASSWORD=adminPassword;
const { handleRequest } = await import('./server.mjs');
const server = createServer(handleRequest);
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
const profile = await mkdtemp(join(tmpdir(), 'subject-ui-browser-'));
const chrome = spawn(
  process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  [
    '--headless',
    '--disable-gpu',
    '--no-first-run',
    '--remote-debugging-port=0',
    '--user-data-dir=' + profile,
    'about:blank',
  ],
  { windowsHide: true }
);
let ws;
try {
  let log = '';
  const endpoint = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Chrome chưa sẵn sàng')), 15000);
    chrome.on('error', reject);
    chrome.stderr.on('data', (c) => {
      log += c;
      const m = /DevTools listening on ws:\/\/(127\.0\.0\.1:\d+)/.exec(log);
      if (m) {
        clearTimeout(timer);
        resolve('http://' + m[1]);
      }
    });
  });
  const tab = (await (await fetch(endpoint + '/json/list')).json()).find((t) => t.type === 'page');
  ws = new WebSocket(tab.webSocketDebuggerUrl);
  await once(ws, 'open');
  let seq = 0;
  const pending = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) {
      const pair = pending.get(m.id);
      pending.delete(m.id);
      if (pair) {
        if (m.error) pair[1](Error(m.error.message));
        else pair[0](m.result);
      }
    }
  };
  const cmd = (method, params = {}) =>
    new Promise((resolve, reject) => {
      pending.set(++seq, [resolve, reject]);
      ws.send(JSON.stringify({ id: seq, method, params }));
    });
  const js = async (expression) => {
    const r = await cmd('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture:true });
    if (r.exceptionDetails)
      throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const ready = async (check) => {
    for (let i = 0; i < 100; i++) {
      try { if (await js(check)) return; }
      catch (error) { if (!/target navigated|context was destroyed|Cannot find context/.test(error.message)) throw error; }
      await delay(60);
    }
    throw Error('Không đạt: ' + check);
  };
  await cmd('Page.navigate',{url:origin+'/'});
  await ready("!!document.querySelector('input[name=username]')");
  const login = await fetch(origin + '/api/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: adminPassword }),
  });
  const cookie = login.headers.get('set-cookie').split(';')[0].split('=');
  await cmd('Network.setCookie', { name: cookie[0], value: cookie[1], url: origin });
  const adminData = await (
    await fetch(origin + '/api/admin/data', { headers: { cookie: cookie.join('=') } })
  ).json();
  const create=async(path,data,method='POST')=>{
    const r=await fetch(origin+'/api/admin/'+path,{method,headers:{cookie:cookie.join('='),'content-type':'application/json'},body:JSON.stringify(data)});
    const result=await r.json();
    assert.ok(r.ok,result.error);
    return result;
  };
  const major=adminData.majors.find(m=>m.name==='Tin học quốc tế')??await create('majors',{name:'Tin học quốc tế'});
  const spark=await create('courses',{name:'IC3 Spark Level 3',major:major.id,size:42});
  const emptySpark=await create('courses',{name:'IC3 Spark Level 1',major:major.id,size:42});
  const halloween=process.env.IC3_HALLOWEEN==='1';
  await create('ui/themes',{action:'apply',major:major.id,course:null,scene:halloween?7:0,mascot:halloween?0:8,color:'#304cd4',auto:false,start:'',end:'',all:false,revision:0});
  const bank=JSON.parse(await readFile(new URL('./data/ic3-spark-level-3.json',import.meta.url),'utf8')).flat();
  const questions=bank.map(q=>({body:q.body,explanation:q.explanation,answerSpec:{
    kind:q.kind==='multi'||!q.kind?'choice':q.kind,labels:q.labels,rows:q.rows??[],solution:q.solution,
    distinct:q.kind==='select'&&q.labels.length===q.rows.length&&new Set(q.solution).size===q.rows.length
  }}));
  for(let i=0;i<questions.length;i+=10)await create('questions/bulk',{course:spark.id,questions:questions.slice(i,i+10)});
  const learner=await create('users',{
    first:'Minh An',last:'Nguyễn',username:'user',role:'user',active:true,
    password:studentPassword,confirm:studentPassword,grants:[adminData.courses[0].id,spark.id,emptySpark.id]
  });
  const studentLogin = await fetch(origin+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'user',password:studentPassword})});
  const studentCookie = studentLogin.headers.get('set-cookie').split(';')[0];
  const postAttempt=async(path,body)=>(await fetch(origin+'/api/'+path,{method:'POST',headers:{cookie:studentCookie,'content-type':'application/json'},body:JSON.stringify(body)})).json();
  const submission=await postAttempt('attempts',{mode:'testing',lesson:1,course:adminData.courses[0].id});
  assert.ok(submission.id);
  await cmd('Network.setCookie',{name:cookie[0],value:studentCookie.split('=')[1],url:origin});
  await cmd('Page.enable');
  const fixture=()=>{
    const fetchReal=window.fetch;
    window.fetch=async(...args)=>{
      const response=await fetchReal(...args);
      const url=response.url;
      if(!url.includes('/api/session?')&&!url.includes('/api/student-rewards')&&!url.endsWith('/api/courses/1'))return response;
      const d=await response.json();
      if(d.home||d.lessons){
        if(d.user){d.user.first='Hữu';d.user.last='Đặng Phúc';}
        const home=d.home??d;
        home.ui={flags:{},widgets:[],...home.ui,theme:{scene:1,mascot:1,color:'#7736ac',auto:false}};
        (d.home??d).lessons=Array.from({length:10},(_,i)=>({number:i+1,count:20,completed:i<2,tested:i<2,best:i<2?100:0,pending:i===2?['training']:[]}));
      }else if(d.badges){
        d.balance=9999724;d.streak.current=7;d.points=9998000;
        d.missions.minutes=36;
        d.missions.items.find(m=>m.id==='minutes').current=30;
        d.ongoing=[{lesson:3,mode:'training',total:20,answered:12}];
        d.recent=[2,1].map(lesson=>({mode:'testing',lesson,created:Date.now(),amount:5+lesson*2}));
        d.board=['Minh Anh','Gia Bảo','Ngọc Hà','Hồng Hà','Phúc Hữu'].map((name,i)=>({id:i===4?2:10+i,name,coins:[3920,3450,3210,2980,2480][i]}));
        d.badges.items.forEach(b=>b.earned=true);
      }
      return new Response(JSON.stringify(d),{headers:{'content-type':'application/json'}});
    }
  };
  const init=await cmd('Page.addScriptToEvaluateOnNewDocument',{source:'('+fixture.toString()+')()'});
  const resize=async(width,height)=>cmd('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500});
  const capture=async name=>{
    await delay(200);
    const sizes=await js(`(()=>{
      const view=document.querySelector('.layout>.content');
      const box=s=>document.querySelector(s)?.getBoundingClientRect();
      const a=box('.exam-grid>:first-child'),b=box('.exam-grid>:nth-child(2):not(dialog)');
      return [innerWidth,document.documentElement.scrollWidth,document.documentElement.scrollHeight-innerHeight,
        view.scrollWidth-view.clientWidth,Math.round(box('.wh-bottom')?.bottom||0),a&&Math.round(a.width),
        Boolean(a&&b&&a.right>b.left+1&&a.bottom>b.top+1)]
    })()`);
    console.log(name,sizes[0]+'px');
    assert.ok(sizes[1]<=sizes[0]&&sizes[3]<=1,name+' tràn ngang '+JSON.stringify(sizes));
    if(process.env.LOGISTICS_SHOTS)await writeFile(join(process.env.LOGISTICS_SHOTS,name+'.png'),Buffer.from((await cmd('Page.captureScreenshot')).data,'base64'));
    assert.ok(!sizes[6],name+' có phần tử chồng lên nhau');
    if(sizes[5])assert.ok(sizes[5]>200,name+' cột quá hẹp');
  };
  const click=async selector=>js("document.querySelector("+JSON.stringify(selector)+").click()");
  const page=async name=>ready("!!document.querySelector('[data-study-page="+name+"]')");
  const checkLessonArt=async()=>{
    const result=await js(`(()=>{
      const cards=[...document.querySelectorAll('.road-card')];
      const start=cards[0].lastElementChild.getBoundingClientRect().left;
      return cards.every(card=>{
        if(card.closest('[data-halloween]')){
          const art=getComputedStyle(card,'::before'),label=card.lastElementChild.getBoundingClientRect();
          const file=card.dataset.lessonArt==='5'?'lumi-spells.webp':'boo-icons.webp';
          return art.backgroundImage.includes(file)&&parseFloat(art.width)>0&&art.width===art.height&&
            label.left-card.getBoundingClientRect().left>=parseFloat(art.width)&&Math.abs(label.left-start)<1;
        }
        const svg=card.querySelector('.computer-art'),view=svg.viewBox.baseVal;
        const img=svg.getBoundingClientRect(),row=card.getBoundingClientRect();
        const label=card.lastElementChild.getBoundingClientRect();
        return img.height>0 && Math.abs(img.width-img.height*view.width/view.height)<1 &&
          Math.abs(img.top+img.height/2-row.top-row.height/2)<1 &&
          img.right<label.left && Math.abs(label.left-start)<1;
      });
    })()`);
    assert.ok(result,'Sai tỉ lệ hoặc lệch hình minh họa bài học');
  };
  const checkSettings=async(name,admin=false)=>{
    const hidden=await js("document.querySelector('.wh-sidebar').hidden");
    if(hidden)await click('[data-action=sidebar]');
    await ready("document.querySelector('.wh-settings>button')?.offsetWidth>0");
    await click('.wh-settings>button');
    await ready("!!document.querySelector('.settings-dialog[open] .calendar')");
    await capture(name);
    assert.equal(await js(`!!document.querySelector('.settings-dialog a[href="/admin"]')`),admin);
    assert.ok(await js(`[...document.querySelectorAll('.settings-dialog[open],.settings-dialog .calendar-grid,.settings-account button,.settings-dialog .day')].every(e=>e.scrollWidth<=e.clientWidth+1&&e.clientWidth>=30)`),name+' controls');
    const month="document.querySelector('.settings-dialog[open] .calendar-head b')?.textContent";
    const initial=JSON.stringify(await js(month));
    await click('.settings-dialog [data-delta="1"]');
    await ready(month+' && '+month+'!== '+initial);
    await click('.settings-dialog [data-delta="-1"]');
    await ready(month+'=== '+initial);
    await click('.settings-dialog .day');
    await ready("!!document.querySelector('#dialog[open] [data-form=day-note]')");
    await js("document.querySelector('#dialog').close()");
    await click('.settings-dialog[open] header button');
    await ready("!document.querySelector('.settings-dialog[open]')");
    if(hidden)await click('[data-action=sidebar]');
  };
  async function checkPortChat(){
    const course=adminData.courses[0].id;
    await resize(1366,768);
    await cmd('Page.navigate',{url:origin+'/study'});
    await ready("!!document.querySelector('[data-study-track=logistics] .chat-control button')?.offsetWidth");
    assert.ok(await js("!document.querySelector('.wh-sidebar [data-action=chat]')"));
    await click('.course-theme');
    await ready("!!document.querySelector('.port-scene')");
    for(const lesson of [2,1]){
      await postAttempt('attempts',{mode:'training',course,lesson});
      const [note]=await postAttempt('training-notes/'+course+'/'+lesson,{body:lesson===1?'Câu 3: Kho trung chuyển có vai trò gì?':'Câu 5: Quy trình nhập hàng'});
      if(lesson===1)await create('training-notes/'+note.id,{reply:'Kho trung chuyển giúp gom và phân phối hàng đến các điểm nhận.'});
    }
    await create('chats/'+learner.id,{body:'Chào em! Em cần hỗ trợ phần nào về quản trị kho?'});
    await js("window.dispatchEvent(new Event('chat-unread-refresh'))");
    await ready("document.querySelector('.chat-unread-count')?.textContent==='1'");
    await capture('port-chat-button');
    await click('.chat-control button');
    await ready("!!document.querySelector('#dialog[open] .lumi-teacher') && !document.querySelector('.chat-unread-count')");
    await js("document.querySelector('#dialog').close()");
    const notesButton='#lumi-account button:nth-of-type(2)';
    await click(notesButton);
    await ready("document.querySelectorAll('.spark-desk[data-port] .spark-list button').length===2 && !document.querySelector('.chat-unread-count')");
    await click('.spark-list button');
    await js("document.querySelector('.spark-list').previousElementSibling.querySelector('input').focus()");
    await cmd('Input.insertText',{text:'trung chuyen'});
    await ready("document.querySelectorAll('.spark-list button').length===1");
    await js("document.querySelector('#chat-message').focus()");
    await cmd('Input.insertText',{text:'Em cảm ơn thầy ạ! '});
    await click('#dialog [aria-label="Thu nhỏ"]');
    await delay(150);
    await click(notesButton);
    await ready("!!document.querySelector('.spark-pin') && document.querySelector('#chat-message').value.includes('cảm ơn')");
    await click('[data-action=chat-emoji]');
    await click('button.spark-cat');
    await click('#dialog [type=submit]');
    await ready("!!document.querySelector('.support-line .spark-cat') && document.querySelector('.spark-ref').innerText.includes('Bài 1')");
    await capture('port-chat');
    await resize(390,844);
    if(await js("!!document.querySelector('.spark-desk[data-list=true] .spark-back')?.offsetWidth"))await click('.spark-back');
    await capture('port-chat-mobile');
    await click('.spark-person [aria-label="Tìm tin nhắn"]');
    await ready("!!document.querySelector('.spark-desk>section input[type=search]')?.offsetWidth");
    await js("document.querySelector('.spark-desk>section input[type=search]').focus()");
    await cmd('Input.insertText',{text:'cam on'});
    await ready("document.querySelectorAll('.support-entry:not([hidden])').length===1");
    await click('.spark-person [aria-label="Tìm tin nhắn"]');
    await click('.spark-mobile');
    await capture('port-chat-notes');
    await click('.spark-back');
    await click('.spark-pin button');
    await ready("!document.querySelector('#dialog[open]') && document.querySelector('#main-content')?.innerText.includes('Bài 1')");
    await page('attempt');
    assert.ok(await js("!document.querySelector('.chat-control')"));
  }
  async function checkMobileAdminChat(){
    await cmd('Network.setCookie',{name:cookie[0],value:cookie[1],url:origin});
    await resize(390,844);
    await cmd('Page.navigate',{url:origin+'/admin'});
    await ready("!!document.querySelector('.dashboard')");
    for(const [tab,section] of [['home','dashboard'],['submissions','submission-manager'],['users','user-directory'],['online','online-students']]){
      if(tab!=='home')await click('.sidebar [data-tab='+tab+']');
      await ready("!!document.querySelector('."+section+"')");
      for(const [w,h] of [[390,844],[320,568],[844,390]]){
        await resize(w,h);
        await delay(120);
        const fixed=await js(`(async()=>{
          const button=document.querySelector('.chat-control button');
          const limit=document.scrollingElement.scrollHeight-innerHeight;
          const positions=[];
          for(const y of [0,limit/2,limit,0]){
            scrollTo({top:y,behavior:'instant'});
            await new Promise(requestAnimationFrame);
            const r=button.getBoundingClientRect();
            positions.push([scrollY,Math.round(innerWidth-r.right),Math.round(innerHeight-r.bottom),button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))]);
          }
          return positions;
        })()`);
        assert.ok(fixed.every(([,x,y,hit])=>hit&&x>0&&x<35&&y>0&&y<35&&x===fixed[0][1]&&y===fixed[0][2]),tab+' '+w+' '+JSON.stringify(fixed));
        if(tab==='home')assert.ok(fixed[2][0]>0);
        if(w===390){
          await js("scrollTo(0,(document.scrollingElement.scrollHeight-innerHeight)/2)");
          await capture('admin-chat-scroll-'+tab);
          await click('.chat-control button');
          await ready("!!document.querySelector('#dialog[open] [data-mail-root]')");
          await js("document.querySelector('#dialog').close()");
        }
      }
    }
  }
  if(process.env.PROGRESSION_ONLY==='1'){
    await postAttempt('attempts/'+submission.id+'/submit',{});
    async function dragChat(touch){
      await ready("!!document.querySelector('.chat-control button')?.offsetWidth");
      const center="(()=>{const r=document.querySelector('.chat-control button').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()";
      const start=await js(center);
      const dest={x:start.x>180?84:240,y:210};
      if(touch){
        await cmd('Emulation.setTouchEmulationEnabled',{enabled:true});
        for(const [type,touchPoints] of [['touchStart',[start]],['touchMove',[dest]],['touchEnd',[]]])
          await cmd('Input.dispatchTouchEvent',{type,touchPoints});
        await cmd('Emulation.setTouchEmulationEnabled',{enabled:false});
      }else{
        for(const [type,p] of [['mousePressed',start],['mouseMoved',dest],['mouseReleased',dest]])
          await cmd('Input.dispatchMouseEvent',{type,...p,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1});
      }
      await delay(200);
      const end=await js(center);
      assert.ok(Math.hypot(end.x-dest.x,end.y-dest.y)<4,JSON.stringify({start,dest,end,touch}));
      assert.ok(await js("!document.querySelector('dialog[open]')"));
      assert.ok(await js("document.querySelector('.chat-control').contains(document.elementFromPoint("+end.x+","+end.y+"))"),await js("document.elementFromPoint("+end.x+","+end.y+").outerHTML.slice(0,150)"));
      for(const type of ['mousePressed','mouseReleased'])
        await cmd('Input.dispatchMouseEvent',{type,...end,button:'left',clickCount:1});
      await ready("!!document.querySelector('#dialog[open]')");
      await js("document.querySelector('#dialog').close()");
    }
    await cmd('Page.removeScriptToEvaluateOnNewDocument',{identifier:init.identifier});
    await cmd('Network.setCookie',{name:cookie[0],value:cookie[1],url:origin});
    await resize(1366,768);
    await cmd('Page.navigate',{url:origin+'/admin'});
    await ready("!!document.querySelector('.dashboard')");
    await dragChat(false);
    await resize(390,844);
    await dragChat(true);
    await resize(1366,768);
    await click('.sidebar [data-tab=progression]');
    await ready("document.querySelector('.lp-example')?.innerText.includes('600 điểm')");
    await js("document.querySelector('.learn-policy input').select()");
    await cmd('Input.insertText',{text:'12'});
    await ready("document.querySelector('.lp-example').innerText.includes('720 điểm')");
    await click('.learn-policy footer button');
    await ready("document.querySelector('.learn-policy footer')?.innerText.includes('Đã lưu')");
    for(const width of [1366,390,320]){
      await resize(width,800);
      for(const i of [1,2,3,4,5,6,7,8]){
        await click('.learn-policy nav button:nth-child('+i+')');
        if(i===6)await ready("!!document.querySelector('.journey-chart')");
        if(i===7)await ready("document.querySelector('.learn-policy').innerText.includes('Xem trước bản này')");
        if(i===8){
          await click('.honor-config button');
          await ready("!!document.querySelector('.honor-popup[open]')");
          assert.ok(await js("document.querySelector('.honor-popup').scrollWidth<=document.querySelector('.honor-popup').clientWidth+1"));
          await click('.honor-close');
        }
        await delay(100);
        assert.ok(await js("document.querySelector('.learn-policy').scrollWidth<=document.querySelector('.learn-policy').clientWidth+1"),width+'px tab '+i);
      }
    }
    await cmd('Network.setCookie',{name:cookie[0],value:studentCookie.split('=')[1],url:origin});
    const rules=await (await fetch(origin+'/api/admin/progression',{headers:{cookie:cookie.join('=')}})).json();
    await create('progression',{...rules,trainingXP:500,honors:{...rules.honors,enabled:true,seconds:3}},'PUT');
    const mate=await create('users',{fullName:'An Bình',username:'classmate',password:studentPassword,confirm:studentPassword,role:'user',grants:[adminData.courses[0].id,spark.id]});
    const assign=await fetch(origin+'/api/community?admin=1',{method:'POST',headers:{cookie:cookie.join('='),'content-type':'application/json'},body:JSON.stringify({action:'assign',room:'5A',ids:[learner.id,mate.id]})});
    assert.ok(assign.ok);
    const loginMate=await fetch(origin+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'classmate',password:studentPassword})});
    const mateApi=async(path,data,method='POST')=>(await fetch(origin+'/api/'+path,{method,headers:{cookie:loginMate.headers.get('set-cookie').split(';')[0],'content-type':'application/json'},body:JSON.stringify(data)})).json();
    // Visual fixture only. Real recovery and duplicate submissions are covered in progression.test.
    await cmd('Page.addScriptToEvaluateOnNewDocument',{source:`{
      const original=window.fetch;
      let shown=false;
      window.fetch=async(...args)=>{
        const res=await original(...args);
        if(res.ok&&res.url.endsWith('/api/honors')&&!shown){
          shown=true;
          return Response.json({honor:{period:'week',metric:'best',seconds:3,start:Date.now()-604800000,end:Date.now(),
            winners:[{id:${learner.id},name:'Nguyễn Minh An',points:600},{id:${mate.id},name:'An Bình',points:600}]}});
        }
        if(!res.ok||!res.url.includes('/api/student-rewards'))return res;
        const data=await res.json();
        if(data.learning)data.learning.makeup={previous:12,target:3,done:1};
        return Response.json(data);
      };
    }`});
    for(const course of [spark.id,adminData.courses[0].id]){
     const practice=await mateApi('attempts',{mode:'training',course,lesson:1});
     for(let index=0;index<practice.size;index++)await mateApi('attempts/'+practice.id,{index,choice:0,compact:true},'PATCH');
     await mateApi('attempts/'+practice.id+'/submit',{});
     for(const width of [1366,390]){
      await resize(width,844);
      await js(`history.replaceState({study:{course:${course},user:${learner.id},page:'home'}},'','/study')`);
      await cmd('Page.reload');
      await ready("!!document.querySelector('.xp-open')?.offsetWidth");
      await ready("!!document.querySelector('.streak-makeup button')?.offsetWidth");
      await ready("document.querySelectorAll('.honor-popup[open] .honor-names>div').length===2");
      if(width===1366)await click('.honor-body button');
      await ready("!document.querySelector('.honor-popup[open]')");
      await click(width===390?'.ph-rank':'.wh-rank .hv-board header button');
      await ready("!!document.querySelector('.member-board[open] .member-scroll .member-row')");
      await js("document.querySelector('.member-filter input').focus()");
      await cmd('Input.insertText',{text:'Bình'});
      await click('.member-scroll .member-row');
      await ready("!!document.querySelector('.member-board .member-week')");
      assert.ok(await js("document.querySelector('.member-board').scrollWidth<=document.querySelector('.member-board').clientWidth+1"));
      await click('.member-head button');
      assert.equal(await js("document.querySelector('.member-filter input').value"),'Bình');
      await click('.member-row.own');
      await ready("document.querySelector('.member-summary')?.innerText.includes('Ví hiện tại')");
      await click('.member-head button:last-child');
      await click('[data-action=community]');
      await ready("!!document.querySelector('.lu-card .lu-who')");
      await click('.lu-card .lu-who');
      await ready("!!document.querySelector('.lu-popup[open] .member-summary')");
      await click('.lu-popup .lu-heading button');
      await click('[data-action=student-home]');
      await ready("!!document.querySelector('.streak-makeup button')?.offsetWidth");
      assert.ok(await js("document.querySelector('.streak-makeup').scrollWidth<=document.querySelector('.streak-makeup').clientWidth+1"));
      await click('.streak-makeup button');
      await ready("!!document.querySelector('[data-study-page=lessons]')");
      await click('[data-action=student-home]');
      await ready("!!document.querySelector('.xp-open')?.offsetWidth");
      await click('.xp-open');
      await ready("document.querySelectorAll('.xp-list[open] article').length===15");
      await ready("document.querySelector('.xp-list').scrollWidth<=document.querySelector('.xp-list').clientWidth+1");
      await click('.xp-list header button');
      await click('[data-action=personal-profile]');
      await ready("!!document.querySelector('.journey-entry button')");
      await dragChat(width===390);
      assert.ok(await js("!document.querySelector('.pf-page footer')"));
      await click('.pf-edit');
      await ready("!!document.querySelector('.pf-body footer')");
      assert.ok(await js("document.querySelector('.pf-body footer').scrollWidth<=document.querySelector('.pf-body footer').clientWidth+1"));
      await click('.pf-page nav button:first-child');
      await ready("!!document.querySelector('.pf-overview')&&!document.querySelector('.pf-page footer')");
      await click('.journey-entry button');
      await ready("document.querySelectorAll('.journey-map[open] .lv-grid>button').length===10");
      assert.ok(await js("document.querySelector('.journey-map').scrollWidth<=document.querySelector('.journey-map').clientWidth+1"));
      await click('.journey-map .lv-sky button[aria-label="Đóng"]');
      const a=await postAttempt('attempts',{mode:'training',course,lesson:width===390?2:1});
      assert.ok(a.id);
      for(let index=0;index<a.size;index++){
       const patch=await fetch(origin+'/api/attempts/'+a.id,{method:'PATCH',headers:{cookie:studentCookie,'content-type':'application/json'},body:JSON.stringify({index,choice:0,compact:true})});
       assert.ok(patch.ok);
      }
      await js(`history.replaceState({study:{course:${course},user:${learner.id},page:'attempt',attempt:${a.id},started:${a.started}}},'','/study')`);
      await cmd('Page.reload');
      await ready("!!document.querySelector('[data-action=submit]')");
      await click('[data-action=submit]');
      assert.ok(await js("!document.querySelector('#dialog[open] [data-action=confirm-submit]')"));
      await ready("!!document.querySelector('.journey-up[open]')");
      assert.ok(await js("document.querySelector('.journey-up').contains(document.activeElement)"));
      await click('.journey-up .primary');
      await ready("!!document.querySelector('.journey-receipt .journey-totals')?.offsetWidth");
      assert.ok(await js("document.querySelector('#dialog').scrollWidth<=document.querySelector('#dialog').clientWidth+1"));
      await click('#dialog [data-action=close-modal]');
      console.log('journey',course,width);
     }
    }
  }else if(process.env.GIFT_ONLY==='1'){
    await cmd('Page.removeScriptToEvaluateOnNewDocument',{identifier:init.identifier});
    await cmd('Network.setCookie',{name:cookie[0],value:cookie[1],url:origin});
    await resize(1366,768);
    await cmd('Page.navigate',{url:origin+'/admin'});
    await ready("!!document.querySelector('.dashboard')");
    await click('.sidebar [data-tab=giftcodes]');
    await ready("!!document.querySelector('.gc-list header button')");
    await click('.gc-list header button');
    await ready("!!document.querySelector('.gc-dialog[open] [name=code]')");
    await js("document.querySelector('.gc-dialog [name=code]').focus()");
    await cmd('Input.insertText',{text:'MEOTECH'});
    const selectField=(name,value)=>js(`(()=>{const el=document.querySelector('.gc-dialog [name=${name}]');el.value='${value}';el.dispatchEvent(new Event('change',{bubbles:true}))})()`);
    await selectField('kind','targeted');
    await ready("!!document.querySelector('.gc-dialog [name=product] option[value=tech]')");
    await selectField('product','tech');
    await resize(390,844);
    assert.ok(await js("document.querySelector('.gc-dialog').scrollWidth<=document.querySelector('.gc-dialog').clientWidth"));
    await click('.gc-dialog footer .primary');
    await ready("document.querySelector('.gc-list')?.innerText.includes('Giảm 20% cho Mèo công nghệ')");
    await resize(1366,768);
    await js("Array.from(document.querySelectorAll('.gc-actions button')).find(b=>b.textContent.includes('Chỉnh sửa')).click()");
    await ready("document.querySelector('.gc-dialog [name=product]')?.value==='tech'");
    assert.equal(await js("document.querySelector('.gc-dialog [name=kind]').value"),'targeted');
    await selectField('product','kind:avatar');
    await click('.gc-dialog footer .primary');
    await ready("document.querySelector('.gc-list')?.innerText.includes('Giảm 20% cho Avatar')");
    await js("Array.from(document.querySelectorAll('.gc-actions button')).find(b=>b.textContent.includes('Chỉnh sửa')).click()");
    await ready("document.querySelector('.gc-dialog [name=product]')?.value==='kind:avatar'");
    await selectField('product','tech');
    await click('.gc-dialog footer .primary');
    await ready("document.querySelector('.gc-list')?.innerText.includes('Giảm 20% cho Mèo công nghệ')");
    await cmd('Network.setCookie',{name:cookie[0],value:studentCookie.split('=')[1],url:origin});
    await js(`history.replaceState({study:{course:${spark.id},user:${learner.id},page:'home'}},'','/study')`);
    await cmd('Page.reload');
    await ready("!!document.querySelector('.wh-sidebar [data-action=rewards-shop]')");
    await click('.wh-sidebar [data-action=rewards-shop]');
    await ready("!!document.querySelector('.gc-redeem input')");
    await js("document.querySelector('.gc-redeem input').focus()");
    await cmd('Input.insertText',{text:'MEOTECH'});
    await click('.gc-redeem .primary');
    await ready("document.querySelectorAll('.shop-grid .product').length===1 && document.querySelector('.shop-grid').innerText.includes('120 xu')");
    await click('.gc-redeem button');
    await ready("document.querySelectorAll('.shop-grid .product').length>1");
  }else if(process.env.ADMIN_CHAT_ONLY==='1'){
    await checkMobileAdminChat();
  }else if(process.env.PORT_CHAT_ONLY==='1'){
    await checkPortChat();
  }else if(process.env.IC3_NOTES_ONLY==='1'){
    await resize(1586,992);
    await js(`history.replaceState({study:{course:${spark.id},user:${learner.id},page:'home'}},'','/study')`);
    await cmd('Page.reload');
    await ready("!!document.querySelector('.ic3-home')");
    const training=await postAttempt('attempts',{mode:'training',course:spark.id,lesson:1});
    assert.ok(training.id);
    const path='training-notes/'+spark.id+'/1';
    await postAttempt(path,{body:'Câu 1: USB là gì?'});
    await postAttempt(path,{body:'Câu 2: Tạo thư mục mới'});
    await click('.chat-control button');
    await ready("document.querySelectorAll('.spark-list button').length===2");
    await click('.spark-list button:last-child');
    await ready("document.querySelector('.spark-pin')?.innerText.includes('USB')");
    await click('.spark-pin button');
    await page('attempt');
    await ready("!document.querySelector('#dialog[open]') && !!document.querySelector('#practice-notes textarea')");
    assert.equal(await js('history.state.study.attempt'),training.id);
  }else{
  for(const [width,height] of [[1917,865],[1920,857],[1586,992],[1366,670],[1100,820],[390,1540],[320,810]]){
    await resize(width,height);
    await cmd('Page.navigate',{url:origin+'/study'});
    await ready("document.querySelector('.wh-lessons article:nth-child(3) progress')?.value===60");
    await ready("!!document.querySelector('.wh-home .tp-hero .tp-view')");
    await ready("document.querySelector('.wh-home .tp-view')?.naturalWidth>=1536");
    assert.ok(await js(`(()=>{
      const art=document.querySelector('.wh-home .tp-hero .tp-view');
      const box=art.getBoundingClientRect(), hero=art.parentElement.getBoundingClientRect();
      const style=getComputedStyle(art);
      return Math.abs(box.width-hero.width)<3 && Math.abs(box.height-hero.height)<3 &&
        style.filter==='none' && style.maskImage==='none' &&
        (art.tagName==='IMG'?style.objectFit==='cover':art.getAttribute('preserveAspectRatio')?.includes('slice'));
    })()`),'Ảnh chủ đề phải phủ kín banner và rõ hai mép ở '+width+'px');
    await capture('selected-theme-'+width);
    await click('.course-theme');
    await ready("!!document.querySelector('.port-scene')");
    await js('document.fonts.ready.then(()=>true)');
    await delay(450);
    assert.ok(await js('document.documentElement.scrollWidth<=innerWidth'),'Tràn chiều ngang '+width);
    console.log(width,'px OK');
    assert.ok(await js("document.querySelector('.wh-stats').textContent.includes('2/10')"));
    const fullWidth=()=>js(`(()=>{
      const view=document.querySelector('.layout>.content');
      const shore=document.querySelector('.ocean-shore');
      const edge=getComputedStyle(shore,'::before');
      const right=shore.getBoundingClientRect().right-parseFloat(edge.right);
      const port=document.querySelector('.port-scene').getBoundingClientRect();
      return view.getBoundingClientRect().left<1 && port.left<=1 &&
        port.right>=view.clientWidth-1 && Math.abs(right-view.clientWidth)<=1 &&
        right<=parseFloat(edge.width)+1 && parseFloat(edge.bottom)===0;
    })()`);
    assert.ok(await fullWidth(),'Cảnh biển phải phủ cả chiều rộng '+width);
    await capture('home-'+width);
    // Scroll to the actual limit, including any overflow from the animated foam.
    const checkBottom=async()=>{
      const gap=await js(`(()=>{
        const view=document.querySelector('.layout>.content');
        view.scrollTop=view.scrollHeight;
        window.scrollTo(0,document.documentElement.scrollHeight);
        return innerHeight-document.querySelector('.ocean-shore').getBoundingClientRect().bottom;
      })()`);
      assert.ok(Math.abs(gap)<=1,'Hở chân trang '+gap+'px ở chiều rộng '+width);
    };
    await checkBottom();
    await capture("shore-"+width);
    assert.ok(await fullWidth(),'Nền bị tách khi cuộn '+width);
    if(width===1920){
      await click('[data-action=sidebar]');
      await ready("document.querySelector('.wh-sidebar').hidden");
      assert.ok(await fullWidth(),'Nền bị tách khi ẩn thanh bên');
      await checkBottom();
      await capture('shore-collapsed');
      await click('[data-action=sidebar]');
      await ready("!document.querySelector('.wh-sidebar').hidden");
    }
    assert.equal(await js("document.querySelector('.port-cards [aria-current=step] b')?.textContent"),'Bài 3');
    for(const kind of ['lessons','review','exam']){
      const selector='.ocean-'+kind;
      await click(selector+' summary');
      assert.ok(await js("document.querySelector('"+selector+"').open"));
      assert.ok(await js("document.querySelector('.layout>.content').scrollWidth<=innerWidth"));
      await click(selector+' summary');
    }
    await js("document.querySelector('.topbar').scrollIntoView({block:'start'})");
    assert.equal(await js("document.querySelectorAll('.port-cards article').length"),5);
    assert.ok(await js("document.querySelector('.port-scene svg').getBoundingClientRect().width>0"));
    if(width===1920){
      assert.equal(await js("getComputedStyle(document.querySelector('.wh-home')).getPropertyValue('--study-accent').trim()"),'#005deb');
      await click('.course-theme');
      await ready("!!document.querySelector('.wh-home .tp-hero')");
      assert.equal(await js("getComputedStyle(document.querySelector('.wh-home')).getPropertyValue('--study-accent').trim()"),'#7736ac');
      await click('.course-theme');
      await ready("!!document.querySelector('.port-scene')");
    }
    if(width===1366){
      await ready("document.querySelector('.port-lift').getAnimations().length>0");
      await cmd('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
      await ready("!document.querySelector('.port-scene').getAnimations({subtree:true}).length");
      await ready("!document.querySelector('.ocean-shore').getAnimations({subtree:true}).length");
      await cmd('Emulation.setEmulatedMedia',{features:[]});
    }
    if(width===1366)await checkSettings('settings-logistics');
  }
  await resize(1586,992);
  await cmd('Page.navigate',{url:origin+'/study'});
  await ready("!!document.querySelector('.wh-home .tp-view')");
  await click('.course-theme');
  await ready("!!document.querySelector('.port-scene')");
  const openWarehouse=async()=>{
    const menu='.wh-sidebar nav>details';
    if(await js("document.querySelector('.wh-sidebar').hidden"))await click('[data-action=sidebar]');
    if(!await js("document.querySelector('.wh-sidebar nav>details').open"))await click(menu+'>summary');
    assert.equal(await js("document.querySelector('.wh-sidebar').textContent.includes('Tất cả bài học')"),false);
    const course=menu+' .nav-major .nav-entry.active';
    assert.ok(await js("document.querySelector('"+course+"').textContent.includes('Quản trị kho hàng và tồn kho')"));
    if(await js("!!document.querySelector('"+course+"').closest('[inert]')"))
      await js("document.querySelector('"+course+"').closest('.nav-major').querySelector('.major-toggle').click()");
    await ready("document.querySelector('"+course+"').offsetWidth>0");
    await click(course);
    await ready("document.querySelectorAll('.docks .dock').length===2");
  };
  await openWarehouse();
  const dockTraining='.dock[data-mode=training]',dockTesting='.dock[data-mode=testing]';
  for(const [w,h] of [[1917,865],[1586,992],[1100,780],[390,844],[320,720]]){
    await resize(w,h);
    await capture('docks-'+w);
  }
  await resize(1586,992);
  await js("document.querySelector('.dock').focus()");
  await ready("document.querySelector('.dock-pilot').getBoundingClientRect().left < document.querySelector('.dock-channel').getBoundingClientRect().left+document.querySelector('.dock-channel').clientWidth*.3");
  await click(dockTesting);
  await ready("!!document.querySelector('.voy-detail [data-mode=testing]')");
  await click('.voyage footer [data-mode=overview]');
  await ready("!!document.querySelector('.docks')");
  await cmd('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await ready("!document.querySelector('.docks').getAnimations({subtree:true}).length");
  await cmd('Emulation.setEmulatedMedia',{features:[]});
  await click(dockTraining);
  await ready("document.querySelectorAll('.voy-stop').length===5");
  await delay(500);
  for(const [w,h] of [[1586,992],[1917,865],[1100,780],[390,844],[320,720]]){
    await resize(w,h);
    await capture('voyage-'+w);
  }
  await click('.voy-pages button:last-child');
  await ready("document.querySelector('.voy-detail [data-action=start]').dataset.lesson==='6'");
  await click('.voy-stop:last-of-type');
  await ready("document.querySelector('.voy-detail [data-action=start]').dataset.lesson==='10'");
  await cmd('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await ready("!document.querySelector('.voy-map').getAnimations({subtree:true}).length");
  await cmd('Emulation.setEmulatedMedia',{features:[]});
  await click('.voyage [data-action=student-home]');
  await page('home');
  await openWarehouse();
  await ready("document.querySelector('.wh-sidebar').hidden");
  await click(dockTraining);
  await ready("!!document.querySelector('.voy-detail [data-mode=training]')");
  await click('.voyage [data-action=student-home]');
  await page('home');
  await cmd('Page.removeScriptToEvaluateOnNewDocument',init);
  await resize(1920,857);
  await cmd('Page.navigate',{url:origin+'/study'});
  await delay(500);
  await ready("document.querySelector('.wh-hero button')?.dataset.lesson==='1'");
  await js("document.querySelector('.wh-rank header button').click()");
  await ready("!!document.querySelector('.wh-rank select')");
  await js("document.querySelector('.wh-hero button').click()");
  await ready("!!document.querySelector('.exam-grid')");
  await capture('testing');
  await click('[data-action=close-attempt]');
  await page('home');
  await postAttempt('attempts/'+submission.id+'/submit',{});
  await click('.wh-sidebar [data-mode=training]');
  await page('lessons');
  await capture('lessons');
  const filterLesson=value=>js(`(()=>{
    const field=document.querySelector('.voyage input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,${JSON.stringify(value)});
    field.dispatchEvent(new Event('input',{bubbles:true}));
  })()`);
  await filterLesson('999');
  await ready("!!document.querySelector('.voyage [role=status]')");
  await filterLesson('2');
  await ready("document.querySelector('.voy-detail [data-action=start]')?.dataset.lesson==='2'");
  await click('.voy-detail [data-action=lesson-notes]');
  await ready("!!document.querySelector('#dialog[open] .training-notes')");
  await js("document.querySelector('#dialog').close()");
  await filterLesson('');
  await ready("document.querySelectorAll('.voy-stop').length===5");
  await click('.hv-tabs [data-mode=testing]');
  await ready("!!document.querySelector('.wh-sidebar .active[data-mode=testing]')");
  await click('.wh-sidebar [data-mode=training]');
  await ready("!!document.querySelector('.voy-detail [data-mode=training]')");
  await click('.voy-detail [data-action=start]');
  await ready("!!document.querySelector('.training-notes')");
  for(const [width,height] of [[1920,857],[1366,670],[1100,800],[390,844],[320,750]]){
    await resize(width,height);
    await capture('training-'+width);
  }
  await resize(1366,720);
  await click('[data-action=student-home]');
  await page('home');
  await click('.wh-sidebar [data-mode=history]');
  await ready("!!document.querySelector('.voy-detail [data-action=history]')");
  await click('.voy-detail [data-action=history]');
  await page('history');
  await capture('history');
  await click('[data-action=read-attempt]');
  await page('readback');
  await capture('readback');
  await click('[data-action=back-history]');
  await page('history');
  await click('[data-action=review-attempt]');
  await page('review');
  await capture('review');
  await click('.wh-sidebar [data-action=rewards-shop]');
  await page('shop');
  await capture('shop');
  await click('.wh-sidebar [data-games=true]');
  await capture('games');
  await click('[data-action=student-home]');
  await page('home');
  await resize(1586,992);
  if(await js("document.querySelector('.sidebar').hidden"))await click('[data-action=sidebar]');
  await click('.wh-sidebar nav details>summary');
  await click('.spark-levels summary');
  await click('.spark-levels [data-id="'+emptySpark.id+'"]');
  await ready("!!document.querySelector('.ic3-empty') && !!document.querySelector('.hv-badge-grid')");
  await capture('ic3-empty');
  await click('.course-cover [data-action=levels]');
  await page('catalog');
  await click('.wh-sidebar nav [data-mode=overview]');
  await page('lessons');
  await click('.hub-hero button');
  await click('.spark-levels summary');
  await click('.spark-levels [data-id="'+spark.id+'"]');
  await ready(halloween?"!!document.querySelector('[data-halloween] .ic3-home .boo-cat')":"!!document.querySelector('.ic3-home .tp-view')");
  await ready("document.querySelector('.wh-stats').textContent.includes('0/4') && !!document.querySelector('.hv-badge-grid')");
  await capture('ic3');
  await resize(1586,1190);
  await capture('ic3-dashboard');
  await resize(1586,920);
  await click('.wh-sidebar nav [data-mode=overview]');
  await page('lessons');
  assert.equal(await js("document.querySelectorAll('.road-step').length"),4);
  assert.deepEqual(await js("[...document.querySelectorAll('.road-card progress')].map(p=>p.max)"),[42,42,42,33]);
  assert.equal(await js("document.querySelectorAll('.road-action').length"),4);
  await click('.road-step[data-lesson="2"]');
  await ready("document.querySelector('.road-banner h2').textContent.includes('Công dân số')");
  const launcher='.chat-control [data-action=chat]';
  assert.ok(await js("!(/Thống kê|Hộp thư/.test(document.querySelector('.wh-sidebar').innerText)) && document.querySelector('.chat-control button').offsetWidth>0"));
  await create('chats/'+learner.id,{body:'Chào em! Em cần hỗ trợ phần nào của bài học?'});
  await js("window.dispatchEvent(new Event('chat-unread-refresh'))");
  await ready("document.querySelector('.chat-unread-count')?.textContent==='1'");
  await capture('ic3-roadmap');
  await click(launcher);
  await ready("document.querySelector('#dialog[open] #chat-message')?.offsetWidth>0 && !document.querySelector('.chat-unread-count')");
  await js("document.querySelector('#chat-message').focus()");
  await cmd('Input.insertText',{text:'Em muốn hỏi về Bài 2.'});
  await click('#dialog [data-action=close-modal]');
  await delay(100);
  await click(launcher);
  await ready("document.querySelector('#dialog[open] #chat-message')?.value==='Em muốn hỏi về Bài 2.' && !!document.querySelector('.support-line')");
  await capture('ic3-chat');
  await resize(320,568);
  await capture('ic3-chat-mobile');
  await click('#dialog [data-action=close-modal]');
  await resize(1586,920);
  await checkLessonArt();
  await click('.road-step[data-lesson="3"]');
  await ready("document.querySelector('.road-action[data-mode=testing]').dataset.lesson==='3'");
  await click('.road-step[data-lesson="2"]');
  await click('.road-action');
  await ready("!!document.querySelector('.road-reader[open]')");
  await capture('ic3-reader');
  await click('.road-reader header button');
  await click('.hub-hero button');
  await ready("!!document.querySelector('.ic3-course-picker[open]')");
  await capture('ic3-course-picker');
  await click('.ic3-course-picker header button');
  await click('.wh-sidebar [data-action=student-home]');
  await page('home');
  await resize(1586,992);
  await click('.ic3-account');
  await ready("!!document.querySelector('#dialog[open] [data-form=personal-profile]')");
  await js("document.querySelector('#dialog').close()");
  await click('.ic3-balance');
  await page('shop');
  await click('[data-action=student-home]');
  await ready(halloween?"!!document.querySelector('[data-halloween] .ic3-home .boo-cat')":"!!document.querySelector('.ic3-home .tp-view')");
  await checkSettings('settings-ic3');
  await ready("!!document.querySelector('.tp-hero[data-track=lab]')");
  await click('.course-theme');
  await ready("!!document.querySelector('.ic3-hero')");
  assert.ok(await js("document.querySelector('.topbar').getBoundingClientRect().bottom<=document.querySelector('.ic3-hero').getBoundingClientRect().top"));
  const pointerClick=async selector=>{
    const point=await js(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});el.scrollIntoView({block:'center'});const rect=el.getBoundingClientRect();return {x:rect.x+rect.width/2,y:rect.y+rect.height/2}})()`);
    for(const type of ['mousePressed','mouseReleased'])await cmd('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1});
  };
  await cmd('Page.bringToFront');
  await pointerClick('.ic3-hero [data-action=start]');
  await page('attempt');
  await capture('ic3-training');
  await ready('!!document.fullscreenElement');
  const typeDraft=async text=>{
    await js("document.querySelector('#practice-notes textarea').focus()");
    await cmd('Input.insertText',{text});
    await ready("document.querySelector('#practice-notes textarea').value==="+JSON.stringify(text));
  };
  assert.ok(await js("!document.querySelector('.focus-picker .training-notes') && document.querySelector('#practice-notes textarea').offsetWidth>0"));
  await typeDraft('Em muốn xem thêm ví dụ cho câu này.');
  assert.ok(await js("!document.querySelector('#practice-notes .note-toggle') && !!document.querySelector('#practice-notes .note-title')"));
  await ready("document.querySelector('#practice-notes textarea').offsetWidth>0");
  assert.ok(await js("!document.querySelector('.sidebar,.topbar,.chat-control')"));
  assert.ok(await js("document.querySelector('.attempt-side .navigator').getBoundingClientRect().bottom<=document.querySelector('#practice-notes').getBoundingClientRect().top"));
  await capture('ic3-questions');
  await click('.number-key[data-index="1"]');
  await ready("document.querySelector('.exercise header b').textContent.includes('2 /')");
  await click('[data-action=bookmark]');
  assert.equal(await js("document.querySelector('#practice-notes textarea').value"),'');
  await typeDraft('Em cần giải thích thêm phần này.');
  if(halloween)await ready("getComputedStyle(document.querySelector('#practice-notes .boo-writer')).backgroundImage.includes('boo-notes') || innerWidth<=960 || innerHeight<=660");
  await capture('ic3-practice-notes');
  await click('.note-links [data-index="0"]');
  await ready("document.querySelector('#practice-notes textarea').value.startsWith('Em muốn')");
  await click('.note-links [data-index="1"]');
  await ready("document.querySelector('#practice-notes textarea').value.startsWith('Em cần')");
  await resize(390,844);
  await click('.note-jump');
  await ready("document.activeElement.matches('#practice-notes textarea')");
  await capture('ic3-notes-mobile');
  assert.ok(await js("document.activeElement.getBoundingClientRect().bottom<=innerHeight"));
  await resize(1586,992);
  await click('.focus-head button[aria-label="Thu nhỏ"]');
  await ready("!document.fullscreenElement");
  const wallet=await (await fetch(origin+'/api/student-rewards?course='+spark.id,{headers:{cookie:studentCookie}})).json();
  assert.equal(wallet.ongoing[0].total,42);
  assert.equal(wallet.ongoing[0].mode,'training');
  assert.deepEqual(wallet.recent,[]);
  await click('[data-action=close-attempt]');
  await ready("document.querySelector('.course-cover .wh-start')?.textContent.includes('Tiếp tục')");
  const notePath='training-notes/'+spark.id+'/1';
  await postAttempt(notePath,{body:'Câu 8: Tạo thư mục mới'});
  const [asked]=await postAttempt(notePath,{body:'Câu 4: USB có lưu được ảnh không ạ?'});
  await create('training-notes/'+asked.id,{reply:'Có em nhé! USB lưu được ảnh, video và tài liệu.'});
  await click(launcher);
  await ready("document.querySelectorAll('.spark-list button').length===2");
  await click('.spark-list button');
  await ready("document.querySelector('.spark-pin')?.innerText.includes('Có em nhé')");
  await click('.spark-chat [aria-label="Phóng to"]');
  await click('.spark-chat [aria-label="Khôi phục"]');
  await js("document.querySelector('#chat-message').select()");
  await cmd('Input.insertText',{text:'Em cảm ơn thầy ạ! '});
  await click('.spark-chat [data-action=chat-emoji]');
  await click('.spark-chat button.spark-cat');
  await click('.spark-chat [type=submit]');
  await delay(300);
  await capture('spark-chat-send');
  await ready("!!document.querySelector('.support-line .spark-cat')");
  assert.equal(await js("document.querySelector('#chat-message').value"),'');
  assert.equal(await js("document.querySelector('#dialog').hasAttribute('data-halloween')"),halloween);
  await capture('spark-chat');
  await click('.spark-person [aria-label="Tìm tin nhắn"]');
  await js("document.querySelector('.spark-desk>section input').focus()");
  await cmd('Input.insertText',{text:'cam on'});
  await ready("document.querySelectorAll('.support-entry:not([hidden])').length===1");
  await click('.spark-person [aria-label="Tìm tin nhắn"]');
  await resize(390,844);
  await capture('spark-chat-phone');
  await click('.spark-mobile');
  await capture('spark-chat-list');
  await js("document.querySelector('.spark-desk aside input').focus()");
  await cmd('Input.insertText',{text:'thu muc'});
  await ready("document.querySelectorAll('.spark-list button').length===1");
  await click('.spark-new');
  await click('#dialog [data-action=close-modal]');
  await resize(1586,992);
  await delay(250);
  for(const [width,height] of [[1920,857],[1366,720],[1100,810],[390,1550],[320,810],[360,600],[320,568],[740,360]]){
    await resize(width,height);
    await capture('ic3-'+width);
    const collapsed=await js("document.querySelector('.wh-sidebar').hidden");
    if(collapsed)await click('[data-action=sidebar]');
    await ready("document.querySelector('.ic3-account')?.offsetWidth>0");
    await capture('ic3-menu-'+width+'-'+height);
    if(process.env.LOGISTICS_SHOTS&&width===1920){
      const clip=await js("(()=>{const {x,y,width,height}=document.querySelector('.wh-sidebar').getBoundingClientRect();return {x,y,width,height,scale:1}})()");
      await writeFile(join(process.env.LOGISTICS_SHOTS,'ic3-sidebar.png'),Buffer.from((await cmd('Page.captureScreenshot',{clip})).data,'base64'));
    }
    const bounds=await js(`(()=>{
      const menu=document.querySelector('.wh-sidebar'),box=menu.getBoundingClientRect();
      const buttons=[...menu.querySelectorAll('nav>.nav-entry,.wh-settings>.nav-entry')];
      const bad=buttons.filter(b=>{
        const r=b.getBoundingClientRect();
        return r.height<24||r.bottom>box.bottom+1||r.bottom>innerHeight+1||b.scrollWidth>b.clientWidth+1||/Kho xu|Thành tích/.test(b.textContent);
      });
      return [Math.max(0,menu.scrollHeight-menu.clientHeight),...bad.map(b=>b.textContent)];
    })()`);
    console.log('menu',width,height,bounds);
    assert.deepEqual(bounds,[0]);
    if(collapsed)await click('[data-action=sidebar]');
    if(width<=390)await checkSettings('settings-ic3-'+width);
  }
  await resize(320,810);
  await click('.wh-lessons header button');
  await page('lessons');
  await capture('ic3-lessons-mobile');
  await checkLessonArt();
  await click('.road-step[data-lesson="1"]');
  await capture('ic3-detail-mobile');
  assert.ok(await js("document.querySelector('.road-action[data-mode=training]').getBoundingClientRect().top<innerHeight"));
  await resize(1366,720);
  if(await js("document.querySelector('.sidebar').hidden"))await click('[data-action=sidebar]');
  await capture('ic3-lessons');
  await checkLessonArt();
  await capture('ic3-practice');
  await pointerClick('.road-action[data-mode=training]');
  await page('attempt');
  await ready("document.querySelector('.exercise header b')?.textContent.includes('2 /') && document.querySelector('[data-action=bookmark]')?.getAttribute('aria-pressed')==='true'");
  assert.ok(await js("document.querySelector('#practice-notes textarea').value.startsWith('Em cần')"));
  await click('.note-send');
  await ready("document.querySelector('#practice-notes .tn-body')?.textContent.includes('Câu 2: Em cần')");
  assert.ok(await js("document.querySelector('#practice-notes .tn-body').textContent.includes('Câu 1: Em muốn') && !document.querySelector('#practice-notes textarea').value"));
  await click('[data-action=close-attempt]');
  await page('lessons');
  await ready('!document.fullscreenElement');
  await click('.road-action[data-action=history]');
  await page('history');
  if(halloween)await ready("document.querySelector('.stage-head h1')?.textContent==='Lịch sử kiểm tra'");
  await capture('ic3-hub-history');
  await click('.stage-head [data-action=home]');
  await page('lessons');
  await pointerClick('.road-action[data-mode=testing]');
  await page('attempt');
  await capture('ic3-testing');
  assert.ok(await js("!document.querySelector('.chat-control')"));
  assert.ok(await js("!document.querySelector('.training-notes,.note-jump,.practice-grid')"));
  await ready('!!document.fullscreenElement');
  await resize(360,740);
  await capture('ic3-testing-mobile');
  await click('.focus-head [data-action=submit]');
  await ready("!!document.querySelector('#dialog[open] [data-action=confirm-submit]')");
  await click('#dialog [data-action=confirm-submit]');
  await ready("!document.fullscreenElement && !document.querySelector('.focus-stage')");
  await resize(1586,992);
  await js("document.querySelector('#dialog[open]')?.close()");
  await create('courses/'+spark.id,{major:major.id,name:'IC3 Spark Level 3',size:30},'PUT');
  for(const [lesson,answered] of [[1,30],[2,30],[3,12],[6,3]]){
    const attempt=await postAttempt('attempts',{course:spark.id,mode:'training',lesson});
    assert.ok(attempt.id);
    for(let index=0;index<answered;index++){
      const save=await fetch(origin+'/api/attempts/'+attempt.id,{method:'PATCH',headers:{cookie:studentCookie,'content-type':'application/json'},body:JSON.stringify({index,choice:0,compact:true})});
      assert.ok(save.ok);
    }
    if(lesson<=2)await postAttempt('attempts/'+attempt.id+'/submit',{});
  }
  await click('.wh-sidebar [data-action=student-home]');
  await page('home');
  if(halloween){
    await ready("document.querySelectorAll('.ic3-cards article').length===6");
    await ready("getComputedStyle(document.querySelector('.ic3-cards article:last-child'),'::before').backgroundImage.includes('lumi-spells')");
    await capture('boo-six');
    await js("document.querySelector('.ic3-pair').scrollIntoView()");
    await capture('boo-rewards');
    await js("document.querySelector('.ic3-rewards').scrollIntoView()");
    await capture('boo-tools');
  }
  await click('.wh-sidebar nav [data-mode=overview]');
  await page('lessons');
  if(await js("document.querySelector('.wh-sidebar').hidden"))await click('[data-action=sidebar]');
  await click('.road-step[data-lesson="3"]');
  await ready("document.querySelector('.road-banner h2')?.textContent.includes('61–90')");
  assert.deepEqual(await js("[...document.querySelectorAll('.road-card progress')].map(p=>[p.value,p.max])"),[[30,30],[30,30],[12,30],[0,30],[0,30],[3,9]]);
  assert.equal(await js("document.querySelector('.road-detail .practice-meter').textContent"),'40%');
  await checkLessonArt();
  await capture('spark-roadmap-30');
  if(!await js("document.querySelector('.wh-sidebar').hidden"))await click('[data-action=sidebar]');
  await resize(390,844);
  await capture('spark-roadmap-30-mobile');
  await click('.road-step[data-lesson="6"]');
  await ready("document.querySelector('.road-detail .practice-meter').textContent==='33%'");
  await capture('spark-roadmap-9-mobile');
  await resize(1366,720);
  await cmd('Network.setCookie',{name:cookie[0],value:cookie[1],url:origin});
  await cmd('Page.navigate',{url:origin+'/study'});
  await ready("!!document.querySelector('.wh-settings')");
  await checkSettings('settings-admin',true);
  await cmd('Page.navigate',{url:origin+'/admin'});
  await ready("!!document.querySelector('.dashboard')");
  await capture('admin');
  await click('.sidebar [data-tab=courses]');
  await ready("!!document.querySelector('[data-action=edit-item][data-id=\""+spark.id+"\"]')");
  await click('[data-action=edit-item][data-id="'+spark.id+'"]');
  await ready("!!document.querySelector('#course-preview')");
  for(const size of [19,20,50,51,30]){
    const valid=await js(`(()=>{const field=document.querySelector('#dialog input[name=size]');field.value=${size};field.dispatchEvent(new Event('input',{bubbles:true}));return field.checkValidity()})()`);
    assert.equal(valid,size>=20&&size<=50);
  }
  await ready("document.querySelector('#course-preview').textContent.includes('9 câu')");
  await capture('spark-admin-size');
  await js("document.querySelector('#dialog').close()");
  for(const tab of ['submissions','online','users','questions']){
    await click('.sidebar [data-tab='+tab+']');
    await ready("!!document.querySelector('.sidebar [data-tab="+tab+"].active')");
    if(tab==='submissions')await ready("!!document.querySelector('.submission-grid.exam-entry')");
    await capture('admin-'+tab);
  }
  await resize(1908,907);
  await click('[data-tab=packs]');
  await ready("!!document.querySelector('.tp-demo')");
  const checkPreview=async expanded=>{
    await ready("document.querySelector('.tp').dataset.expanded==='"+expanded+"'");
    // Wait until layout has run, not just until React has inserted the elements.
    await js('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
    for(const selector of ['.tp-demo .tp-hero','.tp-demo .tp-face','.tp-demo .tp-modes']){
      assert.ok(await js("document.querySelector('"+selector+"').offsetHeight>0"),selector+' bị mất khi đổi kích thước');
    }
  };
  for(const track of ['lab','port']){
    await js(`[...document.querySelectorAll('.tp-majors button')].find(b=>b.querySelector('img').src.includes('${track==='lab'?'tin-hoc':'kho-van'}')).click()`);
    await ready("!!document.querySelector('.tp-demo [data-track="+track+"]')");
    await checkPreview(false);
    for(let round=0;round<2;round++){
      await click('.tp-tools .tp-end');
      await checkPreview(true);
      for(const device of [2,3,1]){
        await click('.tp-tools button:nth-of-type('+device+')');
        await checkPreview(true);
        if(device!==1)assert.equal(await js("document.querySelector('.tp-demo').offsetWidth"),device===2?768:390);
      }
      await click('.tp-tools .tp-end');
      await checkPreview(false);
    }
  }
  }
} finally {
  ws?.close();
  chrome.kill();
  server.closeAllConnections();
  server.close();
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}


