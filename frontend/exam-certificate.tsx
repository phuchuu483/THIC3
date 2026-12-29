import {useLayoutEffect,useRef} from 'react';
import type {ReportRoom} from './exam-report';
import {sourceName} from './exam-source';

// A single landscape A4 page. Embed the same high-resolution JPEG seen in the
// browser so Vietnamese glyphs and the signature survive offline PDF viewing.
function download(canvas:HTMLCanvasElement,id:number){
 const bytes=Uint8Array.from(atob(canvas.toDataURL('image/jpeg',.97).split(',')[1]),c=>c.charCodeAt(0));
 const chunks:BlobPart[]=[],offsets:number[]=[];
 let length=0;
 function write(text:string){chunks.push(text);length+=text.length}
 function object(body:string){
  offsets.push(length);
  write(offsets.length+' 0 obj\n'+body+'\n');
 }
 write('%PDF-1.4\n');
 object('<< /Type /Catalog /Pages 2 0 R >>\nendobj');
 object('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj');
 object('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /XObject << /Image 4 0 R >> >> /Contents 5 0 R >>\nendobj');
 object('<< /Type /XObject /Subtype /Image /Width '+canvas.width+' /Height '+canvas.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+bytes.length+' >>\nstream');
 chunks.push(bytes);length+=bytes.length;
 write('\nendstream\nendobj\n');
 const draw='q 842 0 0 595 0 0 cm /Image Do Q';
 object('<< /Length '+draw.length+' >>\nstream\n'+draw+'\nendstream\nendobj');
 const index=length;
 write('xref\n0 6\n0000000000 65535 f \n');
 offsets.forEach(n=>write(String(n).padStart(10,'0')+' 00000 n \n'));
 write('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+index+'\n%%EOF');
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob(chunks,{type:'application/pdf'}));
 link.download='Lumi-thi-thu-'+id+'.pdf';link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}

export function Certificate({room,name,points,date,correct,subject,back}:{
 room:ReportRoom;name:string;points:number;date:string;correct:number;subject:string;back:(el:HTMLElement)=>void
}){
 const ref=useRef<HTMLCanvasElement>(null);
 useLayoutEffect(()=>{
  const ctx=ref.current!.getContext('2d')!;
  ctx.setTransform(2,0,0,2,0,0);
  const ink='#163441',green='#12764d';
  function text(value:string,x:number,y:number,size:number,color=ink,weight=600,width=1030,font='Arial'){
   ctx.font=weight+' '+size+'px '+font;
   ctx.fillStyle=color;ctx.fillText(value,x,y,width);
  }
  ctx.fillStyle=ink;ctx.fillRect(0,0,1200,848);
  ctx.fillStyle='#67b748';ctx.beginPath();ctx.roundRect(0,0,1200,777,[0,0,95,95]);ctx.fill();
  ctx.fillStyle='white';ctx.beginPath();ctx.roundRect(0,0,1200,769,[0,0,95,95]);ctx.fill();
  const bg=ctx.createLinearGradient(0,0,1200,230);
  bg.addColorStop(0,'#f1f6f4');bg.addColorStop(1,'#c9dfd8');
  ctx.fillStyle=bg;ctx.fillRect(0,0,1200,225);
  ctx.save();ctx.beginPath();ctx.rect(0,0,1200,225);ctx.clip();
  ctx.strokeStyle='#a8c6be';ctx.lineWidth=2;
  for(let i=0;i<8;i++){
   const x=650+i*66,y=25+i*23;
   ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,y);ctx.lineTo(x+42,y+42);ctx.lineTo(1200,y+42);ctx.stroke();
   ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.stroke();
  }
  ctx.restore();
  const ic3=/^IC3 Spark/i.test(subject);
  text(ic3?'LUMI     /     TIN HỌC QUỐC TẾ':'LUMI     /     PHÒNG THI',78,78,23,green,700);
  text('Chứng chỉ thi thử',76,162,68,ink,700,710,'Georgia');
  ctx.save();ctx.translate(986,223);
  const tau=Math.PI*2;
  ctx.fillStyle='#63b847';ctx.beginPath();
  for(let i=0;i<88;i++){
   const a=i*tau/88,r=i%2?126:139;
   ctx.lineTo(r*Math.cos(a),r*Math.sin(a));
  }
  ctx.fill();
  for(const [r,c] of [[122,'#fff'],[119,'#153f36'],[85,'#fff'],[80,'#a3ebc4']] as const){
   ctx.fillStyle=c;ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.fill();
  }
  ctx.strokeStyle='#57ac87';ctx.lineWidth=2;
  for(const rotation of [0,Math.PI/2]){
   ctx.beginPath();ctx.ellipse(0,0,40,79,rotation,0,tau);ctx.stroke();
  }
  ctx.strokeStyle=green;ctx.lineWidth=14;ctx.lineCap='round';ctx.lineJoin='round';
  ctx.stroke(new Path2D('M-39 0 L-13 26 L40 -31'));
  ctx.textAlign='center';
  for(const [label,sign] of [['LUMI EDUCATION',1],[ic3?'DIGITAL SKILLS':'ACHIEVEMENT',-1]] as const){
   Array.from(label).forEach((letter,i)=>{
    ctx.save();ctx.rotate(sign*(i-(label.length-1)/2)*.16);
    text(letter,0,-sign*101+6,17,'white',700);ctx.restore();
   });
  }
  ctx.restore();
  text('LUMI CHỨNG NHẬN',80,308,21,green,700);
  text(name,77,391,60,ink,700,990,'Georgia');
  text(ic3?'Đã đạt yêu cầu trong kỳ thi thử kỹ năng số':'Đã đạt yêu cầu trong kỳ thi thử',80,455,27,ink,400);
  text(subject,79,511,42,green,700);
  text(room.title+'  ·  '+sourceName(room),80,553,25,ink,400);
  text(points.toLocaleString('vi-VN')+' / 1.000 điểm     ·     '+correct+'/'+room.total+' câu đúng',80,600,26);
  ctx.save();ctx.translate(77,618);ctx.scale(1.45,1.38);ctx.lineWidth=2.8;ctx.lineCap='round';ctx.strokeStyle=ink;
  ctx.stroke(new Path2D('M8 41C39 27 51 -6 39 5S28 56 8 50Q0 44 20 44T59 49M54 27Q37 61 70 26Q52 60 85 25L77 43Q104 10 91 41Q116 9 105 38Q104 45 119 28Q109 47 138 30M124 18l-2 4M17 57Q83 46 145 51'));ctx.restore();
  text('LUMI',84,730,19,green);
  text(date,903,687,30);ctx.fillStyle=green;ctx.fillRect(903,701,206,2);
  text('NGÀY CẤP',903,731,19,green);
  text('LUMI',80,822,23,'white',700);
  text('CHỨNG NHẬN NỘI BỘ  ·  THI THỬ',765,821,19,'#e6f4f0');
 },[room.title,room.total,room.lesson,subject,name,points,correct,date]);
 return <>
  <canvas ref={ref} width={2400} height={1696} role="img" aria-label={'Chứng chỉ thi thử nội bộ Lumi, '+name+', '+subject+', '+points+' điểm, ngày '+date}/>
  <div className="lr-actions"><button data-toggle-report onClick={e=>back(e.currentTarget)}>← Phiếu điểm</button>
   <button className="lr-main" onClick={()=>download(ref.current!,room.id)}>Tải chứng chỉ PDF</button></div>
 </>;
}
