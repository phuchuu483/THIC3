# Bật thông báo quản trị Học Vui

## Trên máy chủ

- Máy hiện tại đã có `.env.alerts` tại D:\THIC3. Giữ kín tệp này, không đưa lên Git hoặc gửi qua chat.
- Với máy chủ mới, cài Node.js từ 24.2, chạy `npm ci`, `npm run build`, sau đó chạy `node setup-alerts.mjs phuchuu0120@gmail.com` một lần nếu chưa có tệp. Giữ nguyên cặp khóa VAPID khi cập nhật để thiết bị tiếp tục nhận thông báo.
- Chạy `npm start`. Máy chủ tự cập nhật SQLite và đọc tệp khi khởi động. Biến môi trường đã đặt sẵn được ưu tiên.
- Với Cloudflare D1, sao lưu và áp dụng một lần `cloud/admin-alerts.sql` trên cơ sở dữ liệu đã có các bảng cũ. Sau khi có app_revision, chạy `cloud/admin-alerts-revision.sql`. Khai báo năm biến bên dưới trong môi trường Pages, lưu hai khóa bí mật bằng Secrets và triển khai cùng frontend đã build.

## Tin nhắn trên điện thoại

1. Dùng bản HTTPS, cài ứng dụng lên màn hình chính và mở từ biểu tượng đó.
2. Đăng nhập admin, bấm chuông → **Bật thông báo tin nhắn**, cấp quyền và bật huy hiệu ứng dụng trong cài đặt hệ điều hành.
3. Dùng tài khoản học sinh trên thiết bị khác gửi tin. Chạm thông báo để vào hộp thư. Số chưa đọc được đồng bộ khi mở ứng dụng và đọc tin. Một số thiết bị chỉ có dấu chấm. Đăng xuất sẽ ngắt đăng ký phía máy chủ cho phiên đó.
4. Máy chủ cần ADMIN_EMAIL, VAPID_PUBLIC_KEY và VAPID_PRIVATE_KEY. Địa chỉ localhost trên máy tính chỉ dùng để kiểm thử tại máy.

## Kết quả và email

- Chuông admin hiển thị bài Testing và Thi thử mới của học sinh. Training không gửi. Email hồ sơ của học sinh là tùy chọn, độc lập với nơi nhận thông báo.
- ADMIN_EMAIL là phuchuu0120@gmail.com. Điền RESEND_API_KEY và MAIL_FROM trong tệp cấu hình, dùng địa chỉ gửi thuộc tên miền đã xác minh với [Resend](https://resend.com/docs/api-reference/emails/send-email), rồi khởi động lại máy chủ.
- Khi cấu hình có hiệu lực, các thư đang chờ cũng sẽ được gửi. Thư chứa tên, tài khoản học sinh, môn, bài, kết quả, thời gian và mã bài làm. Kiểm tra người nhận trước khi bật.
- Hàng đợi exam_mail lưu tối đa 10 lần thử cho mỗi bài. Máy chủ Node kiểm tra mỗi 15 giây và khi có bài nộp. Trên Pages, các lần thử lại phụ thuộc vào lượt truy cập API phiên, thông báo hoặc sự kiện nộp bài. Nếu còn thư sau 10 lần thử, kiểm tra cấu hình và nhật ký nhà cung cấp trước khi xử lý thủ công.
