# Learning 1.0

Gói mã nguồn ngày 03/12/2026. Bản phát hành dùng Node.js, SQLite và giao diện web tiếng Việt hỗ trợ cài PWA. Cấu hình Cloudflare Pages/D1 đi kèm để duy trì tương thích với hệ thống đang vận hành.

## Cài và chạy trên Windows

1. Giải nén ZIP vào một thư mục có quyền ghi. Mở PowerShell trong thư mục `on-tap` và chạy `.\setup.cmd`. Cần Internet để tải phụ thuộc. Trình cài kiểm tra Node.js từ 24.2 và npm, dùng WinGet để cài Node.js LTS khi cần, cài phụ thuộc theo lockfile rồi kiểm tra cú pháp.
2. Chạy `.\chay-local.cmd` và mở `http://127.0.0.1:3000`. Giữ cửa sổ đang chạy máy chủ, nhấn Ctrl+C để dừng. SQLite tạo dữ liệu ban đầu từ ngân hàng câu hỏi đi kèm khi khởi động lần đầu.
3. Khi thử trên máy cá nhân, xem tài khoản mẫu trong [README local](README.md). Để tạo riêng tài khoản admin, đặt biến môi trường `STUDY_ADMIN_PASSWORD` trước lần chạy đầu tiên với database mới. Mật khẩu này chỉ dùng lúc khởi tạo.

Trên Linux có sẵn Node.js từ 24.2 và npm, chạy lần lượt `npm ci`, `npm run check` và `npm start` từ thư mục `on-tap`. Khi cần giữ dữ liệu riêng, đặt `STUDY_DB` tới tệp SQLite của môi trường đó.

## Nội dung phiên bản

| Vị trí | Nội dung |
|---|---|
| [Bàn giao Learning](BAN-GIAO-LEARNING.md) | Quy tắc nghiệp vụ, API, các mốc triển khai và quy trình tự phát hành. Dùng phần cập nhật gần nhất khi đối chiếu với README lịch sử. |
| `public/` | Trang học viên và admin, giao diện chat, biểu tượng, hình ảnh, manifest và service worker cho PWA. |
| `api.mjs`, `server.mjs` | Đăng nhập, quyền học, chấm bài, kết quả, ôn sai, lịch, chat và máy chủ SQLite local. |
| `seed.mjs`, `study-questions.mjs`, `im-db-import.sql` | Ngân hàng câu hỏi và SQL khởi tạo lịch sử. Chạy local dùng seed tự động. |
| `cloud/`, `functions/`, `wrangler.toml` | Adapter, migration, API và bảo vệ trang admin trên Cloudflare. |
| `package.json`, `package-lock.json`, `setup.cmd`, `chay-local.cmd` | Phiên bản phần mềm, phụ thuộc và lệnh cài/chạy. |
| Thư mục cha của `on-tap` | Hai ảnh PNG nguồn minh họa kết quả Testing. |

Học viên có Training, Testing, Thi thử, đánh dấu câu, khôi phục lượt khi tải lại và ôn sai. Admin quản lý ngành, môn, câu hỏi, người dùng, kết quả và quyền gửi tin. Biểu tượng cài Learning đặt cạnh đồng hồ học viên. Bánh răng hồ sơ admin nằm cạnh nút đăng xuất.

Gói dùng để cài mới. Database đang sử dụng, các bản sao SQL trong `data/`, phiên đăng nhập, cache Wrangler và thư viện đã cài nằm ngoài ZIP. Chuyển tài khoản và lịch sử thực tế cần bản sao lưu riêng của đúng môi trường. Các PDF học liệu, ảnh Demo và một số tài liệu cũ được nhắc trong tệp bàn giao hiện thiếu trong workspace; ngân hàng câu hỏi có trong mã nguồn.

## Thiết kế đề xuất cho phòng thi 100 máy

Định hướng tiếp theo gồm giao diện React + TypeScript + Vite, API Node.js + Hono, PostgreSQL, IndexedDB cho nháp và yêu cầu chờ nộp, HTTP cho thao tác ghi và SSE cho cập nhật trực tiếp. Phương án vận hành là Ubuntu Server LTS, Docker Compose và Caddy qua HTTPS trên mạng LAN. Các thành phần mới này thuộc lộ trình sau 1.0.

Khi triển khai lộ trình, mỗi lượt thi cần mã riêng để nộp lại an toàn. Phân biệt đáp án đã lưu trên máy, đáp án đã đồng bộ và bài đã được máy chủ xác nhận. Kiểm thử mất điện, mất mạng và 100 lượt nộp đồng thời trước khi dùng cho kỳ thi.
