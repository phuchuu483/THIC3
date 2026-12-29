// Run after building the web client and the Debug Windows project. No real accounts.
import {createServer} from 'node:http';
import {connect} from 'node:net';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
process.env.STUDY_DB=':memory:';
process.env.HOST='127.0.0.1';
const password=process.env.STUDY_ADMIN_PASSWORD=crypto.randomUUID();
let db;
(await import('../api.mjs')).onLocalApiReady(x=>{db=x});
const {handleRequest}=await import('../server.mjs');
let key;
const exam=process.argv.includes('--exam');
let controlExam;
let videoTrial;
const server=createServer((req,res)=>{
 if(videoTrial&&req.url==='/test/video.js'){
  res.writeHead(200,{'Content-Type':'text/javascript'});res.end(videoTrial.script);return;
 }
 if(videoTrial&&req.url==='/test/video'&&req.method==='POST'&&req.headers['x-lumi-cast']===videoTrial.token){
  req.url='/api/admin/stations/present';
  req.headers.cookie=videoTrial.admin;
  req.headers['x-lumi-cast']=videoTrial.cast;
 }
 if(req.url==='/api/station/view')res.once('finish',()=>console.log('Agent preview response',res.statusCode));
 if(controlExam&&req.method==='POST'&&req.headers.authorization==='LumiDesktop '+key&&['/test/start','/test/collect','/test/allowExit','/test/denyExit','/test/view','/test/frame','/test/stopped','/test/notice','/test/return','/test/present','/test/endcast'].includes(req.url)){
  controlExam(req.url.slice(6)).then(()=>res.end(),err=>{console.error(err);res.writeHead(500).end()});
  return;
 }
 if(req.url==='/test/stop'&&key&&req.headers.authorization==='LumiDesktop '+key){
  if(process.argv.includes('--expire'))db.run('UPDATE play_sessions SET expires=?',Date.now()+5000);
  else db.run('UPDATE play_sessions SET stopped=?',Date.now());
  return res.end();
 }
 return handleRequest(req,res);
}).listen(0,'127.0.0.1');
await once(server,'listening');
let gateway;
try{
 const port=server.address().port;
 async function call(path,body,cookie){
  const r=await fetch('http://127.0.0.1:'+port+'/api/'+path,{headers:{cookie:cookie||'','content-type':'application/json'},method:body?'POST':'GET',body:JSON.stringify(body)});
  if(!r.ok)throw Error(await r.text());
  return path==='login'?r.headers.get('set-cookie').split(';')[0]:r.json();
 }
 const admin=await call('login',{username:'admin',password});
 const {courses}=await call('admin/data',undefined,admin);
 const course=courses[0].id;
 const {id}=await call('admin/users',{username:'student',role:'user',first:'Test',last:'An',password,confirm:password,active:true,grants:[course]},admin);
 const cookie=await call('login',{username:'student',password});
 const motion=process.argv.includes('--motion');
 if(motion){
  process.env.LUMI_TEST_MOTION='1';
  for(const pet of ['pet-goku','pet-vegeta'])db.run('INSERT OR IGNORE INTO student_rewards(owner,entry,title,amount,created) VALUES(?,?,?,?,?)',id,'shop:'+pet,pet,1,Date.now());
 }
 const station=body=>call('admin/stations',body,admin);
 key=(await station({action:'add',name:'Test'})).secret;
 await station({action:'assign',owner:id,id:(await station())[0].id});
 if(motion){
  let cast;
  const publish=data=>call('admin/stations/present',data,admin);
  controlExam=async action=>{
   if(action==='endcast')return publish({action:'stop',key:cast.key});
   const {id,instance}=(await station())[0];
   cast=await publish({action:'start',targets:[{id,instance}]});
   const token=crypto.randomUUID();
   const {build}=await import('esbuild');
   const output=await build({entryPoints:['frontend/presentation-video.ts'],format:'iife',globalName:'trial',bundle:true,write:false});
   videoTrial={token,admin,cast:cast.key,script:output.outputFiles[0].text.replace('/api/admin/stations/present','/test/video')+`
    const source=document.createElement('canvas');source.width=1280;source.height=720;
    const ctx=source.getContext('2d');
    const track=source.captureStream(60).getVideoTracks()[0];
    const feed=trial.sendVideo(track,'${token}',1);
    let i=0;
    const draw=setInterval(()=>{
     ctx.fillStyle='#024';ctx.fillRect(0,0,1280,720);
     ctx.fillStyle='white';ctx.fillRect((i++*10)%1200,0,80,720);
    },16);
    const original=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(...args){
     if(this.canvas.closest('.lp-lesson-screen')){
      const time=performance.now();
      window.sample??={first:time,count:0};
      sample.last=time;sample.count++;
     }
     return original.apply(this,args);
    };
    window.endTrial=()=>{clearInterval(draw);track.stop();feed.close()};
   `};
   const image='data:image/jpeg;base64,'+(await readFile('public/assets/admin-mascot.jpg')).toString('base64');
   await publish({action:'frame',key:cast.key,image});
  };
 }
 if(exam){
  const rooms=body=>call('exam-rooms/admin',body,admin);
  const room=await rooms({action:'create',course,lesson:1,title:'Agent test',students:[id],minutes:10,starts:Date.now()+120000});
  const questions=JSON.parse(db.get('SELECT questions FROM exam_seats WHERE room=?',room.id).questions);
  db.run('UPDATE exam_seats SET answers=? WHERE room=?',JSON.stringify(questions.map(q=>q.answer)),room.id);
  let view;
  controlExam=async action=>{
   if(action==='notice'||action==='return'){
    const {id,instance}=(await station())[0];
    return call('admin/stations/instruct',{action,targets:[{id,instance}],text:'Test notice'},admin);
   }
   if(['view','frame','stopped'].includes(action)){
    const {id,instance}=(await station())[0];
    view=await call('admin/stations/view',{action:action==='view'?'request':'read',id,instance,key:view?.key},admin);
    if(action==='view'&&(view.image||view.state!=='waiting'))throw Error('Unexpected preview');
    if(action==='frame'&&(!view.image?.startsWith('/9j/')||view.image.length<1000))throw Error('No image: '+view.state);
    if(action==='stopped'&&(view.image||view.state!=='stopped'))throw Error('Expected sharing stopped');
    return;
   }
   if(action.endsWith('Exit')){
    const {id,instance}=(await station())[0];
    return station({action,id,instance});
   }
   return rooms({action,id:room.id});
  };
  process.env.LUMI_TEST_EXAM='1';
 }
 const play=body=>call('play?admin=1',body,admin);
 await play({action:'settings',prices:[50,100,150],count:2,limit:30,score:80,lessons:0,cooldown:0});
 for(const [title,url] of [['Poki','https://poki.com/'],['CrazyGames','https://www.crazygames.com/']]){
  await play({action:'add',title,url,desktop:true});
  await play({action:'edit',game:(await play()).cfg.games.at(-1).id,active:true});
 }
 db.run('UPDATE coin_balance SET amount=200 WHERE owner=?',id);
 const root=new URL('Desktop/bin/Debug/net8.0-windows/win-x64/',import.meta.url);
 if(process.argv.includes('--gateway')){
  const exe=new URL('Gateway/bin/Debug/net8.0-windows/LumiGateway.exe',import.meta.url);
  gateway=spawn(fileURLToPath(exe),[],{windowsHide:true,env:{...process.env,LUMI_GATEWAY_TEST:'1',LUMI_TEST_KEY:key,LUMI_TEST_PORT:String(port)}});
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('Gateway timeout')),8000);
   gateway.stdout.on('data',data=>{console.log(data.toString());if(data.toString().includes('127.0.0.1:18765')){clearTimeout(timer);resolve()}});
  });
 }
 if(gateway){
  const probe=connect(18765,'127.0.0.1');
  try{
   probe.write('CONNECT unapproved.invalid:443 HTTP/1.1\r\n\r\n');
   const [response]=await once(probe,'data',{signal:AbortSignal.timeout(3000)});
   if(!response.toString().includes('403 Forbidden'))throw Error('Expected 403');
   console.log('Gateway denied unapproved destination');
  }finally{probe.destroy()}
 }
 const flags=gateway?['--classroom']:process.argv.includes('--local-pilot')?['--local-pilot']:[];
 if(process.argv.includes('--student-shell'))flags.push('--student-shell');
 const child=spawn(fileURLToPath(new URL('LumiAgent.exe',root)),flags,{windowsHide:true,env:{...process.env,LUMI_LOCAL_TEST:'1',LUMI_TEST_MODE:process.argv.includes('--expire')?'Expiry':'Teacher stop',LUMI_TEST_KEY:key,LUMI_TEST_PORT:String(port),LUMI_TEST_COOKIE:cookie.split('=')[1],LUMI_TEST_USER:String(id),LUMI_TEST_COURSE:String(course)}});
 const [code]=await once(child,'exit');
 console.log(await readFile(new URL('integration.txt',root),'utf8'));
 if(code||(!motion&&!exam&&db.get('SELECT amount FROM coin_balance WHERE owner=?',id).amount!==150))throw Error('Check failed');
}finally{gateway?.kill();server.close()}
