# Lumi Agent Desktop · Windows x64

Dùng bản Desktop thay cho bản dòng lệnh. Cần Microsoft Edge WebView2 Runtime và .NET 8 Desktop Runtime x64. Đây là gói thử chưa ký số. Giải nén cả thư mục, giữ các tệp DLL cạnh LumiAgent.exe.

## Cập nhật Agent trong phòng LAN

Cài bản hỗ trợ cập nhật một lần trên mỗi tài khoản Windows học sinh sử dụng. Setup tự chọn **Phòng máy LAN • Tài khoản Windows hiện tại**. Giữ lối tắt Desktop do Setup tạo. Bản cũ, chế độ kết nối bằng mã máy và kiosk cũ không tự nâng cấp. Không cần chạy Agent bằng quyền quản trị.

Khi cài lại, Setup kiểm tra gói mới, thay lối tắt **Lumi Agent - Học sinh** và dọn các lối tắt trùng trỏ tới bản học sinh trong thư mục chương trình của tài khoản Windows hiện tại. Nên đóng Agent trước khi cài. Nếu Agent còn chạy, mở lại bằng lối tắt mới sau khi kết thúc phiên để dọn bản cũ. Thông tin ghép máy và bản nháp được giữ nguyên. Thư mục có tệp lạ, liên kết chuyển hướng hoặc tệp đang bị khóa được giữ lại để tránh xóa nhầm. Setup không dọn tài khoản khác hoặc tự gỡ cấu hình kiosk.

Sau mỗi lần nâng cấp qua LAN, Agent giữ bộ khởi chạy từ lần cài Setup và bản cập nhật đang chạy. Các bản cập nhật cũ hơn được dọn khi bản mới kết nối thành công. Deploy web hoặc cập nhật mã nguồn chưa phát hành gói ứng dụng Windows. Khi ứng dụng Windows thay đổi, giáo viên cần phát hành qua nút **Cập nhật Lumi Agent** trên máy giáo viên.

Sau khi kết nối, Agent kiểm tra ngay, khi máy chủ báo bản mới và khoảng 15 phút một lần. Agent chỉ tải tệp đã đổi, xác minh chữ ký danh sách bản phát hành và SHA-256 của từng tệp trước khi sử dụng.

Agent có chức năng tự khởi động lại sẽ chờ trang an toàn và ít nhất 10 giây không thao tác. Agent hoãn khi có bài đang làm, thi, nhập liệu, hộp thoại, trò chơi, khóa máy, trình chiếu hoặc chia sẻ đang hoạt động. Khi đủ điều kiện, bản mới chờ bản cũ đóng rồi mở lại. Windows không khởi động lại. Nếu lần chạy thử không kết nối được, lần mở sau quay lại bản đã dùng được. Nếu bản mới lỗi, sửa và phát hành một bản có số phiên bản cao hơn.

Khi cả hai bản Agent và máy chủ đều hỗ trợ chuyển phiên, lần tự khởi động lại sau cập nhật tiếp tục phiên học sinh còn hiệu lực trên cùng máy. Mã chuyển phiên chỉ dùng một lần trong 90 giây. Mở lại thủ công, đăng xuất, tài khoản bị khóa, hết hạn phiên, máy chủ khởi động lại giữa lúc chuyển hoặc kết nối lại quá muộn đều cần đăng nhập lại. Không lưu mật khẩu hay mã chuyển phiên vào tệp. Chuyển phiên không kéo dài thời hạn đăng nhập và không áp dụng cho admin.

Máy dùng bản tự cập nhật cũ cần mở lại Agent một lần sau khi tải bản hỗ trợ tự khởi động lại. Máy chưa hỗ trợ cập nhật cần cài bản nền mới. Mở lại Agent nếu máy vẫn đang chạy giao diện web cũ chưa có kiểm tra an toàn.

