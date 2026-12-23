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
   await request(admin,'admin/users',{username,password,confirm:password,fullName:username==='firstgift'?'Nguyễn Hồng An':'Lê Minh Anh',role:'user',grants:[],coins:500});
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
  const users=(await request(admin,'admin/data')).users;
  const studentId=users.find(u=>u.username==='firstgift').id;
  const send=history+'/send';
  const delivery={code:'SCHOOL',version:discount.version,scope:'selected',recipients:[studentId],request:randomUUID()};
  const tickets=async who=>(await request(who,'notices?list=1')).items.filter(i=>i.ticket);
  await request(user,send,delivery,403);
  await request(admin,send,{...delivery,recipients:[users.find(u=>u.role==='admin').id]},409);
  assert.equal((await request(admin,send,delivery)).delivered,1);
  assert.equal((await request(admin,send,delivery)).delivered,1);
  assert.equal((await tickets(user)).length,1);
  assert.equal((await tickets(other)).length,0);
  const [notice]=await tickets(user);
  assert.equal(notice.ticket.name,'Nguyễn Hồng An');
  assert.equal(notice.ticket.code,'SCHOOL');
  assert.equal(notice.ticket.reward,'Giảm 30%');
  assert.equal(notice.seen,0);
  await request(user,'notices/read',{id:notice.id});
  assert.equal((await tickets(user))[0].seen,1);
  await request(user,send,undefined,403);
  assert.deepEqual(await request(admin,send),[studentId]);
  await request(admin,send,{...delivery,request:randomUUID(),scope:'all',recipients:[studentId]},409);
  const everyone={...delivery,request:randomUUID(),scope:'all',recipients:[]};
  assert.equal((await request(admin,send,everyone)).delivered,users.filter(u=>u.role==='user').length);
  assert.equal((await tickets(other))[0].ticket.name,'Lê Minh Anh');
  assert.equal((await tickets(admin)).length,0);
  assert.equal((await tickets(user)).length,2);
  const unread=await request(user,'notices?list=1&center=1&filter=unread');
  assert.equal(unread.items.length,1);
  assert.equal(unread.items[0].ticket.status,'active');
  await request(admin,'admin/notices',{recipient:studentId,body:'Tin mới'});
  await request(user,'notices/read',{all:true,through:unread.through});
  assert.equal((await request(user,'notices')).unread,1);
  assert.equal((await request(other,'notices')).unread,1);
  assert.equal((await request(user,'notices?list=1&center=1&filter=gift')).items.length,2);
  await request(user,history,undefined,403);
  await request(user,wallet,{...discount,price:0},409);
  assert.equal((await request(admin,history)).length,0);
  assert.equal((await request(user,wallet,discount)).balance,395);
  assert.equal((await request(user,wallet,discount)).balance,395);
  await preview('SCHOOL',user,409);
  assert.equal((await tickets(user))[0].ticket.available,false);
  assert.equal((await tickets(user))[0].ticket.status,"used");
  assert.equal((await tickets(other))[0].ticket.available,true);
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
  await request(admin,base+'/'+item.gift+'/send',{...everyone,request:randomUUID(),code:'ITEM',version:item.version+1},409);
  await request(admin,send,{...everyone,request:randomUUID()},409);
  await request(admin,history,{},200,'DELETE');
  assert.equal((await request(admin,history)).length,2);

  const buyer=await student('targetgift');
  const scoped={...config,kind:'targeted',code:'ONLYTECH',product:'tech'};
  for(const product of [undefined,'','unknown','kind:missing','category:Không có'])
   await request(admin,base,{...scoped,product},400);
  await request(admin,base,scoped);
  const offer=await preview(scoped.code,buyer);
  assert.equal(offer.product,'tech');
  assert.equal(offer.title,'Mèo công nghệ');
  const scopedPath=base+'/'+offer.id;
  await request(admin,scopedPath+'/send',{...everyone,request:randomUUID(),code:offer.code,version:offer.version});
  assert.equal((await tickets(buyer))[0].ticket.reward,'Giảm 30% cho Mèo công nghệ');
  const purchase={...await gift(scoped.code,buyer),id:'tech',price:105};
  await request(buyer,wallet,{...purchase,id:'champion',product:'champion'},409);
  await request(buyer,wallet,{...purchase,price:0},409);
  assert.deepEqual(await request(admin,scopedPath),[]);
  assert.equal((await request(buyer,wallet,purchase)).balance,395);
  assert.equal((await request(buyer,wallet,purchase)).balance,395);

  const batch=await request(admin,base,{...scoped,product:'kind:avatar',batch:2});
  for(const code of batch.codes)assert.equal((await preview(code)).product,'kind:avatar');
  const group=await gift(batch.codes[0]);
  const game=await stock();
  await request(admin,stockPath+'/memory',{...game,stock:3},200,'PUT');
  await request(user,wallet,{...group,id:'memory',price:175},409);
  await request(admin,base+'/'+group.gift,{...scoped,code:group.code,version:group.version,product:'kind:game'},200,'PUT');
  await request(user,wallet,{...group,id:'champion',price:105},409);
  const gameGift=await gift(group.code,buyer);
  assert.equal((await request(buyer,wallet,{...gameGift,id:'memory',price:175})).balance,220);

  const champion=(await request(admin,stockPath)).find(p=>p.id==='champion');
  await request(admin,stockPath+'/champion',{...champion,kind:'item',category:'Khung avatar',sale:101},200,'PUT');
  await request(admin,base,{...scoped,code:'FRAME',product:'category:Khung avatar'});
  const frame=await gift('FRAME');
  await request(user,wallet,{...await gift(batch.codes[1]),id:'champion',price:71},409);
  assert.equal((await request(user,wallet,{...frame,id:'champion',price:71})).balance,464);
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
 const server=await vite({configFile:false,esbuild:{jsx:'automatic'},server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
 globalThis.window={addEventListener(){}};globalThis.document={addEventListener(){}};
 globalThis.location={pathname:'/admin'};
 globalThis.matchMedia=()=>({matches:false});
 try{
  const {GiftCodes,statusOf,GiftTicket}=await server.ssrLoadModule('/frontend/gift-codes.tsx');
  const g={id:1,code:'LEARNING20',kind:'discount',percent:30,active:1,used:1,quantity:50,perUser:1,start:'2026-12-01',end:'2026-12-31'};
  assert.equal(statusOf(g,'2026-12-31'),'Mở');
  assert.equal(statusOf(g,'2027-01-01'),'Hết hạn');
  assert.equal(statusOf({...g,quantity:1},'2026-12-05'),'Hết lượt');
  assert.equal(statusOf({...g,active:0},'2026-12-05'),'Khóa');
  const html=renderToStaticMarkup(createElement(GiftCodes,{gifts:[g]}));
  assert.match(html,/aria-label="Khóa mã LEARNING20"/);
  assert.equal(html.match(/Giảm 30%/g).length,2);
  assert.match(html,/49 lượt/);assert.doesNotMatch(html,/Tải PNG|Mã vừa tạo/);
  assert.match(html,/Tặng/);
  const ticket=renderToStaticMarkup(createElement(GiftTicket,{ticket:{code:g.code,reward:'Giảm 30%',name:'Lê Minh Anh'}}));
  assert.match(ticket,/LEARNING20<\/b><span class="gc-owner">Lê Minh Anh/);
 }finally{await server.close();delete globalThis.location;delete globalThis.matchMedia;delete globalThis.window;delete globalThis.document}
});
