import {pilotProof,inPlayTrial} from './classroom.mjs';
import {portalName} from './play-embed.mjs';
import {randomUUID} from 'node:crypto';
import {rules,settings,offers} from './play-policy.mjs';

const initial={
 enabled:true,locked:[],prices:[50,100,150],limit:30,count:2,cooldown:30,score:80,lessons:1,
 games:[{id:'pairs',title:'Lật thẻ trí nhớ'},{id:'focus',title:'Nhanh tay lẹ mắt'}].map(g=>({...g,active:true,room:'',kind:'native'}))
};
const minute=60000;
const exam="ended IS NULL AND mode='testing' AND (deadline IS NULL OR deadline>?)";
const students=" FROM users u LEFT JOIN club_people c ON c.id=u.id WHERE u.role='user' AND u.active=1";
const audience=" AND (?='' OR c.room=?) AND (?=0 OR u.id=?)";

const active='stopped IS NULL AND expires>?';
export function stationPeople(query,time){
 return query(`SELECT u.id,trim(u.last||' '||u.first) name,coalesce(c.room,'') room,u.seen,
    EXISTS(SELECT 1 FROM attempts WHERE user=u.id AND ${exam}) testing,
    (SELECT title FROM play_sessions WHERE owner=u.id AND ${active}) game,
    (SELECT started FROM play_sessions WHERE owner=u.id AND ${active}) started,
    (SELECT expires FROM play_sessions WHERE owner=u.id AND ${active}) expires${students} ORDER BY name`,time,time,time,time);
}

