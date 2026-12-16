// Run after npm run build. CHROME_PATH may point to another Chromium installation.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
process.env.STUDY_DB = ':memory:';
process.env.HOST = '127.0.0.1';
delete process.env.STUDY_ADMIN_PASSWORD;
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
    const r = await cmd('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails)
      throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const ready = async (check) => {
    for (let i = 0; i < 100; i++) {
      if (await js(check)) return;
      await delay(60);
    }
    throw Error('Không đạt: ' + check);
  };
  const login = await fetch(origin + '/api/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: '1' }),
  });
  const cookie = login.headers.get('set-cookie').split(';')[0].split('=');
  await cmd('Network.setCookie', { name: cookie[0], value: cookie[1], url: origin });
  const adminData = await (
    await fetch(origin + '/api/admin/data', { headers: { cookie: cookie.join('=') } })
  ).json();
  const studentLogin = await fetch(origin+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'user',password:'UserLocal2026!'})});
  const studentCookie = studentLogin.headers.get('set-cookie').split(';')[0];
  const postAttempt=async(path,body)=>(await fetch(origin+'/api/'+path,{method:'POST',headers:{cookie:studentCookie,'content-type':'application/json'},body:JSON.stringify(body)})).json();
  const submission=await postAttempt('attempts',{mode:'testing',lesson:1,course:adminData.courses[0].id});
  assert.ok(submission.id);
  const learner=adminData.users.find(u=>u.username==='user');
  const expectActivity=async (expected,online=1)=>{
    for(let i=0;i<40;i++){
      const response=await fetch(origin+'/api/admin/online-students',{headers:{cookie:cookie.join('=')}});
      const row=(await response.json()).find(u=>u.id===learner.id);
      if(row?.online===online && row.attempt===expected)return;
      await delay(75);
    }
    assert.fail('Trạng thái bài đang mở không khớp: '+expected);
  };
  await cmd('Network.setCookie',{name:cookie[0],value:studentCookie.split('=')[1],url:origin});
  await cmd('Page.enable');
  const savedAttempt={study:{user:learner.id,course:submission.course,attempt:submission.id,started:submission.started}};
  const init=await cmd('Page.addScriptToEvaluateOnNewDocument',{source:'history.replaceState('+JSON.stringify(savedAttempt)+", '')"});
  await cmd('Page.navigate',{url:origin+'/study'});
  await ready("!!document.querySelector('.exam-grid')");
  await cmd('Page.removeScriptToEvaluateOnNewDocument',init);
  await expectActivity(submission.id);
  const background=await cmd('Target.createTarget',{url:'about:blank'});
  await ready('document.hidden');
  await delay(500);
  await expectActivity(submission.id);
  await cmd('Target.closeTarget',background);
  await ready('!document.hidden');
  await expectActivity(submission.id);
  await cmd('Page.navigate',{url:'about:blank'});
  await expectActivity(null,0);
  await postAttempt('session/activity',{tab:'student-home-tab',attempt:null});
  await expectActivity(null);
  await cmd('Network.setCookie',{name:cookie[0],value:cookie[1],url:origin});
  console.log('Chuyển tab giữ trạng thái làm bài, rời trang xóa trạng thái: đạt');
  await postAttempt('attempts/'+submission.id+'/submit',{});
  const message = await fetch(origin+'/api/chat',{method:'POST',headers:{cookie:studentCookie,'content-type':'application/json'},body:JSON.stringify({body:'Em cần hỗ trợ bài học.'})});
  assert.equal(message.status,200);
  const newCourse = await (
    await fetch(origin + '/api/admin/courses', {
      method: 'POST',
      headers: { cookie: cookie.join('='), 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Môn kiểm thử nhân bản',
        major: adminData.courses[0].major,
        size: 10,
      }),
    })
  ).json();
  assert.ok(newCourse.id);
  const newMajor=await (await fetch(origin+'/api/admin/majors',{method:'POST',headers:{cookie:cookie.join('='),'content-type':'application/json'},body:JSON.stringify({name:'Ngành kiểm thử nhân bản'})})).json();
  assert.ok(newMajor.id);
  for (const name of ['Tin học quốc tế','Tiếng Anh','Toán học','Khoa học','Lịch sử & Địa lý','Ngữ văn']) {
    const response=await fetch(origin+'/api/admin/courses',{method:'POST',headers:{cookie:cookie.join('='),'content-type':'application/json'},body:JSON.stringify({name,major:adminData.courses[0].major,size:20})});
    assert.equal(response.status,200);
  }
  for (const width of [2560, 1600, 800, 390]) {
    await cmd('Emulation.setDeviceMetricsOverride', {
      width,
      height: 900,
      deviceScaleFactor: 1,
      mobile: width < 500,
    });
    await cmd('Page.navigate', { url: origin + '/admin' });
    await ready("document.querySelectorAll('.theme-option').length===4");
    assert.equal(await js("document.querySelector('.admin-banner-title h1').textContent"),'Cấu hình giao diện');
    const openSidebar = () => js("document.querySelector('.sidebar').hidden && document.querySelector('[data-action=sidebar]').click()");
    await openSidebar();
    await js("document.querySelector('[data-tab=online]').click()");
    await ready("document.querySelector('.online-students tbody')?.textContent.includes('Chưa mở bài')");
    assert.ok(await js("(()=>{const cell=document.querySelector('.online-panel td:last-child');const label=innerWidth>650?getComputedStyle(document.querySelector('.online-panel th:last-child')):getComputedStyle(cell,'::before');return label.textAlign===getComputedStyle(cell).textAlign})()"),'Căn tiêu đề và ngày giờ hoạt động');
    assert.equal(await js("document.querySelector('.admin-banner-title h1').textContent"),'Tình trạng hoạt động');
    assert.equal(await js("Array.from(document.querySelectorAll('.online-panel th'),el=>el.textContent).join('|')"),'Học sinh|Tình trạng|Bài đang làm|Trạng thái|Hoạt động gần nhất');
    assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"));
    assert.equal(await js("document.querySelector('.connection-state').textContent"),'Online');
    if(width===2560){
      const login2=await fetch(origin+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'user',password:'UserLocal2026!'})});
      const session2=login2.headers.get('set-cookie').split(';')[0];
      const send=(path,data)=>fetch(origin+'/api/'+path,{method:'POST',headers:{cookie:session2,'content-type':'application/json'},body:JSON.stringify(data)});
      const exercise=await (await send('attempts',{mode:'training',course:submission.course,lesson:1})).json();
      await send('session/activity',{tab:'student-other-device',attempt:exercise.id,changed:true});
      await ready("document.querySelector('.online-status')?.textContent==='Đang làm bài'");
      const stop=Date.now();
      await postAttempt('session/activity',{tab:'student-home-tab',attempt:null,closed:true});
      await expectActivity(exercise.id);
      await send('logout',{});
      await ready("document.querySelector('.connection-state')?.textContent==='Offline' && document.querySelector('.online-status')?.textContent==='Chưa mở bài'");
      console.log('Đóng tab và đăng xuất thiết bị cuối, admin cập nhật sau',Date.now()-stop,'ms');
      // Remove this temporary in-memory attempt so the submission checks still target Testing.
      const cleanup=await fetch(origin+'/api/admin/submissions/'+exercise.id,{method:'DELETE',
        headers:{cookie:cookie.join('='),'content-type':'application/json'},body:JSON.stringify({started:exercise.started})});
      assert.equal(cleanup.status,200);
      await postAttempt('session/activity',{tab:'student-return-tab',attempt:null,changed:true});
      await ready("document.querySelector('.connection-state')?.textContent==='Online'");
    }
    await js("const connection=document.querySelector('.online-filters label:last-of-type select');connection.value='offline';connection.dispatchEvent(new Event('change',{bubbles:true}))");
    await ready("!document.querySelector('.connection-state[data-online=true]')");
    await js("document.querySelector('.online-panel .submission-tools button').click()");
    await ready("!!document.querySelector('.connection-state[data-online=true]')");
    await js("const status=document.querySelector('.online-filters label:nth-of-type(4) select');status.value='active';status.dispatchEvent(new Event('change',{bubbles:true}))");
    await ready("document.querySelector('.online-empty')?.textContent.includes('bộ lọc')");
    await js("document.querySelector('.online-panel .submission-tools button').click()");
    await ready("!!document.querySelector('.online-students tbody tr')");
    await openSidebar();
    await js("document.querySelector('[data-tab=submissions]').click()");
    await ready("!!document.querySelector('.submission-row')");
    if(width<=850)assert.notEqual(await js("getComputedStyle(document.querySelector('.submission-tools select')).appearance"),'base-select');
    assert.deepEqual(await js("Array.from(document.querySelector('.submission-tools select').options,o=>o.value)"),['10','20','50']);
    await js("document.querySelector('.submission-row').click()");
    await ready("document.querySelector('.submission-answer')?.textContent.includes('Đáp án đúng')");
    await js("document.querySelectorAll('.submission-questions button')[1].click()");
    await ready("document.querySelector('.submission-answer h3')?.textContent==='Câu 2'");
    assert.ok(await js('document.documentElement.scrollWidth<=innerWidth'));
    if(width<=850){
      await js("document.querySelector('.submission-back').click()");
      await ready("document.querySelector('.submission-list').getBoundingClientRect().width>0");
    }
    await openSidebar();
    assert.ok(await js("document.querySelector('.sidebar nav').firstElementChild.dataset.tab==='home' && document.querySelector('.sidebar nav').children[1].querySelector('button').dataset.action==='menu'"));
    await js("document.querySelector('.sidebar nav [data-tab=home]').click()");
    await ready("document.querySelector('.admin-home h1')?.textContent==='Trang chủ'");
    await openSidebar();
    assert.equal(await js("document.querySelector('.sidebar .nav-main').getAttribute('aria-expanded')"),'false');
    if(width>=1051){
      assert.equal(await js("Math.round(document.querySelector('.sidebar').getBoundingClientRect().width)"),Math.round(Math.max(220,Math.min(248,width*.15))));
      assert.ok(await js("(()=>{const el=document.querySelector('.sidebar [data-tab=appearance]');const r=document.createRange();r.selectNodeContents(el.lastChild);return r.getClientRects().length===1})()"),'Tên menu phải nằm trên một dòng');
      assert.ok(await js("(()=>{const nav=document.querySelector('.sidebar nav');return nav.scrollHeight<=nav.clientHeight+1})()"));
    }
    if(width===1600 && process.env.STUDIO_SCREENSHOTS){
      const shot=await cmd('Page.captureScreenshot',{format:'png'});
      await writeFile(join(process.env.STUDIO_SCREENSHOTS,'admin-sidebar-home.png'),Buffer.from(shot.data,'base64'));
    }
    const accordionMetrics = () => js(`(()=>{
      const trigger=document.querySelector('.admin-course-group button');
      const panel=document.getElementById(trigger.getAttribute('aria-controls'));
      return {height:panel.offsetHeight, width:trigger.offsetWidth,
        next:document.querySelector('.sidebar [data-tab=users]').getBoundingClientRect().top-trigger.getBoundingClientRect().top,
        inert:panel.inert};
    })()`);
    const toggle = () => js("document.querySelector('.admin-course-group button').click()");
    const closed = await accordionMetrics();
    assert.equal(closed.height,0);
    assert.ok(closed.inert);
    await toggle();
    await ready("!document.querySelector('#admin-course-submenu').inert && document.querySelector('#admin-course-submenu').offsetHeight>0");
    await ready("document.querySelector('#admin-course-submenu').offsetHeight===document.querySelector('#admin-course-submenu .nav-sub').offsetHeight");
    const expanded = await accordionMetrics();
    assert.equal(expanded.width,closed.width);
    assert.ok(Math.abs(expanded.next-closed.next-expanded.height)<2);
    await toggle(); await delay(60); await toggle(); await delay(60); await toggle();
    await ready("document.querySelector('#admin-course-submenu').getBoundingClientRect().height===0");
    assert.deepEqual(await accordionMetrics(),closed);
    if(width===390){
      await cmd('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
      await js("document.querySelector('.admin-course-group button').focus()");
      assert.ok(await js("document.activeElement.matches('.admin-course-group .nav-main')"));
      await cmd('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',text:' ',windowsVirtualKeyCode:32});
      await cmd('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});
      await ready("!document.querySelector('#admin-course-submenu').inert");
      assert.equal(await js("getComputedStyle(document.querySelector('#admin-course-submenu')).transitionDuration"),'0s');
      await toggle();
      assert.ok(await js("(()=>{document.querySelector('.nav-sub button').focus();return !document.activeElement.closest('.nav-sub')})()"));
      await cmd('Emulation.setEmulatedMedia',{features:[]});
    }
    await js("document.querySelector('.admin-brand').click()");
    await ready("!!document.querySelector('.admin-home-links')");
    await openSidebar();
    await js("document.querySelector('.sidebar [data-tab=appearance]').click()");
    await ready("document.querySelectorAll('.theme-option').length===4");
    assert.ok(await js('document.documentElement.scrollWidth<=innerWidth'), 'Tràn ngang tại ' + width);
    await ready(
      "Array.from(document.querySelectorAll('.theme-select img')).every(i=>i.complete && i.naturalWidth>0)"
    );
    await ready("document.querySelector('.admin-avatar img')?.naturalWidth>0 && document.querySelector('.admin-bell .bell-count')?.textContent==='1'");
    await ready("document.querySelector('.chat-unread-count')?.textContent==='1'");
    await js("document.querySelector('.admin-bell').click()");
    await ready("document.querySelector('#admin-notifications')?.textContent.includes('Chưa có thông báo đã gửi.')");
    await js("document.querySelector('.admin-avatar').click()");
    await ready("!!document.querySelector('#admin-account-panel:not([hidden]) [data-action=logout]') && document.querySelector('#admin-notifications')?.hidden");
    await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))");
    await ready("!document.querySelector('.admin-flyout:not([hidden])')");
    if(width>=1251) {
      await ready("Array.from(document.querySelectorAll('.course-art-icon')).every(i=>i.complete && i.naturalWidth>0)");
      assert.ok(await js("document.querySelector('.course-art-icon').src.endsWith('picker-kho-van.png')"));
    }
    if (process.env.STUDIO_SCREENSHOTS) {
      const shot = await cmd('Page.captureScreenshot', { format: 'png' });
      await writeFile(
        join(process.env.STUDIO_SCREENSHOTS, 'studio-' + width + '.png'),
        Buffer.from(shot.data, 'base64')
      );
    }
    if(width >= 1251){
      assert.ok(await js("document.querySelector('.layout').clientWidth >= innerWidth-20"));
      assert.equal(await js("getComputedStyle(document.querySelector('.sidebar')).backgroundImage"),'none');
    }
    await js("Array.from(document.querySelectorAll('.studio-tabs button')).find(b=>b.textContent.includes('Banner')).click()");
    await ready("document.querySelectorAll('.asset-grid .asset-setting').length===3");
    assert.ok(await js("document.querySelector('.studio-tabs').scrollWidth <= document.querySelector('.studio-tabs').clientWidth+1"));
    assert.ok(await js("document.documentElement.scrollWidth <= innerWidth"));
    if(process.env.STUDIO_SCREENSHOTS && width===1600){
      const shot=await cmd('Page.captureScreenshot',{format:'png'});
      await writeFile(join(process.env.STUDIO_SCREENSHOTS,'studio-banner-1600.png'),Buffer.from(shot.data,'base64'));
    }
    console.log('Bố cục và tài nguyên:', width);
  }
  const click = async (label) =>
    js(
      "Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()===" +
        JSON.stringify(label) +
        ')?.click()'
    );
  await click('Banner & Background');
  await js(`(()=>{const input=document.querySelector('.asset-setting input[type=file]');const transfer=new DataTransfer();
    transfer.items.add(new File(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 20"><rect width="100" height="20" fill="green"/></svg>'],'test.svg',{type:'image/svg+xml'}));input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await ready("document.querySelector('.asset-detail')?.src.includes('/api/ui-image/')");
  await click('Màu sắc & Chủ đề');
  await js("document.querySelectorAll('.theme-select')[2].click()");
  await click('Xem trước học sinh');
  await ready(
    "document.querySelector('.theme-editor iframe')?.contentDocument?.querySelector('.subject-dashboard .lesson')!=null"
  );
  assert.ok(
    await js(
      "document.querySelector('.theme-editor iframe').contentDocument.querySelector('.subject-mascot').src.endsWith('/studio-linh-vat-tro-ly.png')"
    )
  );
  const saveDraft = async () => {
    await js("document.querySelector('.studio-more summary').click()");
    await ready("document.querySelector('.studio-draft-extra').getBoundingClientRect().width>0");
    await js("document.querySelector('.studio-draft-extra').click()");
  };
  await saveDraft();
  await ready("document.querySelector('#notice').textContent.includes('bản nháp')");
  await js('window.confirm=()=>true');
  await click('Lưu & Áp dụng');
  await ready("document.querySelector('#notice').textContent.includes('phiên bản 1')");
  const select = async (selector, value) =>
    js(
      '(()=>{const s=document.querySelector(' +
        JSON.stringify(selector) +
        ');s.value=' +
        JSON.stringify(String(value)) +
        ";s.dispatchEvent(new Event('change',{bubbles:true}));})()"
    );
  await select('.mobile-courses', newMajor.id);
  await ready("document.querySelector('.theme-editor h2').textContent==='Ngành kiểm thử nhân bản'");
  await click('Nhân bản cấu hình');
  await select('.picker-clone select', adminData.courses[0].major);
  await click('Sao chép');
  await saveDraft();
  await ready("document.querySelector('#notice').textContent.includes('Đã lưu bản nháp')");
  const catalog = await (
    await fetch(origin + '/api/admin/ui/majors', { headers: { cookie: cookie.join('=') } })
  ).json();
  assert.equal(catalog.records.find((r) => r.major === newMajor.id).draft.pack, catalog.packs[2].id);
  assert.equal(catalog.records.find((r) => r.major === newMajor.id).published, null);
  await cmd('Page.navigate', { url: origin + '/study' });
  await ready("!!document.querySelector('.subject-dashboard .lesson')");
  assert.ok(await js("document.querySelector('.subject-mascot').src.endsWith('/studio-linh-vat-tro-ly.png')"));
  console.log('Preview, lưu nháp, xuất bản và Dashboard học sinh: đạt');
  await cmd('Page.navigate', {url:origin+'/admin'});
  await ready("document.querySelector('.chat-unread-count')?.textContent==='1'");
  await js("document.querySelector('[data-action=chat]').click()");
  await ready("document.querySelector('.mail-row button > b')?.textContent==='1'");
  await js("document.querySelector('.mail-row button:last-child').click()");
  await ready("!!document.querySelector('.chat-bubble') && !document.querySelector('.chat-unread-count')");
  const threadPath = await js("document.querySelector('.chat-log').dataset.path");
  await js("document.querySelector('[data-action=compose-notice]').click()");
  await js("document.querySelector('#notice-body').value='Lịch ôn tập'; document.querySelector('[data-form=notice]').requestSubmit()");
  await ready("!document.querySelector('dialog[open]')");
  await js("document.querySelector('.admin-bell').click()");
  await js("document.querySelector('[data-action=compose-group-notice]').click()");
  await ready("document.querySelectorAll('input[name=scope][type=radio]').length===4");
  for (const scope of ['major','course','user','all']) {
    await js(`document.querySelector('input[name=scope][value=${scope}]').click()`);
    await ready(`document.querySelector('input[name=scope]:checked').value==='${scope}'`);
  }
  await ready("!document.querySelector('select[name=recipient]') && !document.querySelector('[data-form=notice] button[type=submit]').disabled");
  await js("document.querySelector('#notice-body').value='Thông báo toàn hệ thống'; document.querySelector('[data-form=notice]').requestSubmit()");
  await ready("!document.querySelector('dialog[open]')");
  await js("document.querySelector('.admin-bell').click()");
  await ready("document.querySelectorAll('#admin-notifications .sent-notice').length===2 && document.querySelector('.sent-notice')?.textContent.includes('Thông báo toàn hệ thống')");
  const [studentKey,studentValue] = studentCookie.split('=');
  await js("document.querySelector('[data-action=edit-notice]').click()");
  await ready("!!document.querySelector('[data-form=change-notice] textarea')");
  await js("document.querySelector('[data-form=change-notice] textarea').value='Lịch mới'; document.querySelector('[data-form=change-notice]').requestSubmit()");
  await ready("!document.querySelector('dialog[open]')");
  await js("document.querySelector('.admin-bell').click()");
  await ready("document.querySelector('.sent-notice p')?.textContent==='Lịch mới'");
  await js("document.querySelector('[data-action=delete-notice]').click()");
  await ready("!!document.querySelector('[data-remove=true]')");
  await js("document.querySelector('[data-remove=true] [data-action=close-modal]').click()");
  await ready("!document.querySelector('dialog[open]')");
  await cmd('Network.setCookie', {name:studentKey,value:studentValue,url:origin});
  await cmd('Page.navigate', {url:origin+'/study'});
  await ready("!!document.querySelector('[data-action=chat]') && !document.querySelector('dialog[open]')");
  await js("if(document.querySelector('.sidebar').hidden) document.querySelector('[data-action=sidebar]').click()");
  await js("if(!document.querySelector('.sidebar [data-action=menu]').matches('[aria-expanded=true]')) document.querySelector('.sidebar [data-action=menu]').click()");
  await js("document.querySelector('.major-toggle').click()");
  await ready("document.querySelector('.nav-major .course-accordion').inert");
  await js("document.querySelector('.major-toggle').click()");
  await ready("!document.querySelector('.nav-major .course-accordion').inert && document.querySelector('.nav-major .nav-entry').getBoundingClientRect().height>0");
  const reply = await fetch(origin+'/api'+threadPath,{method:'POST',headers:{cookie:cookie.join('='),'content-type':'application/json'},body:JSON.stringify({body:'Admin đã nhận'})});
  assert.equal(reply.status,200);
  await ready("document.querySelector('.chat-unread-count')?.textContent==='1'");
  await ready("document.querySelector('.user-notices .bell-count')?.textContent==='2'");
  const sentNotice = await fetch(origin+'/api/admin/notices',{method:'POST',headers:{cookie:cookie.join('='),'content-type':'application/json'},body:JSON.stringify({recipient:Number(threadPath.split('/').pop()),body:'Lịch kiểm tra'})});
  assert.equal(sentNotice.status,200);
  await ready("document.querySelector('.user-notices .bell-count')?.textContent==='3'");
  await js("document.querySelector('.user-notices .admin-bell').click()");
  await ready("document.querySelector('#user-notices-list')?.textContent.includes('Lịch kiểm tra')");
  await js("document.querySelector('#user-notices-list article button').click()");
  await ready("document.querySelector('.user-notices .bell-count')?.textContent==='2' && document.querySelector('.chat-unread-count')?.textContent==='1'");
  await js("document.querySelector('.nc-all').click()");
  await ready("!document.querySelector('.user-notices .bell-count') && document.querySelector('.chat-unread-count')");
  await js("document.querySelector('.nc-head button').click()");
  await ready("!document.querySelector('dialog.nc')");
  await js("document.querySelector('[data-action=chat]').click()");
  await ready("document.querySelector('.chat-log')?.textContent.includes('Admin đã nhận') && !document.querySelector('.chat-unread-count')");
  console.log('Huy hiệu chat admin và học sinh: đạt');
} finally {
  ws?.close();
  chrome.kill();
  server.closeAllConnections();
  server.close();
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}
