# Sao lưu Lumi D1 production

Worker riêng dùng binding DB của im-db. Không thay đổi website, lịch Windows hoặc dữ liệu production. Lịch 05, 11, 17, 23 giờ Việt Nam. Bản 17 giờ giữ 30 ngày, cuối tháng giữ 12 tháng, các giờ khác giữ 7 ngày. Bản thủ công giữ 30 ngày. KV giữ bản mã hóa đến hạn kể cả khi Drive chưa nhận. Khi Drive chưa xác nhận, lần chạy tiếp theo báo số bản đang chờ. Kiểm tra phục hồi trong bộ nhớ vào Chủ nhật lúc 17 giờ và mỗi lần chạy thủ công. Không bao gồm KV nội dung hay tệp media.

## Cấp quyền Drive một lần

Chạy `node storage/d1/local.mjs setup` trên máy quản trị đã cấu hình Google Drive Desktop, .env.storage và LumiBackup. Lệnh tạo Install-LumiD1.gs trong %LOCALAPPDATA%\LumiBackup. Giữ riêng tệp này vì có khóa nhận bản mã hóa và xác nhận Drive. Không chia sẻ dự án Apps Script. Không đưa bộ cài vào Git.

Trong tài khoản sở hữu thư mục Lumi, mở https://script.new, thay toàn bộ Code.gs bằng nội dung bộ cài, lưu và chạy installLumi. Xác nhận quyền Google. Kiểm tra có trigger syncLumi mỗi 15 phút và tin nhắn Telegram xác nhận Drive. Script kiểm tra SHA-256 sau khi đọc lại tệp. Mỗi ngày khoảng 18 giờ, chỉ đưa vào thùng rác các bản đã hết hạn có tên, ID và checksum khớp hồ sơ của script. Nếu đổi tài khoản, kiểm tra quyền thư mục trước khi chạy. Nếu gặp lỗi, xem Executions trong Apps Script và nhật ký Worker. Khi cả Worker hoặc bot ngừng hoạt động sẽ cần theo dõi độc lập.

## Vận hành trên máy quản trị

Giữ bản dự phòng ngoại tuyến an toàn của recovery.key. Worker chỉ nhận khóa dẫn xuất HKDF dành cho LumiD1-v1. d1-origin.txt cùng thư mục chứa URL Worker. Không đổi khóa gốc nếu chưa lưu khóa cũ. Khôi phục ra tệp SQLite mới trong thư mục riêng, không đồng bộ tệp giải mã lên Drive.

```powershell
node --test storage/d1/*.test.mjs
# Chạy trước khi triển khai thay đổi schema, dừng nếu không thành công
node storage/d1/local.mjs run
# Kiểm tra bản mới nhất đang chờ Drive
node storage/d1/local.mjs verify
# Dựng bản sao riêng, không ghi đè, không nạp vào production
node storage/d1/local.mjs restore "<duong-dan-ban.lumi>" "$env:LOCALAPPDATA\LumiBackup\kiem-tra.sqlite"
```

Trước khi cập nhật Worker, đối chiếu binding với wrangler.toml, kiểm tra KV và dùng wrangler deploy --config wrangler.backup.toml --dry-run. Chỉ triển khai khi được phép. Khi cần nạp lại bí mật, dùng node storage/d1/local.mjs secrets với đối số là đường dẫn tin cậy đến wrangler/bin/wrangler.js. Không chạy lệnh này với mã bên ngoài.

Bản sao logic gồm schema, hàng dữ liệu và sqlite_sequence. Không hỗ trợ bảng ảo hoặc số nguyên vượt giới hạn an toàn JavaScript. Kiểm tra lại khi thay đổi schema hoặc kích thước D1 tăng. Lệnh run là bước thủ công cho các đợt triển khai có đổi dữ liệu, chưa gắn với CI.
