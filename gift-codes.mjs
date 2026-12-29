import {rewardAccess} from './reward-access.mjs';
import {checkSkinPurchase} from './pixel-pets.mjs';
import {randomBytes} from 'node:crypto';
import {discountLabel,groupName,matchesTarget} from './gift-target.mjs';

const view=`SELECT g.*,coalesce(o.kind,'discount') kind,coalesce(o.coins,0) coins,o.product,p.title,
 coalesce(o.start,'') start,coalesce(o.end,'') end,coalesce(o.perUser,1) perUser,coalesce(o.version,0) version,
 (SELECT count(*) FROM gift_claims WHERE gift=g.id) used
 FROM gift_codes g LEFT JOIN gift_options o ON o.gift=g.id LEFT JOIN shop_products p ON p.id=o.product
 WHERE coalesce(o.archived,0)=0`;
const day=()=>new Date(Date.now()+25200000).toISOString().slice(0,10);
const valid=s=>s===''||typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s);
export function giftService({query,get,run,transact,fail}){
 const access=rewardAccess({query,get,run,transact,fail});
 const list=()=>query(view+' ORDER BY g.id DESC');
 function targetExists(target,available=false){
  const where=' FROM shop_products WHERE archived=0'+(available?' AND active=1 AND stock>0':'');
  if(groupName(target))return query('SELECT id,kind,category'+where).some(p=>matchesTarget(target,p));
  return !!get('SELECT 1'+where+' AND id=?',target);
 }
 function manage(method,id,d){
  if(method==='GET'&&id){
   return query(`SELECT c.code,c.created,c.reward,u.username,trim(u.last||' '||u.first) name FROM gift_claims c
    LEFT JOIN users u ON u.id=c.owner WHERE c.gift=? ORDER BY c.id DESC`,id);
  }
  return transact(()=>{
   const old=id===null?null:get(view+' AND g.id=?',id);
   if(id!==null&&!old)fail(404,'Không tìm thấy mã.');
   if(old&&d.version!==undefined&&old.version!==d.version)fail(409,'Mã đã thay đổi. Hãy tải lại danh sách.');
   if(old&&method==='DELETE'){
    if(!old.used)run('DELETE FROM gift_codes WHERE id=?',id);
    else{
     run('UPDATE gift_codes SET active=0 WHERE id=?',id);
     run("INSERT INTO gift_options(gift,kind,perUser,archived) VALUES(?,'discount',1,1) ON CONFLICT(gift) DO UPDATE SET archived=1",id);
    }
    return {};
   }
   if(typeof d.active!=='boolean')fail(400,'Trạng thái không hợp lệ.');
   if(old&&method==='PATCH'){
    run('UPDATE gift_codes SET active=? WHERE id=?',+d.active,id);
    run("INSERT INTO gift_options(gift,kind,perUser) VALUES(?,'discount',1) ON CONFLICT(gift) DO UPDATE SET version=version+1",id);
    return {active:+d.active};
   }
   if(method!==(old?'PUT':'POST'))fail(405,'Phương thức không hỗ trợ.');
   const {start='',end='',perUser=1,quantity,batch=1}=d;
   const targeted=d.kind==='targeted';
   const kind=targeted||d.kind===undefined?'discount':d.kind;
   if(!Number.isInteger(batch)||batch<1||batch>100||old&&batch!==1)fail(400,'Mỗi lần chỉ tạo từ 1 đến 100 mã.');
   if(!valid(start)||!valid(end)||start&&end&&start>end)fail(400,'Khoảng ngày không hợp lệ.');
   if(!Number.isSafeInteger(quantity)||quantity<(old?.used??0)||!Number.isSafeInteger(perUser)||perUser<1)
    fail(400,'Kiểm tra số lượt và giới hạn mỗi tài khoản. Tổng lượt không được thấp hơn số đã dùng.');
   const percent=kind==='discount'?d.percent:100,coins=kind==='coins'?d.coins:0,product=kind==='product'||targeted?d.product:null;
   if(targeted&&(typeof product!=='string'||!product||!targetExists(product)))
    fail(400,'Vui lòng chọn nhóm hoặc sản phẩm còn trong cửa hàng.');
   if(!['discount','coins','product'].includes(kind)||!Number.isFinite(percent)||percent<=0||percent>100)
    fail(400,'Mức giảm phải lớn hơn 0 và tối đa 100%.');
   if(kind==='coins'&&(!Number.isSafeInteger(coins)||coins<1||coins>2147483647))fail(400,'Số xu không hợp lệ.');
   if(kind==='product'&&(typeof product!=='string'||!get('SELECT 1 FROM shop_products WHERE id=? AND archived=0',product)))
    fail(400,'Vui lòng chọn vật phẩm còn trong danh mục.');
   const codes=[];
   for(let i=0;i<batch;i++){
    const code=batch>1?randomBytes(7).toString('hex').toUpperCase():String(d.code??'').trim().toUpperCase();
    if(!/^[A-Z0-9_-]{1,64}$/.test(code))fail(400,'Mã phải có 1–64 ký tự A–Z, số, gạch ngang hoặc gạch dưới.');
    if(get('SELECT 1 FROM gift_codes WHERE code=? AND id IS NOT ?',code,id))fail(409,'Mã đã tồn tại hoặc đã lưu trữ.');
    if(old)run('UPDATE gift_codes SET code=?,percent=?,quantity=?,active=? WHERE id=?',code,percent,quantity,+d.active,id);
    const key=old?id:Number(run('INSERT INTO gift_codes(code,percent,quantity,active) VALUES(?,?,?,?)',code,percent,quantity,+d.active).lastInsertRowid);
    run(`INSERT INTO gift_options(gift,kind,coins,product,start,end,perUser) VALUES(?,?,?,?,?,?,?)
     ON CONFLICT(gift) DO UPDATE SET kind=excluded.kind,coins=excluded.coins,product=excluded.product,
     start=excluded.start,end=excluded.end,perUser=excluded.perUser,version=version+1`,key,kind,coins,product,start,end,perUser);
    codes.push(code);
   }
   return {codes};
  });
 }
 function send(id,d){
  return transact(()=>{
   if(typeof d.request!=='string'||!/^[a-z0-9-]{16,64}$/i.test(d.request))fail(400,'Thiếu mã gửi vé.');
   const prior=get('SELECT delivered FROM notice_history h JOIN gift_tickets t ON h.id=t.history WHERE t.request=?',d.request);
   if(prior)return {viewers:[],delivered:prior.delivered};
   const g=get(view+' AND g.id=?',id);
   if(!g||g.version!==d.version||g.code!==d.code)fail(409,'Mã đã thay đổi. Vui lòng làm mới danh sách.');
   if(!g.active||g.used>=g.quantity||g.end&&g.end<day()||g.start>day())fail(409,'Chỉ có thể tặng mã đang mở và còn lượt.');
   if(g.kind==='discount'&&g.product&&!targetExists(g.product,true))fail(409,'Không còn sản phẩm áp dụng mã.');
   if(g.kind==='product'&&!get('SELECT 1 FROM shop_products WHERE id=? AND archived=0 AND active=1 AND stock>0',g.product))
    fail(409,'Vật phẩm đang khóa hoặc hết hàng.');
   const all=d.scope==='all';
   if(!all&&(d.scope!=='selected'||!Array.isArray(d.recipients)||!d.recipients.length||!d.recipients.every(n=>Number.isSafeInteger(n)&&n>0)))
    fail(400,'Hãy chọn học sinh nhận vé.');
   const args=all?[]:[JSON.stringify(d.recipients)];
   const where=" FROM users WHERE role='user'"+(all?'':' AND id IN (SELECT value FROM json_each(?))');
   const students=query('SELECT id,username'+where,...args);
   if(!students.length||!all&&students.length!==new Set(d.recipients).size)fail(409,'Danh sách học sinh đã thay đổi. Hãy tải lại.');
   // Older clients send [] for all. When a roster is provided, send only if it still matches.
   if(all&&d.recipients?.length){
    const confirmed=new Set(d.recipients);
    if(students.length!==confirmed.size||students.some(u=>!confirmed.has(u.id)))
     fail(409,'Danh sách học sinh đã thay đổi. Hãy tải lại trước khi gửi.');
   }
   const reward=g.kind==='discount'?discountLabel(g):g.kind==='coins'?g.coins.toLocaleString('vi-VN')+' xu':g.title;
   const body='Bạn được tặng Gift code '+g.code+' · '+reward;
   const audience=all?'Tất cả học sinh':students.length===1?students[0].username:students.length+' học sinh đã chọn';
   const sent=Date.now();
   const history=Number(run('INSERT INTO notice_history(body,sent,audience,delivered) VALUES(?,?,?,?)',body,sent,audience,students.length).lastInsertRowid);
   run('INSERT INTO gift_tickets(history,request,gift,code,reward,expires) VALUES(?,?,?,?,?,?)',history,d.request,id,g.code,reward,g.end);
   run('INSERT INTO user_notices(recipient,body,sent,history_id) SELECT id,?,?,?'+where,body,sent,history,...args);
   return {viewers:students.map(u=>u.id),delivered:students.length};
  });
 }
 function check(owner,code){
  const g=get(view+' AND g.code=?',String(code??'').trim().toUpperCase());
  const today=day();
  if(!g||!g.active)fail(400,'Mã không tồn tại hoặc đã khóa.');
  if(g.start>today)fail(400,'Mã chưa đến ngày sử dụng.');
  if(g.end&&g.end<today)fail(400,'Mã đã hết hạn.');
  if(g.used>=g.quantity)fail(409,'Mã đã hết lượt.');
  if(get('SELECT count(*) n FROM gift_claims WHERE gift=? AND owner=?',g.id,owner).n>=g.perUser)
   fail(409,'Bạn đã sử dụng hết lượt của mã này.');
  if(g.kind==='product'){
   if(!get('SELECT 1 FROM shop_products WHERE id=? AND active=1 AND archived=0 AND stock>0',g.product))fail(409,'Vật phẩm chưa có sẵn.');
   if(get('SELECT 1 FROM student_rewards WHERE owner=? AND entry=?',owner,'shop:'+g.product))fail(409,'Bạn đã sở hữu vật phẩm này.');
  }
  return g;
 }
 function preview(owner,code){
  const {id,kind,percent,coins,title,product,version,code:normalized}=check(owner,code);
  if(kind==='product')access.authorize(product,owner,'code',Date.now(),false);
  if(kind==='discount'&&product&&!targetExists(product,true))fail(409,'Không còn sản phẩm áp dụng mã.');
  return {id,kind,percent,coins,title,product,version,code:normalized};
 }
 function claim(owner,d){
  return transact(()=>{
   const {request}=d;
   if(typeof request!=='string'||!/^[a-z0-9-]{16,64}$/i.test(request))fail(400,'Thiếu mã giao dịch.');
   if(get('SELECT 1 FROM gift_claims WHERE owner=? AND request=?',owner,request))return;
   const g=check(owner,d.code);
   if(g.id!==d.gift||g.kind!==d.kind||g.version!==d.version)fail(409,'Mã đã thay đổi. Vui lòng kiểm tra lại.');
   const now=Date.now();
   let reward;
   if(g.kind==='coins'){
    reward=g.coins+' xu';
    run('INSERT INTO student_rewards(owner,entry,title,amount,created) VALUES(?,?,?,?,?)',owner,'gift:'+request,'Gift code · '+g.code,g.coins,now);
   }else{
    const discount=g.kind==='discount';
    const id=discount?d.id:g.product;
    const p=typeof id==='string'&&get('SELECT *,coalesce(sale,original) price FROM shop_products WHERE id=? AND active=1 AND archived=0 AND stock>0',id);
    if(!p)fail(409,'Vật phẩm không còn khả dụng.');
    checkSkinPurchase(id,owner,get,fail);
    if(discount&&!matchesTarget(g.product,p))fail(409,'Mã giảm giá không áp dụng cho sản phẩm này.');
    if(get('SELECT 1 FROM student_rewards WHERE owner=? AND entry=?',owner,'shop:'+id))fail(409,'Bạn đã sở hữu vật phẩm này.');
    access.authorize(id,owner,discount?'buy':'code',now);
    const cost=discount?Math.round(p.price*(100-g.percent)/100):0;
    if(discount&&cost!==d.price)fail(409,'Giá đã thay đổi. Vui lòng chọn lại vật phẩm.');
    if(get('SELECT amount FROM coin_balance WHERE owner=?',owner).amount<cost)fail(400,'Không đủ xu.');
    run('UPDATE shop_products SET stock=stock-1,version=version+1 WHERE id=?',id);
    run('INSERT INTO student_rewards(owner,entry,title,amount,created) VALUES(?,?,?,?,?)',owner,'shop:'+id,p.title,-cost,now);
    reward=discount?p.title+' · Giảm '+g.percent+'% · Trả '+cost+' xu':p.title;
   }
   run('INSERT INTO gift_claims(gift,owner,code,reward,created,request) VALUES(?,?,?,?,?,?)',g.id,owner,g.code,reward,now,request);
  });
 }
 return {list,manage,preview,claim,send};
}