Trên máy giáo viên dùng tài khoản Windows đã tạo bản nền, mở **Admin → Lumi Play → Phòng máy → Cập nhật Lumi Agent**. Một lần bấm sẽ tạo bản mới từ mã nguồn cục bộ, ký, kiểm thử rồi phát hành tới toàn phòng. Nút này không tải mã từ Git. Mở **Trạng thái cập nhật** để phân biệt máy đã tải với máy đang chạy bản mới. Bản tự cập nhật đời đầu vẫn kiểm tra mỗi 15 phút và chưa báo phiên bản cho tới khi mở lại bản mới.

Lệnh tùy chọn cho người bảo trì nếu cần tạo cả bộ cài đầy đủ và phát hành cùng lúc

```powershell
.\classroom-setup\Build-Student.ps1 -PublishUpdate
```

Không có tham số này, script chỉ build và kiểm thử trong thư mục bin. Các thay đổi web vẫn theo quy trình build web. Máy chủ LAN đọc bản phát hành trong thư mục LumiLanPilot của tài khoản giáo viên. Khóa riêng được giữ trong Windows CNG, không nằm trong bộ cài. Mất khóa hoặc đổi máy ký cần cài lại bản nền. Chữ ký này dành cho gói cập nhật nội bộ, không phải chữ ký Authenticode của bộ cài. Bản phát hành cũ được giữ trên đĩa để phục hồi. Cập nhật .NET và WebView2 riêng nếu yêu cầu hệ thống thay đổi.

## Cài bằng Lumi-Agent-Student-Setup-x64.exe

1. Trên máy giáo viên, chạy bản máy chủ Lumi mới có chức năng cấp quyền thoát. Với phòng LAN hiện tại, dùng `chay-local.cmd` trong dự án sau khi kết thúc các ca đang chạy. Máy học sinh cần nằm trong danh sách IP được phép của phòng.
2. Mở Setup trong tài khoản Windows thường dùng. Setup tự cài và tạo biểu tượng **Lumi Agent - Học sinh** trên Desktop. Windows có thể yêu cầu quản trị viên xác nhận nếu thiếu .NET hoặc WebView2. Để chọn chế độ thủ công, giữ Shift cho tới khi cửa sổ Setup xuất hiện hoặc chạy với tham số `--advanced`. Máy còn cấu hình cũ sẽ hiển thị tùy chọn khôi phục.
3. Setup tự mở Agent và đóng cửa sổ cài đặt. Nếu Agent đang chạy, Setup giữ phiên hiện tại. Khi kết nối máy giáo viên, học sinh đăng nhập Lumi. Nếu máy trùng thông tin và không thể tự ghép, giáo viên kiểm tra **Admin → Lumi Play → Phòng máy → Chờ duyệt**.
4. Khi đã kết nối, cửa sổ học sinh không có thanh tiêu đề. Để cho học sinh ra ngoài, vào **Phòng máy**, chọn đúng máy, bấm **Cho phép thoát** và xác nhận. Trong vài giây Agent sẽ hiện **Thoát Lumi**. Quyền có hiệu lực cho lần mở hiện tại đến khi đóng ứng dụng hoặc bấm **Thu hồi quyền thoát**. Thay đổi có hiệu lực khi Agent nhận chính sách tiếp theo.
5. Nếu đang thi, hãy thu bài trước khi cấp quyền. Sau khi giáo viên thu bài, Agent vẫn ở toàn màn hình. Mất mạng không tự cấp quyền thoát. Nếu không khôi phục được kết nối, giáo viên có thể dùng chức năng đăng xuất của Windows. Lưu ý đăng xuất sẽ đóng các ứng dụng và có thể làm mất dữ liệu chưa lưu.

### Giáo viên chia sẻ màn hình

Mở **Lumi Play → Phòng máy** trong Chrome hoặc Edge trên localhost. Lọc danh sách máy nhận, kiểm tra số máy rồi bấm **Chia sẻ màn hình**. Chọn một thẻ, cửa sổ hoặc màn hình trong hộp thoại trình duyệt. Nên chọn riêng cửa sổ bài giảng để tránh lộ thông báo và thông tin học sinh. Giữ trang Phòng máy mở. Bấm **Dừng chia sẻ** trên trang hoặc thanh chia sẻ của trình duyệt để kết thúc.

