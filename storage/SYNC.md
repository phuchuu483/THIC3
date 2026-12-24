# Đồng bộ lịch sử bài làm Lumi • Bản thử nghiệm

Ghép một máy chủ trường với một cơ sở dữ liệu D1 riêng. Các máy học sinh chỉ cần nộp bài trên Lumi. Tiến trình trên máy chủ trường gửi và nhận theo lô, tối đa 10 bài mỗi chiều. Khi laptop tắt, bản web vẫn có thể ghi bài vào D1 nếu đã cài bản hỗ trợ đồng bộ. Lần chạy tiếp theo sẽ đọc tiếp hàng đợi.

## Kiểm thử ngoại tuyến

Từ thư mục dự án, chạy `node --test sync.test.mjs sync-flow.test.mjs`. Dữ liệu giả dùng SQLite độc lập. Các bài kiểm thử không gọi Cloudflare.

## Thử trên môi trường riêng

1. Khởi tạo Lumi với STUDY_DB trỏ đến tệp thử riêng trên laptop. Dùng cùng bộ tài khoản và câu hỏi giả ở hai bên, cùng ID và thời điểm tạo tài khoản. Khởi động lại máy chủ local để cài bảng và trigger.
2. Dùng một dự án Cloudflare thử có DB riêng, đủ schema Lumi và cloud/revision.sql. Áp dụng storage/exchange.sql cho D1 thử trước khi nộp bài. Triển khai Functions của bản này trên môi trường thử.
3. Sao chép storage/sync.example thành .env.sync ở gốc dự án. Đặt STUDY_DB đúng tệp thử, LUMI_SYNC_ORIGIN là địa chỉ HTTPS không có dấu / cuối. Kiểm tra biến môi trường hệ thống vì chúng có thể ghi đè tệp. Tạo khóa ngẫu nhiên 32 byte bằng trình quản lý mật khẩu, biểu diễn bằng 64 ký tự hex viết thường. Đặt cùng LUMI_SYNC_KEY vào secret của Functions và .env.sync. Chỉ cấp quyền đọc cho người vận hành. Không đưa khóa vào Git hoặc ứng dụng học sinh.
4. Để LUMI_SYNC_IMPORT=0 ở cả hai bên. Nộp một bài mới ở mỗi bên và chạy `npm.cmd run sync:once`. Bước này **đã truyền bài** gồm định danh học sinh, câu hỏi, đáp án và kết quả. Cờ 0 chỉ tạm giữ bài ở hộp nhận. Không dùng dữ liệu thật để thử.
5. Xem **Admin → Trang chủ → Đồng bộ bài làm và sao lưu** trên localhost. Trên D1 thử dùng `SELECT state,count(*) FROM lumi_inbox GROUP BY state`. Chờ gửi bằng 0 chỉ xác nhận bên kia đã nhận gói.
6. Bật LUMI_SYNC_IMPORT=1 riêng trên từng bên nhận khi sẵn sàng nhập lịch sử. Áp dụng lại cấu hình Functions và chạy `npm.cmd run sync:watch`. Dùng Ctrl+C để dừng. Khi rảnh tiến trình đợi khoảng 2 phút, khi lỗi thử lại sau 5 giây đến 5 phút. Muốn ngắt quyền đồng bộ, gỡ secret trên Functions.

## Đối chiếu

- pending đang chờ xử lý. accepted đã nhập. identity cần kiểm tra tài khoản, quyền học và khóa học. questions cần kiểm tra bộ đề. collision có bài cùng người, khóa học, chế độ và lúc bắt đầu. Giữ lại bản xung đột để kiểm tra thủ công. Không tự sửa con trỏ hoặc chuyển thẳng sang accepted.
- Chỉ chuyển các bài kết thúc sau khi cài hàng đợi. Không chuyển bài đang làm, sửa đổi hoặc xóa sau khi gửi. Một bài vượt giới hạn gói 900.000 byte sẽ dừng lô để kiểm tra.
- Với tài khoản chưa ghép ví, chỉ nơi nộp bài xử lý thưởng và thông báo. Khi thay database hoặc phục hồi từ bản sao, dừng tiến trình và đối chiếu lại hàng đợi trước khi kết nối.

