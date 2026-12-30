// Isolated local regression check. Provide PLAYWRIGHT_PATH or install playwright locally.
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {once} from 'node:events';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
process.env.STUDY_DB=':memory:';
process.env.HOST='127.0.0.1';
delete process.env.STUDY_ADMIN_PASSWORD;
const {handleRequest,closeDatabase}=await import('./server.mjs');
const server=createServer(handleRequest).listen(0,'127.0.0.1');
await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({channel:'chrome',headless:true});
 for(const [username,password,width] of [['user','UserLocal2026!',390],['admin','1',1366]]){
  const page=await browser.newPage({viewport:{width,height:820},serviceWorkers:'block'});
  page.setDefaultTimeout(8000);
  const errors=[],paths=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,150))});
  page.on('request',r=>paths.push(new URL(r.url()).pathname));
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  page.on('response',r=>{if(r.status()>=400)console.log(new URL(r.url()).pathname,r.status())});
  await page.goto(origin);
  await page.locator('#sky-account').waitFor();
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('.sky-login')).getPropertyValue('--unit')!=='');
  assert.ok(!paths.some(p=>/signed-in-|learning-|admin-panels-|interface-/.test(p)));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.evaluate(()=>document.fonts.ready);
  const geometry=()=>page.evaluate(()=>Array.from(document.querySelectorAll('.sky-login,.sky-login header,.sky-card,.sky-field,.sky-submit,.sky-options'),el=>{
   const {width,height,x,y}=el.getBoundingClientRect();
   return [width,height,x,y].map(Math.round);
  }));
  const before=await geometry();
  const fallback=await page.addStyleTag({url:origin+'/style.css'});
  await page.evaluate(()=>document.fonts.ready);
  assert.deepEqual(await geometry(),before,'Login layout differs from full CSS');
  await fallback.evaluate(el=>el.remove());
  await page.locator('#sky-account').fill(username);
  await page.locator('#sky-password').fill(password);
  await page.locator('.sky-submit').click();
  if(username==='user'){
   const dialog=page.locator('.sky-pin-dialog');
   await dialog.waitFor();
   await dialog.locator('input').first().pressSequentially('24682468');
   await dialog.locator('button[type=submit]').click();
  }
  await page.waitForURL(origin+(username==='admin'?'/admin':'/study'));
  await page.locator('.layout').first().waitFor();
  assert.ok(paths.some(p=>p.includes('/interface-')));
  if(username==='admin'){
   const button=page.locator('[data-tab=questions]').first();
   const bank=page.waitForResponse(r=>r.url().endsWith('/admin/data?section=questions'));
   await button.evaluate(el=>el.click());
   assert.ok((await (await bank).json()).length>0);
   await page.waitForFunction(()=>document.querySelector('h1')?.textContent?.includes('câu hỏi'));
  }
  assert.deepEqual(errors,[]);
  console.log(username,width,'OK');
  await page.close();
 }
}finally{
 await browser?.close();
 server.closeAllConnections();server.close();closeDatabase();
}
