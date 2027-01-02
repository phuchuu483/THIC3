const day=86400000,offset=25200000;
export const rules={
 progressive:false,mode:'all',discount:0,threshold:90,perfect:0,validDays:7,
 milestones:[0,0,0,0,0,0],refund:true,windows:[]
};
const days=[3,7,14,30,60,100];
export function awardPlay(get,run,owner,time,perfect,streak){
 const cfg=JSON.parse(get('SELECT body FROM play_config WHERE id=1')?.body??'{}');
 const grant=(source,kind,value,expires)=>{
  if(value>0)run('INSERT OR IGNORE INTO play_perks(owner,source,kind,value,expires) VALUES(?,?,?,?,?)',owner,source,kind,value,expires);
 };
 const today=Math.floor((time+offset)/day);
 if(perfect)grant('perfect:'+today,'minutes',cfg.perfect,(today+1)*day-offset);
 const i=days.indexOf(streak);
 if(i>=0)grant('streak:'+streak,i===0||i===2?'discount':'minutes',cfg.milestones?.[i],time+(cfg.validDays??7)*day);
}

export function settings(data,integer,check){
 const {progressive,mode,refund,milestones,windows}=data;
 check(typeof progressive==='boolean'&&typeof refund==='boolean'&&['all','training','testing'].includes(mode));
 check(Array.isArray(milestones)&&milestones.length===6);
 const minutes=n=>{check(n%5===0,'Số phút tặng phải chia hết cho 5.');return integer(n,0,15)};
 check(Array.isArray(windows)&&windows.length<=60,'Tối đa 60 khung giờ.');
 return {progressive,mode,refund,perfect:minutes(data.perfect),validDays:integer(data.validDays,1,90),
  discount:integer(data.discount,0,100),threshold:integer(data.threshold,0,100),
  milestones:milestones.map((n,i)=>i===0||i===2?integer(n,0,100):minutes(n)),
  windows:windows.map(w=>{
   check(w&&typeof w==='object');
   const {room,owner,start,end,free,weekday}=w;
   check(typeof room==='string'&&room.length<=120&&typeof free==='boolean'&&start<end,'Kiểm tra lại lớp và giờ kết thúc.');
   return {room,owner:integer(owner,0,Number.MAX_SAFE_INTEGER),start:integer(start,0,1439),end:integer(end,1,1439),free,weekday:integer(weekday,0,7)};
  })};
}

export function schedule(cfg,owner,room,time){
 const date=new Date(time+offset),minute=date.getUTCHours()*60+date.getUTCMinutes();
 const slots=cfg.windows.filter(w=>(!w.owner||w.owner===owner)&&(!w.room||w.room===room));
 if(!slots.length)return {};
 const current=slots.filter(w=>(!w.weekday||w.weekday===(date.getUTCDay()||7))&&w.start<=minute&&minute<w.end);
 if(!current.length)return {closed:true};
 const until=Math.floor((time+offset)/day)*day-offset+Math.min(...current.map(w=>w.end))*60000;
 return {free:current.every(w=>w.free),until,left:Math.floor((until-time)/60000)};
}

export function offers({get,query},cfg,owner,time,dayStart,room,trial){
 const slot=trial?{}:schedule(cfg,owner,room,time);
 const perks=trial?[]:query('SELECT source,kind,value,expires FROM play_perks WHERE owner=? AND used IS NULL AND expires>? ORDER BY expires,source',owner,time);
 const pass=cfg.progressive?get(`SELECT count(DISTINCT course||':'||lesson) n FROM attempts
  WHERE user=? AND mode IN ('training','testing') AND ended BETWEEN ? AND ? AND percent>=? AND (?='all' OR mode=?)`,owner,dayStart,time,cfg.score,cfg.mode,cfg.mode).n:
  get("SELECT count(*) n FROM attempts WHERE user=? AND mode IN ('training','testing') AND ended BETWEEN ? AND ? AND percent>=? AND (?='all' OR mode=?)",owner,dayStart,time,cfg.score,cfg.mode,cfg.mode).n;
 const spent=cfg.progressive?get('SELECT coalesce(sum(t.units),0) n FROM play_sessions s JOIN play_tickets t ON t.id=s.id WHERE s.owner=? AND s.started>=?',owner,dayStart).n:0;
 const passed=Math.max(0,pass-spent);
 const bonus=cfg.discount&&get("SELECT 1 FROM attempts WHERE user=? AND mode IN ('training','testing') AND ended BETWEEN ? AND ? AND mode='testing' AND percent>=?",owner,dayStart,time,cfg.threshold)?cfg.discount:0;
 const voucher=perks.find(p=>p.kind==='discount'&&p.value>bonus);
 const discount=slot.free?100:voucher?.value??bonus;
 const prices=cfg.prices.map(p=>Math.ceil(p*(100-discount)/100));
 const required=[1,2,3].map(n=>slot.free?0:cfg.lessons*(cfg.progressive?n:1));
 return {slot,passed,spent,required,prices,discount,voucher,perks};
}
