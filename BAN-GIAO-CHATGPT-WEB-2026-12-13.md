# Bàn giao THIC3 cho ChatGPT Web

**Ngày chốt 13/12/2026 · Múi giờ Việt Nam · Nhánh `phuchuu` · Mốc `5b930be`**

Tài liệu này tổng hợp quá trình phát triển, quyết định cuối cùng và trạng thái mã nguồn đã kiểm tra. Dùng làm ngữ cảnh khi mở cuộc trò chuyện mới. Các ảnh giao diện trong chat cũ được diễn giải qua yêu cầu và hành vi dưới đây. File này không chứa ảnh gốc, mã nguồn đầy đủ, tài khoản đăng nhập, nội dung trao đổi riêng của học sinh hay dữ liệu vận hành.

## 1. Đưa cho ChatGPT Web và bắt đầu ngay

Tải file Markdown này lên cuộc trò chuyện mới. Cấp quyền đọc đúng nhánh GitHub nếu có kết nối GitHub, hoặc gửi thêm mã nguồn đã kiểm tra và loại dữ liệu riêng tư. ChatGPT trên web không tự đọc được ổ D của máy Windows. Nếu chỉ có tài liệu này, AI có thể tư vấn và viết hướng dẫn nhưng chưa thể kiểm tra trực tiếp bản code của bạn.

**Đoạn có thể sao chép vào chat mới**

> Tôi đang phát triển hệ thống học tập THIC3 cho IC3 và Logistics. Hãy đọc file bàn giao này và mã nguồn tôi cung cấp. Source chính là THIC3, nhánh phuchuu. Hãy xác nhận mốc mã bạn có, đọc các file liên quan trước khi sửa và giữ các chức năng hiện có. Nếu bạn không có quyền đọc repo, hãy nói rõ và chỉ yêu cầu các file cần thiết. Dùng tiếng Việt, giữ giao diện Học Vui cho học sinh, hỗ trợ máy tính và điện thoại. Không tự deploy, sửa dữ liệu thật, commit hoặc push khi tôi chưa yêu cầu. Nếu có môi trường thực thi, hãy sửa trực tiếp, kiểm tra và cho tôi biết thay đổi, file, kết quả và phần chưa kiểm thử. Nếu không, hãy đưa bản vá theo đường dẫn tương đối và cách áp dụng. Yêu cầu mới của tôi là … 

**Điểm dừng gần nhất** — Đã thêm xóa từng ghi chú Training, chọn nhiều và chọn tất cả theo bộ lọc. Trước đó đã thêm email tùy chọn, Web Push cho tin nhắn và thông báo kết quả Testing/Thi thử. Xem mục 8 để biết hành vi, API, kiểm thử và cấu hình còn thiếu.

## 2. Xác định đúng source

