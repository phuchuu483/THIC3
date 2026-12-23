# Lumi Agent • Bản thử phòng máy Windows x64

Chỉ dùng trên máy thử được trường cho phép, dưới sự giám sát của giáo viên. Cần Edge, .NET 8 Runtime x64 và Lumi có API Phòng máy. Gói không chứa khóa hoặc cơ sở dữ liệu. Đây là bản thử chưa ký số.

## Chạy trên một máy

1. Khởi động Lumi bằng `D:\THIC3\chay-local.cmd` trên máy thử. Vào http://127.0.0.1:3000 trong trình duyệt giáo viên. Nếu chạy trên máy khác, dùng HTTPS của máy chủ đã cập nhật mã mới, chứng chỉ hợp lệ, cổng 443. Địa chỉ 127.0.0.1 chỉ dùng được trên cùng máy.
2. Mở Admin → Lumi Play → Phòng máy → Đăng ký máy. Đặt tên duy nhất, giữ mã riêng cho giáo viên. Mã chỉ hiện một lần. Khi mất mã, thu hồi và đăng ký lại.
3. Giải nén trên Windows. Từ PowerShell ở thư mục giải nén, chạy `.\LumiAgent.exe --self-test`, sau đó `.\LumiAgent.exe --edge-check`. Kết quả cần có OK. Tùy chọn `.\Audit.ps1` chỉ đọc cấu hình tường lửa và chính sách proxy. Nếu trường có chính sách Edge bắt buộc, dừng lại khi kiểm tra không đạt. Không tắt chính sách sẵn có.
4. Mở LumiAgent.exe bằng tài khoản thường. Nhấn Enter để dùng Lumi cục bộ hoặc gõ chính xác địa chỉ HTTPS của trường. Nhập tên miền game được IT cho phép, ví dụ games.school.example, cách nhau bằng dấu phẩy. Không dùng ký tự đại diện. Bỏ trống để thử chế độ chỉ Lumi. Nhập mã máy khi được hỏi. Không gửi mã qua chat. Không dùng tài khoản admin trong cửa sổ học sinh.
5. Edge mở với hồ sơ riêng và chế độ InPrivate. Thanh trạng thái trong cửa sổ Agent báo kết quả. Giữ cửa sổ này mở, không để học sinh thao tác trong cửa sổ quản lý. Nếu Agent không xác thực được, kiểm tra địa chỉ và mã. Luôn thử một trang ngoài danh sách trước khi dùng.
6. Giáo viên gán đúng tài khoản học sinh vào máy trong 60 phút. Đây là gán thủ công, không nhận dạng được ai đang ngồi trước máy. Phiên Lumi Play của tài khoản khởi tạo từ thiết bị khác cũng có thể mở quyền cho máy đã gán. Gỡ gán trước khi đổi chỗ hoặc chuyển lớp.
7. Trong mục Trò chơi, thêm và duyệt một game HTTPS hỗ trợ nhúng. Thử trước với game được phép sử dụng chỉ có tài nguyên trên một tên miền. Học sinh mua vé hoặc dùng phút tặng. Chỉ tên miền chính xác của game web đang chơi, đã được IT cho phép, mới được mở. Trò chơi nội bộ và HTML không cần mở thêm mạng. Game dùng CDN, nhiều tên miền, yêu cầu đăng nhập hay bị nhà cung cấp chặn nhúng có thể không chạy.
8. Kiểm tra đổi game, bắt đầu kiểm tra, đăng xuất, dừng vé, hết hạn và nút Chỉ Lumi. Agent hỏi máy chủ mỗi khoảng 4 giây. Khi không thể xác thực, quyền bổ sung hết hiệu lực tối đa 12 giây sau lần kiểm tra thành công. Chỉ Lumi gỡ gán máy, không hoàn xu hoặc kết thúc vé. Để dừng cả trò chơi nội bộ dùng Giám sát → Dừng. Đã tải về hoặc đã lưu trong bộ nhớ đệm có thể vẫn hiển thị.
9. Kết thúc bằng Chỉ Lumi cho tất cả máy. Thu hồi mã khi ngừng dùng. Đóng Edge thử rồi nhấn Ctrl+C trong Agent. NetSupport và cấu hình mạng cũ vẫn giữ nguyên. Chương trình không tự khởi động, không lưu mã trên đĩa. Hồ sơ tạm LumiPilot- và LumiEdgeCheck- nằm trong thư mục tạm Windows.

## Giới hạn và điều kiện trước khi áp dụng toàn máy

Đây là proxy CONNECT trên loopback, kiểm tra tên đích yêu cầu và cổng 443, không giải mã TLS hay đọc nội dung. Không lọc đường dẫn, không xác thực từng trang bên trong tên miền. Kết nối ra ngoài của proxy dùng IPv4. Bản thử không ngăn trình duyệt khác, ứng dụng, kết nối trực tiếp, lưu lượng UDP hoặc người dùng tự đóng chương trình. Trạng thái đã liên hệ chỉ phản ánh yêu cầu đến API, không chứng minh tường lửa đang khóa.

Trước khi thay NetSupport, IT cần chuẩn bị tài khoản học sinh hạn chế, thiết bị được quản lý, chính sách ứng dụng, đường quản trị độc lập và quy tắc chặn đường ra trực tiếp ở tường lửa hoặc VLAN. Kiểm kê DNS, giờ hệ thống, cập nhật, chứng chỉ và dịch vụ quản trị cần giữ. Kiểm tra cả IPv4, IPv6, QUIC, chuyển mạng, khởi động lại và khả năng khôi phục khi mất kết nối. Bản này không thay chức năng xem màn hình hay điều khiển từ xa.

Mã nguồn ở classroom-windows. Build bằng dotnet publish classroom-windows -c Release --self-contained false trên Windows x64.