## Ghép ví với máy chủ web trên môi trường thử

### Thao tác trong Admin trên laptop

Sau khi hoàn thành bước cấu hình 1 và 2 bên dưới, đăng nhập bằng admin tại http://127.0.0.1:3000 trên laptop, mở **Trang chủ → Đồng bộ bài làm và sao lưu → Quản lý ví học sinh**. Khung này chỉ có trên máy chủ local. Tệp .env.sync phải trỏ đúng database đang mở. Giao diện chỉ hiển thị địa chỉ HTTPS đã cấu hình, không nhận khóa hay địa chỉ tùy ý từ trình duyệt.

- Dừng sync:watch nếu đang dùng dòng lệnh. Bấm **Đồng bộ một lượt** để xử lý bài chờ gửi, hoặc **Bật tự đồng bộ** để chạy liên tục. Thao tác này đồng bộ cả hàng đợi bài làm, kể cả học sinh chưa ghép ví.
- Tìm theo tên hoặc ID, chọn tối đa 60 học sinh và bấm **Đối chiếu**. Máy chủ web nhận các định danh và mã đối chiếu ví. Bước xem trước chưa ghép ví. Xem từng lý do lệch trước khi xác nhận.
- **Xác nhận ghép** chỉ áp dụng cho các ví khớp. Kết quả xem trước hết hạn sau 5 phút. Nếu dữ liệu thay đổi, đối chiếu lại. Sử dụng bộ lọc **Cần kiểm tra** và nút **Làm mới ví** để kiểm tra sau khi đồng bộ.
- **Dừng tự đồng bộ** dừng lịch sau lượt đang chạy. Đóng trình duyệt không dừng lịch. Khi khởi động lại máy chủ local cần bật lại nếu chưa bật LUMI_SYNC_AUTOSTART. Nút dừng không hủy ghép ví.

### Máy giáo viên và phòng máy

- Đăng ký bằng PowerShell với tài khoản giáo viên qua `& .\storage\startup.ps1`. Tác vụ Lumi-Sync-Teacher chạy khi tài khoản đó đăng nhập Windows. Khi chưa có .env.sync hoặc các cờ chưa bật, tác vụ sẽ kết thúc mà không mở máy chủ. Để tắt tác vụ dùng `& .\storage\startup.ps1 -Disable`.
- Chỉ đặt LUMI_SYNC_AUTOSTART=1 sau khi kiểm tra đúng STUDY_DB, máy chủ HTTPS, khóa và hai cờ IMPORT, WALLET trên môi trường đã được duyệt. Tác vụ kiểm tra cổng 3000 trước khi chạy. Nếu đã có Lumi đang chạy, kiểm tra trạng thái trong Admin của phiên đó. Không chạy thêm sync:watch. Để tắt hẳn tự đồng bộ, đặt LUMI_SYNC_AUTOSTART=0 và bấm Dừng tự đồng bộ.
- Tại **Đồng bộ bài làm và sao lưu**, phần Phòng máy đọc tín hiệu từ Agent hoặc Gateway của các máy đã duyệt. Bảng cập nhật mỗi 5 giây khi mở. Mốc 20 giây thể hiện kết nối đến Lumi, không xác định máy đã tắt nguồn hay mất Internet.
- Khi đồng bộ thất bại hoặc ví phải chờ thử lại, Lumi dùng cấu hình Telegram trong .env.storage để gửi trạng thái chung. Mỗi tiến trình giới hạn một tin thành công trong 30 phút. Nếu Telegram mất kết nối, Lumi thử báo lại sau ít nhất 5 phút khi có lượt đồng bộ tiếp theo. Không gửi tên, mã máy, số dư hay bài làm.

### Sao lưu và khôi phục an toàn

