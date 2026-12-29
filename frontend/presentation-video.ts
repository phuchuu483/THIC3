// Encode once per classroom. Backpressure is applied before encoding, so we
// never discard a reference frame between the encoder and the LAN relay.
export function sendVideo(track:MediaStreamTrack,key:string,count:number){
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
 const bitrate=count>35?1300000:count>15?2200000:4800000;
 async function send(chunk:EncodedVideoChunk){
  try{
   const bytes=new Uint8Array(chunk.byteLength);
   chunk.copyTo(bytes);
   const r=await fetch('/api/admin/stations/present',{method:'POST',headers:{'Content-Type':'video/vp8','X-Lumi-Cast':key},body:bytes,signal:AbortSignal.any([abort.signal,AbortSignal.timeout(2500)])});
   if(!r.ok)throw Error();
   await r.json();
   frames++;
   const now=performance.now();
   if(now-since>=1000){fps=Math.round(1000*frames/(now-since));since=now;frames=0}
  }catch{close()}finally{inFlight--}
 }
 async function run(){
  try{
   encoder=new VideoEncoder({output:chunk=>{upload=upload.then(()=>send(chunk))},error:close});
   while(!closed){
    const {value:frame,done}=await reader.read();
    if(done)break;
    try{
     if(inFlight>=3)continue;
     const scale=Math.min(1,(count>15?1280:1600)/frame.displayWidth,(count>15?720:900)/frame.displayHeight);
     const w=Math.max(2,Math.round(frame.displayWidth*scale/2)*2),h=Math.max(2,Math.round(frame.displayHeight*scale/2)*2);
     if(w!==width||h!==height){
      width=w;height=h;lastKey=-Infinity;
      encoder.configure({codec:'vp8',width,height,bitrate,framerate:60,latencyMode:'realtime'});
     }
     const keyFrame=frame.timestamp-lastKey>=1000000;
     if(keyFrame)lastKey=frame.timestamp;
     inFlight++;
     encoder.encode(frame,{keyFrame});
    }finally{frame.close()}
   }
  }finally{close()}
 }
 void run().catch(close);
 return {close,get active(){return !closed},get fps(){return performance.now()-since>2000?0:fps}};
}
