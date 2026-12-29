import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createServer as createVite} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

test('Popup tạo PIN cần nhập lại, popup đăng nhập chỉ cần một mã',async t=>{
 const vite=await createVite({configFile:false,esbuild:{jsx:'automatic'},server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
 t.after(()=>vite.close());
 const {PinDialog,fillPin}=await vite.ssrLoadModule('/frontend/pin-dialog.tsx');
 const render=(setup,problem='')=>renderToStaticMarkup(createElement(PinDialog,{setup,username:'user',problem,busy:false}));
 const setup=render(true),login=render(false,'Còn 2 lần thử');
 assert.match(setup,/Tạo mã PIN/);
 assert.match(setup,/name="confirm"/);
 assert.equal(setup.match(/name="confirm"/g).length,4);
 assert.equal(setup.match(/type="password"/g).length,8);
 assert.equal(login.match(/type="password"/g).length,4);
 assert.match(login,/Nhập mã PIN/);
 assert.doesNotMatch(login,/name="confirm"/);
 assert.match(login,/Dùng mật khẩu/);
 assert.match(login,/Quên mã PIN/);
 assert.match(login,/role="alert">Còn 2 lần thử/);
 for(const html of [setup,login]){
  assert.equal(html.match(/pattern="\[0-9\]"/g).length,html.match(/type="password"/g).length);
  assert.equal(html.match(/name="pin"/g).length,4);
  assert.match(html,/maxlength="1"/i);
  assert.match(html,/inputMode="numeric"/i);
 }
 let focus=0;
 const cells=Array.from({length:8},(_,i)=>({
  form:{querySelectorAll:()=>cells},name:i<4?'pin':'confirm',value:'',focus(){focus=i}
 }));
 for(const digit of '0123')fillPin(cells[focus],digit);
 assert.equal(focus,4);
 assert.equal(cells.map(c=>c.value).join(''),'0123');
 fillPin(cells[0],'01a23456');
 assert.equal(focus,4);
 assert.equal(cells[4].value,'');
 fillPin(cells[4],'0123');
 assert.equal(cells.map(c=>c.value).join(''),'01230123');
});

test('PIN học sinh giới hạn theo tài khoản và chỉ tạo phiên khi xác thực thành công',async t=>{
 process.env.STUDY_DB=':memory:';
 process.env.HOST='127.0.0.1';
 delete process.env.STUDY_ADMIN_PASSWORD;
 const {handleRequest,localStorageContext,closeDatabase}=await import('./server.mjs');
 const {db}=localStorageContext();
 const server=createServer(handleRequest);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>{server.close();closeDatabase()});
 const origin='http://127.0.0.1:'+server.address().port;
 async function login(data,status=200){
  const res=await fetch(origin+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({username:'user',...data})});
  const body=await res.json();
  assert.equal(res.status,status,body.error);
  const cookie=res.headers.get('set-cookie');
  if(!body.role)assert.equal(cookie,null);
  return {body,cookie};
 }
 const password={action:'password',password:'UserLocal2026!'};
 const create={...password,action:'set-pin',pin:'0123',confirm:'0123'};
 const pin={action:'pin',pin:'0123'};
 const wrong={action:'pin',pin:'1234'};
 const status=async()=> (await login({action:'pin-status'})).body.step;
 assert.equal((await login(password)).body.step,'setup');
 assert.equal((await login(create)).body.role,'user');
 assert.equal((await login(wrong)).body.remaining,4);
 const {cookie}=await login({...pin,remember:true});
 assert.match(cookie,/Max-Age=2592000/i);
 const session=await fetch(origin+'/api/session',{headers:{cookie:cookie.split(';')[0]}});
 assert.equal((await session.json()).user.username,'user');
 const attempts=await Promise.all(Array.from({length:8},()=>login(wrong)));
 assert.deepEqual(attempts.map(r=>r.body.remaining).filter(n=>n!==undefined).sort(),[0,1,2,3,4]);
 assert.equal(await status(),'password');
 assert.equal((await login(pin)).body.step,'password');
 assert.equal((await login(password)).body.role,'user');
 assert.equal(await status(),'pin');
 assert.equal((await login({...password,resetPin:true})).body.step,'setup');
 await login({...create,pin:'5678',confirm:'5678'});
 assert.equal((await login(pin)).body.remaining,4);
 assert.equal((await login({...pin,pin:'5678'})).body.role,'user');
 db.exec("UPDATE users SET active=0 WHERE username='user'");
 assert.equal((await login({...pin,pin:'5678'})).body.step,'password');
 db.exec("UPDATE users SET active=1,password=(SELECT password FROM users WHERE username='admin') WHERE username='user'");
 assert.equal(await status(),'password');
 assert.equal((await login({...pin,pin:'5678'})).body.step,'password');
 assert.equal((await login({...password,password:'1'})).body.step,'setup');
});
