// Dữ liệu tự sinh cho ngành THQT (Tin học quốc tế): môn "IC3 Spark", câu hỏi trắc nghiệm ngẫu nhiên và giao diện Học vui.
// Chạy trên SQLite local (mặc định data/study.sqlite, hoặc biến STUDY_DB). Chạy lại nhiều lần không tạo trùng:
// chỉ bổ sung tới đủ số câu, không sửa/xóa câu đã có, không ghi đè giao diện Admin đã lưu.
//   node data/04-seed-thqt.mjs [--count 100] [--seed 2026]
// Dữ liệu này là dữ liệu mẫu để thử giao diện, sẽ thay bằng ngân hàng câu hỏi thật sau.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const arg = (name, fallback) => { const i = process.argv.indexOf('--' + name); return i > 0 ? Number(process.argv[i + 1]) : fallback; };
const TARGET = arg('count', 100);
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

const SHORTCUTS = [
 ['Ctrl + C', 'Sao chép nội dung đang chọn'], ['Ctrl + V', 'Dán nội dung đã sao chép'], ['Ctrl + X', 'Cắt nội dung đang chọn'],
 ['Ctrl + Z', 'Hoàn tác thao tác vừa làm'], ['Ctrl + Y', 'Làm lại thao tác vừa hoàn tác'], ['Ctrl + S', 'Lưu tệp đang mở'],
 ['Ctrl + P', 'In tài liệu'], ['Ctrl + A', 'Chọn toàn bộ nội dung'], ['Ctrl + F', 'Tìm kiếm trong tài liệu'],
 ['Ctrl + B', 'In đậm chữ đang chọn'], ['Ctrl + I', 'In nghiêng chữ đang chọn'], ['Ctrl + U', 'Gạch chân chữ đang chọn'],
 ['Ctrl + N', 'Tạo tài liệu mới'], ['Ctrl + O', 'Mở một tệp có sẵn'], ['Alt + Tab', 'Chuyển giữa các cửa sổ đang mở'],
 ['Windows + D', 'Hiện màn hình Desktop'], ['Windows + L', 'Khóa máy tính'], ['Windows + E', 'Mở File Explorer'],
];
const FILES = [
 ['.docx', 'Microsoft Word'], ['.xlsx', 'Microsoft Excel'], ['.pptx', 'Microsoft PowerPoint'], ['.pdf', 'Trình đọc PDF'],
 ['.mp3', 'Trình phát nhạc'], ['.mp4', 'Trình phát video'], ['.jpg', 'Trình xem ảnh'], ['.zip', 'Phần mềm nén/giải nén'],
 ['.txt', 'Notepad'], ['.html', 'Trình duyệt web'],
];
const DEVICES = {
 'thiết bị đầu vào': ['Bàn phím', 'Chuột', 'Máy quét (scanner)', 'Micro', 'Webcam'],
 'thiết bị đầu ra': ['Màn hình', 'Máy in', 'Loa', 'Máy chiếu', 'Tai nghe'],
 'thiết bị lưu trữ': ['Ổ cứng SSD', 'USB flash', 'Thẻ nhớ SD', 'Ổ cứng HDD'],
};
const FACTS = [
 ['Mật khẩu nào sau đây an toàn nhất?', 'T@m!2026#Mai', ['123456', 'matkhau', 'ngaysinh2010'], 'Mật khẩu mạnh dài, trộn chữ hoa, chữ thường, số và ký tự đặc biệt.'],
 ['Email báo "trúng thưởng, hãy nhập mật khẩu ngân hàng" là dấu hiệu của hình thức lừa đảo nào?', 'Phishing (lừa đảo giả mạo)', ['Sao lưu dữ liệu', 'Cập nhật phần mềm', 'Nén tệp tin'], 'Phishing giả danh tổ chức uy tín để lấy thông tin đăng nhập.'],
 ['Biểu tượng ổ khóa và tiền tố "https://" trên trình duyệt cho biết điều gì?', 'Kết nối tới website được mã hóa', ['Website chắc chắn không có quảng cáo', 'Máy tính không có virus', 'Mạng Internet nhanh hơn'], 'HTTPS mã hóa dữ liệu giữa trình duyệt và máy chủ.'],
 ['Xác thực hai bước (2FA) giúp gì cho tài khoản?', 'Thêm một lớp bảo vệ ngoài mật khẩu', ['Đăng nhập không cần mật khẩu', 'Tăng dung lượng lưu trữ', 'Tăng tốc độ mạng'], '2FA yêu cầu thêm mã xác nhận, kẻ gian có mật khẩu vẫn khó đăng nhập.'],
 ['Phần mềm nào dùng để duyệt web?', 'Google Chrome', ['Microsoft Excel', 'Paint', 'Calculator'], 'Chrome, Edge, Firefox là trình duyệt web.'],
 ['Hệ điều hành là gì?', 'Phần mềm quản lý phần cứng và chạy các ứng dụng', ['Một loại virus máy tính', 'Thiết bị lưu trữ dữ liệu', 'Một trang web tìm kiếm'], 'Windows, macOS, Linux, Android là hệ điều hành.'],
 ['Trong Excel, giao giữa cột C và hàng 5 được gọi là gì?', 'Ô C5', ['Ô 5C', 'Bảng C5', 'Trang tính 5'], 'Địa chỉ ô ghi tên cột trước, số hàng sau.'],
 ['Trong PowerPoint, chế độ nào dùng để trình chiếu toàn màn hình?', 'Slide Show', ['Outline View', 'Print Preview', 'Page Layout'], 'Slide Show (F5) trình chiếu từ slide đầu tiên.'],
 ['Trong Word, chức năng nào kiểm tra lỗi chính tả?', 'Spelling & Grammar', ['Mail Merge', 'Page Break', 'Watermark'], 'Spelling & Grammar (F7) gạch chân và gợi ý sửa lỗi.'],
 ['Lưu trữ đám mây (cloud) là gì?', 'Lưu dữ liệu trên máy chủ qua Internet', ['Lưu dữ liệu trong RAM', 'Lưu dữ liệu trên đĩa CD', 'Xóa dữ liệu khỏi máy'], 'Google Drive, OneDrive là dịch vụ lưu trữ đám mây.'],
 ['Bộ nhớ nào bị mất dữ liệu khi tắt máy?', 'RAM', ['Ổ cứng SSD', 'USB flash', 'Thẻ nhớ SD'], 'RAM là bộ nhớ tạm, mất dữ liệu khi mất điện.'],
 ['CPU có vai trò gì trong máy tính?', 'Xử lý và thực thi lệnh', ['Hiển thị hình ảnh', 'Lưu trữ lâu dài', 'Kết nối Internet không dây'], 'CPU là bộ xử lý trung tâm.'],
 ['Khi nhận tệp đính kèm lạ từ người không quen, nên làm gì?', 'Không mở và xóa hoặc báo cho quản trị', ['Mở ngay để xem', 'Chuyển tiếp cho bạn bè', 'Tắt phần mềm diệt virus rồi mở'], 'Tệp lạ có thể chứa mã độc.'],
 ['Trong Excel, ký tự bắt đầu một công thức là gì?', 'Dấu =', ['Dấu #', 'Dấu @', 'Dấu &'], 'Mọi công thức Excel bắt đầu bằng dấu bằng.'],
 ['Phím nào dùng để xóa ký tự bên trái con trỏ?', 'Backspace', ['Delete', 'Shift', 'Caps Lock'], 'Backspace xóa bên trái, Delete xóa bên phải con trỏ.'],
 ['Dịch vụ nào dùng để gửi và nhận thư điện tử?', 'Gmail', ['Paint', 'Windows Media Player', 'Notepad'], 'Gmail, Outlook là dịch vụ email.'],
];