Mỗi lần phát dành cho tối đa 60 phiên Agent đang kết nối khi bắt đầu. Máy đang khóa hoặc che sẽ nhận hình sau khi mở khóa. Agent tự trình chiếu toàn màn hình, ẩn thông báo Lumi và không hiển thị nút thu nhỏ. Khi giáo viên dừng phát, giao diện học tập trở lại. Muốn thêm máy mới, dừng rồi bắt đầu lại. Chưa truyền âm thanh.

Chọn **Cân bằng** khi trình chiếu thao tác. Với 16–60 máy, video VP8 nhắm tới 1600 × 900 ở 36 fps. Với ít hơn 16 máy, mức tối đa là 1920 × 1080 ở 60 fps. Chọn **Ưu tiên chữ rõ** khi đọc văn bản hoặc bảng tính để phát tối đa 1920 × 1080 ở 30 fps. Lumi giảm chất lượng khi nhiều máy nhận chậm và tăng lại khi mạng ổn định. Chỉ số fps trên trang admin là tốc độ phát, từng máy có thể nhận chậm hơn.

Với 60 máy, băng thông gửi video dự kiến ở mức cao nhất lần lượt là 186 và 264 Mbps, chưa tính chi phí mạng. Nên dùng Ethernet Gigabit cho máy giáo viên. Máy không hỗ trợ WebCodecs sẽ nhận ảnh JPEG dự phòng. Máy chủ chuyển tiếp video trong bộ nhớ và tự kết thúc khi mất tín hiệu điều khiển trong 8 giây.

### Mất LAN trong lúc làm bài

Máy giáo viên cần chạy bản web local mới với Hybrid, đồng bộ bài làm dở và chuyển phiên đã bật. Cài Agent mới cho học sinh. Khi mở Training, Testing hoặc Thi thử cá nhân, Lumi chuẩn bị một bản nháp tương ứng trên Production. Ca thi do giáo viên điều hành vẫn theo đồng hồ và quy trình thu bài của phòng thi.

Nếu mất LAN sau khi chuẩn bị xong và máy học sinh còn Internet, Agent kiểm tra tài khoản, đề, thứ tự đáp án và hạn làm bài trước khi chuyển việc lưu và nộp sang Production. Màn hình làm bài giữ nguyên. Lượt đang làm tiếp tục dùng Production đến khi kết thúc để tránh gửi hai nơi. Khi không xác nhận được đúng lượt, Agent giữ bài trên máy và thử lại.

Nếu cả hai đường đều mất, giữ cửa sổ mở. Khi phải mở lại, đăng nhập đúng tài khoản trên cùng hồ sơ Windows và mở lại đúng lượt còn hạn. Bản tạm gồm lựa chọn, đánh dấu và vị trí câu, được bảo vệ bằng Windows DPAPI. Agent xóa bản tạm sau khi xác nhận nộp và dọn bản quá 7 ngày khi đọc bản tạm. Thời gian mất mạng vẫn tính vào thời gian làm bài. Bản lưu tạm không thay thế xác nhận nộp bài của máy chủ.

### Xem trực tiếp và quản lý nhóm

Cập nhật cả máy chủ local và Agent học sinh. Trong **Phòng máy**, máy vừa kết nối được chọn tự động nếu phù hợp bộ lọc. Kiểm tra tên máy trước khi ra lệnh.