export function lumiPlay({get,query,run,fail,digest,proof,stationId},user,time,data,params){
 const owner=user.id, admin=user.role==='admin'&&params.get('admin')==='1';
 const check=(ok,msg='Dữ liệu không hợp lệ.')=>{if(!ok)fail(400,msg)};
 const integer=(v,min,max)=>{check(Number.isSafeInteger(v)&&v>=min&&v<=max,'Giá trị phải từ '+min+' đến '+max+'.');return v};
 const cfg={...rules,...JSON.parse(get('SELECT body FROM play_config WHERE id=1')?.body??JSON.stringify(initial))};
 const save=()=>run('INSERT OR REPLACE INTO play_config(id,body) VALUES(1,?)',JSON.stringify(cfg));
 const action=data?.action;
 const day=Math.floor((time+25200000)/86400000)*86400000-25200000;

 if(params.get('admin')==='1'&&!admin)fail(403,'Chỉ quản trị viên được quản lý giải trí.');
 if(admin){
  const room=data?.room??'',id=data?.owner??0;
  check(typeof room==='string'&&room.length<=120);
  integer(id,0,Number.MAX_SAFE_INTEGER);
  const scope=[room,room,id,id];
  function updateGameInfo(game){
   if(action==='add'||data.title!==undefined){
    check(typeof data.title==='string'&&data.title.trim()&&data.title.length<=60,'Tên trò chơi cần từ 1 đến 60 ký tự.');
    game.title=data.title.trim();
   }
   if(data.cover==='')delete game.cover;
   else if(data.cover!==undefined){
    check(typeof data.cover==='string'&&data.cover.length<=12000&&/^data:image\/webp;base64,[A-Za-z0-9+\/=]+$/.test(data.cover),'Ảnh không hợp lệ.');
    game.cover=data.cover;
   }
  }
  function settle(s,failed=false){
   const refund=failed?s.price:cfg.refund?Math.floor(s.price*Math.max(0,s.expires-time)/(s.minutes*minute)):0;
   run('UPDATE play_sessions SET stopped=? WHERE id=? AND stopped IS NULL AND expires>?',time,s.id,time);
   run(`INSERT INTO play_tickets(id,units,refund,reason,kind) VALUES(?,0,?,?,'legacy')
    ON CONFLICT(id) DO UPDATE SET refund=excluded.refund,reason=excluded.reason`,s.id,refund,failed?'Lỗi tải trò chơi':'Giáo viên dừng');
   if(refund>0){
    run('INSERT INTO student_rewards(owner,entry,title,amount,created) VALUES(?,?,?,?,?)',s.owner,'play-refund:'+s.id,'Hoàn xu Lumi Play',refund,time);
    // wallet_transaction credits positive entries to the leaderboard as well.
    run('UPDATE rank_coins SET amount=amount-? WHERE owner=?',refund,s.owner);
   }
  }
  const stop=()=>{for(const s of query('SELECT * FROM play_sessions WHERE '+active+' AND owner IN (SELECT u.id'+students+audience+')',time,...scope))settle(s)};
  if(!data){
   if(params.has('asset'))return {html:get('SELECT body FROM play_assets WHERE id=?',params.get('asset'))?.body};
   const people=stationPeople(query,time);
   const history=query("SELECT s.id,s.owner,s.title,s.started,s.expires,s.stopped,s.price,s.minutes,t.refund,t.reason,t.kind,trim(u.last||' '||u.first) name,c.room FROM play_sessions s JOIN users u ON u.id=s.owner LEFT JOIN play_tickets t ON t.id=s.id LEFT JOIN club_people c ON c.id=u.id ORDER BY s.started DESC LIMIT 100");
   const stats=params.has('stats')?query(`SELECT u.id,coalesce(a.done,0) done,a.score,coalesce(p.minutes,0) minutes,
    coalesce(p.cost,0) cost,coalesce(p.refunded,0) refunded,coalesce(p.plays,0) plays
    FROM users u LEFT JOIN (SELECT user,count(*) done,round(avg(percent),1) score FROM attempts WHERE ended>=? GROUP BY user) a ON a.user=u.id
    LEFT JOIN (SELECT s.owner,count(*) plays,sum(min(s.expires,coalesce(s.stopped,?),?)-s.started)/60000.0 minutes,
      sum(s.price-coalesce(t.refund,0)) cost,sum(coalesce(t.refund,0)) refunded
      FROM play_sessions s LEFT JOIN play_tickets t ON t.id=s.id WHERE s.started>=? AND s.device NOT LIKE 'trial:%' GROUP BY s.owner) p ON p.owner=u.id
    WHERE u.role='user' AND u.active=1 AND (a.done>0 OR p.plays>0)`,day,time,time,day):[];
   const usage=params.has('stats')?query(`SELECT owner,title,CAST((started-?)/3600000 AS INTEGER) AS hour,count(*) AS n
    FROM play_sessions WHERE started>=? AND started<=? AND device NOT LIKE 'trial:%'
    GROUP BY owner,title,hour`,day,day,time):[];
   return {cfg,time,people,history,stats,usage,rooms:query("SELECT name FROM club_rooms UNION SELECT room FROM club_people WHERE room<>''").map(r=>r.name)};
  }
  if(action==='settings'){
   check(Array.isArray(data.prices)&&data.prices.length===3);
   cfg.prices=data.prices.map(n=>integer(n,1,1000000));
   for(const [k,min,max] of [['limit',5,180],['count',1,20],['cooldown',0,240],['score',0,100],['lessons',0,20]])cfg[k]=integer(data[k],min,max);
   if(data.progressive!==undefined)Object.assign(cfg,settings(data,integer,check));
   save();
  }else if(action==='refund'){
   const s=get('SELECT s.* FROM play_sessions s LEFT JOIN play_tickets t ON s.id=t.id WHERE s.id=? AND s.price>0 AND coalesce(t.refund,0)=0 AND s.started>=?',data.id,time-86400000);
   check(s,'Chỉ hoàn một lần cho vé đã trả xu trong 24 giờ.');
   settle(s,true);
  }else if(action==='gift'){
   run('INSERT INTO play_credit(owner,minutes) SELECT u.id,5'+students+audience+' ON CONFLICT(owner) DO UPDATE SET minutes=min(180,minutes+5)',...scope);
  }else if(action==='stop')stop();
  else if(action==='lock'){
   check(!id&&typeof data.lock==='boolean');
   if(room)cfg.locked=[...cfg.locked.filter(x=>x!==room),...(data.lock?[room]:[])];
   else cfg.enabled=!data.lock;
   if(data.lock)stop();
   save();
  }else if(action==='add'){
   check(cfg.games.length<30,'Tối đa 30 trò chơi.');
   const game={id:randomUUID(),active:false,room};
   updateGameInfo(game);
   if(data.html){
    check(typeof data.html==='string'&&new TextEncoder().encode(data.html).length<=60000,'Tệp HTML tối đa 60 KB.');
    game.kind='html';
    run('INSERT INTO play_assets(id,body) VALUES(?,?)',game.id,data.html);
   }else{
    let url;
    try{url=new URL(data.url)}catch{fail(400,'Liên kết không hợp lệ.')}
    check(url.protocol==='https:'&&!url.username&&!url.password&&url.href.length<=1000,'Cần đường dẫn nhúng HTTPS.');
    check(!portalName(url.href)||data.desktop===true,'Trang chủ này chặn nhúng. Hãy dùng đường dẫn nhúng chính thức của trò chơi.');
    game.kind=portalName(url.href)?'desktop':'web';game.url=game.kind==='desktop'?url.origin+'/':url.href;
   }
   cfg.games.push(game);save();
  }else if(['edit','remove'].includes(action)){
   const game=cfg.games.find(g=>g.id===data.game);
   check(game);
   if(action==='remove'){
    check(game.kind!=='native');
    cfg.games=cfg.games.filter(g=>g!==game);
    run('DELETE FROM play_assets WHERE id=?',game.id);
   }else{
    check(typeof data.active==='boolean');
    if(data.desktop===true&&portalName(game.url))game.kind='desktop';
    check(!data.active||game.kind==='desktop'||!portalName(game.url),'Trang chủ này chặn nhúng. Hãy dùng đường dẫn nhúng chính thức của trò chơi.');
    updateGameInfo(game);
    game.active=data.active;game.room=room;
   }
   save();
  }else fail(400,'Thao tác không hợp lệ.');
  return {ok:true};
 }
 if(user.role!=='user'&&user.role!=='admin')fail(403,'Không có quyền chơi.');
 const room=get('SELECT room FROM club_people WHERE id=?',owner)?.room??'';
 const testing=!!get('SELECT 1 FROM attempts WHERE user=? AND '+exam,owner,time);

 const candidate=proof&&stationId&&get(`SELECT m.*,a.enabled automatic FROM play_stations m
  LEFT JOIN play_auto a ON a.station=m.id WHERE m.id=?`,stationId);
 const auto=candidate?.automatic===1&&user.role==='user';
 const station=stationId?(auto||candidate?.automatic==null&&candidate?.owner===owner&&candidate.until_ms>time?candidate:null):
  proof&&get('SELECT id,secret,until_ms FROM play_stations WHERE owner=? AND until_ms>? AND NOT EXISTS(SELECT 1 FROM play_auto WHERE station=play_stations.id)',owner,time);
 const paired=station&&[time,time-15000].some(t=>proof===pilotProof(station.secret,t))?station:null;
 const trial=!auto&&inPlayTrial(paired,owner,time);
 if(trial)Object.assign(cfg,{prices:[0,0,0],lessons:0,cooldown:0,count:20,limit:180});
 const blocked=!cfg.enabled||cfg.locked.includes(room)?'Giáo viên đã khóa giờ giải lao.':testing&&!trial?'Hãy nộp bài Testing trước khi chơi.':'';
 const available=g=>g.active&&(!g.room||g.room===room)&&(g.kind==='desktop'?paired&&portalName(g.url):!portalName(g.url));
 const device=(trial?'trial:':'')+digest(user.sessionKey+':'+params.get('tab'));
 if(!data&&params.has('heartbeat')){
  const s=get('SELECT game,expires FROM play_sessions WHERE owner=? AND id=? AND device=? AND '+active,owner,params.get('heartbeat'),device,time);
  if(!blocked&&s&&s.game===params.get('game')&&cfg.games.some(g=>available(g)&&g.id===s.game))
   return {alive:true,time,expires:s.expires};
 }
 const usage=get("SELECT count(*) n,coalesce(sum(minutes),0) total FROM play_sessions WHERE owner=? AND started>=? AND device NOT LIKE 'trial:%'",owner,day)??{total:0,n:0};
 const last=get('SELECT *,coalesce(stopped,expires) ended FROM play_sessions WHERE owner=? ORDER BY started DESC,rowid DESC LIMIT 1',owner);
 const live=last&&last.ended>time;
 const token=params.get('tab')||'';
 check(/^[a-zA-Z0-9-]{8,64}$/.test(token));

 const mine=live&&(last.device===device||(trial&&last.device===device.slice(6)));
 const games=cfg.games.filter(available);
 const credit=get('SELECT minutes FROM play_credit WHERE owner=?',owner)?.minutes??0;
 const balance=get('SELECT amount FROM coin_balance WHERE owner=?',owner)?.amount??0;
 const {passed,spent,required,prices,discount,voucher,perks,slot}=offers({get,query},cfg,owner,time,day,room,trial);
 const left=slot.closed?0:Math.max(0,Math.min(cfg.limit-usage.total,slot.left??Infinity));
 const next=(last?.device?.startsWith('trial:')?0:last?.ended??0)+cfg.cooldown*minute;
 const reason=blocked||(!games.length?'Chưa có trò chơi được duyệt.':live&&!mine?'Đang chơi trên thiết bị hoặc tab khác.':!live&&slot.closed?'Ngoài giờ giải lao.':!live&&usage.n>=cfg.count?'Đã hết lượt hôm nay.':!live&&left<5?'Không còn đủ 5 phút giải lao.':!live&&next>time?'Có thể chơi lại sau '+Math.ceil((next-time)/minute)+' phút.':!live&&passed<required[0]?'Cần hoàn thành '+required[0]+' bài đạt ít nhất '+cfg.score+'% ('+passed+'/'+required[0]+').':'');
 if(!data){
  const session=mine&&!blocked?{id:last.id,expires:last.expires,game:last.game}:null;
  return {time,reason,balance,credit:trial?0:credit,prices,left,until:slot.until,passed,spent,required,discount,perks,score:cfg.score,mode:cfg.mode,progressive:cfg.progressive,remaining:Math.max(0,cfg.count-usage.n),session,
   games:games.map(({url,...g})=>session&&session.game===g.id?{...g,url,html:g.kind==='html'?get('SELECT body FROM play_assets WHERE id=?',g.id)?.body:undefined}:g)};
 }
 if(action==='end'&&mine&&last.id===data.id){
  run('UPDATE play_sessions SET stopped=? WHERE id=?',time,last.id);
  return {ok:true};
 }
 check(!reason,reason);
 const game=games.find(g=>g.id===data.game);
 check(game,'Trò chơi đã đóng hoặc chưa gán máy cho học sinh.');
 if(game.kind==='desktop'&&auto){
  check(!get(`SELECT 1 FROM play_windows w JOIN play_sessions s ON s.id=w.id
    WHERE w.station=? AND s.owner<>? AND s.stopped IS NULL AND s.expires>?`,paired.id,owner,time),'Máy đang có phiên chơi của bạn khác.');
  check(!get('SELECT 1 FROM play_stations WHERE owner=? AND id<>? AND until_ms>?',owner,paired.id,time),'Bạn đang được gán ở máy khác.');
 }else if(game.kind==='desktop')check(paired.until_ms>=(action==='buy'?time+data.minutes*minute:last?.expires),'Thời gian gán máy không đủ. Hãy nhờ giáo viên gia hạn.');
 function bind(id,expires){
  if(auto){
   run('UPDATE play_stations SET owner=NULL,until_ms=0 WHERE owner=? AND id<>?',owner,paired.id);
   run('UPDATE play_stations SET owner=?,until_ms=? WHERE id=?',owner,expires,paired.id);
  }
  run('INSERT OR REPLACE INTO play_windows(id,station) VALUES(?,?)',id,paired.id);
 }
 if(action==='switch'){
  check(mine&&last.id===data.id,'Phiên đã kết thúc.');
  if(game.kind==='desktop')bind(last.id,last.expires);
  run('UPDATE play_sessions SET game=?,title=? WHERE id=?',game.id,game.title,last.id);
 }else{
  check(action==='buy'&&!live,'Đã có phiên chơi.');
  const m=data.minutes,index=[5,10,15].indexOf(m);
  check(index>=0&&m<=left,'Vượt thời gian giải lao.');
  check(passed>=required[index],'Chưa đủ bài đạt yêu cầu cho vé này.');
  const gift=data.gift===true;
  const perk=perks.find(p=>p.kind==='minutes'&&p.source===data.perk&&p.value===m);
  check(data.perk===undefined||perk&&!gift,'Vé thưởng không còn hiệu lực.');
  const price=gift||perk?0:prices[index];
  check(price===data.price,'Giá đã thay đổi, hãy chọn lại.');
  const id=randomUUID();
  if(trial){
   check(!gift,'Vé thử miễn phí, hãy chọn số phút.');
  }else if(perk){
   run('UPDATE play_perks SET used=? WHERE owner=? AND source=?',id,owner,perk.source);
  }else if(gift){
   check(credit>=m,'Không đủ phút được tặng.');
   run('UPDATE play_credit SET minutes=minutes-? WHERE owner=?',m,owner);
  }else{
   check(balance>=price,'Chưa đủ xu.');
   if(voucher&&!slot.free)run('UPDATE play_perks SET used=? WHERE owner=? AND source=?',id,owner,voucher.source);
   if(price)run('INSERT INTO student_rewards(owner,entry,title,amount,created) VALUES(?,?,?,?,?)',owner,'play:'+id,'Lumi Play · '+m+' phút',-price,time);
  }
  run('INSERT INTO play_sessions(id,owner,device,started,expires,minutes,price,game,title) VALUES(?,?,?,?,?,?,?,?,?)',id,owner,device,time,trial?Math.min(paired.until_ms,time+m*minute):time+m*minute,m,price,game.id,game.title);
  run('INSERT INTO play_tickets(id,units,kind) VALUES(?,?,?)',id,cfg.progressive?required[index]:0,trial?'Thử nghiệm':gift?'Giáo viên tặng':perk?'Vé thưởng':slot.free?'Giờ miễn phí':'Vé xu');
  if(game.kind==='desktop')bind(id,time+m*minute);
  run('INSERT INTO play_login(id,login) VALUES(?,?)',id,user.sessionKey);
 }
 return {ok:true};
}
