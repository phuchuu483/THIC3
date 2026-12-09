// Dữ liệu tự sinh cho ngành THQT (Tin học quốc tế): môn "IC3 Spark", câu hỏi trắc nghiệm ngẫu nhiên và giao diện Học vui.
// Mỗi bài là một chủ đề như bộ IC3 Spark Level 1 của Học vui (20 câu/bài), tên và icon bài lưu ở bảng hv_lesson_topics:
//   Bài 1 Sử dụng máy tính cơ bản · Bài 2 Soạn thảo văn bản · Bài 3 Xử lý bảng tính
//   Bài 4 Trình chiếu hiệu quả · Bài 5 Internet và an toàn số · Bài 6 Quản lý tệp và thư mục
// Chạy trên SQLite local (mặc định data/study.sqlite, hoặc biến STUDY_DB). Chạy lại nhiều lần được:
// câu tự sinh (nguồn SOURCE) được viết lại đúng chủ đề từng bài; nếu môn đã có câu hỏi thật (nguồn khác) thì giữ nguyên câu hỏi.
// Không ghi đè giao diện Admin đã lưu.
//   node data/04-seed-thqt.mjs [--seed 2026]
// Dữ liệu này là dữ liệu mẫu để thử giao diện, sẽ thay bằng ngân hàng câu hỏi thật sau.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const arg = (name, fallback) => { const i = process.argv.indexOf('--' + name); return i > 0 ? Number(process.argv[i + 1]) : fallback; };
const SEED = arg('seed', 2026);
const MAJOR = 'THQT';
const COURSE = 'IC3 Spark';
const SIZE = 20;
const SOURCE = 'Dữ liệu tự sinh – THQT IC3 Spark';
const root = new URL('../', import.meta.url);
const file = process.env.STUDY_DB || fileURLToPath(new URL('data/study.sqlite', root));

