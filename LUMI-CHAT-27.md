# Lumi Chat 2.7

Đường chạy trên Cloudflare Pages dùng handler hiện có của LMS. Trên server Node local, nút Nhắn tin cũ tiếp tục hoạt động. Tích hợp mới mặc định tắt. Không đưa ZIP, thư mục Khoa, thông tin tài khoản dịch vụ hoặc khóa ký vào Git, public hay biến VITE.

## Kiểm tra cục bộ

- Chạy `npm run build` rồi `npm run check`.
- Chạy `node --test lumi27.test.mjs` để thử API Pages, SQLite trong RAM và Chat mô phỏng với khóa mới sinh trong bộ nhớ.
- Chạy `node lumi27-browser-check.mjs` để thử giao diện React với Chrome và API giả lập ở hai chiều rộng. Đặt CHROME_BIN nếu Chrome nằm ở đường dẫn khác.

## Trước khi mở thí điểm

1. Xác nhận máy chủ Chat của trường, khóa công khai và tài khoản dịch vụ riêng với bên vận hành. Hợp đồng dùng issuer lumi-lms-school-27, audience lumi-chat-school-27 và lumi-revoke-school-27. Vé chứa mã và tên hiển thị, phạm vi cặp bạn cùng lớp và thời gian. Không ghi vé vào nhật ký. Không dùng khóa Guardian.
2. Dùng môi trường hạn chế truy cập và database thử riêng. Hai cấu hình Wrangler trong repo trỏ tới production ở phần triển khai chính, không dùng nguyên cấu hình đó để thử. Xác minh binding DB, các bảng users, sessions, attempts, club_people, club_links và club_config cùng cột users.chat_allowed. Sao lưu và kiểm tra khôi phục trước khi chạy sql/events25.sql và sql/admin27.sql. Các trigger có hiệu lực ngay khi cài.
3. Cấu hình LUMI27_LMS_ORIGIN đúng origin HTTPS đã đăng ký. Bản trường dùng https://learning-6os.pages.dev và Chat https://lumi-school27.mkhoi3241.workers.dev. Nếu thử ở origin khác cần đăng ký riêng, dùng khóa thử và kiểm tra đồng nhất địa chỉ Chat ở frontend, CSP và hai module backend.
4. Đặt secret LUMI27_PROD_PKCS8 riêng trên Pages và Worker lịch cùng môi trường. Chỉ Pages cần LUMI27_CHAT_USER và LUMI27_CHAT_PASSWORD. Không dùng tài khoản cá nhân. Worker retry27.mjs chạy mỗi phút, tối đa 12 tài khoản mỗi lượt, không cung cấp API HTTP. Kiểm tra cùng binding DB và bật LUMI27_ENABLED trên Worker trước Pages. Cờ LUMI27_ADMIN mở thêm công cụ quản trị.
5. Dùng hai học sinh giả cùng lớp đã kết bạn trong hai trình duyệt. Kiểm tra Cộng đồng → Bạn bè → Lumi Chat, đăng nhập cả hai phía, tin nhắn hai chiều, dùng lại vé, hết hạn, bỏ kết bạn, đổi lớp, Testing, đăng xuất. Kiểm tra Admin → Cộng đồng → Kiểm duyệt, duyệt/chặn đồng thời, nhật ký lumi_admin27 và hàng đợi lumi_outbox25. Xác minh thời hạn phiên với bên Chat. Quyền của phiên cũ có thể còn hiệu lực đến khi máy chủ nhận thu hồi hoặc phiên hết hạn.
6. Khi cần dừng, đặt LUMI27_ENABLED và LUMI27_ADMIN trên Pages về 0. Giữ Worker xử lý hết sự kiện tồn, phối hợp với bên Chat thu hồi phiên đang mở rồi mới tắt lịch. Không xóa hàng đợi, nhật ký hay dữ liệu chat cũ.
