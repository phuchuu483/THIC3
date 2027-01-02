import {fighters} from './pixel-pets.mjs';
import {createHash,randomBytes,scryptSync} from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';

test('Quản lý vật phẩm và huy hiệu theo tài khoản', async (t) => {
  process.env.STUDY_DB = ':memory:';
  process.env.HOST = '127.0.0.1';
  delete process.env.STUDY_ADMIN_PASSWORD;
  const { handleRequest, localStorageContext } = await import('./server.mjs');
  // Use temporary credentials for this in-memory test only.
  const {db,file}=localStorageContext();
  assert.equal(file,':memory:');
  function fixturePassword(username){
    const password=randomBytes(16).toString('hex');
    const salt=randomBytes(16).toString('hex');
    const hash=salt+':'+scryptSync(password,salt,64).toString('hex');
    db.prepare('UPDATE users SET password=? WHERE username=?').run(hash,username);
    return password;
  }
  const adminPassword=fixturePassword('admin');
  const studentPassword=fixturePassword('user');
  const newPassword=randomBytes(16).toString('hex');
  const server = createServer(handleRequest);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const login = async (username, password) => {
    const r = await fetch(origin + '/api/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    assert.equal(r.status, 200);
    return r.headers.get('set-cookie').split(';')[0];
  };
  const request = async (cookie, path, body, status = 200, method = body ? 'POST' : 'GET') => {
    const r = await fetch(origin + '/api' + path, {
      method,
      headers: { cookie, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    const result = await r.json();
    assert.equal(r.status, status, JSON.stringify(result));
    return result;
  };
  try {
    const admin = await login('admin', adminPassword),
      user = await login('user', studentPassword);
    const owner = (await request(admin, '/admin/chats')).find(row => row.username === 'user').id;
    const path='/admin/users/'+owner+'/rewards';
    await request(user,path,undefined,403);
    const start=await request(admin,path);
    const course=path+'?course='+start.course;
    const wallet=()=>request(user,'/student-rewards?course='+start.course);
    const product=v=>v.products.find(p=>p.id==='tech');
    const edit=(action,v,extra={},status=200)=>request(admin,course,{
      action,adminPassword,target:'tech',version:product(v).version,created:product(v).created,...extra
    },status);
    await edit('gift',start,{adminPassword:randomBytes(16).toString('hex')},403);
    const gift=await edit('gift',start);
    assert.equal(gift.coins,start.coins);
    assert.equal(product(gift).stock,product(start).stock-1);
    assert.equal(product(await wallet()).owned,true);
    await edit('gift',start,{},409);
    await edit('take',gift,{refund:true},400);
    const worn=await edit('wear',gift);
    assert.equal(product(await wallet()).equipped,true);
    const avatar=async()=> (await request(admin,'/admin/activity')).find(u=>u.id===owner).avatar;
    assert.equal(await avatar(),product(worn).image);
    assert.equal((await request(admin,'/admin/data')).users.find(u=>u.id===owner).avatar,product(worn).image);
    const cleared=await edit('default',worn);
    assert.equal(await avatar(),null);
    assert.equal(product(cleared).equipped,0);
    const removed=await edit('take',cleared);
    assert.equal(product(removed).stock,product(start).stock);
    assert.equal(product(await wallet()).owned,false);
    const buy=()=>request(user,'/student-rewards',{id:'tech'});
    await buy();
    const paid=await request(admin,path);
    const original=product(paid).paid;
    assert.equal(paid.coins,start.coins-original);
    const refunded=await edit('take',paid,{refund:true});
    assert.equal(refunded.coins,start.coins);
    assert.equal(refunded.rankCoins,start.rankCoins);
    assert.equal(refunded.rankPoints,start.rankPoints);
    assert.equal(refunded.points,start.points);
    await edit('take',paid,{refund:true},409);
    await buy();
    const kept=await edit('take',await request(admin,path));
    assert.equal(kept.coins,start.coins-original);
    const badge=(action,view)=>request(admin,course,{action,target:view.badges[0].image,version:view.badges[0].version,adminPassword});
    const grant=await badge('grant',kept);
    assert.equal((await wallet()).badges.items[0].earned,true);
    const deny=await badge('deny',grant);
    assert.equal((await wallet()).badges.items[0].earned,false);
    const reset=await badge('auto',deny);
    assert.equal(reset.badges[0].earned,start.badges[0].earned);
    assert.equal(reset.history.length,9);
    assert.ok(reset.history.every(h=>h.username==='admin'));
    const major=(await request(admin,'/admin/majors',{name:'Tin học quốc tế'})).id;
    const ic3=(await request(admin,'/admin/courses',{name:'IC3 Spark Level 3',major,size:25})).id;
    await request(admin,path+'?course='+ic3,undefined,409);
    const account=(await request(admin,'/admin/data')).users.find(u=>u.id===owner);
    await request(admin,'/admin/users/'+owner,{...account,active:true,grants:[...account.grants,ic3]},200,'PUT');
    const spark=path+'?course='+ic3;
    const ic3View=await request(admin,spark);
    assert.equal(ic3View.badges[0].image,'streak');
    await request(admin,spark,{action:'grant',target:'streak',version:0,adminPassword});
    assert.equal((await request(user,'/student-rewards?course='+ic3)).badges.items[0].earned,true);
    assert.equal((await wallet()).badges.items[0].mode,'auto');
    await request(admin,spark,{action:'deny',target:'streak',version:0,adminPassword},409);
    const catalog='/admin/achievements';
    await request(user,catalog,undefined,403);
    const definitions=await request(admin,catalog);
    assert.equal(definitions.length,8);
    const entry=definitions.find(d=>d.id==='inbound');
    const endpoint=catalog+'/'+entry.id;
    await request(admin,endpoint,{...entry,goal:0},400,'PUT');
    assert.ok(!('original' in entry || 'sale' in entry || 'price' in entry));
    const updated=await request(admin,endpoint,{...entry,scope:'course:'+ic3,metric:'manual',title:'Thử trao',stock:1},200,'PUT');
    assert.equal(updated.find(d=>d.id===entry.id).version,entry.version+1);
    assert.ok(!(await wallet()).badges.items.some(b=>b.image===entry.id));
    const adminView=await request(admin,spark);
    const custom=adminView.badges.find(b=>b.image===entry.id);
    assert.equal(custom.title,'Thử trao');
    assert.equal(custom.manual,true);
    await request(admin,spark,{action:'grant',target:entry.id,version:custom.version,adminPassword});
    const assigned=(await request(admin,catalog)).find(d=>d.id===entry.id);
    assert.equal(assigned.stock,0);
    await request(admin,endpoint,{version:entry.version},409,'DELETE');
    await request(admin,endpoint,{version:assigned.version},200,'DELETE');
    assert.ok(!(await request(admin,catalog)).some(d=>d.id===entry.id));
    assert.ok((await request(user,'/student-rewards?course='+ic3)).badges.items.find(b=>b.image===entry.id).earned);
    await t.test('Số dư và họ tên của tài khoản mới',async()=>{
      const account={username:'opening',fullName:'  Nguyễn  Minh Hạnh ',role:'user',password:newPassword,confirm:newPassword,grants:[]};
      const users='/admin/users';
      for(const invalid of [{points:-1},{coins:0.5},{fullName:'   '}]){
        await request(admin,users,{...account,...invalid},400);
      }
      const created=await request(admin,users,{...account,points:180,coins:27});
      const session=await login(account.username,account.password);
      const view=()=>request(session,'/student-rewards');
      const balance=await view();
      assert.equal(balance.points,180);
      assert.equal(balance.balance,27);
      assert.equal(balance.log.find(row=>row.title==='Xu ban đầu')?.amount,27);
      assert.ok(!balance.rankings.some(row=>row.id===created.id));
      await request(admin,users+'/'+created.id,{...account,password:'',confirm:'',coins:999,points:999},200,'PUT');
      assert.equal((await view()).balance,27);
      assert.equal((await view()).points,180);
      const profile=await request(session,'/profile',{fullName:'Lê  Gia An'});
      assert.equal(profile.last+' '+profile.first,'Lê Gia An');
      await request(admin,users,{...account,username:'no-credit',fullName:'An'});
      const empty=await request(await login('no-credit',account.password),'/student-rewards');
      assert.equal(empty.points,0);
      assert.equal(empty.balance,0);
      assert.deepEqual(empty.log,[]);
    });
    await t.test('Cửa hàng dùng chung, chỉ admin lưu ưu đãi, mua theo giá đã xác nhận',async()=>{
      const route='/admin/shop-policy?days=30';
      await request(user,route,undefined,403);
      const {cfg,products,stats}=await request(admin,route);
      assert.equal(stats.days,30);
      const memory=products.find(p=>p.id==='memory');
      const update={cfg:{...cfg,enabled:true,daily:0,first:30},products:[{...memory,original:100,sale:null,tier:1}]};
      await request(user,route,update,403);
      await request(admin,route,update);
      await request(admin,route,update,409);
      const current=await wallet();
      const game=current.products.find(p=>p.id==='memory');
      const pin=id=>request(user,'/student-rewards',{action:'goal',id});
      await request(user,'/student-rewards',{action:'goal',id:'missing'},409);
      assert.equal((await pin('memory')).balance,current.balance);
      assert.equal((await wallet()).products.find(p=>p.goal).id,'memory');
      assert.equal((await pin(null)).products.some(p=>p.goal),false);
      await pin('memory');
      assert.equal(game.price,70);
      assert.equal(game.basePrice,100);
      await request(user,'/student-rewards',{id:'memory',price:100},409);
      const result=await request(user,'/student-rewards',{id:'memory',price:70});
      assert.equal(result.balance,current.balance-70);
      assert.equal(result.products.find(p=>p.id==='memory').owned,true);
      assert.equal(result.products.some(p=>p.goal),false);
    });
    await t.test('Nhân vật mua riêng, tặng, thu hồi và kiểm tra quyền sở hữu',async()=>{
      const initial=await wallet();
      for(const id of ['pet-goku','pet-vegeta','skin-goku-4','skin-goku-5','pet-inuyasha','skin-inuyasha-1','pet-sesshomaru','skin-sesshomaru-1','pet-gogeta','skin-gogeta-1','skin-gogeta-2','skin-gogeta-3','pet-frieza','skin-frieza-1','skin-frieza-2','pet-cell','skin-cell-1','skin-cell-2','pet-ichigo',...Array.from({length:7},(_,i)=>'skin-ichigo-'+(i+1))]){
        const {image}=initial.products.find(p=>p.id===id);
        const response=await fetch(origin+image);
        assert.equal(response.status,200);
        assert.equal(response.headers.get('content-type'),'image/webp');
        const hash=createHash('sha256').update(new Uint8Array(await response.arrayBuffer())).digest('hex');
        assert.equal(image,'/assets/'+id+'.webp?v='+hash.slice(0,12));
      }
      const pets=initial.products.filter(p=>p.id.startsWith('pet-'));
      assert.deepEqual(pets.map(p=>p.id).sort(),fighters.map(p=>p.id).sort());
      const susanoo=pets.find(p=>p.id==='pet-susanoo');
      assert.equal(susanoo.price,500);
      assert.equal(susanoo.image,'/assets/susanoo-chibi.webp');
      assert.ok(pets.every(p=>p.category==='Nhân vật'&&!p.owned));
      const goku=pets.find(p=>p.id==='pet-goku');
      const buy=()=>request(user,'/student-rewards',{id:goku.id,price:goku.price});
      const paid=await buy();
      assert.equal(paid.products.find(p=>p.id===goku.id).image,goku.image);
      assert.equal(paid.balance,initial.balance-goku.price);
      assert.equal((await buy()).balance,paid.balance);
      const target='pet-vegeta';
      const access=async action=>{
        const p=(await request(admin,course)).products.find(p=>p.id===target);
        return request(admin,course,{action,adminPassword,target,version:p.version,created:p.created});
      };
      await access('gift');
      const granted=await wallet();
      assert.equal(granted.balance,paid.balance);
      assert.ok(granted.products.find(p=>p.id===target).owned);
      await access('take');
      const final=await wallet();
      assert.equal(final.products.find(p=>p.id===target).owned,false);
      assert.equal(final.products.find(p=>p.id===goku.id).owned,true);
    });
    await t.test('Skin cần nhân vật và toàn bộ bậc trước, kể cả khi đã thu hồi',async()=>{
      const account={username:'pet-skins',fullName:'Kiểm thử Skin',role:'user',password:newPassword,confirm:newPassword,grants:[],coins:5000};
      const created=await request(admin,'/admin/users',account);
      const student=await login(account.username,account.password);
      const buy=(id,status=200)=>request(student,'/student-rewards',{id,price:500},status);
      const endpoint='/admin/users/'+created.id+'/rewards';
      const manage=async action=>{
        const state=await request(admin,endpoint);
        const p=state.products.find(p=>p.id==='pet-goku');
        await request(admin,endpoint,{action,adminPassword,target:p.id,version:p.version,created:p.created});
      };
      await buy('skin-goku-1',409);
      await manage('gift');
      await buy('skin-goku-2',409);
      assert.equal((await buy('skin-goku-1')).balance,4500);
      assert.equal((await buy('skin-goku-1')).balance,4500);
      const sold=(await request(admin,'/admin/shop-products')).find(p=>p.id==='skin-goku-1');
      assert.equal(sold.purchases,1);
      assert.equal(sold.revenue,500);
      assert.equal((await buy('skin-goku-2')).balance,4000);
      await manage('take');
      await buy('skin-goku-3',409);
      await buy('skin-vegeta-1',409);
      await buy('skin-kurama-1',409);
      await buy('skin-susanoo-1',409);
      const result=await buy('pet-kurama');
      assert.equal(result.balance,3500);
      assert.equal(result.products.find(p=>p.id==='pet-kurama').owned,true);
      const pair=await buy('pet-susanoo');
      assert.equal(pair.balance,3000);
      assert.ok(pair.products.find(p=>p.id==='pet-susanoo').owned);
      assert.equal((await buy('skin-kurama-1')).balance,2500);
      assert.equal((await buy('skin-susanoo-1')).balance,2000);
      await buy('skin-minato-1',409);
      const baseOnly=await buy('pet-minato');
      assert.equal(baseOnly.balance,1500);
      assert.equal(baseOnly.products.find(p=>p.id==='skin-minato-1').owned,false);
      const chakra=await buy('skin-minato-1');
      assert.equal(chakra.balance,1000);
      assert.equal(chakra.products.find(p=>p.id==='skin-minato-1').owned,true);
      assert.equal((await buy('skin-minato-1')).balance,1000);
    });
    await t.test('Mèo mua Sấm trước Gió, không cần nhân vật gốc, không thu hai lần',async()=>{
      const account={username:'spirit-skins',fullName:'Kiểm thử linh thú',role:'user',password:newPassword,confirm:newPassword,grants:[],coins:5000};
      await request(admin,'/admin/users',account);
      const student=await login(account.username,account.password);
      const buy=id=>request(student,'/student-rewards',{id,price:500});
      const first=await buy('skin-spirit-cat-3');
      assert.equal(first.balance,4500);
      assert.deepEqual(first.products.filter(p=>p.id.includes('spirit-cat')&&p.owned).map(p=>p.id),['skin-spirit-cat-3']);
      assert.equal((await buy('skin-spirit-cat-3')).balance,4500);
      assert.equal((await buy('skin-spirit-cat-1')).balance,4000);
      assert.equal((await buy('pet-spirit-cat')).balance,3500);
    });
    await t.test('Nobita và Doraemon bán riêng từng skin, mua độc lập sau nhân vật gốc',async()=>{
      const account={username:'friend-skins',fullName:'Kiểm thử trang phục',role:'user',password:newPassword,confirm:newPassword,grants:[],coins:5000};
      await request(admin,'/admin/users',account);
      const student=await login(account.username,account.password);
      const buy=(id,status=200)=>request(student,'/student-rewards',{id,price:500},status);
      let balance=5000;
      for(const name of ['nobita','doraemon']){
        const ids=[4,2,3,1].map(row=>'skin-'+name+'-'+row);
        for(const id of ids)await buy(id,409);
        const base=await buy('pet-'+name);
        assert.equal(base.balance,balance-=500);
        for(const id of ids)assert.equal(base.products.find(p=>p.id===id).owned,false);
        for(const [i,id] of ids.entries()){
          const wallet=await buy(id);
          assert.equal(wallet.balance,balance-=500);
          assert.deepEqual(ids.map(key=>wallet.products.find(p=>p.id===key).owned),ids.map((_,j)=>j<=i));
          assert.equal((await buy(id)).balance,balance);
        }
      }
    });
    await t.test('Điều kiện nhân vật, skin, duyệt quà và chốt Top',async()=>{
      const {db}=(await import('./server.mjs')).localStorageContext();
      const base={channel:'claim',event:'Ngày hội',start:0,end:0,limit:1,hidden:false,match:'all',course:0,
        period:'month',metric:'coins',top:0,training:0,testing:0,score:0,streak:0};
      const catalog=async id=>(await request(admin,'/admin/shop-products')).find(p=>p.id===id);
      const route=id=>'/admin/reward-access/'+id;
      const save=async(id,rule,status=200)=>request(admin,route(id),{rule,version:(await catalog(id)).version},status,'PUT');
      const find=async id=>(await wallet()).products.find(p=>p.id===id);
      const post=(body,status)=>request(user,'/student-rewards',body,status);
      const id='pet-naruto';
      const initial=await catalog(id);
      const claim=async(id,status)=>post({id,version:(await catalog(id)).version,action:'claim-item'},status);
      await request(user,route(id),{version:initial.version,rule:base},403,'PUT');
      await save('memory',base,400);
      await save(id,{...base,limit:-1},400);
      await save(id,{...base,start:Date.now()+60000});
      await request(admin,route(id),{version:initial.version,rule:base},409,'PUT');
      await claim(id,409);
      await post({id},403);
      await request(admin,'/admin/giftcodes',{code:'NINJA',quantity:2,percent:30,active:true,kind:'product',product:id});
      await request(user,'/gift-preview',{code:'NINJA'},403);
      await save(id,{...base,channel:'code',hidden:true});
      assert.equal(await find(id),undefined);
      const offer=await request(user,'/gift-preview',{code:'NINJA'});
      await save(id,{...base,top:1,training:100000});
      await post({action:'gift',code:'NINJA',gift:offer.id,version:offer.version,kind:'product',request:'unique-request-001'},403);
      db.prepare("INSERT INTO student_rewards(owner,entry,title,amount,created) VALUES(?,'test:ranked','Test',50,?)").run(owner,Date.now());
      assert.equal((await find(id)).access.values.top,1);
      await claim(id,409);
      await save(id,{...base,top:1,training:100000,match:'any'});
      const before=(await wallet()).balance;
      assert.equal((await claim(id)).balance,before);
      await claim(id,409);
      assert.equal((await catalog(id)).stock,initial.stock-1);
      assert.equal((await catalog(id)).rule.issued,1);
      await save(id,{...base,channel:'locked',hidden:true});
      assert.equal((await find(id)).owned,true);
      await save(id,null);
      assert.equal((await find(id)).owned,true);
      const skin='skin-naruto-2';
      await save(skin,base);
      await claim(skin,409);
      const first='skin-naruto-1';
      await save(first,{...base,channel:'review'});
      const submit=()=>post({id:first,version:p.version,action:'request-item'});
      const p=await catalog(first);
      await submit();await submit();
      const pending=(await request(admin,route(first))).requests;
      assert.equal(pending.length,1);
      assert.equal((await find(first)).access.pending,true);
      await request(admin,route(first),pending[0]);
      assert.equal((await find(first)).access.pending,false);
      await submit();
      await request(admin,path,{action:'gift',target:first,adminPassword,version:p.version});
      assert.equal((await find(first)).owned,true);
      assert.equal((await request(admin,route(first))).issues[0].channel,'review');
      await claim(skin);
      const other=await login('no-credit',newPassword);
      await save(id,base);
      const full=await catalog(id);
      const entry={id,version:full.version,action:'claim-item'};
      await request(other,'/student-rewards',entry,409);
      assert.equal((await catalog(id)).stock,full.stock);
      await save(id,{...base,limit:2});
      await request(other,'/student-rewards',{...entry,version:(await catalog(id)).version});
      assert.equal((await catalog(id)).rule.issued,2);
      const codeId='pet-vegeto';
      await save(codeId,{...base,channel:'code',hidden:true});
      await request(admin,'/admin/giftcodes',{code:'FUSION',quantity:2,percent:30,active:true,kind:'product',product:codeId});
      const code=await request(user,'/gift-preview',{code:'FUSION'});
      await post({action:'gift',code:'FUSION',gift:code.id,version:code.version,kind:'product',request:'unique-request-002'});
      assert.equal((await find(codeId)).owned,true);
      await request(other,'/gift-preview',{code:'FUSION'},409);
      assert.equal((await catalog(codeId)).rule.issued,1);
      const auto='pet-sasuke';
      await save(auto,{...base,channel:'auto',top:1,end:Date.now()+60000});
      db.prepare("UPDATE store_rules SET body=json_set(body,'$.end',?) WHERE product=?").run(Date.now(),auto);
      assert.equal((await find(auto)).owned,true);
      assert.equal((await catalog(auto)).rule.issued,1);
      assert.equal((await catalog(auto)).rule.settled,true);
    });
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});
