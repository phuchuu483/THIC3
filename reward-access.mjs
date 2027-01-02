import {fighters,skins,missingSkinRequirement} from './pixel-pets.mjs';
import {rankingQuery} from './cloud/reads.mjs';

const supported=new Set([...fighters,...skins].map(p=>p.id));
const channels=['buy','claim','code','admin','review','auto','locked'];
const targets={top:100000,training:100000,testing:100000,score:100,streak:36500};
const ruleSelect=`SELECT r.*,(SELECT count(*) FROM store_issues i WHERE i.product=r.product) issued FROM store_rules r`;
const decode=row=>({...JSON.parse(row.body),issued:row.issued,settled:!!row.settled});
const validNumber=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;

export function rewardAccess({query,get,run,transact,fail,clock=Date.now}){
 function save(id,{version,rule}){
  if(!supported.has(id))fail(400,'Chỉ áp dụng cho nhân vật và skin.');
  return transact(()=>{
   const p=get('SELECT version FROM shop_products WHERE id=? AND archived=0',id);
   if(!p||p.version!==version)fail(409,'Vật phẩm đã thay đổi. Hãy tải lại.');
   if(rule===null)run('DELETE FROM store_rules WHERE product=?',id);
   else{
    const {channel,event,start,end,limit,period,metric,match,hidden,course}=rule??{};
    if(!channels.includes(channel)||typeof event!=='string'||event.length>80||
      !validNumber(start,4102444800000)||!validNumber(end,4102444800000)||(end&&end<=start)||
      !validNumber(limit,2147483647)||!validNumber(course,2147483647)||(course&&!get('SELECT id FROM courses WHERE id=?',course))||
      !['week','month','total'].includes(period)||!['points','coins'].includes(metric)||
      !['all','any'].includes(match)||typeof hidden!=='boolean'||
      (hidden&&['buy','claim','review'].includes(channel)))fail(400,'Kiểm tra lại thời gian, kênh nhận và điều kiện.');
    const clean={channel,event:event.trim(),start,end,limit,period,metric,match,hidden,course};
    for(const [key,max] of Object.entries(targets)){
     if(!validNumber(rule[key],max))fail(400,'Mốc điều kiện không hợp lệ.');
     clean[key]=rule[key];
    }
    if(channel==='auto'&&(!clean.top||end<=clock()||period==='total'))
     fail(400,'Trao tự động cần Top tuần hoặc tháng và thời điểm kết thúc trong tương lai.');
    run(`INSERT INTO store_rules(product,body) VALUES(?,?)
     ON CONFLICT(product) DO UPDATE SET body=excluded.body,settled=0`,id,JSON.stringify(clean));
   }
   run('DELETE FROM store_requests WHERE product=?',id);
   run('UPDATE shop_products SET version=version+1 WHERE id=?',id);
   return {ok:true};
  });
 }
 function history(id){
  if(!supported.has(id))fail(400,'Vật phẩm không hợp lệ.');
  return {issued:get('SELECT count(*) n FROM store_issues WHERE product=?',id).n,issues:query('SELECT owner,stamp,channel FROM store_issues WHERE product=? ORDER BY id DESC LIMIT 50',id),
   requests:query('SELECT owner,stamp FROM store_requests WHERE product=? ORDER BY stamp',id),
   courses:query('SELECT c.id,c.name FROM courses c JOIN majors m ON m.id=c.major WHERE m.active=1 ORDER BY c.name')};
 }
 function reject(id,{owner,stamp}){
  if(!Number.isSafeInteger(owner)||!Number.isSafeInteger(stamp))fail(400,'Yêu cầu không hợp lệ.');
  return transact(()=>{
   if(!run('DELETE FROM store_requests WHERE product=? AND owner=? AND stamp=?',id,owner,stamp).changes)fail(409,'Yêu cầu đã thay đổi.');
   return history(id);
  });
 }
 function rules(){
  return new Map(query(ruleSelect).map(r=>[r.product,decode(r)]));
 }
 // Keep ranking calculations identical to the student board, including ties and UTC+7 periods.
 function evaluator(time){
  const boards=new Map(),stats=new Map();
  function ranks(r){
   const key=[r.period,r.metric,r.course].join('-');
   if(!boards.has(key)){
    const period=r.period+'-'+r.metric+'-'+(r.course?'course':'global');
    boards.set(key,new Map(query(...rankingQuery(r.course,period,0,true,time)).map(p=>[p.id,p.position])));
   }
   return boards.get(key);
  }
  function progress(r,owner){
   const key=[owner,r.start,r.course].join('-');
   if(!stats.has(key)){
    const row=get(`SELECT count(CASE WHEN mode='training' THEN 1 END) training,
     count(CASE WHEN mode='testing' THEN 1 END) testing,
     coalesce(max(CASE WHEN mode='testing' THEN percent END),0) score
     FROM attempts a WHERE NOT EXISTS (SELECT 1 FROM courses c JOIN majors m ON m.id=c.major WHERE c.id=a.course AND m.active=0) AND user=? AND ended BETWEEN ? AND ? AND (?=0 OR course=?)`,owner,r.start,time,r.course,r.course);
    stats.set(key,row??{});
   }
   return stats.get(key);
  }
  function evaluate(r,owner){
   const values={},checks=[];
   if(r.top)values.top=ranks(r).get(owner)??0;
   if(r.training||r.testing||r.score)Object.assign(values,progress(r,owner));
   if(r.streak){
    const rows=query(`SELECT day,NULL adjustment FROM Streak WHERE owner=? AND day<=?
      UNION ALL SELECT day,value FROM streak_adjustments WHERE owner=? AND day<=? ORDER BY day,adjustment`,
      owner,Math.floor((time+25200000)/86400000),owner,Math.floor((time+25200000)/86400000));
    let n=0,last=-2;
    values.streak=0;
    for(const {day,adjustment} of rows){
     n=adjustment??(last+1===day?n+1:1);
     last=day;
     values.streak=Math.max(values.streak,n);
    }
   }
   for(const k of Object.keys(targets))if(r[k])checks.push(k==='top'?!!values.top&&values.top<=r.top:values[k]>=r[k]);
   const reason=r.channel==='locked'?'Tạm khóa':r.start>time?'Chưa bắt đầu':r.end&&time>=r.end?'Đã kết thúc':
    r.limit&&r.issued>=r.limit?'Hết lượt phát hành':
    r.course&&!get('SELECT 1 FROM grants g JOIN courses c ON c.id=g.course JOIN majors m ON m.id=c.major WHERE g.user=? AND g.course=? AND m.active=1',owner,r.course)?'Chưa được cấp môn học':
    checks.length&&!(r.match==='any'?checks.some(Boolean):checks.every(Boolean))?'Chưa đủ điều kiện':'';
   return {values,reason};
  }
  return {evaluate,ranks};
 }
 function authorize(id,owner,channel,time=clock(),record=true){
  const row=get(ruleSelect+' WHERE r.product=?',id);
  if(!row){
   if(['claim','review'].includes(channel))fail(409,'Điều kiện đã thay đổi.');
   return;
  }
  const r=decode(row);
  if(r.channel!==channel||channel==='locked'||!get("SELECT 1 FROM users WHERE id=? AND active=1 AND role='user'",owner))
   fail(403,'Không thể nhận vật phẩm qua hình thức này.');
  const {reason}=evaluator(time).evaluate(r,owner);
  if(reason)fail(409,reason);
  const missing=missingSkinRequirement(id,k=>get('SELECT 1 FROM student_rewards WHERE owner=? AND entry=?',owner,'shop:'+k));
  if(missing)fail(409,'Cần sở hữu '+missing+' trước.');
  if(record)run('INSERT INTO store_issues(product,owner,channel,stamp) VALUES(?,?,?,?)',id,owner,channel,time);
 }
 function claim(owner,id,version,review){
  return transact(()=>{
   const p=get('SELECT * FROM shop_products WHERE id=? AND active=1 AND archived=0 AND stock>0',id);
   if(!p||p.version!==version||get('SELECT 1 FROM student_rewards WHERE owner=? AND entry=?',owner,'shop:'+id))
    fail(409,'Vật phẩm đã thay đổi hoặc đã sở hữu. Vui lòng tải lại.');
   const time=clock();
   authorize(id,owner,review?'review':'claim',time,!review);
   if(review){
    run('INSERT OR IGNORE INTO store_requests VALUES(?,?,?)',id,owner,time);
    return;
   }
   run('UPDATE shop_products SET stock=stock-1,version=version+1 WHERE id=?',id);
   run('INSERT INTO student_rewards(owner,entry,title,amount,created) VALUES(?,?,?,0,?)',owner,'shop:'+id,p.title,time);
  });
 }
 // Settle once on the first wallet/catalog read after closing. Bound ranking and
 // learning data to the final millisecond of the event, even on a later visit.
 function settle(){
  const time=clock();
  const due=r=>r.channel==='auto'&&!r.settled&&r.end<=time;
  if(![...rules().values()].some(due))return;
  transact(()=>{
   for(const [id,r] of rules()){
    if(!due(r))continue;
    const p=get('SELECT * FROM shop_products WHERE id=?',id);
    run('UPDATE store_rules SET settled=1 WHERE product=?',id);
    if(!p?.active||p.archived||!p.stock)continue;
    const at=evaluator(r.end-1);
    const rank=at.ranks(r);
    const candidates=r.match==='all'?[...rank.keys()].slice(0,r.top):
     query("SELECT id FROM users WHERE active=1 AND role='user' ORDER BY id").map(u=>u.id)
      .sort((a,b)=>(rank.get(a)??Infinity)-(rank.get(b)??Infinity));
    const winners=[];
    for(const owner of candidates){
     if(winners.length>=p.stock||r.limit&&winners.length+r.issued>=r.limit)break;
     const owns=k=>get('SELECT created FROM student_rewards WHERE owner=? AND entry=?',owner,'shop:'+k);
     if(owns(id)||missingSkinRequirement(id,k=>owns(k)?.created<r.end)||at.evaluate(r,owner).reason)continue;
     winners.push(owner);
    }
    if(!winners.length)continue;
    const list=JSON.stringify(winners);
    run('UPDATE shop_products SET stock=stock-?,version=version+1 WHERE id=?',winners.length,id);
    run('INSERT INTO store_issues(product,owner,channel,stamp) SELECT ?,value,?,? FROM json_each(?)',id,'auto',time,list);
    run('INSERT INTO student_rewards(owner,entry,title,amount,created) SELECT value,?,?,0,? FROM json_each(?)','shop:'+id,p.title,time,list);
   }
  });
 }
 function decorate(products,owner,schedule){
  const all=rules(),time=clock(),at=evaluator(time);
  if(!all.size)return products;
  const pending=new Set(query('SELECT product FROM store_requests WHERE owner=?',owner).map(x=>x.product));
  return products.flatMap(p=>{
   const r=all.get(p.id);
   if(!r||p.owned)return [p];
   for(const boundary of [r.start,r.end])if(boundary>time)schedule.refreshAt=Math.min(schedule.refreshAt??Infinity,boundary);
   if(r.hidden)return [];
   const courseName=r.course?get('SELECT c.name FROM courses c JOIN majors m ON m.id=c.major WHERE c.id=? AND m.active=1',r.course)?.name:'';
   if(r.course&&!courseName)return [];
   const state=r.channel==='auto'&&r.settled?{reason:'Đã chốt kết quả',values:{}}:at.evaluate(r,owner);
   const access={...r,...state,courseName,pending:pending.has(p.id)&&!state.reason};
   return [{...p,access,goal:p.goal&&r.channel==='buy',promo:r.channel==='buy'?p.promo:undefined}];
  });
 }
 return {save,history,reject,rules,authorize,claim,settle,decorate};
}
