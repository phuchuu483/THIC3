# Lumi · Lưu tài nguyên phòng máy

Chạy PowerShell tại D:\THIC3 trên máy giáo viên. Các lệnh sao chép chạy riêng với server. Chạy từng lượt, ưu tiên ngoài giờ học. Không cần cài thêm gì trên máy học sinh.

## 1. Kiểm tra trước

    npm.cmd run storage:preview

Lệnh chỉ đọc các file ảnh, âm thanh, video và model GLB trực tiếp trong public/assets có tên gồm chữ cái Latin không dấu, số hoặc dấu gạch ngang. Không lấy thư mục con, dữ liệu SQLite, thư viện ảnh KV, hồ sơ hoặc bài làm. Kiểm tra các file công khai trước khi sao chép. Hai file giống nhau chỉ chiếm một bản nội dung.

## 2. Google Drive

1. Cài [Google Drive cho máy tính](https://support.google.com/drive/answer/10838124?hl=vi) và đăng nhập tài khoản do trường quản lý. Tạo thư mục riêng Lumi trong Drive của tôi. Để quyền truy cập hạn chế. Dùng File Explorer sao chép đường dẫn thư mục trên máy.
2. Mở D:\THIC3\.env.storage bằng Notepad. Nếu máy khác chưa có file này, chạy lệnh dưới đây một lần.

       Copy-Item storage/config.example .env.storage

3. Điền đường dẫn thực tế. Ví dụ dưới đây chỉ minh họa ký tự ổ đĩa. Để Telegram tắt trong lần đầu.

       LUMI_DRIVE_DIR='G:\My Drive\Lumi'
       LUMI_MEDIA_LIMIT_BYTES=1000000000
       LUMI_TELEGRAM_ENABLED=0

4. Chạy lệnh sao chép.

       npm.cmd run storage:sync

5. Lưu giá trị snapshot gồm 64 ký tự. Kiểm tra trạng thái đồng bộ trong Drive và mở Drive trên web để xác nhận thư mục LumiMedia-v1 có file JSON tương ứng và thư mục objects. Thông báo Local copy verified chỉ xác nhận bản trên máy. Nếu Drive hết chỗ, giữ nguyên bản gốc và xử lý cảnh báo của Drive trước.

Giới hạn mặc định 1 GB chỉ tính kho LumiMedia-v1 trên máy, không kiểm tra hạn mức chung của tài khoản Google. Lượt sau chỉ ghi nội dung mới và kiểm tra lại các bản cũ. Không tự xóa bản cũ. Không chỉnh sửa hoặc đổi tên file trong objects.

## 3. Khôi phục thử

Chọn một thư mục đích chưa tồn tại. Thay MA_SNAPSHOT bằng giá trị ở bước 2.

    npm.cmd run storage:restore -- MA_SNAPSHOT D:\Lumi-KhoiPhuc

Kiểm tra số file và mở vài ảnh. Nếu báo lỗi hãy giữ riêng thư mục khôi phục dở và thử lại với thư mục mới sau khi kiểm tra đồng bộ Drive. Ứng dụng vẫn sử dụng public/assets. Không xóa tài nguyên gốc.

## 4. Telegram tùy chọn

1. Mở [BotFather](https://t.me/BotFather), dùng /newbot để tạo bot riêng. Thêm bot vào nhóm riêng của giáo viên và cho phép gửi tin. Không cần cấp quyền quản trị.
2. Trong .env.storage điền LUMI_TELEGRAM_TOKEN bằng token của bot. Không gửi token trong chat, không chia sẻ file hoặc đẩy lên Git.
3. Gửi /start@TenBot vào nhóm. Với bot mới chưa gắn webhook, chạy lệnh sau trong PowerShell để xem tên và ID các nhóm vừa gửi lệnh. Đối chiếu đúng nhóm. Nếu danh sách trống hãy kiểm tra tên bot và gửi lại lệnh.

       node --env-file=.env.storage --input-type=module -e "try{const r=await fetch('https://api.telegram.org/bot'+process.env.LUMI_TELEGRAM_TOKEN+'/getUpdates',{redirect:'error'});const d=await r.json();if(!d.ok)throw Error();for(const x of d.result){const g=x.message?.chat;if(['group','supergroup'].includes(g?.type))console.log(g.title,g.id)}}catch{console.error('Kiem tra token, webhook va ket noi')}"

4. Điền LUMI_TELEGRAM_CHAT_ID bằng ID nhóm, giữ dấu trừ. Đặt LUMI_TELEGRAM_ENABLED=1 rồi chạy lại npm.cmd run storage:sync. Kiểm tra tin báo số lượng file. Khi lỗi bot, bản sao trên máy vẫn được giữ. Đặt lại 0 để ngừng gửi.

Tài liệu [tạo bot](https://core.telegram.org/bots/tutorial) và [getUpdates](https://core.telegram.org/bots/api#getupdates).

## 5. Kiểm thử

    node --test storage.test.mjs
    npm.cmd run storage:bench

Benchmark dùng SQLite trong RAM và HTTP loopback, thử 3 lượt mỗi lượt 60 yêu cầu cùng ảnh. Không đo Wi-Fi, thời gian chấm bài hay việc Google Drive hoàn tất tải lên.

## 6. Lịch 17 giờ trên laptop giáo viên

Chạy trong tài khoản Windows đang đăng nhập Google Drive. Chọn một trong hai chế độ. Lệnh đầu chỉ sao chép tài nguyên. Lệnh thứ hai bật thêm bản sao mã hóa của toàn bộ SQLite local, gồm cả thông tin tài khoản, tin nhắn và bài làm. Chỉ dùng khi trường cho phép lưu bản sao tại tài khoản Google đang kết nối.

    powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File storage/schedule.ps1

    powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File storage/schedule.ps1 -IncludeDatabase

Lịch Lumi-Storage-Daily chạy trong phiên đăng nhập hiện tại. Laptop phải bật và ổ Drive phải sẵn sàng. Windows được cấu hình chạy bù khi có thể. Không khởi chạy thủ công khi lịch đang chạy. Để tắt lịch, dùng lệnh sau.

    powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File storage/schedule.ps1 -Disable

Khi bật sao lưu database, hãy cất thêm bản sao tệp %LOCALAPPDATA%\LumiBackup\recovery.key trên thiết bị ngoại tuyến an toàn, tách khỏi ổ Drive chứa bản sao. Mất khóa sẽ không thể khôi phục các bản đã mã hóa. Không gửi khóa qua Telegram hoặc đưa vào Git. Khóa trên laptop là tệp nhị phân trong thư mục giới hạn quyền Windows.

Mỗi lượt tạo một bản SQLite nhất quán, nén rồi mã hóa AES-256-GCM. Tệp .lumi trong LumiDB-v1 được đọc lại, giải mã và kiểm tra SQLite trước khi xác nhận. Dữ liệu tạm chưa mã hóa chỉ nằm trên laptop trong lúc xử lý. Kho database mặc định giới hạn 1 GB riêng, đặt qua LUMI_DB_LIMIT_BYTES. Khi đạt 80% sẽ cảnh báo trong báo cáo Telegram nếu đã bật. Khi vượt ngân sách, lượt sao lưu database dừng, tài nguyên vẫn được kiểm tra. Không tự xóa bản cũ.

Chạy ngay và xem 7 lượt gần nhất trong Admin → Trang chủ → Lưu trữ và sao lưu tại http://127.0.0.1:3000/admin. Nhật ký nằm trong %LOCALAPPDATA%\LumiBackup\history.jsonl. Thông báo Telegram chỉ có trạng thái và số lượng tệp.

    npm.cmd run storage:daily

Thay TEN_FILE bằng tên bản sao thực tế. Thư mục cha của đích phải có sẵn và tệp đích phải chưa tồn tại. Chỉ khôi phục ra thư mục bảo mật trên máy. Không khởi động bản khôi phục như máy chủ thứ hai vì nó chứa cả phiên đăng nhập và hàng đợi thông báo cũ.

    npm.cmd run storage:verify-db -- "G:\My Drive\Lumi\LumiDB-v1\TEN_FILE.lumi"
    npm.cmd run storage:restore-db -- "G:\My Drive\Lumi\LumiDB-v1\TEN_FILE.lumi" "$env:LOCALAPPDATA\LumiBackup\kiem-tra.sqlite"

Đây là sao lưu theo thời điểm. Chưa có đồng bộ hai chiều với database production. Xác nhận thêm trạng thái tải lên bằng Drive trên web.
