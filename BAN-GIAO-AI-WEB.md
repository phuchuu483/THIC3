# Learning · Bàn giao cho AI trên web

## Tiến trình ngày 09/12/2026

- Đã kiểm tra Git trên máy Windows và bổ sung quy tắc bỏ qua dữ liệu local, bản SQL nhập ban đầu và các tệp cấu hình riêng.
- Đã khởi tạo Git local ở thư mục `on-tap`, chọn nhánh `main` và kiểm tra các đường dẫn bị loại khỏi commit đầu tiên. Đường dẫn kho và mã commit dùng để bàn giao được xác nhận sau khi push thành công.
- Các thay đổi local gần đây gồm quản lý bài làm, theo dõi học sinh online và bộ lọc. Bản sửa gần nhất cho dropdown sử dụng bộ chọn gốc trên mobile và đồng bộ trạng thái mở/đóng menu ngành học. Bản sửa đã qua build, kiểm tra TypeScript và kiểm thử Chromium ở bốn chiều rộng; kiểm tra trên iPhone thật còn chờ. Trạng thái production chưa được xác minh.

## Đưa bản local đầu tiên lên GitHub

1. Trên GitHub, chọn **New repository**, đặt tên `learning`, chọn **Private** và tạo kho trống. Bỏ qua các tùy chọn tạo README, license và .gitignore vì dự án đã có mã nguồn.
2. Mở PowerShell trên máy chứa dự án và chạy:

   ```powershell
   Set-Location -LiteralPath 'C:\Users\Nitro 5\Desktop\PhucHuu\on-tap'
   git init -b main
   git add .
   git diff --cached --stat
   git diff --cached --name-only -- data/ .wrangler/ node_modules/ im-db-import.sql .env .dev.vars
   ```

   Lệnh cuối phải trả về danh sách trống. Xem lại danh sách ở lệnh trước, đặc biệt các tài liệu, tài nguyên và ngân hàng câu hỏi mà bạn cho phép AI đọc. Nếu thấy tệp riêng, thêm đường dẫn vào .gitignore và dùng `git rm --cached -- "đường/dẫn/tệp"` để bỏ khỏi vùng chuẩn bị commit.

3. Tạo commit và kết nối kho. Thay `TEN_GITHUB` bằng tên tài khoản hoặc tổ chức sở hữu kho vừa tạo:

   ```powershell
   git add .gitignore
   git commit -m "Them ma nguon Learning va tai lieu ban giao"
   git remote add origin https://github.com/TEN_GITHUB/learning.git
   git push -u origin main
   git rev-parse --short HEAD
   ```

   Nếu Git hỏi danh tính tác giả, chạy `git config user.name "Tên của bạn"` và `git config user.email "Email GitHub của bạn"` trong thư mục dự án rồi chạy lại bước commit. Khi push, đăng nhập GitHub bằng trình duyệt nếu được yêu cầu.

4. Mở kho GitHub, kiểm tra nhánh `main` có tệp bàn giao này. Trong tài khoản ChatGPT web, vào **Settings → Apps/Plugins → GitHub**, kết nối tài khoản được phép đọc kho và chỉ chọn kho `learning`. Gửi tên kho, mã commit vừa lấy và nhiệm vụ cho AI. Nếu phiên chat không hỗ trợ kết nối GitHub, tải lên tài liệu này cùng các file nguồn liên quan.

## Bản đồ mã nguồn

| Khu vực | File hoặc thư mục |
|---|---|
| Giao diện React + TypeScript | `frontend/`; điều hướng và trạng thái trang trong `frontend/app.tsx` |
| Giao diện responsive, ảnh, PWA | `public/style.css`, `public/assets/`, `public/sw.js` |
| Quản lý bài làm và học sinh online | `frontend/submission-manager.tsx`, `frontend/online-students.tsx`, `cloud/live-presence.mjs` |
| API và database | `api.mjs`, `server.mjs` cho local; `functions/`, `cloud/` cho Pages và D1 |
| Hướng dẫn chi tiết | `README.md`, `BAN-GIAO-LEARNING.md` |

Local dùng Node.js từ 24.2 và SQLite. Trên bản clone mới, chạy `npm.cmd ci`, `npm.cmd run build`, `npm.cmd run check` và `node subject-ui.test.mjs`. Bài kiểm thử giao diện là `node subject-ui.browser.mjs` và cần Chromium. Frontend được build thành `public/app.js`; chỉnh file nguồn trong `frontend/` rồi build lại. Database học sinh, bản sao lưu và bộ dữ liệu nhập IC3 trong `data/` chỉ có trên máy chủ dự án; clone mới cần dữ liệu thử riêng cho các tác vụ đó.

## Phối hợp sau lần push đầu tiên

- Chủ dự án giao nhiệm vụ kèm nhánh hoặc mã commit, mô tả lỗi và kết quả mong muốn. Nếu thay đổi còn ở local, hãy commit và push lên nhánh làm việc trước khi yêu cầu AI web đọc.
- ChatGPT web có thể review và trả về phát hiện hoặc bản vá. Khi dùng Codex web có quyền sửa, tạo nhánh riêng theo nhiệm vụ và gửi pull request để đối chiếu và chạy thử tại local.
- Chủ dự án tự quyết định thời điểm deploy bằng Wrangler. Việc chia sẻ mã nguồn qua GitHub không yêu cầu thiết lập tự động deploy hoặc cấp quyền Cloudflare.

**Tin nhắn mẫu gửi AI web**

> Hãy đọc BAN-GIAO-AI-WEB.md trong kho learning tại commit [mã commit]. Nhiệm vụ của bạn là [mô tả]. Hãy kiểm tra mã nguồn liên quan và cho biết file, nguyên nhân, sửa đổi đề xuất và cách kiểm thử. Tôi sẽ tích hợp ở local và tự deploy.
