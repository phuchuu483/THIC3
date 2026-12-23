# Lumi Classroom • Thử trên một PC Windows x64

Mục đích là kiểm tra đường mạng của tài khoản học sinh trên máy được trường quản lý. Gói thử chưa ký số, cần .NET 8 Desktop Runtime x64 và WebView2 Runtime. Chỉ thử tại máy có giáo viên trực tiếp thao tác và có thể quay lại tài khoản IT. Không triển khai diện rộng hoặc gỡ NetSupport trước khi nghiệm thu. Không dùng trên máy có một tài khoản chung cho cả giáo viên và học sinh.

## Hai tài khoản Windows trên cùng máy

- IT quản lý cổng và có quyền khôi phục mạng. Dùng thư mục mà học sinh chỉ được đọc và chạy. Không chạy script quyền cao từ thư mục cho phép học sinh ghi.
- HocSinh là tên ví dụ cho tài khoản Windows cục bộ thường, không có quyền quản trị. Tên đăng nhập Lumi có thể khác. Tài khoản dịch vụ, tài khoản IT và các máy khác nằm ngoài phạm vi.
- Tường lửa thử nghiệm giới hạn kết nối đi trực tiếp IPv4 và IPv6 của tài khoản HocSinh, gồm cả LAN. Kết nối về chính máy vẫn dùng được. Tài khoản dịch vụ, proxy cục bộ khác, ứng dụng chạy dưới danh tính khác, nội dung tải sẵn và kết nối cũ có thể nằm ngoài phạm vi. Chưa thử quy tắc trên máy học sinh thật.

## Bước 1 • Kiểm tra khi chưa khóa mạng

1. Chuẩn bị Lumi theo HUONG-DAN.md. Với localhost, chạy chay-local.cmd trên cùng PC trong tài khoản IT. Với máy chủ trường, dùng HTTPS chuẩn trên tên miền công khai và phiên bản có API Phòng máy. Máy chủ nội bộ dùng IP riêng chưa được cổng hỗ trợ qua HTTPS. Tạo mã máy riêng, gán học sinh và duyệt trò chơi.
2. Từ phiên IT mở Gateway/LumiGateway.exe bằng quyền thường. Nhập máy chủ và mã máy. Đợi hiện “Sẵn sàng” ở 127.0.0.1:18765 và đúng tên máy. Không mở cổng LAN. Không đăng xuất IT, sử dụng Switch user.
3. Trong tài khoản HocSinh chạy Start-Classroom.cmd. Dòng tiêu đề cần có “Qua cổng nội bộ”. Nhập cùng máy chủ và mã máy. Mã phải do giáo viên nhập. Không mở LumiAgent.exe trực tiếp vì sẽ bỏ qua chế độ cổng. Thử học, mua vé, đổi trò và dừng. Cổng chỉ cho phép máy chủ LMS và tên miền của cổng game có vé cùng một số tên miền tài nguyên xác định. Không đảm bảo mọi game hoặc CDN đều chạy.
4. Đóng các ứng dụng đang dùng mạng, đăng xuất tài khoản học sinh. Quay lại tài khoản IT.

## Bước 2 • Thử tường lửa theo tài khoản

Mở Windows PowerShell x64 với quyền quản trị tại thư mục đã giải nén. Thay HocSinh bằng đúng tên tài khoản Windows cục bộ. Không tắt chính sách bảo mật nếu trường chặn script.

```powershell
.\StudentNetwork.ps1 -Student HocSinh -Mode Check
.\StudentNetwork.ps1 -Student HocSinh -Mode Pilot -Minutes 10 -WhatIf
```

Hai lệnh trên chỉ kiểm tra. Khi kiểm tra đạt và đã chuẩn bị đường khôi phục, quản trị viên có thể thử quy tắc thật trên máy thử. Lệnh sau hỏi xác nhận trước khi chặn.

```powershell
.\StudentNetwork.ps1 -Student HocSinh -Mode Pilot -Minutes 10
```

Giữ cửa sổ PowerShell và Gateway chạy. Chuyển người dùng sang HocSinh. Thử mở trang ngoài danh sách từ trình duyệt khác, kiểm tra Lumi trong Start-Classroom.cmd, thử Poki, CrazyGames, hết giờ, thu hồi vé và kiểm tra lại NetSupport. Xác nhận không có đường mạng trực tiếp ngoài ý muốn. Nếu một bước thất bại thì dừng thử. Thời gian thử tường lửa độc lập với thời gian vé. Sau khi gỡ quy tắc, Windows trở về chính sách cũ.

## Khôi phục

Thông thường script gỡ quy tắc khi hết thời gian, khi dừng bằng Ctrl+C hoặc khi cổng dừng. Nếu tắt máy, đóng cưỡng bức cửa sổ hoặc script gặp lỗi, quy tắc có thể còn trên máy. Đăng nhập lại tài khoản IT, chạy ngay trong PowerShell quản trị:

```powershell
.\StudentNetwork.ps1 -Student HocSinh -Mode Restore
```

Nếu tài khoản đã bị xóa, mở wf.msc → Outbound Rules và kiểm tra đúng quy tắc Lumi temporary student network của tài khoản đã thử. Chỉ xóa quy tắc đó. Không đặt lại toàn bộ firewall. Kiểm tra kết nối sau khi khôi phục rồi đóng Gateway.

## Trạng thái kiểm thử

Đã thử WebView2 và Gateway với máy chủ Lumi tạm, hai trang chủ, cảnh báo, hết hạn và giáo viên dừng. Kiểm tra PowerShell dùng mô phỏng. Chưa thay đổi tường lửa thật. Đây là bản thử theo người dùng, không thay cho kiểm soát toàn bộ mạng tại router hoặc VLAN.
