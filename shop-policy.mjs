const day=86400000,zone=25200000;
const dateOf=t=>Math.floor((t+zone)/day);
const weekOf=d=>d-(d+3)%7;
const prices={memory:100,tech:100,'block-blast':150,'stickman-hook':180,'geometry-dash':200,'drive-mad':250,'subway-dash':300,'arena-survivor':350};
const defaults={enabled:false,welcome:30,first:30,daily:20,count:3,quota:10,start:0,end:1440,
 kinds:['game','avatar','item'],five:10,seven:15,perfect:15,weekly:20,monthly:30,cap:2,tiers:{}};
function policy(get){
 const row=get('SELECT version,body FROM store_policy WHERE id=1');
 return {version:row?.version??0,...defaults,...JSON.parse(row?.body??'{}')};
}
export function welcomeBonus(get,owner,attempt){
 const cfg=policy(get);
 if(!cfg.enabled||!cfg.welcome)return 0;
 return get("SELECT 1 FROM attempts WHERE user=? AND id<>? AND ended IS NOT NULL AND mode IN ('training','testing') AND lesson IS NOT NULL LIMIT 1",owner,attempt)?0:cfg.welcome;
}
function metrics(query,time,days){
 const since=(dateOf(time)-days+1)*day-zone;
 const rows=query(`SELECT r.owner,cast((r.created+25200000)/86400000 AS INTEGER) d,
 sum(CASE WHEN r.amount>0 THEN r.amount ELSE 0 END) earned,
 sum(CASE WHEN r.amount<0 THEN -r.amount ELSE 0 END) spent,
 sum(CASE WHEN r.entry LIKE 'shop:%' THEN -r.amount ELSE 0 END) purchases
 FROM student_rewards r JOIN users u ON u.id=r.owner WHERE u.role='user' AND r.created>=?
 AND (r.entry GLOB 'earn:*' OR r.entry GLOB 'daily:*' OR r.entry GLOB 'weekly:*' OR r.entry GLOB 'monthly:*'
 OR r.entry GLOB 'streak:*' OR r.entry GLOB 'level:*' OR r.entry GLOB 'exchange:*' OR r.entry GLOB 'event:*'
 OR r.entry GLOB 'shop:*' OR r.entry GLOB 'play:*' OR r.entry GLOB 'community-week:*' OR r.entry GLOB 'welcome:*')
 GROUP BY r.owner,d`,since);
 const values=rows.map(r=>r.earned).filter(n=>n>0).sort((a,b)=>a-b);
 const n=values.length;
 const sum=k=>rows.reduce((s,r)=>s+r[k],0);
 return {days,n,median:n?Math.round((values[(n-1)>>1]+values[n>>1])/2):0,earned:sum('earned'),spent:sum('spent'),purchases:sum('purchases')};
}
export function manageShop({get,query,run,fail,transact},time,data,days){
 const read=()=>({cfg:policy(get),stats:metrics(query,time,days),products:query('SELECT id,title,kind,original,sale,version FROM shop_products WHERE archived=0 ORDER BY rowid').map(p=>({...p,suggested:prices[p.id]??null}))});
 if(!data)return read();
 return transact(()=>{
  const old=policy(get),cfg=data.cfg;
  const valid=(n,max,min=0)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
  if(!cfg||cfg.version!==old.version)fail(409,'Cấu hình đã thay đổi. Hãy tải lại.');
  if(typeof cfg.enabled!=='boolean'||!Array.isArray(cfg.kinds)||cfg.kinds.length>3||cfg.kinds.some(k=>!defaults.kinds.includes(k))||
    !Array.isArray(data.products)||!valid(cfg.welcome,10000)||!valid(cfg.count,100)||!valid(cfg.quota,100000)||
    !valid(cfg.start,1439)||!valid(cfg.end,1440)||cfg.end<=cfg.start||!valid(cfg.cap,20)||
    ['first','daily','five','seven','perfect','weekly','monthly'].some(k=>!valid(cfg[k],30)))fail(400,'Kiểm tra mức ưu đãi, giới hạn và giờ áp dụng.');
  const next=Object.fromEntries(Object.keys(defaults).map(k=>[k,cfg[k]]));
  next.tiers={...old.tiers};
  for(const p of data.products){
   if(!p||typeof p.id!=='string'||!valid(p.original,2147483647,1)||p.sale!==null&&!valid(p.sale,p.original-1,1)||!valid(p.tier,5))fail(400,'Giá bán phải dương và giá ưu đãi phải thấp hơn giá gốc.');
   const row=get('SELECT original,sale,version FROM shop_products WHERE id=? AND archived=0',p.id);
   if(!row||row.version!==p.version)fail(409,'Danh mục đã thay đổi. Hãy tải lại.');
   next.tiers[p.id]=p.tier;
   if(row.original!==p.original||row.sale!==p.sale)run('UPDATE shop_products SET original=?,sale=?,version=version+1 WHERE id=?',p.original,p.sale,p.id);
  }
  run('INSERT INTO store_policy VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET version=excluded.version,body=excluded.body',old.version+1,JSON.stringify(next));
  return read();
 });
}

