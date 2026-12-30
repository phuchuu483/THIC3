import {useEffect,useRef,useState} from 'react';
import type {Station} from './stations';
import {sendVideo} from './presentation-video';

const endpoint='/api/admin/stations/present';
async function publish(body:object){
 const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(6000)});
 const result=await r.json();
 if(!r.ok)throw Error(result.error||'Không thể phát màn hình.');
 return result as {key:string;viewers:number};
}
export function Present({machines}:{machines:Station[]}){
 const [detail,setDetail]=useState(false);
 const [state,set]=useState(''),[error,report]=useState('');
 const preview=useRef<HTMLVideoElement>(null);
 const cancel=useRef<(()=>void)|null>(null);
 useEffect(()=>{const end=()=>cancel.current?.();window.addEventListener('pagehide',end);return ()=>{window.removeEventListener('pagehide',end);end()}},[]);
 async function share(){
  if(cancel.current)return;
  if(!navigator.mediaDevices?.getDisplayMedia){report('Mở trang admin bằng Edge hoặc Chrome trên localhost hoặc HTTPS để chia sẻ.');return}
  const targets=machines.map(({id,instance})=>({id,instance}));
  let stream:MediaStream|undefined,key='',done=false,timer=0;
  let videoFeed:ReturnType<typeof sendVideo>;
  function release(){
   if(key)void fetch(endpoint,{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'stop',key})}).catch(()=>{});
   key='';
  }
  function stop(){
   done=true;clearTimeout(timer);videoFeed?.close();stream?.getTracks().forEach(t=>t.stop());release();
   cancel.current=null;set('');
   if(preview.current)preview.current.srcObject=null;
  }
  function failed(e:unknown){
   if(done)return;
   stop();
   if(!(e instanceof DOMException&&e.name==='NotAllowedError'))report(e instanceof Error?e.message:'Đã ngắt chia sẻ.');
  }
  cancel.current=stop;report('');set('Đang chọn màn hình…');
  try{
   const rate=detail?30:targets.length>15?36:60;
   stream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:rate,max:rate},width:{ideal:1920,max:1920},height:{ideal:1080,max:1080}},audio:false});
   stream.getVideoTracks()[0].contentHint=detail?'text':'detail';
   if(done){stream.getTracks().forEach(t=>t.stop());return}
   stream.getVideoTracks()[0].onended=stop;
   const video=preview.current!;
   video.srcObject=stream;
   await video.play();
   if(done)return;
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')!;
   key=(await publish({action:'start',targets})).key;
   if(done){release();return}
   try{videoFeed=sendVideo(stream.getVideoTracks()[0],key,targets.length,detail)}catch{/* JPEG fallback */}
   async function tick(){
    if(done)return;
    try{
     const ratio=Math.min(1,1920/video.videoWidth,1080/video.videoHeight);
     let image='';
     for(const scale of [1,.9,.75,.6,.4,.25]){
      canvas.width=Math.max(1,Math.round(video.videoWidth*ratio*scale));
      canvas.height=Math.max(1,Math.round(video.videoHeight*ratio*scale));
      ctx.drawImage(video,0,0,canvas.width,canvas.height);
      image=canvas.toDataURL('image/jpeg',scale===1?.9:.76);
      if(image.length<=340000)break;
     }
     const {viewers}=await publish({action:'frame',key,image});
     if(done)return;
     const fps=videoFeed?.active?videoFeed.fps:0;
     set('Đang chia sẻ · '+viewers+'/'+targets.length+' máy nhận hình'+(fps?' · Phát '+fps+' fps · '+videoFeed?.stats:''));
     timer=window.setTimeout(tick,fps?900:200);
    }catch(e){failed(e)}
   }
   void tick();
  }catch(e){failed(e)}
 }
 return <>
  {!state&&<label>Chất lượng trình chiếu <select value={detail?'text':'balance'} onChange={e=>setDetail(e.target.value==='text')}>
   <option value="balance">Cân bằng · Tự điều chỉnh</option>
   <option value="text">Ưu tiên chữ rõ · Full HD</option>
  </select></label>}
  {!state&&<button className="lplay-go" disabled={!machines.length||machines.length>60} onClick={share}>Chia sẻ màn hình ({machines.length})</button>}
  {machines.length>60&&<small>Lọc còn tối đa 60 máy để chia sẻ.</small>}
  {error&&<small role="alert">{error}</small>}
  <div hidden={!state} className="lp-present">
   <video ref={preview} muted playsInline aria-label="Xem trước màn hình đang chia sẻ"/>
   <div><strong role="status">{state}</strong><br/>Giữ trang Phòng máy mở. Chỉ truyền hình ảnh.</div>
   <button onClick={()=>cancel.current?.()}>Dừng chia sẻ</button>
  </div>
 </>;
}