// ---------------- Sinh câu hỏi ----------------
let state = SEED >>> 0;
const rand = () => { state = (state + 0x6D2B79F5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
const pick = list => list[Math.floor(rand() * list.length)];
const shuffle = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const lower = s => s[0].toLowerCase() + s.slice(1);
const others = (list, not, n = 3) => shuffle(list.filter(x => x !== not)).slice(0, n);
/** Câu trắc nghiệm 4 lựa chọn, đáp án đúng ở vị trí ngẫu nhiên. */
function mcq(body, correct, wrong, explanation) {
 const options = shuffle([correct, ...wrong]);
 return { body, options, answer: options.indexOf(correct), explanation };
}
const fact = ([b, c, w, e]) => mcq(b, c, w, e);
/** Câu hỏi hai chiều cho một bảng [phím, tác dụng]. */
function keys(table, where = '') {
 const out = [];
 for (const [k, act] of table) {
  out.push(mcq(`${where}Tổ hợp phím ${k} dùng để làm gì?`, act, others(table.map(s => s[1]), act), `${k}: ${lower(act)}.`));
  out.push(mcq(`${where}Phím hoặc tổ hợp phím nào dùng để: ${lower(act)}?`, k, others(table.map(s => s[0]), k), `${act} bằng ${k}.`));
 }
 return out;
}

// Bài 1: Sử dụng máy tính cơ bản
const DEVICES = {
 'thiết bị đầu vào': ['Bàn phím', 'Chuột', 'Máy quét (scanner)', 'Micro', 'Webcam'],
 'thiết bị đầu ra': ['Màn hình', 'Máy in', 'Loa', 'Máy chiếu', 'Tai nghe'],
 'thiết bị lưu trữ': ['Ổ cứng SSD', 'USB flash', 'Thẻ nhớ SD', 'Ổ cứng HDD'],
};
const BASICS = [
 ['Hệ điều hành là gì?', 'Phần mềm quản lý phần cứng và chạy các ứng dụng', ['Một loại virus máy tính', 'Thiết bị lưu trữ dữ liệu', 'Một trang web tìm kiếm'], 'Windows, macOS, Linux, Android là hệ điều hành.'],
 ['Bộ nhớ nào bị mất dữ liệu khi tắt máy?', 'RAM', ['Ổ cứng SSD', 'USB flash', 'Thẻ nhớ SD'], 'RAM là bộ nhớ tạm, mất dữ liệu khi mất điện.'],
 ['CPU có vai trò gì trong máy tính?', 'Xử lý và thực thi lệnh', ['Hiển thị hình ảnh', 'Lưu trữ lâu dài', 'Kết nối Internet không dây'], 'CPU là bộ xử lý trung tâm.'],
 ['Phím nào dùng để xóa ký tự bên trái con trỏ?', 'Backspace', ['Delete', 'Shift', 'Caps Lock'], 'Backspace xóa bên trái, Delete xóa bên phải con trỏ.'],
 ['Cách tắt máy tính Windows đúng cách là gì?', 'Chọn Start → Power → Shut down', ['Rút dây nguồn ngay', 'Nhấn giữ nút nguồn mỗi lần tắt', 'Tắt màn hình là đủ'], 'Shut down giúp lưu và đóng ứng dụng an toàn trước khi tắt.'],
 ['Phím Caps Lock dùng để làm gì?', 'Bật/tắt chế độ gõ chữ in hoa', ['Xóa toàn bộ văn bản', 'Chụp màn hình', 'Mở menu Start'], 'Khi Caps Lock bật, chữ cái được gõ in hoa.'],
];
const WIN_KEYS = [
 ['Alt + Tab', 'Chuyển giữa các cửa sổ đang mở'], ['Windows + D', 'Hiện màn hình Desktop'], ['Windows + L', 'Khóa máy tính'],
 ['Windows + E', 'Mở File Explorer'], ['Ctrl + Shift + Esc', 'Mở Task Manager'], ['Windows + Shift + S', 'Chụp một vùng màn hình'],
];
function basics() {
 const kinds = Object.keys(DEVICES);
 const devices = Array.from({ length: 10 }, (_, i) => {
  const kind = kinds[i % kinds.length];
  const right = pick(DEVICES[kind]);
  const wrong = shuffle(kinds.filter(x => x !== kind).flatMap(x => DEVICES[x])).slice(0, 3);
  return mcq(`Thiết bị nào sau đây là ${kind}?`, right, wrong, `${right} là ${kind}.`);
 });
 return [...BASICS.map(fact), ...shuffle(keys(WIN_KEYS)).slice(0, 6), ...devices];
}

// Bài 2: Soạn thảo văn bản
const WORD_KEYS = [
 ['Ctrl + B', 'In đậm chữ đang chọn'], ['Ctrl + I', 'In nghiêng chữ đang chọn'], ['Ctrl + U', 'Gạch chân chữ đang chọn'],
 ['Ctrl + C', 'Sao chép nội dung đang chọn'], ['Ctrl + V', 'Dán nội dung đã sao chép'], ['Ctrl + X', 'Cắt nội dung đang chọn'],
 ['Ctrl + Z', 'Hoàn tác thao tác vừa làm'], ['Ctrl + Y', 'Làm lại thao tác vừa hoàn tác'], ['Ctrl + A', 'Chọn toàn bộ văn bản'],
 ['Ctrl + F', 'Tìm kiếm trong văn bản'], ['Ctrl + E', 'Căn giữa đoạn văn'], ['Ctrl + J', 'Căn đều hai bên đoạn văn'],
 ['Ctrl + L', 'Căn trái đoạn văn'], ['Ctrl + R', 'Căn phải đoạn văn'], ['Ctrl + Enter', 'Ngắt sang trang mới'],
];
const WORD = [
 ['Trong Word, chức năng nào kiểm tra lỗi chính tả?', 'Spelling & Grammar', ['Mail Merge', 'Page Break', 'Watermark'], 'Spelling & Grammar (F7) gạch chân và gợi ý sửa lỗi.'],
 ['Trong Word, muốn chèn bảng vào văn bản ta dùng thẻ nào?', 'Insert → Table', ['Home → Font', 'View → Zoom', 'Review → Comment'], 'Thẻ Insert chứa lệnh Table để chèn bảng.'],
 ['Trong Word, Header là phần nào của trang?', 'Phần đầu trang, lặp lại ở mọi trang', ['Phần cuối trang', 'Tiêu đề của tệp', 'Mục lục tự động'], 'Header là đầu trang, Footer là chân trang.'],
 ['Định dạng tệp mặc định khi lưu văn bản Word là gì?', '.docx', ['.xlsx', '.pptx', '.txt'], 'Word lưu mặc định với phần mở rộng .docx.'],
];
const word = () => [...WORD.map(fact), ...shuffle(keys(WORD_KEYS, 'Trong Word, ')).slice(0, 16)];

// Bài 3: Xử lý bảng tính
const SHEET = [
 ['Trong Excel, giao giữa cột C và hàng 5 được gọi là gì?', 'Ô C5', ['Ô 5C', 'Bảng C5', 'Trang tính 5'], 'Địa chỉ ô ghi tên cột trước, số hàng sau.'],
 ['Trong Excel, ký tự bắt đầu một công thức là gì?', 'Dấu =', ['Dấu #', 'Dấu @', 'Dấu &'], 'Mọi công thức Excel bắt đầu bằng dấu bằng.'],
 ['Trong Excel, địa chỉ $A$1 là loại địa chỉ gì?', 'Địa chỉ tuyệt đối', ['Địa chỉ tương đối', 'Địa chỉ hỗn hợp', 'Địa chỉ trang web'], 'Dấu $ giữ cố định cột và hàng khi sao chép công thức.'],
 ['Trong Excel, chức năng nào sắp xếp dữ liệu tăng dần?', 'Sort A → Z', ['Filter', 'Merge & Center', 'Wrap Text'], 'Sort A → Z sắp xếp từ nhỏ đến lớn.'],
];
function sheet() {
 const FN = { SUM: v => v.reduce((a, b) => a + b, 0), AVERAGE: v => v.reduce((a, b) => a + b, 0) / v.length, MAX: v => Math.max(...v), MIN: v => Math.min(...v), COUNT: v => v.length };
 const formulas = Array.from({ length: 16 }, (_, i) => {
  const name = Object.keys(FN)[i % 5];
  const n = int(3, 4);
  const v = Array.from({ length: n }, () => int(1, 20));
  if (name === 'AVERAGE') v[n - 1] += (n - (v.reduce((a, b) => a + b, 0) % n)) % n; // trung bình là số nguyên
  const result = FN[name](v);
  const cells = v.map((x, j) => `A${j + 1}=${x}`).join(', ');
  const near = new Set();
  while (near.size < 3) { const d = result + pick([-3, -2, -1, 1, 2, 3, 5, 10]); if (d !== result && d >= 0) near.add(String(d)); }
  return mcq(`Trong Excel, ${cells}. Công thức =${name}(A1:A${n}) cho kết quả bao nhiêu?`, String(result), [...near], `${name} của ${v.join(', ')} là ${result}.`);
 });
 return [...SHEET.map(fact), ...formulas];
}

// Bài 4: Trình chiếu hiệu quả
const SLIDE_KEYS = [
 ['F5', 'Trình chiếu từ slide đầu tiên'], ['Shift + F5', 'Trình chiếu từ slide đang chọn'], ['Esc', 'Thoát chế độ trình chiếu'],
 ['Ctrl + M', 'Thêm slide mới'], ['Ctrl + D', 'Nhân bản slide hoặc đối tượng đang chọn'], ['B', 'Làm đen màn hình khi đang trình chiếu'],
 ['W', 'Làm trắng màn hình khi đang trình chiếu'],
];
const SLIDES = [
 ['Trong PowerPoint, chế độ nào dùng để trình chiếu toàn màn hình?', 'Slide Show', ['Outline View', 'Print Preview', 'Page Layout'], 'Slide Show (F5) trình chiếu toàn màn hình.'],
 ['Trong PowerPoint, hiệu ứng chuyển cảnh giữa các slide nằm ở thẻ nào?', 'Transitions', ['Animations', 'Review', 'Insert'], 'Transitions là hiệu ứng khi chuyển từ slide này sang slide khác.'],
 ['Trong PowerPoint, hiệu ứng cho chữ hoặc hình trong một slide nằm ở thẻ nào?', 'Animations', ['Transitions', 'Design', 'View'], 'Animations tạo hiệu ứng cho từng đối tượng trên slide.'],
 ['Chế độ xem nào giúp sắp xếp lại thứ tự nhiều slide nhanh nhất?', 'Slide Sorter', ['Reading View', 'Notes Page', 'Slide Show'], 'Slide Sorter hiện các slide thu nhỏ để kéo thả.'],
 ['Phần Notes bên dưới slide dùng để làm gì?', 'Ghi chú cho người thuyết trình', ['Hiện chữ cho khán giả xem', 'Lưu mật khẩu tệp', 'Chèn nhạc nền'], 'Ghi chú chỉ người thuyết trình nhìn thấy ở Presenter View.'],
 ['Định dạng tệp mặc định của PowerPoint là gì?', '.pptx', ['.docx', '.xlsx', '.pdf'], 'PowerPoint lưu mặc định với phần mở rộng .pptx.'],
 ['Muốn đổi bố cục và màu chung cho mọi slide cùng lúc, nên dùng gì?', 'Slide Master', ['Format Painter', 'Spell Check', 'Hyperlink'], 'Slide Master là khuôn mẫu chung của cả bài trình chiếu.'],
 ['Một slide trình chiếu dễ đọc nên như thế nào?', 'Ít chữ, ý chính ngắn gọn, chữ đủ lớn', ['Viết kín cả slide', 'Dùng thật nhiều màu chữ', 'Cỡ chữ càng nhỏ càng tốt'], 'Slide gọn giúp khán giả theo dõi người nói.'],
];
const slides = () => [...SLIDES.map(fact), ...shuffle(keys(SLIDE_KEYS, 'Trong PowerPoint, ')).slice(0, 12)];

// Bài 5: Internet và an toàn số
const SAFETY = [
 ['Email báo "trúng thưởng, hãy nhập mật khẩu ngân hàng" là dấu hiệu của hình thức lừa đảo nào?', 'Phishing (lừa đảo giả mạo)', ['Sao lưu dữ liệu', 'Cập nhật phần mềm', 'Nén tệp tin'], 'Phishing giả danh tổ chức uy tín để lấy thông tin đăng nhập.'],
 ['Biểu tượng ổ khóa và tiền tố "https://" trên trình duyệt cho biết điều gì?', 'Kết nối tới website được mã hóa', ['Website chắc chắn không có quảng cáo', 'Máy tính không có virus', 'Mạng Internet nhanh hơn'], 'HTTPS mã hóa dữ liệu giữa trình duyệt và máy chủ.'],
 ['Xác thực hai bước (2FA) giúp gì cho tài khoản?', 'Thêm một lớp bảo vệ ngoài mật khẩu', ['Đăng nhập không cần mật khẩu', 'Tăng dung lượng lưu trữ', 'Tăng tốc độ mạng'], '2FA yêu cầu thêm mã xác nhận, kẻ gian có mật khẩu vẫn khó đăng nhập.'],
 ['Phần mềm nào dùng để duyệt web?', 'Google Chrome', ['Microsoft Excel', 'Paint', 'Calculator'], 'Chrome, Edge, Firefox là trình duyệt web.'],
 ['Khi nhận tệp đính kèm lạ từ người không quen, nên làm gì?', 'Không mở và xóa hoặc báo cho người phụ trách', ['Mở ngay để xem', 'Chuyển tiếp cho bạn bè', 'Tắt phần mềm diệt virus rồi mở'], 'Tệp lạ có thể chứa mã độc.'],
 ['Dịch vụ nào dùng để gửi và nhận thư điện tử?', 'Gmail', ['Paint', 'Windows Media Player', 'Notepad'], 'Gmail, Outlook là dịch vụ email.'],
 ['Phần mềm diệt virus dùng để làm gì?', 'Phát hiện và ngăn chặn mã độc', ['Tăng độ sáng màn hình', 'Soạn thảo văn bản', 'Tạo mật khẩu Wi-Fi'], 'Phần mềm diệt virus quét và chặn chương trình độc hại.'],
 ['Khi dùng Wi-Fi công cộng, nên tránh việc gì?', 'Đăng nhập tài khoản ngân hàng', ['Đọc báo tin tức', 'Xem bản đồ', 'Tra từ điển'], 'Wi-Fi công cộng dễ bị nghe lén, không nên nhập thông tin quan trọng.'],
 ['Thông tin nào không nên đăng công khai trên mạng xã hội?', 'Số căn cước và địa chỉ nhà', ['Món ăn yêu thích', 'Bộ phim đã xem', 'Màu sắc yêu thích'], 'Thông tin cá nhân có thể bị kẻ xấu lợi dụng.'],
 ['Bị bắt nạt hoặc đe dọa trên mạng, nên làm gì đầu tiên?', 'Lưu bằng chứng và báo người lớn tin cậy', ['Đe dọa lại người đó', 'Xóa hết tin nhắn và im lặng', 'Chia sẻ mật khẩu cho người lạ giúp'], 'Lưu bằng chứng và nhờ người lớn giúp là cách an toàn nhất.'],
 ['Cập nhật phần mềm thường xuyên giúp ích gì?', 'Vá lỗ hổng bảo mật', ['Xóa hết dữ liệu cũ', 'Giảm dung lượng ổ cứng', 'Tắt tường lửa'], 'Bản cập nhật sửa lỗi và lỗ hổng mà kẻ gian có thể khai thác.'],
 ['URL là gì?', 'Địa chỉ của một trang web', ['Tên một loại virus', 'Một phần mềm diệt virus', 'Một thiết bị mạng'], 'Ví dụ https://www.example.com là một URL.'],
 ['Trước khi chia sẻ một tin tức trên mạng, nên làm gì?', 'Kiểm tra nguồn tin đáng tin cậy', ['Chia sẻ ngay cho nhanh', 'Chỉ đọc tiêu đề', 'Thêm thông tin cho hấp dẫn'], 'Kiểm tra nguồn giúp tránh lan truyền tin giả.'],
 ['Website có tên miền kết thúc bằng .edu.vn thường thuộc về đâu?', 'Cơ sở giáo dục tại Việt Nam', ['Cơ quan quân đội', 'Công ty thương mại nước ngoài', 'Mạng xã hội'], '.edu là tên miền dành cho giáo dục, .vn là Việt Nam.'],
 ['Công cụ nào dùng để tìm kiếm thông tin trên Internet?', 'Google Search', ['Microsoft Paint', 'Windows Defender', 'Notepad'], 'Google, Bing là công cụ tìm kiếm.'],
 ['Khi rời máy tính dùng chung, nên làm gì với tài khoản đã đăng nhập?', 'Đăng xuất tài khoản', ['Để nguyên cho lần sau', 'Lưu mật khẩu vào trình duyệt', 'Ghi mật khẩu ra giấy dán máy'], 'Đăng xuất để người sau không dùng được tài khoản của bạn.'],
];
function safety() {
 const word = () => pick(['Mai', 'Lan', 'Minh', 'Hoa', 'Nam', 'Sao', 'Mua', 'Bien']);
 const passwords = Array.from({ length: 4 }, () => {
  const strong = `${word()}${pick(['@', '#', '!', '$'])}${int(10, 99)}${lower(word())}${pick(['&', '*', '?'])}${word().toUpperCase()}`;
  const weak = shuffle(['123456', 'matkhau', `ngaysinh${int(2008, 2016)}`, 'abcdef', `${lower(word())}${int(1, 9)}`, 'qwerty']).slice(0, 3);
  return mcq('Mật khẩu nào sau đây an toàn nhất?', strong, weak, 'Mật khẩu mạnh dài, trộn chữ hoa, chữ thường, số và ký tự đặc biệt.');
 });
 return [...SAFETY.map(fact), ...passwords];
}

// Bài 6: Quản lý tệp và thư mục
const FILES = [
 ['.docx', 'Microsoft Word'], ['.xlsx', 'Microsoft Excel'], ['.pptx', 'Microsoft PowerPoint'], ['.pdf', 'Trình đọc PDF'],
 ['.mp3', 'Trình phát nhạc'], ['.mp4', 'Trình phát video'], ['.jpg', 'Trình xem ảnh'], ['.zip', 'Phần mềm nén/giải nén'],
 ['.txt', 'Notepad'], ['.html', 'Trình duyệt web'],
];
const FOLDERS = [
 ['Lưu trữ đám mây (cloud) là gì?', 'Lưu dữ liệu trên máy chủ qua Internet', ['Lưu dữ liệu trong RAM', 'Lưu dữ liệu trên đĩa CD', 'Xóa dữ liệu khỏi máy'], 'Google Drive, OneDrive là dịch vụ lưu trữ đám mây.'],
 ['Tệp bị xóa trong Windows thường được chuyển vào đâu?', 'Thùng rác (Recycle Bin)', ['Thư mục Downloads', 'Ổ USB', 'Màn hình khóa'], 'Có thể khôi phục tệp từ Recycle Bin nếu chưa dọn thùng rác.'],
 ['Phím nào dùng để đổi tên tệp đang chọn trong File Explorer?', 'F2', ['F5', 'F1', 'Esc'], 'Chọn tệp rồi nhấn F2 để đổi tên.'],
 ['Tổ hợp phím nào tạo thư mục mới trong File Explorer?', 'Ctrl + Shift + N', ['Ctrl + N', 'Ctrl + D', 'Alt + F4'], 'Ctrl + Shift + N tạo thư mục mới ở vị trí đang mở.'],
 ['Muốn gộp nhiều tệp thành một tệp nhỏ gọn để gửi email, nên làm gì?', 'Nén thành tệp .zip', ['Đổi tên tất cả tệp', 'Chuyển tệp vào Recycle Bin', 'Mở tệp bằng Paint'], 'Tệp nén .zip gom nhiều tệp và giảm dung lượng.'],
];
function folders() {
 const people = ['An', 'Binh', 'Chi', 'Dung', 'Ha'];
 const names = ['baitap', 'baocao', 'kehoach', 'diemthi'];
 const paths = Array.from({ length: 2 }, () => {
  const [who, name, ext] = [pick(people), pick(names), pick(['.docx', '.xlsx', '.pptx'])];
  return mcq(`Với đường dẫn C:\\Users\\${who}\\Documents\\${name}${ext}, tên tệp là gì?`, `${name}${ext}`, [who, 'Documents', 'Users'], `Phần cuối cùng của đường dẫn là tên tệp: ${name}${ext}.`);
 });
 const sizes = Array.from({ length: 3 }, () => {
  const gb = int(2, 64);
  return mcq(`Một thư mục có dung lượng ${gb} GB tương đương khoảng bao nhiêu MB?`, `${gb * 1024} MB`, [`${gb * 100} MB`, `${gb * 1000 * 1000} MB`, `${gb * 10} MB`], `1 GB = 1024 MB nên ${gb} GB = ${gb * 1024} MB.`);
 });
 const exts = FILES.map(([ext, app]) => mcq(`Tệp có phần mở rộng ${ext} thường được mở bằng phần mềm nào?`, app, others(FILES.map(f => f[1]), app), `${ext} là định dạng của ${app}.`));
 return [...FOLDERS.map(fact), ...exts, ...paths, ...sizes];
}

/** Chủ đề theo thứ tự bài; icon = khoá icon bài học trong theme IC3 của Học vui. */
const TOPICS = [
 { title: 'Sử dụng máy tính cơ bản', icon: 'computer-basics', make: basics },
 { title: 'Soạn thảo văn bản', icon: 'word-processing', make: word },
 { title: 'Xử lý bảng tính', icon: 'spreadsheets', make: sheet },
 { title: 'Trình chiếu hiệu quả', icon: 'presentations', make: slides },
 { title: 'Internet và an toàn số', icon: 'internet-safety', make: safety },
 { title: 'Quản lý tệp và thư mục', icon: 'file-management', make: folders },
];
/** Hai câu trùng khi cùng đề và cùng bộ lựa chọn (đề giống nhau nhưng lựa chọn khác vẫn là câu khác). */
const keyOf = q => q.body + '\u0001' + [...q.options].sort().join('\u0001');
function generate() {
 const seen = new Set();
 return TOPICS.map(t => {
  const list = shuffle(t.make()).filter(q => !seen.has(keyOf(q)) && seen.add(keyOf(q))).slice(0, SIZE);
  if (list.length < SIZE) throw new Error(`Chủ đề "${t.title}" chỉ sinh được ${list.length}/${SIZE} câu.`);
  return list;
 });
}

// ---------------- Ghi vào database ----------------
const db = new DatabaseSync(file);
db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;');
const get = (sql, ...a) => db.prepare(sql).get(...a);
const run = (sql, ...a) => db.prepare(sql).run(...a);
if (!get("SELECT 1 FROM pragma_table_info('courses') WHERE name='major'")) throw new Error('Database chưa có bảng ngành: hãy chạy máy chủ THIC3 một lần trước.');
db.exec(readFileSync(new URL('cloud/hoc-vui-themes.sql', root), 'utf8'));

db.exec('BEGIN IMMEDIATE');
try {
 const major = get('SELECT id FROM majors WHERE name=?', MAJOR)?.id ?? Number(run('INSERT INTO majors(name) VALUES (?)', MAJOR).lastInsertRowid);
 let course = get('SELECT id,size FROM courses WHERE name=? AND major=?', COURSE, major);
 if (!course) {
  const id = Number(run(`INSERT INTO courses(id,name,size,active,major)
   SELECT MAX(COALESCE((SELECT MAX(id) FROM courses),0),COALESCE((SELECT highest_deleted FROM course_id_watermark),0))+1,?,?,1,?`, COURSE, SIZE, major).lastInsertRowid);
  course = { id, size: SIZE };
 }
 run('INSERT OR IGNORE INTO course_timing(course,mock_minutes,testing_minutes) VALUES (?,60,NULL)', course.id);
 const sample = get("SELECT id FROM users WHERE username='user' AND role='user'");
 if (sample) run('INSERT OR IGNORE INTO grants VALUES (?,?)', sample.id, course.id);

 // Câu hỏi: chỉ viết lại khi môn chỉ có câu tự sinh (không đụng ngân hàng câu hỏi thật)
 const real = get('SELECT COUNT(*) AS n FROM questions WHERE course=? AND source<>?', course.id, SOURCE).n;
 let written = 0, hidden = 0;
 if (!real) {
  if (course.size !== SIZE) run('UPDATE courses SET size=? WHERE id=?', SIZE, course.id);
  const rows = generate().flat();
  rows.forEach((q, i) => {
   const slot = i + 1, options = JSON.stringify(q.options);
   const old = get('SELECT id,body,options,answer,explanation,active FROM questions WHERE course=? AND slot=?', course.id, slot);
   if (!old) run('INSERT INTO questions(course,slot,body,options,answer,explanation,source) VALUES (?,?,?,?,?,?,?)', course.id, slot, q.body, options, q.answer, q.explanation, SOURCE);
   else if (old.body === q.body && old.options === options && old.answer === q.answer && old.explanation === q.explanation && old.active) return;
   else run('UPDATE questions SET body=?,options=?,answer=?,explanation=?,active=1 WHERE id=?', q.body, options, q.answer, q.explanation, old.id);
   written++;
  });
  hidden = Number(run('UPDATE questions SET active=0 WHERE course=? AND slot>? AND active=1', course.id, rows.length).changes);
 }
 // Tên + icon từng bài (bảng do Admin/seed quản lý; seed luôn cập nhật theo chủ đề ở trên)
 TOPICS.forEach((t, i) => run(`INSERT INTO hv_lesson_topics(course,lesson,title,icon) VALUES (?,?,?,?)
  ON CONFLICT(course,lesson) DO UPDATE SET title=excluded.title,icon=excluded.icon`, course.id, i + 1, t.title, t.icon));

 // Giao diện Học vui cho môn và ngành (chỉ khi chưa có cấu hình)
 const theme = (kind, ref, config) => {
  if (get('SELECT 1 FROM hv_theme_configs WHERE kind=? AND ref=?', kind, ref)) return false;
  run('INSERT INTO hv_theme_versions(kind,ref,version,config,actor,created) VALUES (?,?,1,?,NULL,?)', kind, ref, JSON.stringify(config), Date.now());
  run('INSERT INTO hv_theme_configs(kind,ref,version) VALUES (?,?,1)', kind, ref);
  return true;
 };
 const t1 = theme('course', course.id, { themeId: 'ic3-spark-cinematic', shopThemeId: 'hoc-vui-shop-cinematic', override: {} });
 const t2 = theme('major', major, { themeId: 'thqt-course-cinematic', override: {} });
 db.exec('COMMIT');
 const total = get('SELECT COUNT(*) AS n FROM questions WHERE course=? AND active=1', course.id).n;
 console.log(`${file}\nNgành ${MAJOR} (#${major}), môn ${COURSE} (#${course.id}): ${total} câu đang dùng, ${TOPICS.length} bài theo chủ đề.`
  + (real ? ` Môn đã có ${real} câu hỏi thật nên giữ nguyên câu hỏi.` : ` Viết lại/thêm ${written} câu, ẩn ${hidden} câu thừa.`)
  + ` Giao diện môn: ${t1 ? 'đã tạo' : 'giữ nguyên'}; giao diện ngành: ${t2 ? 'đã tạo' : 'giữ nguyên'}.`);
} catch (e) { db.exec('ROLLBACK'); throw e; }