| Vị trí | Vai trò |
|---|---|
| `D:\THIC3` | **Source chính cần tiếp tục sửa**. React, TypeScript, Node, SQLite, có mã Cloudflare. |
| `D:\THIC3-hoc-vui-integration` | Bản Học Vui dùng làm mẫu UI/UX. Đây có thể là thư mục hiện hành của Codex. Không nhầm với dự án đích. |
| `C:\Users\Nitro 5\Desktop\PhucHuu\on-tap` | Bản tham khảo tiện ích làm bài, di chuyển bàn phím, đánh dấu, lịch và cách tổ chức câu hỏi. |
| [GitHub THIC3](https://github.com/phuchuu483/THIC3/tree/phuchuu) | Remote `origin` tại `https://github.com/phuchuu483/THIC3.git`. Chọn nhánh `phuchuu`. |

- HEAD đã đọc là `5b930bed845b8a235da791d724ed87de6a7fc4c6`, thông điệp `Update admin 13-12-2026 11:22 AM`. Trước khi tạo tài liệu này, working tree sạch và HEAD trùng ref `origin/phuchuu` lưu tại máy. Chưa fetch để xác minh trạng thái GitHub trực tiếp. Hiện có nhiều thay đổi local và tệp mới chưa commit, gồm cả file bàn giao này. Chưa push hoặc deploy các thay đổi mới.
- Hai mốc trước là `f32de10` (Update Admin page) và `18193d6` (Update database). Có thể xem `git show --stat 5b930be` để biết nhóm file cuối.
- Đọc thêm `README.md`, `BAN-GIAO-AI-WEB.md` (09/12), `BAN-GIAO-LEARNING.md`, `BAN-GIAO-GIAO-DIEN-MON-HOC.md` và `PHIEN-BAN-1.0.md` nếu cần lịch sử. Một số hướng dẫn cũ đã được thay thế, nhất là giao diện admin, điều hướng làm bài, tài khoản và ghi chú. Đối chiếu nhánh đang dùng và yêu cầu mới của chủ dự án.

### Gửi source cho AI khi không kết nối được GitHub

Có các bản sao SQL trong `data/` đã được Git theo dõi. Không tải cả thư mục dự án hoặc toàn bộ lịch sử Git lên dịch vụ bên ngoài nếu chưa rà soát. Đặc biệt tránh database thật, tệp WAL/SHM, bản dump SQL, cookie, mật khẩu, khóa, biến môi trường, hồ sơ và tin nhắn học sinh. Không dán nội dung `.env` hay `.dev.vars`. Không gửi đề thi nếu chưa có quyền chia sẻ.

**Lưu ý khi chuyển sang ChatGPT Web** — Bản HEAD bên dưới thiếu toàn bộ phần cập nhật mới ở mục 8. Để tiếp tục đúng phiên bản, hãy cung cấp thêm các tệp hiện tại trong bảng ở mục 8, kể cả tệp mới chưa được Git theo dõi. Không chia sẻ .env.alerts. Tạo lại public/app.js bằng npm run build.

Ví dụ PowerShell để đóng gói **một phần source ở HEAD** cho việc đọc code. Lệnh dùng danh sách cho phép, không lấy các thay đổi chưa commit. Kiểm tra các tệp được chọn trước khi chia sẻ. Gửi kèm Markdown này riêng.

```powershell
Set-Location -LiteralPath 'D:\THIC3'
git status -sb
git log -1 --oneline
git archive --format=zip --output="$env:TEMP\THIC3-code-review.zip" HEAD -- frontend cloud functions api.mjs server.mjs student-rewards.mjs subject-ui.mjs answer-code.mjs answer-code.d.mts package.json package-lock.json tsconfig.json vite.config.mjs public/index.html public/style.css public/sw.js mau-nhap-cau-hoi.txt
```

Gói trên dành cho đọc và sửa mã. Để chạy đủ, cần thêm `seed.mjs`, `study-questions.mjs`, tài nguyên `public/`, các file test và dữ liệu mẫu phù hợp sau khi rà soát. Bài kiểm thử ngân hàng IC3 cần `data/ic3-spark-level-3.json`. Nếu giao diện web không hỗ trợ ZIP, gửi từng tệp theo bản đồ mục 5. Không nhầm gói review với bản chạy hoặc bản sao lưu.

## 3. Chạy và kiểm thử local

- Windows, PowerShell. `package.json` yêu cầu Node.js từ 24.2. Máy tại mốc kiểm tra dùng Node v26.14.0. React 19, TypeScript, Vite 7, Node HTTP và `node:sqlite`. Có `sql.js` phục vụ cloud.
- Server mặc định `127.0.0.1:3000`. Các lần chạy THIC3 gần đây dùng **3100** để tránh nhầm bản tham khảo. Trang quản trị [admin](http://127.0.0.1:3100/admin), học sinh [study](http://127.0.0.1:3100/study). Dùng tài khoản đã được chủ dự án cấp.
- `npm.cmd ci` dành cho bản clone mới hoặc khi cần cài lại theo lockfile. Kiểm tra tiến trình đang chạy trước khi mở thêm máy chủ. Không tắt nhầm tiến trình của dự án khác.

```powershell
Set-Location -LiteralPath 'D:\THIC3'
node --version
git status -sb
npm.cmd ci
npm.cmd run build
npm.cmd run check
node --test question-editor.test.mjs reward-management.test.mjs subject-ui.test.mjs training-notes.test.mjs admin-alerts.test.mjs
```

**Chạy thử tách biệt** trong cửa sổ PowerShell mới. Database trong bộ nhớ sẽ mất khi dừng server. Bản trắng không có toàn bộ khóa học local.

```powershell
Set-Location -LiteralPath 'D:\THIC3'
$env:HOST='127.0.0.1'
$env:PORT='3101'
$env:STUDY_DB=':memory:'
npm.cmd start
```

**Chạy với dữ liệu local hiện hữu** trong cửa sổ khác, sau khi kiểm tra file và sao lưu nếu có thay đổi schema. Khởi động server có thể tự áp dụng migration. Nếu đã có dịch vụ ở 3100 thì dùng lại.

```powershell
Set-Location -LiteralPath 'D:\THIC3'
Get-Item -LiteralPath '.\data\study.sqlite'
$env:HOST='127.0.0.1'
$env:PORT='3100'
$env:STUDY_DB='D:\THIC3\data\study.sqlite'
npm.cmd start
```

- `npm.cmd run dev` chạy `node --watch server.mjs`. Sau khi đổi TSX, cần build để cập nhật `public/app.js`. Chỉnh CSS ở `public/style.css`. Vite ghi bundle vào public, giữ lại các file khác. Không sửa trực tiếp bundle thay cho TSX. Sau thay đổi backend phải khởi động lại đúng server, sau đó xác nhận trình duyệt nhận tệp mới.
- Không có script `npm test` trong package tại mốc này. Dùng lệnh `node --test` phía trên. `subject-ui.browser.mjs` là kịch bản trình duyệt riêng cần Chrome/Chromium, hỗ trợ `CHROME_PATH`. Một số selector có thể thuộc UI cũ. Không coi kết quả các bài test Node là xác nhận toàn bộ UI.
- `STUDY_ADMIN_PASSWORD` và `STUDY_SECURE_COOKIE` có xử lý trong server. Cơ chế khởi tạo tài khoản demo chỉ phù hợp cho môi trường kiểm thử cô lập. Không đưa thông tin truy cập thật vào chat hoặc Git.

## 4. Dữ liệu thực tế và lịch sử tích hợp IC3

Ban đầu chủ dự án chạy bản Học Vui, cần tài khoản IC3 và Logistics riêng, tích hợp bộ câu hỏi Spark, sau đó chọn THIC3 làm nền chính và chuyển giao diện sang. Yêu cầu là giữ chức năng THIC3 và làm việc trong SPA sẵn có. Không chép đè toàn bộ source hoặc DB giữa hai thư mục.

**Ảnh chụp số liệu local 13/12/2026** từ `D:\THIC3\data\study.sqlite` ở chế độ chỉ đọc. Đây không phải số liệu xác minh trên production.

| Ngành ghi trong DB | Môn | Cỡ bài | Tổng câu | Câu đang mở |
|---|---|---:|---:|---:|
| Logictics | Quản trị kho hàng và tồn kho | 20 | 204 | 203 |
| Tin Học Quốc Tế | IC3 Spark Level 1 | 20 | 0 | 0 |
| Tin Học Quốc Tế | IC3 Spark Level 2 | 20 | 0 | 0 |
| Tin Học Quốc Tế | IC3 Spark Level 3 | 42 | 159 | 159 |

- `Logictics` là cách viết đang có trong dữ liệu. `frontend/course-pages.tsx` có nhận diện và hiển thị Logistics. Không tự sửa khóa dữ liệu hay dựa vào ID cố định.
- IC3 GS6 (Cấp 2), Tin học văn phòng và dữ liệu mẫu các level là hướng mở rộng đã trao đổi. Chưa thấy môn GS6 hoặc môn văn phòng trong truy vấn local này. Không coi nội dung mẫu từ bản tham khảo là dữ liệu đã nhập vào THIC3.
- File JSON nằm trong source sẽ không tự tạo câu hỏi trong SQLite. Giao diện đọc qua API và quyền môn học. `import-spark-level3.mjs` là trình nhập riêng, kiểm tra đúng một môn có tên `IC3 Spark Level 3`, bộ 42 + 42 + 42 + 33 = 159 câu, kiểm tra slot/source, thêm câu còn thiếu và chỉ cập nhật giải thích trong điều kiện cụ thể. Script đặt cỡ bài 42. Không chạy lại tùy tiện, nhất là sau khi admin đã sửa đề hay đổi cách chia bài. Nếu thật sự cần, thử trên bản sao với `STUDY_DB` chỉ rõ trước.
- Tài khoản học viên được cấp môn qua `grants`. Khi không thấy bài, kiểm tra đúng máy chủ, file DB, tài khoản, quyền môn, trạng thái ngành/môn/câu, slot, cỡ bài, cờ tính năng và bộ lọc trước khi kết luận mất dữ liệu.

## 5. Bản đồ mã nguồn

Tất cả đường dẫn sau tương đối với `D:\THIC3`.

| Khu vực | Tệp chính và trách nhiệm |
|---|---|
| SPA và điều hướng | `frontend/app.tsx` khởi tạo, gọi API, layout, sidebar, sự kiện, dialog, điều hướng, lưu tiến độ, cảnh báo, thông báo. `frontend/shared.tsx` chứa state và helper, `frontend/types.ts` chứa kiểu dữ liệu, `frontend/reload-position.ts` lưu vị trí khi F5. |
| Học sinh | `frontend/student.tsx` trang chủ, Training, Testing, Thi thử, kết quả, xem lại, ôn sai. `frontend/course-pages.tsx` nhóm môn, level và danh sách bài. `frontend/structured-answer.tsx` bảng, chọn nhiều, dropdown, bản nháp đáp án và phản hồi. |
| Quản trị | `frontend/admin.tsx` bảng, tìm kiếm và bộ lọc. `frontend/app.tsx` biểu mẫu thêm/sửa, xử lý submit. `frontend/admin-drafts.ts` giữ nháp tạm trong tab. `frontend/controls.tsx` các điều khiển dùng lại. |
| Ngân hàng câu hỏi | `frontend/question-editor.tsx` soạn và phân loại, `frontend/bulk-input.tsx` giao diện nhập, `frontend/bulk-questions.ts` phân tích, `mau-nhap-cau-hoi.txt` mẫu, `answer-code.mjs` và `answer-code.d.mts` mã hóa đáp án dùng chung. |
| Bài làm | `frontend/submission-manager.tsx` danh sách và chi tiết, `frontend/online-students.tsx` hoạt động, `cloud/live-presence.mjs` trạng thái trực tuyến. |
| Tùy chỉnh UI môn | `frontend/course-studio.tsx`, `frontend/studio-model.ts`, `frontend/studio-preview.tsx`, `subject-ui.mjs`. Giữ cấu hình hiện có và tính độc lập giữa các môn. |
| Ví, nhiệm vụ, cửa hàng | `frontend/rewards.tsx`, `frontend/shop-manager.tsx`, `frontend/user-rewards.tsx`, `frontend/gift-codes.tsx` và `student-rewards.mjs`. Xem cả trigger SQL khi sửa logic số dư. |
| Ghi chú và hộp thư | `frontend/training-notes.tsx`, `frontend/admin-inbox.tsx`, `frontend/admin-header-tools.tsx`, `frontend/app.tsx`. Tìm `TrainingNotes`, `TrainingInbox`, `usePendingNotes`, `ChatLauncher`, `viewReply`. |
| Backend | `server.mjs` khởi tạo DB, HTTP, SSE, tệp tĩnh. `api.mjs` xác thực, quyền, CRUD, bài làm, chấm điểm, chat, thông báo và ghi chú. `seed.mjs` dữ liệu demo. |
| Cloud | `functions/api/[[route]].js`, `functions/admin/[[page]].js`, `cloud/database.mjs`, `cloud/attempt-progress.mjs`, `cloud/*.sql`, `wrangler.toml`. |
| Giao diện | `public/style.css`, `public/assets/`, `public/index.html`, `public/sw.js`. `vite.config.mjs` build từ `frontend/app.tsx` sang `public/app.js`. |

## 6. Diễn tiến và quyết định UX đã chốt

### Giai đoạn A — từ mẫu Học Vui đến trang học sinh THIC3

1. Kiểm tra đăng nhập IC3 và Logistics, tách tài khoản và cấp đúng môn. Đưa câu hỏi IC3 Spark Level 3 vào dữ liệu. Thay các đáp án A/B/C/D dài ghép nhiều mệnh đề bằng bảng mỗi dòng một lựa chọn hoặc danh sách thả xuống.
2. Tham khảo on-tap để bổ sung phím tắt, đánh dấu, lịch luyện tập, ghi chú ngày và tiện ích làm bài. Cảnh báo khi chọn trùng ở loại bắt buộc không lặp. Giữ màu xanh khi đúng, đỏ khi sai, phân biệt “Em chọn” và “Đáp án đúng”.
3. Thiết kế trang bài làm có tiêu đề, nút về môn học, số câu, tiến độ, đánh dấu, nội dung và nút trước/sau bên trái, danh sách số câu và Nộp bài bên phải. Mobile xếp dọc. Bảng nhiều cột cuộn trong khung. Trang dùng tông kem và xanh lá, cảnh lớp học, mèo, biểu tượng có sẵn, ưu tiên dễ đọc. Tôn trọng cấu hình và nhận diện Logistics riêng.
4. Luồng mong muốn là **Khóa học → ngành → nhóm môn → level hoặc môn → danh sách bài → làm bài**. Bấm toàn dòng Khóa học mở/thu gọn. IC3 Spark nhóm các level, GS6 là nhóm riêng khi có dữ liệu. Tiếp tục học dẫn đến danh sách bài phù hợp. Không thêm lại mục Bài tập & Kiểm tra trùng lặp ở sidebar, Tổng quan khóa học hoặc dropdown chọn level trên cùng bên phải. Icon bên trái, khoảng cách thoáng, các cấp dễ phân biệt. Dữ liệu khóa học lấy từ DB theo quyền.
5. Trang chủ học sinh là SPA. Hướng thiết kế gồm lời chào, thống kê, bài học, số xu, cửa hàng, nhiệm vụ ngày, bảng xếp hạng tuần cùng section với Thành tích & Huy hiệu. Thanh bên có lịch, phân biệt online/offline, nhạc và truy cập admin theo vai trò. Hạn chế sinh trang độc lập trùng chức năng. Kiểm tra bố cục trên cả IC3, Logistics và màn hình nhỏ khi sửa CSS.

### Giai đoạn B — quản trị và kinh tế học tập

- Quản lý người dùng có cột **Họ và tên**, tài khoản, vai trò, trạng thái, điểm, xu, Streak có biểu tượng lửa và thao tác. Hoạt động và Ngày tạo ở phần chỉnh sửa. Xem, tặng, thu hồi hoặc quản lý vật phẩm, trao huy hiệu theo tài khoản trong phần quản lý tương ứng.
- Form tạo/sửa user, hồ sơ admin và học sinh dùng một ô `fullName`. DB vẫn dùng `last` và `first` để tương thích. `accountNames` chuẩn hóa khoảng trắng, tách sau từ đầu, tên một từ cũng hợp lệ. API vẫn nhận cặp trường cũ. Dùng `fullName`, `fullNameInput` và `titleName`, tránh lặp họ khi hiển thị.
- Tạo mới có điểm và xu tùy chọn, mặc định 0, chỉ cộng vào số dư khả dụng. Không cộng số dư khởi tạo vào xếp hạng. Giữ nguyên số dư cũ và lịch sử xu chào mừng của tài khoản cũ. Checkbox Chọn tất cả môn có trạng thái chọn một phần và số môn đã chọn. Quyền vẫn là mảng ID môn gửi về API.
- Khi sửa số dư đã có, admin phải tích checkbox và xác thực đúng mật khẩu quản trị. Có cảnh báo “Điều này có thể làm mất đi tính công bằng của học sinh, cân nhắc kĩ nhé”. Quyền sửa có chữ ký, thời hạn 5 phút và kiểm tra dữ liệu đã thay đổi. Không biến hai ô số dư lúc tạo thành cách bỏ qua xác thực chỉnh sửa.
- Quản lý cửa hàng được đổi tên **Quản lý vật phẩm**, nằm phía trên Gift Code theo yêu cầu. Hỗ trợ hình, tên, loại có thể thay đổi/mở rộng, tồn kho, giá xu, mô tả, YouTube, khóa/mở, thêm/sửa/xóa bằng icon. Giá mới nếu có phải thấp hơn giá cũ. Hiện giá cũ gạch ngang và phần trăm giảm dạng âm. **Quản lý thành tích** dùng chung phần quản lý phù hợp nhưng không có giá xu cũ/mới.
- Với các form thêm/sửa admin hỗ trợ nháp, bấm ra ngoài để giữ thay đổi tạm trong tab, dấu × để bỏ nháp, ưu tiên một nút lưu. Không lưu mật khẩu hoặc quyền đã mở khóa vào nháp.
- **Quản lý bài làm** tích hợp lịch sử kết quả. Lọc theo trạng thái, tìm kiếm, user, môn, bài, chế độ, phân trang. Chọn nhiều hoặc chọn tất cả theo bộ lọc để xóa. Cẩn trọng với phạm vi xóa, không tự xóa lịch sử. Danh sách và chi tiết đồng bộ, có tiến độ, số đúng/sai, thời gian làm, thời điểm bắt đầu/nộp dạng `dd/mm/yyyy hh:mm`. Giữ tiêu đề không bị che khi cuộn.
- Giữ vị trí khi F5 ở các trang hỗ trợ. Đừng thêm lại trang độc lập cho các mục đã gộp. Phân biệt lưu vị trí, bản nháp cục bộ và dữ liệu đã ghi vào DB.

### Giai đoạn C — câu hỏi và bộ lọc admin

Đường dẫn **Admin → Quản lý môn học → Câu hỏi**.

- ID mặc định giảm dần để câu vừa thêm nằm đầu. Bấm tiêu đề ID đảo thứ tự. Có tìm kiếm, phân trang, lọc ngành, môn, bài và kiểu câu hỏi.
- Chọn ngành giới hạn các môn. Chọn môn tự chọn đúng ngành. Chỉ hiện ô Bài khi có môn và chỉ liệt kê bài của môn ấy. Đổi môn xóa lựa chọn bài cũ. **Tất cả môn** trả ngành về Tất cả ngành, xóa bài, ẩn ô Bài và vẫn lấy câu hỏi mọi môn. Từ khóa hoặc kiểu câu độc lập vẫn có hiệu lực. Tránh lỗi từng gặp khi dùng biến ẩn bộ lọc Bài để xóa cả danh sách.
- **Xóa bộ lọc** xóa từ khóa, ngành, môn, bài, kiểu câu, đưa về trang đầu và ID giảm dần, giữ số mục mỗi trang. F5 khôi phục các lựa chọn hợp lệ.
- Tạo, chỉnh sửa và nhập hàng loạt gồm sáu mẫu. Xem chính xác `mau-nhap-cau-hoi.txt`. Phía học sinh ghi “Chọn 4 câu · Đã chọn 0/4”, tránh thêm từ “đúng” vào chỉ dẫn số lượng.

| Kiểu | Hành vi ở lượt Training/Testing mới |
|---|---|
| Trắc nghiệm một đáp án | Đảo phương án, giữ đúng ánh xạ chấm. |
| Trắc nghiệm nhiều đáp án | Nhiều lựa chọn đúng, chọn đủ số lượng, đảo phương án. |
| Đúng/Sai | Đảo các dòng nội dung. Luôn giữ tiêu đề Đúng rồi Sai. |
| Có/Không | Đảo các dòng nội dung. Luôn giữ tiêu đề Có rồi Không. |
| Dropdown | Đảo cả dòng và danh sách lựa chọn. Chỉ cấm trùng nếu có cấu hình không lặp. |
| Bảng lựa chọn tùy chỉnh | Tên mới thay “Bảng hai lựa chọn tùy chỉnh”. Thêm/xóa từ 2 đến 26 cột, đảo cả hàng lẫn tên cột. |

Dữ liệu soạn dùng `answerSpec`, server chuẩn hóa thành `options`, `interaction` và chỉ số `answer`. Bảng lớn vượt 16.384 tổ hợp dùng `interaction.compact` và mã số cơ số N nếu còn nằm trong miền số nguyên an toàn. Bảng quá lớn hoặc số tổ hợp ở các loại khác có thể bị từ chối. Không lấy `options.length` làm giới hạn duy nhất khi chấm. Dùng `choiceCount`, `decodeChoice`, `encodeChoice`, `fixedColumns`. Phân biệt định dạng bảng compact với `compact: true` của gói PATCH tiến độ. Kiểm tra cả đề cũ, đề đã đảo và ôn sai.

### Giai đoạn D — luồng làm bài

| Hành vi | Training | Testing | Thi thử (`mock`) |
|---|---|---|---|
| Đề | Giữ thứ tự câu, đảo phương án theo loại | Đảo câu và phương án khi mở lượt mới | Lấy ngẫu nhiên câu đang mở theo số lượng, đảo câu. Không mặc định suy ra có cùng logic đảo phương án với Testing. |
| Phản hồi | Đúng/sai tức thì, khóa lựa chọn hoàn chỉnh đầu tiên, lưu nền | Được đổi trước khi nộp, chấm khi kết thúc | Được đổi trước khi nộp, chấm khi kết thúc |
| Điều hướng | Tự do | Tự do | Tự do |
| Thời gian | Không giới hạn | Theo cấu hình môn và số câu | Theo số phút cấu hình |
| Điểm quy đổi | Không | Có | Có |
| Ghi chú Training | Có | Không | Không |

- `POST /api/attempts` tạo hoặc tiếp tục lượt đang dở. `PATCH /api/attempts/:id` lưu vị trí, lựa chọn và đánh dấu. `POST /api/attempts/:id/submit` chấm. Khôi phục đúng đề đã lưu khi tiếp tục hoặc tải lại. Không xáo lại trong cùng lượt. Dùng snapshot đề để chấm và xem lịch sử kể cả khi ngân hàng thay đổi.
- `chooseAnswer`, `pendingChoices`, `pendingMarks`, `scheduleProgress`, `saveLatestProgress` và `perform` phối hợp hiển thị nhanh và chờ lưu trước khi nộp. Không đưa độ trễ mạng trở lại phản hồi Training. Không gửi đáp án đúng cho Testing/Thi thử đang mở.
- Có thể nhảy từ câu 1 đến câu bất kỳ, dùng nút trước/sau, danh sách số, phím mũi tên. Không bắt phải trả lời câu trước. Không bắt phím làm bài khi đang nhập ghi chú hoặc thao tác trong dialog. `canAdvanceReview` vẫn phục vụ luồng ôn sai riêng.
- Bỏ trống hoặc chọn chưa đủ được xem là chưa hoàn tất. Khi Testing/Thi thử bị bỏ bớt lựa chọn sau khi từng chọn đủ, phải xóa đáp án đã lưu cũ cho câu tương tác. Khi bấm Nộp bài, `warnSubmit` liệt kê các số câu thiếu. Bấm một số sẽ đóng cảnh báo, chuyển đến câu, cuộn và đưa tiêu điểm phù hợp. Có nút quay lại và tiếp tục nộp. Xác nhận nộp thì câu thiếu tính sai. Hết giờ vẫn tự nộp dù cảnh báo đang mở.
- Xem lại kết quả, đáp án, giải thích, câu bỏ trống và ôn câu sai. Các chỉ số hoàn thành bài theo điểm Testing và lịch sử khác với số lượt làm, điểm thưởng hay Streak.

## 7. Điểm, xu, Streak và nhiệm vụ

Yêu cầu ban đầu dùng từ “database”. Triển khai thực tế dùng các bảng trong cùng DB để cập nhật nhất quán.

| Bảng | Mục đích |
|---|---|
| `point_balance` | Điểm hiện tại. Tăng sau Testing/Thi thử, trừ khi đổi xu. |
| `rank_points` | Điểm tích lũy xếp hạng. Đổi điểm không làm giảm giá trị này. |
| `coin_balance` | Xu khả dụng. Tăng khi đổi, nhận thưởng, giảm khi mua vật phẩm. |
| `rank_coins` | Xu xếp hạng. Tăng theo giao dịch thưởng dương, không giảm khi mua. |
| `Streak`, `streak_adjustments` | Ngày học hợp lệ và điều chỉnh của admin. |
| `student_rewards`, `reward_actions` | Nhật ký phần thưởng, đổi xu, mua, tặng, thu hồi và hoàn xu theo nghiệp vụ. |

1. Chỉ Testing và Thi thử có điểm quy đổi. Công thức `đúng × 10 × (đúng bằng tổng số câu ? 2 : 1)`. Dùng số câu trong snapshot, không cố định theo số câu hiện tại của môn. Ví dụ 20/25 nhận 200 điểm, 25/25 nhận 500, 100/100 nhận 2.000. Nộp lại cùng lượt không được cộng lần hai.
2. 10 điểm đổi 1 xu. Phân biệt điểm với xu thưởng riêng của bài học/nhiệm vụ. Ví dụ Training không cộng điểm thi nhưng có thể đủ điều kiện nhận xu. Bảng xếp hạng tuần theo môn và bảng xếp hạng tích lũy là các truy vấn khác nhau.
3. Streak tính theo ngày Việt Nam UTC+7 khi Training hoặc Testing đã kết thúc và trả lời đủ. Chỉ đăng nhập, Thi thử hoặc nộp thiếu không được tính theo trigger hiện hành. Nhiều lượt trong ngày không tạo nhiều ngày Streak.
4. Nhiệm vụ ngày trong `student-rewards.mjs` dùng dữ liệu thật, gồm làm Training, hoàn thành Testing và học 30 phút. Giá trị thưởng hiện trong code lần lượt 5, 10, 5 xu. Cần kiểm tra điều kiện chi trả và chống trùng nếu sửa.
5. `cloud/student-wallet.sql` là bản nền cũ có mức chào mừng 1.250. `cloud/account-opening.sql` bổ sung `users.opening_coins` và thay trigger khởi tạo cho tài khoản mới. Không chạy lại các bản SQL cũ để đặt lại số dư. Giữ nguyên dữ liệu lịch sử.

## 8. Ghi chú Training, hộp thư và thông báo — phần thay đổi gần nhất

### Trải nghiệm học sinh

- Dưới Nộp bài trong Training, `TrainingNotes` nhận môn, số bài và `position` bắt đầu từ 0. Hiển thị số câu bằng `position + 1`. **Đã bỏ nút + Câu…**. Nhảy bằng danh sách, phím hoặc cảnh báo đều phải hiển thị đúng ghi chú đang xem.
- Lưu nháp trên localStorage của trình duyệt theo user + course + lesson, dạng khóa `study:notes:<userId>/training-notes/<courseId>/<lesson>`. Giá trị mới có tiền tố `training-v2:` và map theo số câu. Bản nháp văn bản cũ được coi là `general`. Chưa gửi thì admin chưa nhìn thấy. Nháp không đồng bộ sang thiết bị khác. Đây là phạm vi theo bài, không tách theo từng lần làm lại cùng bài.
- Có thể mở “Ghi chú khác trong bài” để sửa các câu khác. “Gửi tất cả cho admin” gom phần có nội dung thành các dòng kèm số câu. Giới hạn 5.000 ký tự cho cả lần gửi. Chỉ xóa nháp sau khi API thành công. Các lần đã gửi giữ lịch sử riêng. Khi sửa React chú ý không để textarea và details có key trùng làm lẫn nội dung giữa các câu.
- Học sinh có thể mở Ghi chú trong danh sách bài sau khi nộp. Khi admin trả lời, bấm thông báo ở chuông để mở đúng môn, bài, ghi chú và phản hồi, không khởi tạo lượt làm mới. Đánh dấu đã đọc sau khi mở thành công và cho phép mở lại. Thông báo thông thường vẫn có hành vi riêng.

### Trải nghiệm admin

- Mở biểu tượng **Hộp thư người dùng**. Hai thẻ Tin nhắn và Ghi chú Training. Đã bỏ menu Ghi chú Training độc lập trên sidebar. Không nhầm với chuông gửi thông báo của admin hoặc ghi chú ngày trên lịch.
- Biểu tượng nổi hiển thị tổng số tin nhắn chưa đọc và ghi chú chờ trả lời. Mỗi thẻ hiển thị số riêng. Có báo khi tăng số ghi chú. Trả lời xong sẽ giảm bộ đếm. Không đánh dấu chat đã đọc khi admin đang xem ghi chú.
- Danh sách cho phép tìm học sinh, tài khoản, môn, bài, nội dung và lọc trạng thái. Chọn ghi chú, đọc, giải đáp. Giữ nháp khi chuyển giữa các mục trong hộp thư đang mở. Hiện mỗi bản gửi có một phản hồi, server từ chối ghi đè. Học sinh có thể gửi lượt ghi chú mới nếu cần hỏi tiếp.

### API và quan hệ dữ liệu

| Endpoint | Ý nghĩa |
|---|---|
| `GET /api/training-notes/:course/:lesson` | Lịch sử của người đăng nhập cho môn và bài được phép. |
| `POST /api/training-notes/:course/:lesson` | Gửi toàn bộ `body`. Kiểm tra đã mở Training của bài. |
| `GET /api/training-notes/:noteId` | Trả đúng ghi chú đã phản hồi, chỉ chủ sở hữu có quyền môn được đọc. |
| `GET /api/admin/training-notes` và `?count=1` | Danh sách admin hoặc đếm số đang chờ. |
| `POST /api/admin/training-notes/:noteId` | Admin gửi `reply`, cập nhật ghi chú và tạo thông báo trong giao dịch. |
| `GET /api/notices?list=1` và `POST /api/notices/read` | Trả thông báo có `trainingNote` nếu có liên kết, ghi nhận đã đọc theo người nhận. |
| `GET /api/chat/events` | SSE cập nhật chat, ghi chú, thông báo và bài làm. Local dùng `notifyChat`, Cloudflare có cơ chế kiểm tra thay đổi riêng. |

`training_notes` lưu owner, course, lesson, body, sent, reply, replied, responder. `user_notices.training_note` liên kết tới ID ghi chú cụ thể. `cloud/training-note-links.sql` thử nối thông báo cũ theo người nhận, thời gian và số bài khi xác định duy nhất. Không lấy ghi chú mới nhất của bài thay cho ID đã liên kết. Không làm lộ nội dung qua truy vấn khác tài khoản.

### Cập nhật ngày 13/12/2026 sau commit 5b930be

**1. Tin nhắn học sinh trên PWA của admin**

- Bật tại chuông admin → **Bật thông báo tin nhắn**. Khi học sinh gửi tin, admin nhận thông báo nổi. Nhấn thông báo để mở hộp thư. Không hiển thị tên học sinh hoặc nội dung tin trên màn hình khóa.
- Số trên biểu tượng ứng dụng là số tin nhắn chưa đọc. Số này độc lập với số ghi chú chờ trả lời và số kết quả mới. Đồng bộ khi đọc tin, mở lại ứng dụng hoặc đăng xuất. Hệ điều hành có thể chỉ hiện dấu chấm.
- Web Push cần HTTPS, cấp quyền trên thiết bị và cặp khóa VAPID ổn định. Trên iPhone mở PWA từ màn hình chính. Đăng ký gắn với phiên admin. API dùng `POST/DELETE /api/admin/devices` và `GET /api/admin/chat-unread`.

**2. Email tài khoản và kết quả học tập**

- Thêm cột `users.email` cho phép NULL. Admin có thể nhập khi tạo, sửa tài khoản. Người dùng có thể cập nhật trong hồ sơ. Để trống được, có nhập thì kiểm tra định dạng. Việc gửi báo cáo đến admin không phụ thuộc email học sinh.
- Khi học sinh hoàn thành Testing hoặc Thi thử, kể cả hết giờ, hệ thống tạo thông báo cho admin đang hoạt động và đưa một email vào hàng đợi theo mã bài làm. Không gửi cho Training hay lượt làm của admin. Báo cáo gồm học sinh, môn, chế độ, bài, số câu đúng, tổng câu, tỷ lệ và thời gian. Chuông có danh sách và đánh dấu đã đọc qua `GET /api/admin/alerts`, `POST /api/admin/alerts/read`.
- Local đã nâng cấp SQLite và tạo cấu hình riêng `.env.alerts` với ADMIN_EMAIL theo yêu cầu của chủ dự án và hai khóa VAPID. **Chưa gửi email thật** vì thiếu RESEND_API_KEY và MAIL_FROM. Sau khi cấu hình và khởi động lại, thư đang chờ có thể được gửi tự động. Kiểm tra người nhận và hàng đợi trước khi bật. Thư lỗi thử lại tối đa 10 lần tính cả lần đầu. Node kiểm tra mỗi 15 giây và khi nộp bài. Trên Pages, việc thử lại phụ thuộc các lượt gọi API.
- Xem [hướng dẫn cấu hình tại máy](HUONG-DAN-THONG-BAO.md). Không tải tệp chứa khóa hoặc địa chỉ cá nhân lên chat. Với D1, đối chiếu schema trước khi áp dụng `cloud/admin-alerts.sql` một lần rồi `cloud/admin-alerts-revision.sql` sau khi có app_revision. Các bảng mới là `admin_devices`, `admin_exam_alerts`, `exam_mail`. Chưa triển khai lên Cloudflare.

**3. Điểm dừng mới nhất — xóa ghi chú Training**

- Tại **Admin → Hộp thư người dùng → Ghi chú Training**, có thùng rác cạnh tên học sinh trong phần chi tiết và checkbox riêng trên mỗi dòng. Chọn dòng để đọc và tích checkbox để chọn xóa là hai thao tác độc lập.
- **Chọn tất cả theo bộ lọc** chỉ chọn kết quả của từ khóa và trạng thái hiện tại. Ô chọn tất cả có trạng thái chọn một phần. Đổi từ khóa hoặc trạng thái sẽ bỏ chọn. Nút **Xóa đã chọn (N)** hiển thị số lượng. Hủy xác nhận giữ lại lựa chọn.
- Xác nhận sẽ xóa vĩnh viễn ghi chú, phản hồi và thông báo liên quan ở cả hai phía. Giữ các ghi chú khác, kể cả cùng bài. Cập nhật danh sách và số chờ trả lời. Đây là xóa dữ liệu, không phải ẩn khỏi hộp thư.
- Chỉ admin được gọi `DELETE /api/admin/training-notes/:id` với JSON `{}` hoặc `DELETE /api/admin/training-notes` với JSON ví dụ `{"ids":[12,18],"status":"waiting"}`. Trạng thái gồm `all`, `waiting`, `done`. Client gửi đúng các ID đang chọn. Máy chủ kiểm tra ID hợp lệ, không trùng và khớp trạng thái. Nếu thiếu bản ghi hoặc không còn khớp trạng thái, trả 409 cho cả lô. Xóa thông báo trước ghi chú trong cùng giao dịch rồi gửi sự kiện cập nhật. Không cần migration riêng cho xóa.

**Các tệp cần đọc khi tiếp tục**

| Phạm vi | Tệp |
| --- | --- |
| Hộp thư và xóa ghi chú | `frontend/training-notes.tsx`, `frontend/admin-inbox.tsx`, `api.mjs`, `public/style.css`, `training-notes.test.mjs` |
| Chuông, hồ sơ và PWA | `frontend/admin-alerts.tsx`, `frontend/admin-header-tools.tsx`, `frontend/app.tsx`, `frontend/admin.tsx`, `frontend/shared.tsx`, `frontend/types.ts`, `public/sw.js` |
| Máy chủ và gửi thông báo | `server.mjs`, `api.mjs`, `admin-delivery.mjs`, `setup-alerts.mjs`, `admin-alerts.test.mjs`, `package.json`, `package-lock.json` |
| Cloudflare | `functions/api/[[route]].js`, `cloud/database.mjs`, hai migration admin-alerts nêu trên |

**Kiểm thử tại các mốc trên** — Build và kiểm tra TypeScript đạt. Bộ 7 kiểm thử đạt sau phần thông báo. Sau khi thêm xóa lẻ và hàng loạt đã chạy lại `training-notes.test.mjs`, build, check và thử Chromium ở 360 px và 1440 px trên dữ liệu tạm. Đã thử chọn một phần, đổi tìm kiếm, chọn tất cả, hủy, xóa hai ghi chú và giữ lại ghi chú ngoài bộ lọc. API đã thử quyền học sinh, ID trùng, ghi chú đã mất và sai trạng thái. Chưa thử Web Push trên điện thoại thật, gửi email thật hoặc chạy trên D1. Các bài kiểm tra gửi thư và Push dùng mô phỏng.

## 9. Kiểm thử, triển khai và việc cần lưu ý

**Đã chạy lại khi viết file này** — `npm.cmd run check` đạt. Bốn file Node test ở mục 3 báo **6 đạt, 0 lỗi** kể cả bài kiểm thử con. Đã xem Git, cấu trúc source và thống kê môn bằng truy vấn chỉ đọc. Lần viết tài liệu này không chỉnh chức năng, không thay dữ liệu học sinh, không deploy và không push.

**Kiểm thử được ghi nhận từ các lượt lập trình trước** — build Vite, TypeScript, API với SQLite trong bộ nhớ, kiểm tra giao diện bằng Chromium trên desktop và chiều rộng 360 px. Đã thử chọn nhiều môn, filter + F5, tạo/sửa bảng 5 cột, nhảy đến câu thiếu, nộp bài dở, mô phỏng hết giờ, gửi/nhận ghi chú, đổi thẻ hộp thư, chuông mở đúng phản hồi, đổi câu và giữ nháp. Một số kịch bản trình duyệt chạy tạm thời trong phiên Codex. Không phải tất cả đều có sẵn thành test trong repo. Không suy từ kiểm tra local sang việc production đã cập nhật.

### Danh sách kiểm tra sau khi sửa

- [ ] Đăng nhập bằng vai trò admin và học sinh thử. Chọn đúng môn IC3 và Logistics, thử cả tài khoản không có quyền.
- [ ] Kiểm tra trang đang xem sau F5, back, menu, mobile 360–390 px và desktop. Không tràn ngang ngoài khung bảng, không che tiêu đề hoặc nút lưu/nộp.
- [ ] Nếu sửa câu hỏi, kiểm tra cả tạo, sửa, bulk, lọc, xáo trộn, tiếp tục lượt dở, chấm đúng và xem lại. Đặc biệt thử bảng 5 cột × 7 dòng, nhiều đáp án, lựa chọn trùng, bản ghi cũ.
- [ ] Nếu sửa bài làm, thử nhảy qua câu đầu, điền dở, quay lại, xác nhận nộp, hủy nộp và hết giờ. Kiểm tra cả dữ liệu sau tải lại. Không lộ đáp án Testing/Thi thử trước khi kết thúc.
- [ ] Nếu sửa ví, kiểm tra số dư 0, số được cấp, điểm tối đa nhân đôi, đổi xu, mua, xếp hạng, Streak, chống giao dịch lặp, xác thực khi admin sửa.
- [ ] Nếu sửa ghi chú, thử câu 1 → 3 → 1, F5, phím, đổi bài, hai học sinh, hai ghi chú cùng bài, gửi lỗi, phản hồi, bộ đếm và mở lại thông báo đã đọc.
- [ ] Kiểm tra `git diff --stat`, `git diff --check`, `git status -sb`. Giữ thay đổi ngoài phạm vi của chủ dự án. Chỉ commit các tệp đã xem. Khi được yêu cầu push, kiểm tra đúng remote và nhánh, không force push.

### Rủi ro và giới hạn đã biết

- **SQLite local khác Cloudflare D1.** Schema local được nâng cấp trong `server.mjs`. Cloud cần đối chiếu schema thật và bản migration đã chạy. Xem `cloud/training-notes.sql` trước `cloud/training-notes-revision.sql` và `cloud/training-note-links.sql`, kiểm tra `user_notices` và `history_id` đã tồn tại. `cloud/account-opening.sql` cần các bảng ví trước. Các câu `ALTER TABLE` không chạy lặp tùy ý. Kiểm tra trigger revision, bảng trong `cloud/database.mjs`, SSE và đường lưu nhanh `cloud/attempt-progress.mjs`. Chú ý PATCH xóa lựa chọn và bảng compact phải được xử lý bởi API chung khi đường nhanh không hỗ trợ. Chưa kiểm chứng D1 hiện tại.
- **Dữ liệu mẫu và thật khác nhau.** Máy mới clone không tự có SQLite đã sử dụng. Không nhập dump để “sửa” thiếu dữ liệu nếu chưa có sao lưu, đối chiếu và chỉ định từ chủ dự án. Không ghi mật khẩu thật vào tài liệu. Đánh giá quyền truy cập repo và các dump trước khi chia sẻ.
- **Giới hạn ghi chú.** Nháp theo số thứ tự câu, nên nếu admin thay cấu trúc bài hoặc đổi thứ tự ngân hàng thì cần cân nhắc ánh xạ theo ID câu ở phiên bản sau. Đó là gợi ý kỹ thuật, chưa phải yêu cầu thay đổi. Dữ liệu nháp có thể mất khi xóa bộ nhớ trình duyệt.
- **Chưa xác nhận triển khai production mới.** Không tự chạy `wrangler deploy`, không ghi D1 hoặc gửi thông báo tới học sinh thật để kiểm thử. Git, build local và deploy là ba việc khác nhau.

## 10. Cách phối hợp ở lượt tiếp theo

Chủ dự án thường mô tả bằng tiếng Việt và gửi ảnh để chỉ vị trí cần sửa. Ưu tiên yêu cầu mới nhất nếu khác với mô tả cũ. Nếu chủ dự án yêu cầu “vẽ trước khi code”, hãy đưa bản phác và chờ quyết định. Với yêu cầu sửa trực tiếp, đọc luồng cũ, thay đổi đúng chỗ, giữ chức năng, kiểm tra và báo ngắn gọn. Nếu phát sinh lỗi, mô tả cách tái hiện và phần đã sửa. Khi chỉ có bản review, nêu rõ giới hạn thay vì tuyên bố đã thay đổi máy Windows của chủ dự án.

**Sau mỗi mốc mới**, cập nhật ngày, nhánh, commit, file đã sửa, thay đổi DB, lệnh kiểm tra, kết quả và việc còn lại. Không xem các ý tưởng mở rộng trước đây là công việc đã được giao lại.


## 11. Trang chủ Admin · 14/12/2026

Nhánh `chatgpt/admin-dashboard` dựa trên `phuchuu` tại `20156bb`. Trang chủ là tab mặc định khi vào Admin lần đầu. Tải lại vẫn khôi phục tab đã lưu. Giao diện nằm ở `frontend/admin-dashboard.tsx`, nối vào `frontend/admin.tsx`, `frontend/app.tsx`, `frontend/shared.tsx`, `public/style.css` và bản build `public/app.js`.

`api.mjs` bổ sung GET `/api/admin/dashboard` dành cho admin. Thống kê theo ngày Việt Nam từ các lượt đã kết thúc, tối đa 30 ngày và 4 bài gần đây. Dùng API chat hiện có. Không thay đổi schema.

Đã chạy npm run build, npm run check, node --test *.test.mjs, git diff --check, thử API SQLite trong bộ nhớ và kiểm tra Chromium 360–1920 px với dữ liệu mẫu. Chưa kiểm tra D1 hoặc triển khai production.

## 12. Tình trạng hoạt động · 14/12/2026

Làm việc trực tiếp trên `phuchuu`, mốc nền `5283d94`. Theo yêu cầu mới, các lần sau kiểm tra, build và push vào phuchuu. Chủ dự án chủ động tích hợp vào main.

Giao diện `frontend/online-students.tsx`, `frontend/app.tsx`, `frontend/shared.tsx`, `public/style.css` và `public/app.js` có lọc nhanh, tiến độ, nhắn tin và chi tiết từng bài đang mở. `cloud/live-presence.mjs` dùng chung cho SQLite và D1, không thay schema. Cảnh báo khi mất tín hiệu từ 75 giây đến trước 10 phút kể từ lần báo cuối trên bài chưa kết thúc và phiên còn hiệu lực. Không khẳng định nguyên nhân mất kết nối. Trang cập nhật 2 giây/lần khi đang hiển thị.

Đã chạy npm run build, npm run check, node --test *.test.mjs (8 đạt, gồm live-presence.test.mjs và subject-ui.test.mjs), git diff --check. Kiểm tra giao diện Chromium với dữ liệu mẫu 360–1920 px. Chưa chạy trên D1 hay deploy.

## 13. Quản lý người dùng và sắp xếp hoạt động · 14/12/2026

Nhánh phuchuu, mốc nền 53d946a. Giao diện mới trong frontend/user-directory.tsx, tích hợp qua admin.tsx, app.tsx, shared.tsx, types.ts, user-rewards.tsx, public/style.css và public/app.js. Hỗ trợ lọc, sắp xếp số dư và Streak, xem chi tiết từ avatar, xác nhận khóa và xóa. api.mjs trả avatar đang trang bị. cloud/live-presence.mjs ưu tiên Online đang làm bài, Online chưa mở bài, Offline mất tín hiệu, Offline khác. Trong mỗi nhóm, người hoạt động gần nhất đứng trước. Không thay đổi schema.

Đã kiểm tra npm run build, npm run check, node --test *.test.mjs (9 đạt, gồm live-presence.test.mjs và reward-management.test.mjs), git diff --check, Chromium 360–1920 px với SQLite tạm. Chưa deploy hay kiểm thử trên D1.

## 14. Quản lý bài làm · 14/12/2026

Nhánh phuchuu, nền 2df7c32. Giao diện trong frontend/submission-manager.tsx, app.tsx, shared.tsx, public/style.css và public/app.js. Bảng và chi tiết cập nhật khi có sự kiện hoặc sau 5 giây lúc tab hiển thị. Có chế độ toàn màn hình và xem từng câu. frontend/user-directory.tsx dùng nhãn Khóa.

api.mjs dùng ngày bắt đầu theo giờ Việt Nam, áp dụng bộ lọc cho thống kê, lựa chọn và xuất. Menu xóa theo tài khoản hoặc toàn bộ vẫn áp dụng cho mọi lượt thuộc phạm vi đó và có xác nhận riêng. frontend/submission-export.ts dùng fflate để xuất XLSX theo bộ lọc trên mọi trang. package.json và package-lock.json đã đổi, chạy npm.cmd ci khi đồng bộ. Không thay schema.

Kiểm tra npm run build (Vite cảnh báo kích thước app.js trên 500 kB), npm run check, node --test *.test.mjs gồm submissions.test.mjs, git diff --check. Đã kiểm tra Chromium 360–1920 px với SQLite tạm, phân trang, xem từng câu, cập nhật tiến độ, xác nhận và hủy xóa, mở lại file Excel. Chưa kiểm thử D1 hay deploy.
