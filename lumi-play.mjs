import {pilotProof,inPlayTrial} from './classroom.mjs';
import {portalName} from './play-embed.mjs';
import {randomUUID} from 'node:crypto';

const initial={
 enabled:true,locked:[],prices:[50,100,150],limit:30,count:2,cooldown:30,score:80,lessons:1,
 games:[{id:'pairs',title:'Lật thẻ trí nhớ'},{id:'focus',title:'Nhanh tay lẹ mắt'}].map(g=>({...g,active:true,room:'',kind:'native'}))
};
const minute=60000;
const exam="ended IS NULL AND mode IN ('testing','mock') AND (deadline IS NULL OR deadline>?)";
const students=" FROM users u LEFT JOIN club_people c ON c.id=u.id WHERE u.role='user' AND u.active=1";
const audience=" AND (?='' OR c.room=?) AND (?=0 OR u.id=?)";

export function lumiPlay({get,query,run,fail,digest,proof},user,time,data,params){
 const owner=user.id, admin=user.role==='admin'&&params.get('admin')==='1';
 const check=(ok,msg='Dữ liệu không hợp lệ.')=>{if(!ok)fail(400,msg)};
 const integer=(v,min,max)=>{check(Number.isSafeInteger(v)&&v>=min&&v<=max,'Giá trị phải từ '+min+' đến '+max+'.');return v};
 const cfg=JSON.parse(get('SELECT body FROM play_config WHERE id=1')?.body??JSON.stringify(initial));
 const save=()=>run('INSERT OR REPLACE INTO play_config(id,body) VALUES(1,?)',JSON.stringify(cfg));
 const action=data?.action;
 const active='stopped IS NULL AND expires>?';
 if(params.get('admin')==='1'&&!admin)fail(403,'Chỉ quản trị viên được quản lý giải trí.');
 if(admin){
  const room=data?.room??'',id=data?.owner??0;
  check(typeof room==='string'&&room.length<=120);
  integer(id,0,Number.MAX_SAFE_INTEGER);
  const scope=[room,room,id,id];
  const stop=()=>run('UPDATE play_sessions SET stopped=? WHERE '+active+' AND owner IN (SELECT u.id'+students+audience+')',time,time,...scope);
  if(!data){
   if(params.has('asset'))return {html:get('SELECT body FROM play_assets WHERE id=?',params.get('asset'))?.body};
   const people=query(`SELECT u.id,trim(u.last||' '||u.first) name,coalesce(c.room,'') room,u.seen,
    EXISTS(SELECT 1 FROM attempts WHERE user=u.id AND ${exam}) testing,
    (SELECT title FROM play_sessions WHERE owner=u.id AND ${active}) game,
    (SELECT expires FROM play_sessions WHERE owner=u.id AND ${active}) expires${students} ORDER BY name`,time,time,time);
   const history=query("SELECT s.title,s.started,s.expires,s.stopped,s.price,s.minutes,trim(u.last||' '||u.first) name,c.room FROM play_sessions s JOIN users u ON u.id=s.owner LEFT JOIN club_people c ON c.id=u.id ORDER BY s.started DESC LIMIT 100");
   return {cfg,time,people,history,rooms:query("SELECT name FROM club_rooms UNION SELECT room FROM club_people WHERE room<>''").map(r=>r.name)};
  }
  if(action==='settings'){
   check(Array.isArray(data.prices)&&data.prices.length===3);
   cfg.prices=data.prices.map(n=>integer(n,1,1000000));
   for(const [k,min,max] of [['limit',5,180],['count',1,20],['cooldown',0,240],['score',0,100],['lessons',0,20]])cfg[k]=integer(data[k],min,max);
   save();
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
   check(typeof data.title==='string'&&data.title.trim()&&data.title.length<=60);
   const game={id:randomUUID(),title:data.title.trim(),active:false,room};
   if(data.cover){
    check(typeof data.cover==='string'&&data.cover.length<=12000&&/^data:image\/webp;base64,[A-Za-z0-9+\/=]+$/.test(data.cover),'Ảnh không hợp lệ.');
    game.cover=data.cover;
   }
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
    game.active=data.active;game.room=room;
   }
   save();
  }else fail(400,'Thao tác không hợp lệ.');
  return {ok:true};
 }
 if(user.role!=='user'&&user.role!=='admin')fail(403,'Không có quyền chơi.');
 const room=get('SELECT room FROM club_people WHERE id=?',owner)?.room??'';
 const testing=!!get('SELECT 1 FROM attempts WHERE user=? AND '+exam,owner,time);

 const day=Math.floor((time+25200000)/86400000)*86400000-25200000;
 const station=proof&&get('SELECT id,secret,until_ms FROM play_stations WHERE owner=? AND until_ms>?',owner,time);
 const paired=station&&[time,time-15000].some(t=>proof===pilotProof(station.secret,t))?station:null;
 const trial=inPlayTrial(paired,owner,time);
 if(trial)Object.assign(cfg,{prices:[0,0,0],lessons:0,cooldown:0,count:20,limit:180});
 const blocked=!cfg.enabled||cfg.locked.includes(room)?'Giáo viên đã khóa giờ giải lao.':testing&&!trial?'Hãy nộp bài kiểm tra trước khi chơi.':'';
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
 const passed=get('SELECT count(*) n FROM attempts WHERE user=? AND ended>=? AND percent>=?',owner,day,cfg.score)?.n??0;
 const next=(last?.device?.startsWith('trial:')?0:last?.ended??0)+cfg.cooldown*minute;
 const reason=blocked||(!games.length?'Chưa có trò chơi được duyệt.':live&&!mine?'Đang chơi trên thiết bị hoặc tab khác.':!live&&usage.n>=cfg.count?'Đã hết lượt hôm nay.':!live&&usage.total+5>cfg.limit?'Đã hết thời gian hôm nay.':!live&&next>time?'Có thể chơi lại sau '+Math.ceil((next-time)/minute)+' phút.':!live&&passed<cfg.lessons?'Hôm nay cần hoàn thành '+cfg.lessons+' bài đạt ít nhất '+cfg.score+'% ('+passed+'/'+cfg.lessons+').':'');
 if(!data){
  const session=mine&&!blocked?{id:last.id,expires:last.expires,game:last.game}:null;
  return {time,reason,balance,credit:trial?0:credit,prices:cfg.prices,left:Math.max(0,cfg.limit-usage.total),remaining:Math.max(0,cfg.count-usage.n),session,
   games:games.map(({url,...g})=>session&&session.game===g.id?{...g,url,html:g.kind==='html'?get('SELECT body FROM play_assets WHERE id=?',g.id)?.body:undefined}:g)};
 }
 if(action==='end'&&mine&&last.id===data.id){
  run('UPDATE play_sessions SET stopped=? WHERE id=?',time,last.id);
  return {ok:true};
 }
 check(!reason,reason);
 const game=games.find(g=>g.id===data.game);
 check(game,'Trò chơi đã đóng hoặc chưa gán máy cho học sinh.');
 if(game.kind==='desktop'&&action==='buy')check(paired.until_ms>=time+data.minutes*minute,'Thời gian gán máy không đủ. Hãy nhờ giáo viên gia hạn.');
 if(action==='switch'){
  check(mine&&last.id===data.id,'Phiên đã kết thúc.');
  if(game.kind==='desktop')run('INSERT OR REPLACE INTO play_windows(id,station) VALUES(?,?)',last.id,paired.id);
  run('UPDATE play_sessions SET game=?,title=? WHERE id=?',game.id,game.title,last.id);
 }else{
  check(action==='buy'&&!live,'Đã có phiên chơi.');
  const m=data.minutes,index=[5,10,15].indexOf(m);
  check(index>=0&&usage.total+m<=cfg.limit,'Vượt giới hạn ngày.');
  const gift=data.gift===true;
  const price=gift?0:cfg.prices[index];
  check(price===data.price,'Giá đã thay đổi, hãy chọn lại.');
  const id=randomUUID();
  if(trial){
   check(!gift,'Vé thử miễn phí, hãy chọn số phút.');
  }else if(gift){
   check(credit>=m,'Không đủ phút được tặng.');
   run('UPDATE play_credit SET minutes=minutes-? WHERE owner=?',m,owner);
  }else{
   check(balance>=price,'Chưa đủ xu.');
   run('INSERT INTO student_rewards(owner,entry,title,amount,created) VALUES(?,?,?,?,?)',owner,'play:'+id,'Lumi Play · '+m+' phút',-price,time);
  }
  run('INSERT INTO play_sessions(id,owner,device,started,expires,minutes,price,game,title) VALUES(?,?,?,?,?,?,?,?,?)',id,owner,device,time,trial?Math.min(paired.until_ms,time+m*minute):time+m*minute,m,price,game.id,game.title);
  if(game.kind==='desktop')run('INSERT INTO play_windows(id,station) VALUES(?,?)',id,paired.id);
  run('INSERT INTO play_login(id,login) VALUES(?,?)',id,user.sessionKey);
 }
 return {ok:true};
}