/** Hai câu trùng khi cùng đề và cùng bộ lựa chọn (đề giống nhau nhưng lựa chọn khác vẫn là câu khác). */
const keyOf = q => q.body + '' + [...q.options].sort().join('');

function generate() {
 const out = [];
 for (const [k, act] of SHORTCUTS) {
  out.push(mcq(`Tổ hợp phím ${k} dùng để làm gì?`, act, others(SHORTCUTS.map(s => s[1]), act), `${k}: ${lower(act)}.`));
  out.push(mcq(`Tổ hợp phím nào dùng để: ${lower(act)}?`, k, others(SHORTCUTS.map(s => s[0]), k), `${act} bằng ${k}.`));
 }
 for (const [ext, app] of FILES)
  out.push(mcq(`Tệp có phần mở rộng ${ext} thường được mở bằng phần mềm nào?`, app, others(FILES.map(f => f[1]), app), `${ext} là định dạng của ${app}.`));
 const kinds = Object.keys(DEVICES);
 for (let i = 0; i < 12; i++) {
  const kind = kinds[i % kinds.length];
  const right = pick(DEVICES[kind]);
  const wrong = shuffle(kinds.filter(x => x !== kind).flatMap(x => DEVICES[x])).slice(0, 3);
  out.push(mcq(`Thiết bị nào sau đây là ${kind}?`, right, wrong, `${right} là ${kind}.`));
 }
 const FN = { SUM: v => v.reduce((a, b) => a + b, 0), AVERAGE: v => v.reduce((a, b) => a + b, 0) / v.length, MAX: v => Math.max(...v), MIN: v => Math.min(...v), COUNT: v => v.length };
 for (let i = 0; i < 25; i++) {
  const name = Object.keys(FN)[i % 5];
  const n = int(3, 4);
  let v = Array.from({ length: n }, () => int(1, 20));
  if (name === 'AVERAGE') v[n - 1] += (n - (v.reduce((a, b) => a + b, 0) % n)) % n; // trung bình là số nguyên
  const result = FN[name](v);
  const cells = v.map((x, j) => `A${j + 1}=${x}`).join(', ');
  const near = new Set();
  while (near.size < 3) { const d = result + pick([-3, -2, -1, 1, 2, 3, 5, 10]); if (d !== result && d >= 0) near.add(String(d)); }
  out.push(mcq(`Trong Excel, ${cells}. Công thức =${name}(A1:A${n}) cho kết quả bao nhiêu?`, String(result), [...near], `${name} của ${v.join(', ')} là ${result}.`));
 }
 for (let i = 0; i < 8; i++) {
  const gb = int(2, 64);
  out.push(mcq(`Một thư mục có dung lượng ${gb} GB tương đương khoảng bao nhiêu MB?`, `${gb * 1024} MB`, [`${gb * 100} MB`, `${gb * 1000 * 1000} MB`, `${gb * 10} MB`], `1 GB = 1024 MB nên ${gb} GB = ${gb * 1024} MB.`));
 }
 for (const [b, c, w, e] of FACTS) out.push(mcq(b, c, w, e));
 const seen = new Set();
 return shuffle(out).filter(q => !seen.has(keyOf(q)) && seen.add(keyOf(q)));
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

 const have = get('SELECT COUNT(*) AS n FROM questions WHERE course=?', course.id).n;
 const bodies = new Set(db.prepare('SELECT body,options FROM questions WHERE course=?').all(course.id).map(r => keyOf({ body: r.body, options: JSON.parse(r.options) })));
 let slot = get('SELECT COALESCE(MAX(slot),0) AS s FROM questions WHERE course=?', course.id).s;
 let added = 0;
 for (const q of generate()) {
  if (have + added >= TARGET) break;
  if (bodies.has(keyOf(q))) continue;
  run('INSERT INTO questions(course,slot,body,options,answer,explanation,source) VALUES (?,?,?,?,?,?,?)', course.id, ++slot, q.body, JSON.stringify(q.options), q.answer, q.explanation, SOURCE);
  added++;
 }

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
 console.log(`${file}\nNgành ${MAJOR} (#${major}), môn ${COURSE} (#${course.id}): thêm ${added} câu, tổng ${have + added} câu (${Math.ceil((have + added) / course.size)} bài).`
  + ` Giao diện môn: ${t1 ? 'đã tạo' : 'giữ nguyên'}; giao diện ngành: ${t2 ? 'đã tạo' : 'giữ nguyên'}.`);
} catch (e) { db.exec('ROLLBACK'); throw e; }