1. Bấm **Xem màn hình** trên một máy hoặc lọc phòng rồi bấm **Xem trực tiếp**. Bảng lấy tối đa 60 máy đang kết nối tại thời điểm mở. Đóng và mở lại bảng để thêm máy mới.
2. Mỗi trang hiển thị tối đa 6 máy. Học sinh bấm **Chia sẻ** để giáo viên xem nội dung học tập trong Lumi và có thể **Dừng chia sẻ** bất kỳ lúc nào. Nhấn vào hình để phóng to. Chuyển trang sẽ kết thúc chia sẻ của trang cũ. Giáo viên bấm **Dừng xem** hoặc chuyển tab để kết thúc. Máy chủ chỉ giữ khung hình mới nhất trong bộ nhớ tạm.
3. Tích từng máy hoặc **Chọn tất cả**. Lựa chọn được giữ khi chuyển trang, kể cả khi phóng to một máy. Kiểm tra số lượng trước khi gửi thông báo hoặc cấp quyền thoát. Thông báo hiển thị trong Agent đến khi học sinh bấm **Đã đọc** hoặc nhận thông báo mới.
4. **Về Lumi** đóng khung game trong Agent, không hủy vé hay xóa gán học sinh. Muốn chặn mở lại trò chơi, dùng **Chỉ Lumi** trong Phòng máy và đọc xác nhận trước khi áp dụng.

Chế độ Phòng máy LAN cài cho tài khoản hiện tại và tạo biểu tượng Desktop. Việc chặn đóng thông thường áp dụng trong Agent sau khi kết nối thành công.

## Windows Pro • Dùng tài khoản Windows hiện tại

Máy mới chỉ cần mở Setup. Setup tạo biểu tượng trên Desktop cá nhân, không tạo tài khoản, không bật Autologon hay Windows Startup.

Với máy đã dùng HocSinh, lưu công việc và sao lưu dữ liệu trước khi chuyển. Nếu dùng Assigned Access hoặc Shell Launcher, khôi phục Desktop cho kiosk cũ trước.

1. Ưu tiên đăng xuất hẳn HocSinh và đăng nhập tài khoản Windows ban đầu trước khi chạy Setup. Khi nhận diện lối tắt cũ, Setup chọn **Khôi phục Windows và cài Lumi LAN**. Bấm **Khôi phục**, cấp quyền quản trị. Setup yêu cầu Microsoft Autologon tắt tự đăng nhập của HocSinh và gỡ Startup của Lumi. Nếu công cụ yêu cầu, bấm **Disable** rồi đóng cửa sổ.
2. Nếu khởi chạy từ HocSinh, sau thông báo của Setup hãy đăng xuất hẳn, đăng nhập tài khoản ban đầu và mở **Lumi - Hoàn tất cài đặt** trên Desktop. Lối tắt này tiếp tục cài Lumi LAN cho tài khoản hiện tại.
3. Chỉ xác nhận xóa HocSinh nếu đó là tài khoản phụ của Lumi đã sao lưu. Thư mục hồ sơ vẫn còn nhưng có thể mất quyền truy cập dữ liệu mã hóa. Chọn Không để giữ tài khoản và tiếp tục mở Lumi. Nếu không còn dấu vết cài đặt cũ, Setup không tự đề nghị xóa theo tên.
4. Agent mới tự thử lại khi máy cũ còn hoạt động. Khi đăng ký tự động trùng tên và IP phù hợp, máy chủ chờ phiên cũ hết hạn và ngoại tuyến ít nhất 30 giây. Nếu không có bằng chứng chuyển đăng ký, hệ thống tạo bản ghi LAN riêng, giữ lịch sử gốc ở máy cũ. Khi IP trùng máy khác hoặc quyền đã bị thu hồi, kiểm tra **Phòng máy → Chờ duyệt** và đối chiếu mã trước khi ghép.

Trong **Phòng máy**, chọn máy để khóa hoặc mở thao tác trong Lumi. **Blank All** che nội dung Lumi trên các máy đang kết nối theo bộ lọc. Trong **Xem trực tiếp**, lệnh này áp dụng cho cả danh sách đang xem, kể cả các trang khác. **Mở khóa tất cả** gỡ cả hai chế độ. Cần Agent mới. Lệnh không khóa Windows, không dừng thời gian thi và tự hết hiệu lực sau 60 phút, khi đổi phiên hoặc mất chính sách máy chủ 15 giây.

Khi Agent kết nối, Windows báo mỗi lần Lumi mất trạng thái ứng dụng đang hoạt động. Alt + Tab và nhấp vào ứng dụng khác đều có thể tạo cảnh báo. Agent không ghi phím hoặc tên ứng dụng đích. Xem số lần trong ngày tại **Phòng máy**, chọn máy để xem thời điểm theo giờ Việt Nam trong **Rời Lumi hôm nay**.

