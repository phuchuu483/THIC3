import {createApi,fail} from '../api.mjs';

const readRoutes=/^\/api\/(?:session|frame-map|profile|student-catalog|student-rewards|training-notes|calendar-notes|courses(?:\/\d+(?:\/(?:history|review|ui|insights))?)?|attempts\/\d+|admin\/(?:shop-policy|data|activity|alerts|dashboard|notices|frames|training-notes|submissions))$/;
const sessionSql='SELECT u.* FROM sessions s JOIN users u ON s.user=u.id WHERE s.key=? AND s.expires>? AND u.active=1';

export async function fastApi(env,req,url,data,key,headers,retries=2){
 const db=env.DB, time=Date.now();
 const login=url.pathname==='/api/login';
 const auth=req.method==='POST' && (login||url.pathname==='/api/logout'||url.pathname==='/api/profile/logout-others');
 const starting=req.method==='POST' && url.pathname==='/api/attempts';
 const club=url.pathname==='/api/community'&&['GET','POST'].includes(req.method);
 const honor=url.pathname==='/api/honors'&&req.method==='POST';
 const recoveryRead=(url.pathname==='/api/password-recovery'&&(req.method==='GET'||(req.method==='POST'&&data.action==='status')))
  ||(url.pathname==='/api/admin/password-recovery'&&req.method==='GET');
 if(!recoveryRead && !honor && !club && !auth && !starting && (req.method!=='GET'||(!readRoutes.test(url.pathname)&&url.pathname!=='/api/play')))return;
 const profile=url.pathname==='/api/profile';
 // Read the optimistic write guard and authenticated account in the same D1 snapshot.
 const guarded=starting||profile||honor||(club&&req.method==='POST');
 const sql=guarded?sessionSql.replace('u.*','u.*, (SELECT revision FROM app_revision WHERE id=1) AS guard_revision'):sessionSql;
 const account=key && await db.prepare(sql).bind(key,time).first();
 const revision=account?.guard_revision;
 if(guarded && account)delete account.guard_revision;
 const user=account?{...account,sessionKey:key}:null;
 const base={env,secureCookie:true,notifyChat(){},now:()=>time};
 if(auth){
  // PIN attempts are reserved immediately, before checking the secret.
  // Only release the cookie after D1 commits the session and device history.
  const writes=[], staged=new Headers();
  let verified,pinHash;
  async function get(sql,...args){
   if(sql.startsWith('UPDATE student_pins ')){
    const row=(await db.prepare(sql).bind(...args).all()).results[0];
    pinHash=row?.pin_hash;
    return row;
   }
   const row=await db.prepare(sql).bind(...args).first();
   if(row?.password)verified=row;
   return row;
  }
  const run=(sql,...args)=>writes.push(db.prepare(sql).bind(...args));
  const {api}=createApi({...base,get,run});
  const value=await api(req,{setHeader:(n,v)=>staged.set(n,v)},url,user,data);
  if(!writes.length)return {value};
  if(login){
   if(pinHash)writes.unshift(db.prepare(`UPDATE app_revision SET revision=CASE WHEN EXISTS
    (SELECT 1 FROM student_pins WHERE owner=? AND pin_hash=?)
    THEN revision ELSE -1 END WHERE id=1`).bind(verified.id,pinHash));
   writes.unshift(db.prepare(`UPDATE app_revision SET revision=CASE WHEN EXISTS
    (SELECT 1 FROM users WHERE id=? AND active=1 AND username=? AND password=? AND role=?)
    THEN revision ELSE -1 END WHERE id=1`).bind(verified.id,verified.username,verified.password,verified.role));
  }
  try{await db.batch(writes);}
  catch(error){
   if(String(error).includes('revision_conflict'))fail(409,'Tài khoản đã thay đổi. Vui lòng đăng nhập lại.');
   throw error;
  }
  staged.forEach((v,n)=>headers.set(n,v));
  return {value};
 }

 // Resolve independent SELECTs together. Only publish a pass with no cache
 // misses. A mutation (e.g. expiring an exam) requires the transaction adapter.
 const cache=new Map(), pending=new Map(), mutation=Symbol();
 function query(sql,...args){
  if(!/^\s*(SELECT|WITH)\b/i.test(sql)||args.includes(undefined))throw mutation;
  const id=JSON.stringify([sql,...args]);
  if(cache.has(id))return cache.get(id).map(row=>({...row}));
  if(!pending.has(id)){
   const statement=db.prepare(sql);
   pending.set(id,args.length?statement.bind(...args):statement);
  }
  return [];
 }
 let insert,awards;
 function run(sql,...args){
  if((club && req.method==='POST')||(honor&&sql.startsWith('INSERT INTO honor_views'))){
   awards.push(db.prepare(sql).bind(...args));
   return;
  }
  if(profile && /^INSERT INTO (lumi_awards|user_notices)\b/.test(sql)){
   awards.push(db.prepare(sql).bind(...args));
   return;
  }
  if(!starting||insert||!sql.startsWith('INSERT INTO attempts('))throw mutation;
  insert=db.prepare(sql).bind(...args);
  return {lastInsertRowid:0};
 }
 const {api}=createApi({...base,guardianPending:()=>pending.size>0,query,get:(...a)=>query(...a)[0],
  transact:callback=>callback(),run});
 for(let pass=0;pass<10;pass++){
  insert=null; awards=[];
  let value,error;
  try{value=await api(req,{},url,user,data);}catch(e){error=e;}
  if(!pending.size){
   if(error===mutation)return;
   if(error)throw error;
   if(insert||awards.length){
    // Guard question versions, permissions and concurrent starts in one batch.
    const guard=db.prepare('UPDATE app_revision SET revision=CASE WHEN revision=? THEN revision ELSE -1 END WHERE id=1').bind(revision);
    try{
     const [,saved]=await db.batch([guard,...(insert?[insert]:awards)]);
     if(insert)value.id=saved.meta.last_row_id;
    }catch(e){
     if(!String(e).includes('revision_conflict'))throw e;
     if(retries)return fastApi(env,req,url,data,key,headers,retries-1);
     return;
    }
   }else if(user && user.seen<time-20000)
    await db.prepare('UPDATE users SET seen=? WHERE id=? AND seen<?').bind(time,user.id,time-20000).run();
   return {value};
  }
  // Profile overview also includes the learner's journey and mission history.
  if(cache.size+pending.size>(profile?56:42))return;
  const results=await db.batch([...pending.values()]);
  let i=0;
  for(const id of pending.keys())cache.set(id,results[i++].results);
  pending.clear();
 }
}
