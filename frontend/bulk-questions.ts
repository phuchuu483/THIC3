export const samples = [
  [
    "Trắc nghiệm một đáp án",
    "Thiết bị nào dùng để nhập văn bản?\nA. Bàn phím\nB. Màn hình\nC. Loa\nĐáp án: A\nGiải thích: Bàn phím dùng để nhập chữ và số.\nNguồn: Tin học cơ bản"
  ],
  [
    "Trắc nghiệm nhiều đáp án",
    "Chọn các thiết bị đầu vào.\nA. Chuột\nB. Máy in\nC. Bàn phím\nD. Loa\nĐáp án: A, C\nGiải thích: Chuột và bàn phím gửi dữ liệu vào máy tính."
  ],
  [
    "Đúng / Sai",
    "Xác định các nhận định đúng hoặc sai về tệp.\nLoại: Đúng/Sai\n1. Một thư mục có thể chứa nhiều tệp.\n2. Đổi tên tệp sẽ xóa nội dung của tệp.\nĐáp án: Đúng, Sai\nGiải thích: Đổi tên không làm mất nội dung tệp."
  ],
  [
    "Có / Không",
    "Em có nên làm những việc sau khi sử dụng máy tính?\nLoại: Có/Không\n1. Lưu bài trước khi tắt máy.\n2. Chia sẻ mật khẩu với bạn bè.\nĐáp án: Có, Không\nGiải thích: Nên lưu bài và giữ bí mật mật khẩu."
  ],
  [
    "Dropdown",
    "Ghép từng thiết bị với chức năng phù hợp.\nLoại: Dropdown\nA. Nhập văn bản\nB. Hiển thị hình ảnh\nC. Phát âm thanh\n1. Màn hình\n2. Loa\n3. Bàn phím\nKhông lặp: Có\nĐáp án: B, C, A\nGiải thích: Màn hình hiển thị hình ảnh, loa phát âm thanh và bàn phím nhập văn bản."
  ],
  [
    "Bảng lựa chọn tùy chỉnh",
    "Chọn nhóm phù hợp cho từng thiết bị.\nLoại: Bảng\nA. Nhập dữ liệu\nB. Hiển thị\nC. Lưu trữ\nD. Phát âm thanh\nE. In ấn\n1. Bàn phím\n2. Loa\n3. Màn hình\n4. Ổ cứng\n5. Máy in\nĐáp án: A, D, B, C, E\nGiải thích: Bàn phím nhập dữ liệu, loa phát âm thanh, màn hình hiển thị, ổ cứng lưu trữ và máy in dùng để in ấn."
  ]
];
export const sampleText=samples.map(([,text])=>text).join('\n\n');

export function parseBulkQuestions(text:string){
  if(!text.trim())throw Error('Nhập ít nhất một câu hỏi.');
  return text.replace(/\r\n?/g,'\n').trim().split(/\n(?:[ \t]*\n)+/).map((block,index)=>{
    function invalid(message:string):never{throw Error('Câu '+(index+1)+': '+message);}
    const [body,...lines]=block.split('\n').map(line=>line.trim());
    const read=(pattern:RegExp)=>{
      const match=pattern.exec(lines[0]??'');
      if(!match)return '';
      lines.shift();
      return match[1].trim();
    };
    const type=read(/^Loại\s*:\s*(.+)$/iu).toLowerCase().replace(/\s/g,'');
    const truth=type==='đúng/sai',yes=type==='có/không',select=type==='dropdown';
    const choice=!type||type==='trắcnghiệm';
    if(!choice&&!truth&&!yes&&!select&&type!=='bảng'&&type!=='bảnglựachọntùychỉnh')invalid('Kiểu câu hỏi không hợp lệ. Hãy đối chiếu với mẫu.');
    const labels:string[]=truth?['Đúng','Sai']:yes?['Có','Không']:[];
    if(!truth&&!yes){
      while(lines.length){
        const option=/^([A-Z])[.)]\s*(.+)$/i.exec(lines[0]);
        if(!option)break;
        if(option[1].toUpperCase()!==String.fromCharCode(65+labels.length))invalid('Ghi các lựa chọn lần lượt A, B, C…');
        labels.push(option[2].trim());
        lines.shift();
      }
      if(labels.length<2||labels.length>26)invalid('Nhập từ 2 đến 26 lựa chọn.');
      if(new Set(labels).size!==labels.length)invalid('Nội dung các lựa chọn bị trùng.');
    }
    const rows:string[]=[];
    if(!choice){
      while(lines.length){
        const row=/^(\d+)[.)]\s*(.+)$/.exec(lines[0]);
        if(!row)break;
        if(Number(row[1])!==rows.length+1)invalid('Đánh số các dòng lần lượt 1, 2, 3…');
        rows.push(row[2].trim());
        lines.shift();
      }
      if(!rows.length)rows.push('Câu trả lời');
      if(rows.length>26)invalid('Tối đa 26 dòng cho mỗi câu.');
    }
    const repeat=select?read(/^Không lặp\s*:\s*(.+)$/iu).toLowerCase():'';
    if(repeat&&!['có','không'].includes(repeat))invalid('Dòng “Không lặp” chỉ nhận Có hoặc Không.');
    const distinct=repeat==='có';
    const key=read(/^Đáp án\s*:\s*(.+)$/iu);
    if(!key)invalid('Thiếu dòng “Đáp án” hoặc có dòng sai định dạng phía trước.');
    const solution=key.split(/[,;]/).map((token,i)=>{
      const value=token.trim().toUpperCase();
      const answer=truth||yes?labels.findIndex(l=>l.toUpperCase()===value):/^[A-Z]$/.test(value)?value.charCodeAt(0)-65:-1;
      if(answer<0||answer>=labels.length)invalid('Đáp án thứ '+(i+1)+' không hợp lệ. '+(truth||yes?'Dùng '+labels.join(' hoặc ')+'.':'Dùng chữ cái của lựa chọn.'));
      return answer;
    });
    if(!choice&&rows.length!==solution.length)invalid('Có '+rows.length+' dòng nhưng nhận được '+solution.length+' đáp án. Hãy ghi một đáp án cho mỗi dòng theo thứ tự.');
    if((choice||distinct)&&new Set(solution).size!==solution.length)invalid('Đáp án bị trùng. '+(select?'Đổi “Không lặp” thành “Không” nếu cho phép dùng lại phương án.':'Mỗi chữ cái chỉ ghi một lần.'));
    const explanation=read(/^Giải thích\s*:\s*(.+)$/iu);
    if(!explanation)invalid('Thiếu dòng “Giải thích”.');
    const source=read(/^Nguồn\s*:\s*(.+)$/iu);
    if(lines.length)invalid('Kiểm tra dòng “Nguồn” hoặc thêm dòng trống giữa hai câu.');
    if(choice&&solution.length===1)return {body,options:labels,answer:solution[0],explanation,source};
    return {body,answerSpec:{kind:choice?'choice':select?'select':'matrix',labels,rows,solution,distinct,custom:!select&&!truth&&!yes&&!choice},explanation,source};
  });
}