Trước khi ghép qua Admin hoặc sync:pair, Lumi tạo và kiểm tra bản sao mã hóa trong `%LOCALAPPDATA%\LumiBackup\LumiDB-v1`. Cần có recovery.key của tài khoản giáo viên. Thiếu khóa hoặc vượt hạn mức riêng LUMI_PREPAIR_LIMIT_BYTES trong .env.storage (mặc định 1 GB) sẽ dừng ghép. Không xóa bản cũ tự động. Lịch sao lưu Drive 17 giờ hoạt động độc lập.

Trong **Khôi phục dữ liệu**, chọn **Tìm bản sao**, chọn tệp trên laptop hoặc Drive rồi **Kiểm tra bản sao**. **Khôi phục ra tệp mới** ghi SQLite đã giải mã vào thư mục riêng LumiBackup, không thay cơ sở dữ liệu đang dùng. Bảo vệ tệp này như dữ liệu học sinh. Trước khi chuyển sang bản phục hồi, dừng tự đồng bộ, lưu bản hiện hành và đối chiếu các bài nộp, ví, hàng đợi cùng con trỏ với máy chủ web. Không đồng bộ trực tiếp bản cũ khi chưa đối chiếu.

### Cấu hình ban đầu và cách chạy bằng dòng lệnh

1. Sao lưu hai database trước khi ghép. Dùng đúng một cặp database thử với tài khoản giả. Cài lại storage/exchange.sql ở D1, cập nhật Functions và khởi động lại máy trường bằng mã mới. Dừng mọi tiến trình đồng bộ cũ. Không chạy phiên bản cũ sau khi ghép.
2. Bật LUMI_SYNC_IMPORT=1 và LUMI_SYNC_WALLET=1 ở Functions và .env.sync. Đồng bộ hết hàng đợi lịch sử và kiểm tra các xung đột. Dùng cùng danh mục sản phẩm, khóa học và chính sách thưởng.
3. Dùng `npm.cmd run sync:pair -- 123` với 123 là ID học sinh thử. Lệnh so khớp ID, tên đăng nhập, thời điểm tạo, số dư, EXP, cấp, các ngày học, điều chỉnh chuỗi, ưu đãi và sổ thưởng trước khi ghép. Nếu khác, giữ nguyên dữ liệu để đối chiếu. Không tự cộng gộp hai số dư.
4. Chạy một tiến trình `npm.cmd run sync:watch` trên máy trường. Mở Admin → Trang chủ → Đồng bộ bài làm và sao lưu. Nộp bài khi mất mạng rồi kết nối lại. Xem kết quả trong Lịch sử và đối chiếu ví trên cả hai máy. Kiểm tra giao dịch mua trên web và số dư cập nhật tại trường sau lượt kiểm tra tiếp theo.

Ví đã ghép chỉ cho phép thay đổi trên web. Các thao tác dùng xu, đổi điểm, nhận quà, bảo vệ chuỗi và thay đổi vật phẩm thực hiện trên web. Giao dịch ở máy trường bị từ chối, không được tự gửi lại. Bài làm tại trường vẫn lưu khi mất mạng. Máy chủ tính thưởng một lần khi nhận bài theo chính sách hiện hành, dùng thời điểm kết thúc bài cho ngày học. Bài đến muộn không làm tính lại phần thưởng đã chốt trước đó.

Máy trường cập nhật số dư, EXP, cấp, chuỗi, ưu đãi Lumi Play và sổ thưởng theo lô tối đa 10 ví khi rảnh. Biên nhận chi tiết chỉ chuyển về cho bài nộp ở trường. Không đồng bộ kho hàng, phiên chơi, trạng thái đang đeo hoặc lịch sử đã xóa. Nếu có thay đổi phá vỡ lịch sử như thu hồi vật phẩm cũ, tiến trình giữ ví cũ và thử lại sau 5 phút. Kiểm tra bảng lumi_wallet_retry ở local để biết ID cần xử lý. Dừng worker không mở khóa ví đã ghép. Không xóa hàng đợi hoặc tắt khóa thủ công khi còn bài chưa xác nhận.