## Phím tắt và chuyển động

Sau khi máy kết nối, Agent chặn các phím tắt đóng cửa sổ và điều hướng do ứng dụng nhận được khi chưa có quyền thoát, bao gồm Alt + F4, Alt + Space, Ctrl + W và F11. Esc vẫn dùng được để đóng hộp thoại học tập ngoài giờ thi. Trong phòng thi có thể chuyển câu bằng ← và →. Các phím chuyển ứng dụng hoặc mở giao diện Windows thuộc phạm vi chính sách thiết bị của trường.

Nếu nhân vật đứng yên, mở **Trang chủ → Cài đặt → Nhân vật**. Kiểm tra các nhân vật đã sở hữu đang bật. Khi Windows đang giảm chuyển động, chọn **Bật chuyển động nhân vật trên thiết bị này** nếu muốn sử dụng hoạt ảnh. Đóng bảng cài đặt để nhân vật tiếp tục hoạt động. Agent dùng phiên duyệt riêng tư, nên lựa chọn trên trình duyệt khác không tự đồng bộ và có thể cần chọn lại sau khi đóng Agent.

## Thử trên một máy Windows

1. Giữ đúng một server ở http://127.0.0.1:3000. Server dự án và server đi kèm bộ cài có kho dữ liệu riêng. Mã đăng ký ở server nào chỉ dùng trên server đó.
2. Chạy Thu-tren-may-nay.cmd cạnh LumiAgent.exe bản mới. Chế độ này dùng --local-pilot, tự mở Gateway tại 127.0.0.1:18765 sau khi xác thực. Không chạy thêm Gateway riêng. Đóng ứng dụng để dừng cả hai.
3. Dán mã máy 64 ký tự do Admin → Lumi Play → Phòng máy cấp. Chỉ chọn ghi nhớ trên tài khoản Windows dùng để chạy Agent. Đăng nhập bằng tài khoản học sinh đã được gán trên server.
4. Kiểm tra trạng thái Đã liên hệ ở Phòng máy. Nếu lỗi 403, kiểm tra lại mã và server cấp mã. Nếu cổng 18765 bận, kiểm tra phiên bản đang mở trước khi thử lại.

Đây là chế độ thử trong ứng dụng, không quản lý Internet toàn máy. Không áp dụng quy tắc tường lửa dành cho Gateway chạy riêng khi dùng chế độ này.

## Chế độ phòng thi

Chạy bản Agent mới cùng giao diện web Lumi mới. Trên máy học sinh, đăng nhập và giữ Agent mở. Trong mục Phòng thi, giáo viên tạo ca, chọn học sinh và bấm **Bắt đầu ngay** hoặc chờ giờ đã hẹn. Khi nhận trạng thái đang thi, Agent ẩn thanh công cụ và viền cửa sổ, đóng khung game và phủ màn hình hiện tại. Thời gian vé game vẫn chạy.

Học sinh chọn đáp án bằng chuột hoặc cảm ứng. Dùng ← và → để chuyển câu. Khi rà soát hoặc đã nộp bài, hai phím này cũng bị chặn. Agent khôi phục cửa sổ khi nhận lệnh **Thu bài** hoặc đến hạn. Nếu mất mạng, Agent dùng hạn cuối đã nhận. Việc gia hạn hoặc thu sớm cần kết nối lại. Kiểm tra bảng điểm trên máy chủ sau khi kết nối phục hồi.

Agent chỉ điều khiển cửa sổ của mình. Nếu trường cần giới hạn ứng dụng khác, quản trị viên có thể thử Windows Assigned Access dạng nhiều ứng dụng trên tài khoản học sinh riêng, cho phép Agent, WebView2 và các thành phần LAN cần thiết. Giữ tài khoản quản trị riêng để thoát và khôi phục. Thử trên một máy trước khi áp dụng toàn phòng. Bộ cài này không tự thay đổi chính sách Windows.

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
