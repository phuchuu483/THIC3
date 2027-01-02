import test from 'node:test'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {runInNewContext} from 'node:vm'

const {outputFiles}=buildSync({stdin:{contents:`
 export * from './frontend/yyy-motion'
 export * from './frontend/yyy-art'
 export * from './frontend/yyy-travel'
 export * from './frontend/yyy-stage'
`,resolveDir:process.cwd()},jsx:'automatic',bundle:true,format:'iife',globalName:'spider',
 external:['react','react-dom','react/jsx-runtime'],write:false})

function setup(w,h){
 const s=(w<720?78:104)*1.15,header=60
 const canvas={style:{}},listeners={},button={style:{},dataset:{},addEventListener(type,fn){listeners[type]=fn},setPointerCapture(){}}
 const root={querySelector:tag=>tag==='canvas'?canvas:button}
 let frames=[],clock=0,depth=0,draws=0
 const ctx=new Proxy({canvas,getTransform:()=>({a:1,d:1}),save(){depth++},restore(){depth--},drawImage(){draws++}},{
  get(obj,key){return obj[key]??((...args)=>{if(!args.every(v=>typeof v!=='number'||Number.isFinite(v)))throw Error('Invalid '+key)})}
 })
 canvas.getContext=()=>ctx
 const react={useEffect:fn=>fn(),useRef:value=>({current:value??root}),jsx:()=>null,jsxs:()=>null,createPortal:()=>null}
 const env={require:()=>react,console,AbortController,innerWidth:w,innerHeight:h,devicePixelRatio:1,
  Image:class{async decode(){}},ResizeObserver:class{observe(){}},window:{addEventListener(){}},
  document:{querySelector:()=>null,querySelectorAll:()=>[{getBoundingClientRect:()=>({bottom:header})}]},
  requestAnimationFrame(fn){frames.push(fn);return frames.length}}
 runInNewContext(outputFiles[0].text,env)
 const tick=ms=>{
  for(let n=0;n<ms;n+=25){
   clock+=25
   const pending=frames;frames=[]
   pending.forEach(fn=>fn(clock))
   assert.equal(depth,0)
  }
 }
 const send=(type,x,y)=>listeners['pointer'+type]({isPrimary:true,pointerId:1,clientX:x,clientY:y,button:0,timeStamp:clock,preventDefault(){}})
 const pos=()=>button.style.transform.match(/-?[\d.]+/g).map(Number)
 return {api:env.spider,button,tick,send,pos,ctx,draws:()=>draws,s,header}
}
for(const [w,h] of [[390,844],[1280,800]])for(const dir of [-1,1]){
 test('Spider-Man '+w+' wall '+dir+' aim → cling → header → inverted descent → land',async()=>{
  const {api,button,tick,send,pos,s,header}=setup(w,h)
  api.YyyStage({member:{row:0,lane:0,forms:[0]},quality:2,reduced:false})
  await new Promise(resolve=>setImmediate(resolve))
  tick(50)
  const [x,y]=pos(),target=dir<0?1:w-1
  send('down',x+s*.39,y+s*.5);tick(375)
  send('move',target,100);tick(500)
  assert.equal(button.dataset.action,'charge')
  assert.deepEqual(pos(),[x,y])
  send('up',target,100)
  const seq=[]
  let top=h
  for(let n=0;n<550;n++){
   tick(25)
   const action=button.dataset.action
   if(seq.at(-1)!==action)seq.push(action)
   const [left,y]=pos()
   if(action==='cling'||action==='climb')assert.ok(Math.abs(left-(dir<0?0:w-.78*s))<.1)
   if(action==='climb')top=Math.min(top,y)
   if(action==='idle')break
  }
  assert.deepEqual(seq,['cast','cling','climb','hang','land','idle'])
  assert.ok(Math.abs(top-header-.06*s)<.1)
  assert.ok(Math.abs(pos()[1]+s-h+6)<.1)
 })
}
test('Spider-Man rig, 16 moves, mirrored, both playback speeds',async()=>{
 const {api,ctx,draws}=setup(960,540)
 ctx.canvas.width=960;ctx.canvas.height=540
 const art=await api.yyyArt(ctx)
 for(let row=0;row<4;row++)for(const side of [-1,1])for(const rate of [.5,1]){
  const p={x:480,y:500},target={x:480+side*240,y:88}
  for(const mode of ['idle','run','charge','drag','climb','hang','cling','land','turn']){
   const pose=art.rig(row,p,side,100,{mode,time:430,phase:1.2,aim:target})
   assert.ok(Number.isFinite(pose.right.x))
  }
  for(let slot=0;slot<4;slot++){
   const before=draws()
   for(let t=0;t<api.durations[slot];t+=rate*80){
    const q=!row&&slot===2?art.swing(p,side,100,target,t,{w:960,s:100,top:60,floor:500}):art.attack(row,slot,t,p,side,100,target)
    assert.ok(q.x>=0&&q.x<=960&&q.y>=100&&q.y<=540)
   }
   assert.ok(draws()>before)
  }
  art.morph(0,row,.5,p,side,100)
  art.morph(row,0,.5,p,side,100)
 }
})
test('Spider-Man drag at edge, cancel and reduced motion',async()=>{
 for(const reduced of [true,false]){
  const {api,button,tick,send}=setup(390,844)
  api.YyyStage({member:{row:0,lane:0,forms:[0]},quality:2,reduced})
  await new Promise(resolve=>setImmediate(resolve))
  tick(50);send('down',105,800);tick(400);send('cancel',0,0);tick(50)
  assert.equal(button.dataset.action,'idle')
  send('down',105,800);send('move',2,475);tick(50);send('up',2,475);tick(50)
  assert.equal(button.dataset.action,reduced?'idle':'cling')
 }
})
test('Exact frame boundaries advance the preview and the web stays at the header during descent',async()=>{
 const {api,ctx}=setup(960,540)
 const b={w:960,s:128,floor:500,top:38}
 for(const dir of [-1,1]){
  const pos={x:dir>0?234:726,y:500}
  const art=await api.yyyArt(ctx)
  let a=api.travelTo('run',pos,dir,0,b,true)
  for(const mode of ['run','climb','hang','land']){
   assert.equal(a.mode,mode)
   if(mode==='hang'){
    const line=[]
    ctx.moveTo=(x,y)=>line.push([x,y])
    api.renderTravel(ctx,art,a,a.start+a.ms*.51,b,0,pos)
    assert.deepEqual(line.at(-1),[a.dest.x,b.top+1])
    assert.ok(pos.y>b.top+b.s&&pos.y<b.floor)
   }
   a=api.renderTravel(ctx,art,a,a.start+a.ms,b,0,pos)
  }
  assert.equal(a,null)
  assert.equal(pos.y,b.floor)
 }
})
test('Short and long swings start after release and stay inside the playing area',()=>{
 const {api}=setup(390,844)
 const b={w:390,s:78,top:60,floor:790},start={x:150,y:790}
 for(const aim of [{x:153,y:744},{x:170,y:68},{x:10,y:725},{x:389,y:150}]){
  let last=start
  for(let t=0;t<=1640;t+=10){
   const q=api.swingPoint(start,aim,t,b)
   if(t<=180){assert.ok(Math.abs(q.x-start.x)<1e-6);assert.equal(q.y,start.y)}
   assert.ok(q.y>=b.top+b.s&&q.y<=b.floor)
   assert.ok(Math.hypot(q.x-last.x,q.y-last.y)<18)
   last=q
   if(q.wall)break
  }
 }
})
test('V4 wall poses use the correct 32-cell cycle, cling and inverted sprite for every suit',async()=>{
 const {ctx,api}=setup(960,540)
 const art=await api.yyyArt(ctx)
 const samples=[]
 ctx.drawImage=(image,x,y,w,h)=>{
  assert.equal(image.src,'/assets/yyy-wall-v4.webp')
  assert.equal(w,180);assert.equal(h,210)
  samples.push(x/w+8*y/h)
 }
 for(const row of [0,1,2,3])for(const dir of [1,-1]){
  const b={top:52,floor:531,s:90,w:960}
  const from={x:api.wallX(dir,b),y:b.floor}
  const climb=api.travelTo('climb',from,dir,0,b)
  for(let i=0;i<32;i++){
   art.wall(row,from,dir,b.s,'climb',2*Math.PI*i/32,0)
   assert.equal(samples.pop(),34*row+i)
  }
  art.wall(row,from,dir,b.s,'cling',0,0)
  assert.equal(samples.pop(),34*row+32)
  const hang=api.renderTravel(ctx,art,climb,climb.ms,b,row,from)
  const tether=[]
  ctx.moveTo=(x,y)=>tether.push({x,y})
  for(const f of [.3,.5,.7]){
   api.renderTravel(ctx,art,hang,hang.start+hang.ms*f,b,row,from)
   assert.equal(samples.pop(),34*row+33)
   assert.deepEqual(tether.pop(),{x:hang.dest.x,y:b.top+1})
  }
 }
})
test('All four skins reach both walls from a drag and return to the floor',async()=>{
 for(const [width,height] of [[390,844],[1280,800]])for(const row of [0,1,2,3])for(const dir of [-1,1]){
  const {api,button,tick,pos,send,s}=setup(width,height)
  api.YyyStage({member:{row,lane:0,forms:[0,1,2,3]},quality:2,reduced:false})
  await new Promise(resolve=>setImmediate(resolve))
  tick(75)
  const [x,y]=pos(),edge=dir<0?0:width
  send('down',x+.39*s,y+.5*s);send('move',edge,height-10);send('up',edge,height-10)
  const seq=[]
  for(let i=0;i<680;i++){
   tick(25)
   const mode=button.dataset.action
   if(seq.at(-1)!==mode)seq.push(mode)
   if(mode==='idle')break
  }
  assert.deepEqual(seq,['cling','climb','hang','land','idle'])
  assert.ok(Math.abs(pos()[1]+s+6-height)<.01)
 }
})
