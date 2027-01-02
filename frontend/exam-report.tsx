import {useState} from 'react';
import {fmtPercent} from './shared';
import {Certificate} from './exam-certificate';
import {sourceName,skillNames} from './exam-source';

export {skillNames} from './exam-source';
const practice=['','nhận diện các thiết bị và chức năng của chúng','xử lý tình huống trên mạng và tôn trọng bản quyền','tìm kiếm và kiểm tra nguồn thông tin','soạn thảo văn bản và trình bày trang chiếu','viết thư điện tử và chọn cách liên lạc phù hợp','phân công công việc và chia sẻ tài liệu','bảo vệ mật khẩu và thông tin cá nhân'];
export type Report={name:string;points:number;passed:boolean;blank:number;skills:{total:number;correct:number}[]};
export type ReportRoom={id:number;title:string;subject:string;lesson:number;plan?:import("./types").ExamPlan|null;ends:number;total:number;passScore:number};
export function ExamReport({room,report,close,compact}:{compact?:boolean;room:ReportRoom;report:Report;close?:()=>void}){
 const [certificate,view]=useState(false);
 const {points,passed,skills,blank,name}=report;
 const correct=skills.reduce((sum,s)=>sum+s.correct,0);
 const groups=skills.map((s,id)=>({...s,id,rate:s.total?s.correct/s.total:null}));
 const measured=groups.filter(g=>g.id&&g.total).sort((a,b)=>b.rate!-a.rate!);
 const best=measured[0],weak=measured.slice().reverse().find(g=>g.correct<g.total);
 const ic3=/^IC3 Spark/i.test(room.subject);
 const rows=measured.length||ic3?groups.slice(1):[];
 if(groups[0].total&&rows.length)rows.push(groups[0]);
 const date=new Date(room.ends).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'});
 const subject=room.subject.replace(/^IC3 Spark Level/i,'IC3 Spark GS6 · Level');
 const setView=(v:boolean,e:HTMLElement)=>{
  view(v);
  const panel=e.closest('.lr-panel');
  requestAnimationFrame(()=>{
   panel?.querySelector<HTMLButtonElement>('[data-toggle-report]')?.focus({preventScroll:true});
   panel?.scrollIntoView({block:'start'});
  });
 };
 const analysis=<>
    {!!rows.length&&<table><thead><tr><th>Nhóm kỹ năng</th><th>Đúng</th><th>Tỷ lệ</th></tr></thead>
     <tbody>{rows.map(g=><tr key={g.id}><td>{skillNames[g.id]}</td><td>{g.total?g.correct+'/'+g.total:'—'}</td>
      <td>{g.rate===null?'—':<><span className="lr-mini"><i style={{width:g.rate*100+'%'}}/></span><b>{fmtPercent(g.correct*100/g.total)}</b></>}</td></tr>)}</tbody>
    </table>}
    <div className="lr-advice"><b>Nhận xét và hướng ôn tập</b>
     {!passed&&<p>Em cần đạt ít nhất {room.passScore} điểm để nhận chứng chỉ Lumi.</p>}
     {best&&best.rate!>=0.8&&<p>Em làm tốt phần {skillNames[best.id]} ({best.correct}/{best.total} câu đúng).</p>}
     {weak?<p>Với phần {skillNames[weak.id]}, em hãy luyện thêm cách {practice[weak.id]}.</p>:
      correct===room.total?<p>Em đã trả lời đúng tất cả các câu. Hãy thử một bài khó hơn nhé!</p>:
      <p>Em hãy xem lại các câu chưa đúng trong Bảng điểm và luyện thêm trước lần thi sau.</p>}
    </div>
 </>;
 if(compact)return <details className="lr-panel grade-skills">
  <summary><b>Kỹ năng và nhận xét</b>
   <span>{weak?'Cần ôn thêm: '+skillNames[weak.id]+' ('+fmtPercent(weak.correct*100/weak.total)+')':correct===room.total?'Em đã trả lời đúng tất cả các câu!':correct+'/'+room.total+' câu đúng'}</span>
   <strong><span>Xem chi tiết</span><span>Thu gọn</span></strong>
  </summary>
  <div className="grade-analysis">{analysis}</div>
 </details>;
 return <section className="lr-panel" aria-label="Kết quả thi thử" data-pass={passed}>
  {certificate&&passed?<Certificate room={room} name={name} points={points} correct={correct} subject={subject} back={e=>setView(false,e)}/>:<>
   <div className="lr-head">
    <div><small>LUMI　/　PHIẾU ĐIỂM THI THỬ</small><h2>{subject}</h2></div>
    <strong>{passed?'✓ Đạt':'Chưa đạt'}</strong>
   </div>
   <div className="lr-body">
    <div className="lr-meta"><div><b>Thí sinh</b><strong>{name}</strong></div>
     <div><b>Ca thi · {sourceName(room)}</b><strong>{room.title} · {date}</strong></div>
    </div>
    <div className="lr-score">
     <div><div className="lr-track">
      <i style={{width:points/10+'%'}}/>
      <b style={{left:room.passScore/10+'%'}}/>
      <span style={{left:'clamp(55px, '+room.passScore/10+'%, 100% - 55px)'}}>Mức đạt {room.passScore}</span>
     </div><div className="lr-ticks"><span>0</span><span>1.000</span></div></div>
     <div><strong>{points.toLocaleString('vi-VN')}</strong> / 1.000<div>{correct}/{room.total} câu đúng</div></div>
    </div>
    {analysis}
   </div>
   <div className="lr-actions"><span>{correct} đúng · {room.total-correct-blank} sai · {blank} bỏ trống</span>
    {passed&&<button data-toggle-report className="lr-main" onClick={e=>setView(true,e.currentTarget)}>Xem chứng chỉ →</button>}
   </div>
  </>}
  {close&&<div className="lr-actions"><span>Xem lại trong Menu tài khoản → Bảng điểm</span><button onClick={close}>Đóng</button></div>}
 </section>
}