// Shared by the wallet preview and the server-side purchase transaction.
export function shopPrices({get,query},owner,time,schedule){
 const c=policy(get);
 const tier=p=>c.tiers[p.id]??[80,150,250,400,700,Infinity].findIndex(n=>p.original<=n);
 if(!c.enabled)return p=>({...p,tier:tier(p)});
 const today=dateOf(time),week=weekOf(today),minute=Math.floor((time+zone)%day/60000);
 if(schedule&&c.daily&&c.count&&c.quota){
  const boundary=minute<c.start?c.start:minute<c.end?c.end:1440;
  schedule.refreshAt=today*day-zone+boundary*60000;
 }
 const used=query("SELECT source,stamp FROM store_used WHERE owner=? AND (source NOT LIKE 'daily:%' OR stamp>=?)",owner,today*day-zone);
 const redeemed=new Set(used.map(r=>r.source));
 const offers=[];
 function add(source,percent,label){
  if(percent&&!redeemed.has(source))offers.push({source,percent,label});
 }
 if(c.cap>used.filter(r=>r.stamp>=week*day-zone&&r.source.startsWith('award:')).length){
  if(c.five&&!redeemed.has('award:five')&&get("SELECT count(*) n FROM (SELECT DISTINCT course,lesson FROM attempts WHERE user=? AND ended IS NOT NULL AND lesson IS NOT NULL AND mode IN ('training','testing') LIMIT 5)",owner)?.n>=5)add('award:five',c.five,'Hoàn thành 5 bài');
  if(c.seven&&get("SELECT 1 FROM student_rewards WHERE owner=? AND entry='streak:7'",owner))add('award:seven',c.seven,'Chuỗi 7 ngày');
  if(c.perfect&&get("SELECT 1 FROM attempts WHERE user=? AND ended IS NOT NULL AND mode='testing' AND percent=100 LIMIT 1",owner))add('award:perfect',c.perfect,'Kiểm tra tuyệt đối');
  const dt=new Date(time+zone),month=i=>Date.UTC(dt.getUTCFullYear(),dt.getUTCMonth()+i,1)-zone;
  for(const [key,start,end,limit,percent,label] of [
   ['week',(week-7)*day-zone,week*day-zone,3,c.weekly,'Top 3 tuần trước'],
   ['month',month(-1),month(0),1,c.monthly,'Top 1 tháng trước']]){
   const source='award:'+key+':'+start;
   if(percent&&!redeemed.has(source)&&query(`SELECT r.owner FROM student_rewards r JOIN users u ON u.id=r.owner
    WHERE u.active=1 AND u.role='user' AND r.created>=? AND r.created<? AND r.amount>0 AND r.course IS NOT NULL
    GROUP BY r.owner ORDER BY sum(r.amount) DESC,r.owner LIMIT ?`,start,end,limit).some(r=>r.owner===owner))add(source,percent,label);
  }
 }
 const first=c.first&&!redeemed.has('first')&&!get("SELECT 1 FROM student_rewards r JOIN shop_products p ON r.entry='shop:'||p.id WHERE r.owner=? AND p.kind='game' AND r.amount<0 LIMIT 1",owner);
 const daily=new Set();
 if(c.daily&&c.count&&c.quota&&minute>=c.start&&minute<c.end){
  const pool=query('SELECT id,kind FROM shop_products WHERE active=1 AND archived=0 ORDER BY id').filter(p=>c.kinds.includes(p.kind));
  let seed=today;
  for(let i=pool.length-1;i>0;i--){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const j=seed%(i+1);
   [pool[i],pool[j]]=[pool[j],pool[i]];
  }
  const counts=new Map(query("SELECT source,count(*) n FROM store_used WHERE stamp>=? AND source LIKE ? GROUP BY source",today*day-zone,'daily:'+today+':%').map(r=>[r.source,r.n]));
  for(const p of pool.slice(0,c.count)){
   const source='daily:'+today+':'+p.id;
   if((counts.get(source)??0)<c.quota&&!redeemed.has(source))daily.add(p.id);
  }
 }
 return p=>{
  const list=[...offers];
  if(first&&p.kind==='game')list.unshift({source:'first',percent:c.first,label:'Game đầu tiên'});
  if(daily.has(p.id))list.unshift({source:'daily:'+today+':'+p.id,percent:c.daily,label:'Ưu đãi hôm nay'});
  const best=list.sort((a,b)=>b.percent-a.percent)[0];
  const price=best?Math.max(1,Math.round(p.original*(100-best.percent)/100)):p.price;
  const base={...p,tier:tier(p),basePrice:p.price};
  return price<p.price?{...base,price,sale:price,promo:best.label,source:best.source}:base;
 };
}
