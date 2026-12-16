import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';

test('Gift code: hạn dùng, phân quyền, đổi quà, kiểm tra giá, giới hạn và lịch sử',async()=>{
 const secret=randomUUID();
 process.env.STUDY_ADMIN_PASSWORD=secret;
 process.env.STUDY_DB=':memory:';
 process.env.HOST='127.0.0.1';
 const {handleRequest}=await import('./server.mjs');
 const server=createServer(handleRequest);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port+'/api/';
 async function request(cookie,path,data,status=200,method=data?'POST':'GET'){
  const res=await fetch(url+path,{method,headers:{cookie,'content-type':'application/json'},body:JSON.stringify(data)});
  const result=await res.json();
  assert.equal(res.status,status,JSON.stringify(result).slice(0,200));
  return path==='login'?res.headers.get('set-cookie').split(';')[0]:result;
 }
 try{
  const admin=await request('','login',{username:'admin',password:secret});
  const base='admin/giftcodes',wallet='student-rewards';
  async function student(username){
   const password=randomUUID();
   await request(admin,'admin/users',{username,password,confirm:password,fullName:'Học sinh',role:'user',grants:[],coins:500});
   return request('','login',{username,password});
  }
  const user=await student('firstgift'),other=await student('secondgift');
  const config={code:'SCHOOL',quantity:2,percent:30,active:true};
  const preview=(code,who=user,status=200)=>request(who,'gift-preview',{code},status);
  const gift=async(code,who=user)=>{
   const g=await preview(code,who);
   return {action:'gift',code:g.code,gift:g.id,kind:g.kind,version:g.version,request:randomUUID()};
  };
  await request(user,base,config,403);
  await request(admin,base,{...config,start:'2027-02-30'},400);
  await request(admin,base,{...config,code:'PAST',end:'2020-01-01'});
  await preview('PAST',user,400);
  await request(admin,base,{...config,code:'FUTURE',start:'2099-01-01'});
  await preview('FUTURE',user,400);
  const {codes}=await request(admin,base,{...config,batch:10});
  assert.equal(new Set(codes).size,10);
  await request(admin,base,config);
  await request(admin,base,config,409);
  const discount={...await gift(' school '),id:'tech',price:105};
  const history=base+'/'+discount.gift;
  await request(user,history,undefined,403);
  await request(user,wallet,{...discount,price:0},409);
  assert.equal((await request(admin,history)).length,0);
  assert.equal((await request(user,wallet,discount)).balance,395);
  assert.equal((await request(user,wallet,discount)).balance,395);
  await preview('SCHOOL',user,409);
  await request(other,wallet,{...await gift('SCHOOL',other),id:'tech',price:105});
  assert.equal((await request(admin,history)).length,2);
  assert.equal((await request(admin,'admin/data')).giftcodes.find(g=>g.code==='SCHOOL').used,2);
  await request(admin,base,{...config,code:'COINS',kind:'coins',coins:70,perUser:2});
  const bonus=await gift('COINS');
  for(const value of await Promise.all([request(user,wallet,bonus),request(user,wallet,bonus)]))assert.equal(value.balance,465);
  assert.equal((await request(user,wallet,await gift('COINS'))).balance,535);
  await preview('COINS',other,409);
  await request(admin,base,{...config,code:'ITEM',kind:'product',product:'memory'});
  const item=await gift('ITEM');
  const stockPath='admin/shop-products';
  const stock=async()=> (await request(admin,stockPath)).find(p=>p.id==='memory');
  const product=await stock();
  await request(admin,stockPath+'/memory',{...product,stock:0},200,'PUT');
  await request(user,wallet,item,409);
  assert.equal((await request(admin,base+'/'+item.gift)).length,0);
  await request(admin,stockPath+'/memory',{...await stock(),stock:1},200,'PUT');
  const result=await request(user,wallet,item);
  assert.equal(result.balance,535);
  assert.ok(result.products.find(p=>p.id==='memory').owned);
  await preview('ITEM',user,409);
  await request(admin,base+'/'+item.gift,{active:false},200,'PATCH');
  await preview('ITEM',other,400);
  await request(admin,history,{},200,'DELETE');
  assert.equal((await request(admin,history)).length,2);
 }finally{server.closeAllConnections();server.close()}
});

test('Mã cũ giữ hạn mức và áp dụng một lượt cho mỗi tài khoản',async()=>{
 const {DatabaseSync}=await import('node:sqlite');
 const {readFileSync}=await import('node:fs');
 const {giftService}=await import('./gift-codes.mjs');
 const db=new DatabaseSync(':memory:');
 const sql=readFileSync(new URL('./cloud/gift-codes.sql',import.meta.url),'utf8');
 db.exec(sql.split(';')[0]);
 db.exec("INSERT INTO gift_codes(code,percent,quantity) VALUES ('LEARNING20',30,1); CREATE TABLE shop_products(id TEXT,title TEXT);");
 db.exec(sql);db.exec(sql);
 const svc=giftService({query:(q,...args)=>db.prepare(q).all(...args),get:(q,...args)=>db.prepare(q).get(...args)});
 const [g]=svc.list();
 assert.equal(g.used,0);assert.equal(g.quantity,1);assert.equal(g.perUser,1);
 assert.equal(svc.preview(1,g.code).percent,30);
 db.close();
});

test('Bảng mã và vé hiển thị cùng ưu đãi, trạng thái tính cả ngày cuối',async()=>{
 const {createServer:vite}=await import('vite');
 const {createElement}=await import('react');
 const {renderToStaticMarkup}=await import('react-dom/server');
 const server=await vite({configFile:false,esbuild:{jsx:'automatic'},server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true}});
 globalThis.window={addEventListener(){}};globalThis.document={addEventListener(){}};
 globalThis.location={pathname:'/admin'};
 globalThis.matchMedia=()=>({matches:false});
 try{
  const {GiftCodes,statusOf}=await server.ssrLoadModule('/frontend/gift-codes.tsx');
  const g={id:1,code:'LEARNING20',kind:'discount',percent:30,active:1,used:1,quantity:50,perUser:1,start:'2026-12-01',end:'2026-12-31'};
  assert.equal(statusOf(g,'2026-12-31'),'Mở');
  assert.equal(statusOf(g,'2027-01-01'),'Hết hạn');
  assert.equal(statusOf({...g,quantity:1},'2026-12-05'),'Hết lượt');
  assert.equal(statusOf({...g,active:0},'2026-12-05'),'Khóa');
  const html=renderToStaticMarkup(createElement(GiftCodes,{gifts:[g]}));
  assert.equal(html.match(/LEARNING20/g).length,2);
  assert.equal(html.match(/Giảm 30%/g).length,2);
  assert.match(html,/49 lượt/);assert.match(html,/Tải PNG/);
 }finally{await server.close();delete globalThis.location;delete globalThis.matchMedia;delete globalThis.window;delete globalThis.document}
});
