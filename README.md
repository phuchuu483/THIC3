# Ôn tập Quản trị kho hàng — bản chạy local

Ứng dụng dùng **Node.js 24.2 trở lên** và SQLite tích hợp. Giao diện đăng nhập, trang học viên và trang quản trị dùng React + TypeScript với kiểm tra kiểu nghiêm ngặt. Vite biên dịch mã nguồn trong `frontend/` thành `public/app.js`.

Khi cài mới trên Windows, chạy `.\setup.cmd` từ thư mục này để cài phụ thuộc, kiểm tra TypeScript và biên dịch frontend. Sau khi sửa frontend, chạy `npm.cmd run check` và `npm.cmd run build`, rồi tải lại trang local.

## Chạy trên Windows

Mở PowerShell rồi chạy:

```powershell
Set-Location 'C:\Users\Nitro 5\Desktop\PhucHuu\on-tap'
.\chay-local.cmd
```

Lệnh khởi động tự tìm Node.js 24.2 trở lên, kể cả Node đi kèm Codex trên máy này. Để kiểm tra phiên bản được chọn, chạy `.\chay-local.cmd --version`.

Mở [http://127.0.0.1:3000](http://127.0.0.1:3000). Giữ cửa sổ PowerShell mở trong lúc sử dụng. Nhấn **Ctrl+C** để dừng. Khi đang sửa mã, có thể dùng `.\chay-local.cmd --watch` để tự khởi động lại khi thay đổi mã máy chủ.

Nếu cổng 3000 đang được dùng:

```powershell
$env:PORT = '3001'
.\chay-local.cmd
```

Mở cổng mới theo địa chỉ được in trong terminal. Để xem giao diện điện thoại ngay trên máy, dùng chế độ mô phỏng thiết bị trong công cụ dành cho nhà phát triển của trình duyệt.

## Tài khoản và dữ liệu mẫu

| Role | Tên đăng nhập | Mật khẩu local mặc định |
|---|---|---|
| Admin | `admin` | `1` |
| User | `user` | `UserLocal2026!` |

Chỉ dùng mật khẩu `1` để thử nghiệm local. Khi chạy trên loopback với database mặc định và không đặt `STUDY_ADMIN_PASSWORD`, máy chủ chuyển mật khẩu mẫu cũ của admin sang `1` và kết thúc các phiên admin cũ. Mật khẩu riêng được giữ nguyên.

Các tài khoản mẫu được tạo khi chạy lần đầu với thiết lập local mặc định. Muốn dùng mật khẩu admin riêng ngay khi tạo cơ sở dữ liệu, đặt biến môi trường `STUDY_ADMIN_PASSWORD` trước lần chạy đầu tiên. Với cấu hình này, hãy tạo tài khoản User từ admin. Đăng nhập có thể giữ phiên bằng cookie HttpOnly khi chọn ô ghi nhớ.

SQLite lưu mặc định tại `data/study.sqlite`. Các lần khởi động sau dùng lại dữ liệu. Có thể trỏ `STUDY_DB` đến một tệp khác để thử nghiệm trên dữ liệu riêng. Giữ tệp dữ liệu khi chuyển máy hoặc sao lưu.

## Luồng thử nhanh

1. Đăng nhập admin. Trong **Tên Môn**, có thể chỉnh số câu mỗi bài để xem trước cách chia. Trong **Câu hỏi**, thêm câu, mở hoặc tắt câu theo môn.
2. Trong **User**, tạo tài khoản và tích quyền truy cập môn. Tài khoản dùng được ngay. Bạn cũng có thể đăng nhập bằng tài khoản `user` mẫu để thử nhanh.
3. Vào trang người dùng, mở **Training** để nhận giải thích ngay. Mở **Testing**, thử đánh dấu một câu, tải lại trang và bấm **Tiếp tục**.
4. Nộp Testing, xem điểm và mở **Lịch sử Testing** của bài. Các câu sai có thể ôn ngay từ kết quả hoặc ôn theo bài từ khung **Các câu sai**.
5. **Thi Thử** cần ít nhất 50 câu đang mở của môn. Bản đầu có 8 câu minh họa soạn từ tài liệu. Để kiểm tra Thi Thử trên giao diện với dữ liệu của bạn, hãy bổ sung câu qua admin.

## Cấu trúc mã

- `server.mjs` — Máy chủ, kiểm tra quyền, SQLite, chia bài, điểm, lịch sử và dữ liệu ôn.
- `seed.mjs` — Câu hỏi minh họa cho lần khởi tạo đầu tiên.
- `public/app.js` — Màn hình và tương tác của người dùng, admin.
- `public/style.css` — Giao diện và layout cho desktop, điện thoại.
- `public/assets/` — Ảnh nền và hình minh họa kết quả đã tối ưu.

**Phạm vi bản đầu.** Ứng dụng hiện dùng để chạy local. Ngân hàng 200 câu và luồng Chat sẽ làm theo yêu cầu tiếp theo. Nền mèo dùng clip WebM ngắn dựng từ ảnh mẫu, với WebP dự phòng. Nhạc nền là âm thanh tổng hợp phát sau khi người dùng bật.
