import {useRef,useState} from 'react';
import {samples,sampleText,parseBulkQuestions} from './bulk-questions';
import {icon} from './shared';

export function BulkInput(){
 const [index,setIndex]=useState(0);
 const [report,setReport]=useState('');
 const editor=useRef<HTMLTextAreaElement>(null);
 const sample=samples[index][1];
 function append(){
  const el=editor.current!;
  const before=el.value.trimEnd();
  el.value=(before?before+'\n\n':'')+sample;
  el.focus();
  el.scrollTop=el.scrollHeight;
  setReport('');
 }
 function check(){
  try{
   const questions=parseBulkQuestions(editor.current!.value);
   setReport('Đúng định dạng · '+questions.length+' câu. Chưa lưu vào môn học.');
  }catch(e){setReport((e as Error).message);}
 }
 return <>
  <section className="bulk-samples" aria-label="Mẫu nhập liệu">
   <div className="bulk-tools">
    <label>Mẫu nhập liệu
     <select value={index} onChange={e=>setIndex(Number(e.target.value))}>
      {samples.map(([title],i)=><option key={title} value={i}>{title}</option>)}
     </select>
    </label>
    <button type="button" className="button" onClick={append}>{icon('plus')} Chèn mẫu</button>
    <a className="button" download="mau-nhap-cau-hoi.txt" href={'data:text/plain;charset=utf-8,'+encodeURIComponent('\uFEFF'+sampleText.replaceAll('\n','\r\n'))}>{icon('download')} Tải 6 mẫu TXT</a>
   </div>
   <pre>{sample}</pre>
   {index===4&&<small>“Không lặp: Có” yêu cầu mỗi phương án chỉ dùng một lần. Bỏ dòng này nếu cho phép lặp.</small>}
   {index>=2&&<small>Ghi đáp án theo thứ tự từng dòng, cách nhau bằng dấu phẩy. Nếu chỉ có một dòng, có thể bỏ phần đánh số.</small>}
  </section>
  <label>Danh sách câu hỏi
   <textarea ref={editor} name="questions" rows={9} required placeholder="Dán nội dung hoặc bấm Chèn mẫu. Cách các câu bằng một dòng trống." onInput={()=>setReport('')}/>
  </label>
  <small>Có thể trộn các kiểu câu. Mỗi câu cách nhau một dòng trống. “Nguồn” là tùy chọn. Câu mới được mở và xếp bài theo thứ tự nhập.</small>
  <div className="bulk-tools"><button type="button" className="button" onClick={check}>{icon('check')} Kiểm tra định dạng</button>
   <small role="status" className={report.startsWith('Đúng định dạng')?'ok':'wrong'}>{report}</small>
  </div>
 </>;
}
