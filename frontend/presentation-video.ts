// Encode once per classroom. Backpressure is applied before encoding, so we
// never discard a reference frame between the encoder and the LAN relay.
export function sendVideo(track:MediaStreamTrack,key:string,count:number,detail=false){
 const Processor=(window as Window & {MediaStreamTrackProcessor?:new(opts:{track:MediaStreamTrack})=>{readable:ReadableStream<VideoFrame>}}).MediaStreamTrackProcessor;
 if(!Processor||!window.VideoEncoder)return;
 const reader=new Processor({track}).readable.getReader();
 const abort=new AbortController();
 let encoder:VideoEncoder|undefined,inFlight=0,closed=false,lastKey=-Infinity,width=0,height=0;
 let upload=Promise.resolve();
 let frames=0,since=performance.now(),fps=0;
 function close(){
  if(closed)return;
  closed=true;abort.abort();void reader.cancel().catch(()=>{});
  if(encoder&&encoder.state!=='closed')encoder.close();
 }
 const profiles=[
  {w:1280,h:720,rate:20,bitrate:1150000},
  {w:1280,h:720,rate:30,bitrate:1900000},
  {w:1600,h:900,rate:36,bitrate:3100000},
  {w:1920,h:1080,rate:30,bitrate:4400000},
  {w:1920,h:1080,rate:60,bitrate:6200000}
 ];
 const max=detail?3:count>15?2:4;
 let level=max,configured=-1,nextFrame=-Infinity,refresh=false;
 let pressure=0,stable=performance.now(),slow=0;
 async function send(chunk:EncodedVideoChunk){
  try{
   const bytes=new Uint8Array(chunk.byteLength);
   chunk.copyTo(bytes);
   const r=await fetch('/api/admin/stations/present',{method:'POST',headers:{'Content-Type':'video/vp8','X-Lumi-Cast':key},body:bytes,signal:AbortSignal.any([abort.signal,AbortSignal.timeout(2500)])});
   if(!r.ok)throw Error();
   const feedback=await r.json();
   slow=feedback.slow||0;
   if(feedback.waiting)refresh=true;
   frames++;
   const now=performance.now();
   // Isolated slow stations rejoin at a keyframe. Reduce the class bitrate
   // only when congestion persists across multiple receivers.
   if(slow>=Math.max(2,Math.ceil(feedback.receivers*.12))){
    pressure++;stable=now;
    if(pressure>=5&&level>0){level--;pressure=0}
   }else{
    pressure=Math.max(0,pressure-1);
    if(level<max&&now-stable>12000){level++;stable=now}
   }
   if(now-since>=1000){fps=Math.round(1000*frames/(now-since));since=now;frames=0}
  }catch{close()}finally{inFlight--}
 }
 async function run(){
  try{
   // Realtime encoders can drop input frames without an output callback.
   encoder=new VideoEncoder({output:chunk=>{inFlight++;upload=upload.then(()=>send(chunk))},error:close});
   while(!closed){
    const {value:frame,done}=await reader.read();
    if(done)break;
    try{
     const profile=profiles[level];
     if(inFlight+encoder.encodeQueueSize>=2)continue;
     // Keep the fractional remainder when sampling a 60 Hz source at 36 fps.
     // After a stall, skip missed slots instead of sending a burst.
     const interval=1e6/profile.rate;
     if(frame.timestamp<nextFrame-1000000){nextFrame=-Infinity;lastKey=-Infinity}
     if(frame.timestamp+2000<nextFrame)continue;
     nextFrame=Math.max(nextFrame,frame.timestamp-interval*.85)+interval;
     const scale=Math.min(1,profile.w/frame.displayWidth,profile.h/frame.displayHeight);
     const w=Math.max(2,Math.round(frame.displayWidth*scale/2)*2),h=Math.max(2,Math.round(frame.displayHeight*scale/2)*2);
     if(w!==width||h!==height||configured!==level){
      width=w;height=h;lastKey=-Infinity;configured=level;
      encoder.configure({codec:'vp8',width,height,bitrate:profile.bitrate,framerate:profile.rate,latencyMode:'realtime'});
     }
     const keyFrame=frame.timestamp-lastKey>=(refresh?350000:1200000);
     if(keyFrame){lastKey=frame.timestamp;refresh=false}
     encoder.encode(frame,{keyFrame});
    }finally{frame.close()}
   }
  }finally{close()}
 }
 void run().catch(close);
 return {close,get active(){return !closed},get fps(){return performance.now()-since>2000?0:fps},
  get stats(){return width+' × '+height+' · '+(profiles[level].bitrate/1e6).toFixed(1)+' Mbps/máy'+(slow?' · '+slow+' máy chậm':'')}};
}
