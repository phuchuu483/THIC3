# Lumi Agent Desktop · Windows x64

Dùng bản Desktop thay cho bản dòng lệnh. Cần Microsoft Edge WebView2 Runtime và .NET 8 Desktop Runtime x64. Đây là gói thử chưa ký số. Giải nén cả thư mục, giữ các tệp DLL cạnh LumiAgent.exe.

## Thử trên một máy Windows

1. Giữ đúng một server ở http://127.0.0.1:3000. Server dự án và server đi kèm bộ cài có kho dữ liệu riêng. Mã đăng ký ở server nào chỉ dùng trên server đó.
2. Chạy Thu-tren-may-nay.cmd cạnh LumiAgent.exe bản mới. Chế độ này dùng --local-pilot, tự mở Gateway tại 127.0.0.1:18765 sau khi xác thực. Không chạy thêm Gateway riêng. Đóng ứng dụng để dừng cả hai.
3. Dán mã máy 64 ký tự do Admin → Lumi Play → Phòng máy cấp. Chỉ chọn ghi nhớ trên tài khoản Windows dùng để chạy Agent. Đăng nhập bằng tài khoản học sinh đã được gán trên server.
4. Kiểm tra trạng thái Đã liên hệ ở Phòng máy. Nếu lỗi 403, kiểm tra lại mã và server cấp mã. Nếu cổng 18765 bận, kiểm tra phiên bản đang mở trước khi thử lại.

Đây là chế độ thử trong ứng dụng, không quản lý Internet toàn máy. Không áp dụng quy tắc tường lửa dành cho Gateway chạy riêng khi dùng chế độ này.

## Trên máy giáo viên

1. Chạy chay-local.cmd tại D:\THIC3 và đăng nhập quản trị trên trình duyệt. Nếu server cũ chưa cập nhật, khởi động lại sau khi kết thúc các phiên đang học. Bản này cần backend và frontend mới cùng phiên bản.
2. Vào Admin → Lumi Play → Trò chơi. Mục “Giải trí vui vui” đang dùng trang chủ Poki có thể chuyển trực tiếp bằng “Duyệt cho Windows”. Để tạo mục mới, chọn Poki hoặc CrazyGames, chọn lớp, thêm cho Windows và duyệt. Chỉ duyệt sau khi kiểm tra nội dung, quảng cáo, liên kết và quy định của trường. Duyệt cả cổng game cho phép chọn nhiều trò bên trong.
3. Vào Phòng máy. Đăng ký máy mới hoặc dùng mã máy đã lưu của bản thử cũ. Mã mất thì thu hồi và đăng ký lại. Gán đúng học sinh trong 60 phút. Mã cấp quyền cho một máy, giữ riêng, không gửi vào chat.
4. Tab Cấu hình đặt điều kiện và giá vé. Tab Giám sát → Dừng kết thúc vé. Phòng máy → Chỉ Lumi thu hồi quyền vào cổng ngoài, đồng hồ vé vẫn tiếp tục chạy. Khi đổi học sinh hãy kết thúc phiên, đóng ứng dụng rồi gán lại.

## Trên máy học sinh

1. Mở LumiAgent.exe và điền máy chủ. Dùng http://127.0.0.1:3000 khi học sinh và server chạy cùng máy. Máy khác cần địa chỉ HTTPS hợp lệ đã cập nhật backend mới. Đừng nhập địa chỉ Poki vào ô máy chủ.
2. Giáo viên nhập mã và chọn ghi nhớ nếu phù hợp. Mã được bảo vệ bằng DPAPI theo tài khoản Windows hiện tại. Không dùng chung tài khoản Windows với người không tin cậy. Nút Đổi máy xóa bản lưu cục bộ. Thu hồi từ admin để vô hiệu mã.
3. Học sinh đăng nhập đúng tài khoản được gán trong ứng dụng, vào Lumi Play, chọn cổng game và mua vé. Nếu thiếu thời gian gán máy, nhờ quản trị viên gia hạn. Liên kết mở trực tiếp trong WebView2. Trình duyệt thông thường không hiện các vé này.
4. Về Lumi để đổi trò hoặc vào lại game. Thời gian không tạm dừng. Kết thúc yêu cầu xác nhận. Khi đóng ứng dụng thời gian vẫn tính theo máy chủ. Hãy kết thúc vé trước khi đóng vì phiên InPrivate không được giữ lại.
5. Ứng dụng kiểm tra quyền khoảng 3 giây/lần. Khi không xác minh được, cửa sổ trò chơi sẽ đóng. Thời hạn cục bộ tối đa 12 giây kể từ lần xác minh gần nhất. Nếu thiếu hình hoặc không mở được trò cụ thể, kiểm tra chính sách mạng, phần mềm quản lý phòng máy và khả năng tương thích của trò đó.

## Phạm vi

Ứng dụng giới hạn điều hướng trang chính, chặn cửa sổ bật lên, tải tệp và yêu cầu quyền của trang. Tài nguyên con, quảng cáo và nội dung bên thứ ba có thể tải theo website. Ứng dụng không quản lý Internet ngoài cửa sổ Lumi, không thay cấu hình Windows và không gỡ NetSupport. Không dùng như lớp kiểm soát mạng duy nhất.

Mã nguồn trong classroom-windows/Desktop. Dựng bằng dotnet publish classroom-windows/Desktop -c Release --self-contained false trên Windows x64. Kiểm thử tích hợp sau khi dựng web và cấu hình Debug bằng node classroom-windows/check-desktop.mjs và node classroom-windows/check-desktop.mjs --expire.
