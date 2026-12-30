/** The Windows Agent supplies short-lived station proof only on /api/play. */
export function listenForTeacher(){
 const bridge=(window as Window & {chrome?:{webview?:{postMessage:(value:string)=>void}}}).chrome?.webview;
 if(!bridge)return;
 const panel=document.createElement('aside'),picture=document.createElement('img');
 panel.className='lp-lesson-screen';
 panel.popover='manual';
 picture.alt='Màn hình giáo viên đang chia sẻ';
 const canvas=document.createElement('canvas');
 canvas.hidden=true;
 panel.append(picture,canvas);
 let last='',expiry=0;
 let retry=0;
 let heartbeat=0;
 function clear(){
  if(panel.isConnected)bridge?.postMessage('presentation:off');
  clearInterval(heartbeat);last='';panel.remove();picture.removeAttribute('src');clearTimeout(expiry);
 }
 async function poll(){
  try{
   const response=await fetch('/api/play?presentation=1&last='+encodeURIComponent(last),{cache:'no-store',signal:AbortSignal.timeout(4500)});
   if(!response.ok)throw Error();
   const frame=await response.json();
   if(!frame.active)clear();
   else{
    if(frame.image){
     picture.src=frame.image;
     last=frame.seq;
     if(!panel.isConnected){
      document.body.append(panel);
      panel.showPopover?.();
      bridge?.postMessage('presentation:on');
      heartbeat=window.setInterval(()=>bridge?.postMessage('presentation:on'),2000);
     }
    }
    clearTimeout(expiry);expiry=window.setTimeout(clear,6000);
    if(frame.video&&window.VideoDecoder&&performance.now()>retry){
     const controller=new AbortController();
     let watchdog=window.setTimeout(()=>controller.abort(),3500);
     let played=false;
     try{
      await playVideo(canvas,()=>{
       played=true;
       clearTimeout(expiry);clearTimeout(watchdog);
       watchdog=window.setTimeout(()=>controller.abort(),2800);
       picture.hidden=true;canvas.hidden=false;
      },controller.signal);
     }catch{/* Continue with the JPEG stream on unsupported or slow devices. */}
     finally{
      clearTimeout(watchdog);controller.abort();
      if(!played)retry=performance.now()+15000;
      canvas.hidden=true;picture.hidden=false;
      last='';clearTimeout(expiry);expiry=window.setTimeout(clear,4500);
     }
     window.setTimeout(poll,50);return;
    }
   }
  }catch{clear()}
  window.setTimeout(poll,last?240:2000);
 }
 void poll();
}
// Length-prefixed VP8 packets can span multiple HTTP chunks.
export async function playVideo(canvas:HTMLCanvasElement,paint:()=>void,signal:AbortSignal){
 const abort=new AbortController();
 const response=await fetch('/api/play?presentation=vp8',{cache:'no-store',signal:AbortSignal.any([abort.signal,signal])});
 if(!response.ok||!response.body||response.headers.get('content-type')!=='application/octet-stream')throw Error('No video');
 const reader=response.body.getReader(),ctx=canvas.getContext('2d',{alpha:false,desynchronized:true})!;
 let latest:VideoFrame|undefined,animation=0;
 function render(){
  animation=0;
  const frame=latest;latest=undefined;
  if(!frame)return;
  try{
   if(signal.aborted)return;
   if(canvas.width!==frame.displayWidth)canvas.width=frame.displayWidth;
   if(canvas.height!==frame.displayHeight)canvas.height=frame.displayHeight;
   ctx.drawImage(frame,0,0);
   paint();
  }finally{frame.close()}
 }
 const decoder=new VideoDecoder({
  output(frame){
   if(signal.aborted||abort.signal.aborted){frame.close();return}
   latest?.close();latest=frame;
   if(!animation)animation=requestAnimationFrame(render);
  },error:()=>abort.abort()
 });
 let bytes=new Uint8Array(0),waiting=true;
 try{
  decoder.configure({codec:'vp8',optimizeForLatency:true});
  while(!signal.aborted){
   const {done,value}=await reader.read();
   if(done)break;
   if(!bytes.length)bytes=value;
   else{
    const data=new Uint8Array(bytes.length+value.length);
    data.set(bytes);data.set(value,bytes.length);
    bytes=data;
   }
   while(bytes.length>=4){
    const size=new DataView(bytes.buffer,bytes.byteOffset).getUint32(0);
    if(size<3||size>1048576)throw Error('Invalid video');
    if(bytes.length<4+size)break;
    const chunk=bytes.subarray(4,4+size);
    bytes=bytes.subarray(4+size);
    const key=(chunk[0]&1)===0;
    if(decoder.decodeQueueSize>6){
     decoder.reset();
     decoder.configure({codec:'vp8',optimizeForLatency:true});
     waiting=true;
    }
    if(waiting&&!key)continue;
    waiting=false;
    decoder.decode(new EncodedVideoChunk({type:key?'key':'delta',data:chunk,timestamp:Math.round(performance.now()*1000)}));
   }
  }
 }finally{
  abort.abort();
  cancelAnimationFrame(animation);latest?.close();
  if(decoder.state!=='closed')decoder.close();
 }
}
