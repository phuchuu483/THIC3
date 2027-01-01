import{r as y,j as h,i as j}from"./common-CYwfuIXd.js";import{a as $,b as q,c as I,f as H,q as F,d as P}from"./question-bank-lzvr4428.js";import{s as U}from"./exam-source-DgiohhWW.js";import"./learning-HN0wLQR9.js";const w=[["Trắc nghiệm một đáp án",`Thiết bị nào dùng để nhập văn bản?
A. Bàn phím
B. Màn hình
C. Loa
Đáp án: A
Giải thích: Bàn phím dùng để nhập chữ và số.
Nguồn: Tin học cơ bản`],["Trắc nghiệm nhiều đáp án",`Chọn các thiết bị đầu vào.
A. Chuột
B. Máy in
C. Bàn phím
D. Loa
Đáp án: A, C
Giải thích: Chuột và bàn phím gửi dữ liệu vào máy tính.`],["Đúng / Sai",`Xác định các nhận định đúng hoặc sai về tệp.
Loại: Đúng/Sai
1. Một thư mục có thể chứa nhiều tệp.
2. Đổi tên tệp sẽ xóa nội dung của tệp.
Đáp án: Đúng, Sai
Giải thích: Đổi tên không làm mất nội dung tệp.`],["Có / Không",`Em có nên làm những việc sau khi sử dụng máy tính?
Loại: Có/Không
1. Lưu bài trước khi tắt máy.
2. Chia sẻ mật khẩu với bạn bè.
Đáp án: Có, Không
Giải thích: Nên lưu bài và giữ bí mật mật khẩu.`],["Dropdown",`Ghép từng thiết bị với chức năng phù hợp.
Loại: Dropdown
A. Nhập văn bản
B. Hiển thị hình ảnh
C. Phát âm thanh
1. Màn hình
2. Loa
3. Bàn phím
Không lặp: Có
Đáp án: B, C, A
Giải thích: Màn hình hiển thị hình ảnh, loa phát âm thanh và bàn phím nhập văn bản.`],["Bảng lựa chọn tùy chỉnh",`Chọn nhóm phù hợp cho từng thiết bị.
Loại: Bảng
A. Nhập dữ liệu
B. Hiển thị
C. Lưu trữ
D. Phát âm thanh
E. In ấn
1. Bàn phím
2. Loa
3. Màn hình
4. Ổ cứng
5. Máy in
Đáp án: A, D, B, C, E
Giải thích: Bàn phím nhập dữ liệu, loa phát âm thanh, màn hình hiển thị, ổ cứng lưu trữ và máy in dùng để in ấn.`]],L=w.map(([,o])=>o).join(`

`);function T(o){if(!o.trim())throw Error("Nhập ít nhất một câu hỏi.");return o.replace(/\r\n?/g,`
`).trim().split(/\n(?:[ \t]*\n)+/).map((f,d)=>{function t(i){throw Error("Câu "+(d+1)+": "+i)}const[g,...c]=f.split(`
`).map(i=>i.trim()),r=i=>{const b=i.exec(c[0]??"");return b?(c.shift(),b[1].trim()):""},l=r(/^Loại\s*:\s*(.+)$/iu).toLowerCase().replace(/\s/g,""),n=l==="đúng/sai",e=l==="có/không",m=l==="dropdown",u=!l||l==="trắcnghiệm";!u&&!n&&!e&&!m&&l!=="bảng"&&l!=="bảnglựachọntùychỉnh"&&t("Kiểu câu hỏi không hợp lệ. Hãy đối chiếu với mẫu.");const s=n?["Đúng","Sai"]:e?["Có","Không"]:[];if(!n&&!e){for(;c.length;){const i=/^([A-Z])[.)]\s*(.+)$/i.exec(c[0]);if(!i)break;i[1].toUpperCase()!==String.fromCharCode(65+s.length)&&t("Ghi các lựa chọn lần lượt A, B, C…"),s.push(i[2].trim()),c.shift()}(s.length<2||s.length>26)&&t("Nhập từ 2 đến 26 lựa chọn."),new Set(s).size!==s.length&&t("Nội dung các lựa chọn bị trùng.")}const a=[];if(!u){for(;c.length;){const i=/^(\d+)[.)]\s*(.+)$/.exec(c[0]);if(!i)break;Number(i[1])!==a.length+1&&t("Đánh số các dòng lần lượt 1, 2, 3…"),a.push(i[2].trim()),c.shift()}a.length||a.push("Câu trả lời"),a.length>26&&t("Tối đa 26 dòng cho mỗi câu.")}const C=m?r(/^Không lặp\s*:\s*(.+)$/iu).toLowerCase():"";C&&!["có","không"].includes(C)&&t("Dòng “Không lặp” chỉ nhận Có hoặc Không.");const N=C==="có",B=r(/^Đáp án\s*:\s*(.+)$/iu);B||t("Thiếu dòng “Đáp án” hoặc có dòng sai định dạng phía trước.");const p=B.split(/[,;]/).map((i,b)=>{const v=i.trim().toUpperCase(),k=n||e?s.findIndex(A=>A.toUpperCase()===v):/^[A-Z]$/.test(v)?v.charCodeAt(0)-65:-1;return(k<0||k>=s.length)&&t("Đáp án thứ "+(b+1)+" không hợp lệ. "+(n||e?"Dùng "+s.join(" hoặc ")+".":"Dùng chữ cái của lựa chọn.")),k});!u&&a.length!==p.length&&t("Có "+a.length+" dòng nhưng nhận được "+p.length+" đáp án. Hãy ghi một đáp án cho mỗi dòng theo thứ tự."),(u||N)&&new Set(p).size!==p.length&&t("Đáp án bị trùng. "+(m?"Đổi “Không lặp” thành “Không” nếu cho phép dùng lại phương án.":"Mỗi chữ cái chỉ ghi một lần."));const x=r(/^Giải thích\s*:\s*(.+)$/iu);x||t("Thiếu dòng “Giải thích”.");const K=r(/^Nguồn\s*:\s*(.+)$/iu);return c.length&&t("Kiểm tra dòng “Nguồn” hoặc thêm dòng trống giữa hai câu."),u&&p.length===1?{body:g,options:s,answer:p[0],explanation:x,source:K}:{body:g,answerSpec:{kind:u?"choice":m?"select":"matrix",labels:s,rows:a,solution:p,distinct:N,custom:!m&&!n&&!e&&!u},explanation:x,source:K}})}function G(){const[o,f]=y.useState(0),[d,t]=y.useState(""),g=y.useRef(null),c=w[o][1];function r(){const n=g.current,e=n.value.trimEnd();n.value=(e?e+`

`:"")+c,n.focus(),n.scrollTop=n.scrollHeight,t("")}function l(){try{const n=T(g.current.value);t("Đúng định dạng · "+n.length+" câu. Chưa lưu vào môn học.")}catch(n){t(n.message)}}return h.jsxs(h.Fragment,{children:[h.jsxs("section",{className:"bulk-samples","aria-label":"Mẫu nhập liệu",children:[h.jsxs("div",{className:"bulk-tools",children:[h.jsxs("label",{children:["Mẫu nhập liệu",h.jsx("select",{value:o,onChange:n=>f(Number(n.target.value)),children:w.map(([n],e)=>h.jsx("option",{value:e,children:n},n))})]}),h.jsxs("button",{type:"button",className:"button",onClick:r,children:[j("plus")," Chèn mẫu"]}),h.jsxs("a",{className:"button",download:"mau-nhap-cau-hoi.txt",href:"data:text/plain;charset=utf-8,"+encodeURIComponent("\uFEFF"+L.replaceAll(`
`,`\r
`)),children:[j("download")," Tải 6 mẫu TXT"]})]}),h.jsx("pre",{children:c}),o===4&&h.jsx("small",{children:"“Không lặp: Có” yêu cầu mỗi phương án chỉ dùng một lần. Bỏ dòng này nếu cho phép lặp."}),o>=2&&h.jsx("small",{children:"Ghi đáp án theo thứ tự từng dòng, cách nhau bằng dấu phẩy. Nếu chỉ có một dòng, có thể bỏ phần đánh số."})]}),h.jsxs("label",{children:["Danh sách câu hỏi",h.jsx("textarea",{ref:g,name:"questions",rows:9,required:!0,placeholder:"Dán nội dung hoặc bấm Chèn mẫu. Cách các câu bằng một dòng trống.",onInput:()=>t("")})]}),h.jsx("small",{children:"Có thể trộn các kiểu câu. Mỗi câu cách nhau một dòng trống. “Nguồn” là tùy chọn. Câu mới được mở và xếp bài theo thứ tự nhập."}),h.jsxs("div",{className:"bulk-tools",children:[h.jsxs("button",{type:"button",className:"button",onClick:l,children:[j("check")," Kiểm tra định dạng"]}),h.jsx("small",{role:"status",className:d.startsWith("Đúng định dạng")?"ok":"wrong",children:d})]})]})}export{G as BulkInput,$ as MajorEditor,q as QuestionEditor,I as QuestionPreview,H as filterBank,T as parseBulkQuestions,F as questionPayload,P as questionTypes,U as skillNames};
