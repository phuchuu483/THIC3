# Bàn giao hệ thống Learning

**Cập nhật local ngày 05/12/2026.** Frontend của trang admin và học viên dùng React, TypeScript và Vite. Các thay đổi sau mốc phát hành ngày 03/12 được phát triển trên máy local. Chủ dự án tự deploy khi có yêu cầu phát hành.

## Bàn giao local ngày 05/12/2026

**Quản lý bài làm · 06/12/2026.** Mục mới nằm ngay dưới **Quản lý người dùng**. Admin có thể tìm tên hoặc tài khoản, lọc theo môn, chế độ và trạng thái, xem từng lượt cùng các câu trả lời đã lưu. Bài đã nộp có điểm và đáp án đối chiếu từ đề của lượt đó. Nút **Làm mới** tải lại dữ liệu. Màn hình rộng hiển thị danh sách cạnh chi tiết, màn hình nhỏ chuyển qua lại giữa hai phần. Mục **Lịch sử kết quả** vẫn phục vụ các thao tác quản lý lịch sử hiện có.

### Điều hướng và giao diện admin

Sidebar hiển thị theo thứ tự **Trang chủ → Quản lý môn học → Quản lý người dùng → Gói chủ đề → Gift code → Lịch sử kết quả → Cấu hình giao diện → Trang người dùng**. Nhóm **Quản lý môn học** mở ra ba mục **Tên ngành**, **Danh sách môn học** và **Câu hỏi**. **Quản lý người dùng** vẫn truy cập được khi thu gọn nhóm. **Cấu hình giao diện** áp dụng theo ngành. Xem thêm [bàn giao giao diện và bộ minh họa admin](BAN-GIAO-GIAO-DIEN-MON-HOC.md).

**Cập nhật local 06/12/2026.** Menu chuông admin có nút **Gửi thông báo** và danh sách **Thông báo đã gửi**, mới nhất ở đầu. Mỗi lần gửi hiển thị nội dung, thời gian, đối tượng và số người nhận. Nút chat nổi mở hộp thư. Menu avatar chứa **Thông tin admin** và **Đăng xuất**.

Lịch sử được lưu trong bảng `notice_history` cùng giao dịch gửi. SQLite local tự chạy `cloud/notice-history.sql` khi khởi động. Khi tự phát hành lên D1, chạy tệp SQL này sau `cloud/user-notices.sql` và trước khi cập nhật mã. Với dữ liệu cũ còn lưu, hệ thống gom các bản nhận trùng nội dung và thời điểm đến mili giây. Những bản này chỉ có số người nhận còn lưu, thiếu thông tin phạm vi ban đầu.

### Chat và số tin chưa đọc

Trong **Chuông → Thông báo đã gửi**, admin có thể **Sửa** nội dung hoặc **Xóa** một lần gửi. Khi sửa, người nhận giữ trạng thái đã đọc. Khi xác nhận xóa, lịch sử và các bản đã phát của lần gửi đó được xóa cùng nhau. SQLite local tự bổ sung liên kết theo lần gửi. Khi tự cập nhật D1, chạy `cloud/notice-edit.sql` một lần sau `cloud/notice-history.sql`. Nếu dữ liệu cũ có nhiều lần gửi trùng cả nội dung lẫn thời điểm và đã mất một phần danh sách người nhận, hệ thống báo xung đột để tránh thay đổi nhầm.

- Khi nhận tin mới, nút chat nổi hiển thị huy hiệu đỏ và viền nhấp nháy nhẹ. Với thiết bị chọn giảm chuyển động, huy hiệu vẫn hiện và hiệu ứng dừng. Số trên nút admin là tổng tin chưa đọc của admin đó. Nút chat học viên đếm tin admin gửi đến học viên.
- **Hộp thư người dùng** có số chưa đọc riêng bên phải từng người. Mở danh sách vẫn giữ nguyên số. Khi mở hội thoại và trang đang hiển thị, hệ thống đánh dấu đã đọc đến tin đã tải trong hội thoại đó. Các hội thoại khác giữ số riêng.
- Trạng thái được lưu theo tài khoản trong bảng `chat_unread`. Bộ đếm bắt đầu từ các tin gửi sau khi tính năng được cài đặt. Kết nối sự kiện máy chủ (SSE) cập nhật huy hiệu trong lúc sử dụng trang.
- Trong hội thoại, admin có thể **Tắt quyền chat** hoặc **Cho phép chat**. Học viên bị tắt quyền gửi vẫn đọc được tin.

### Gửi và nhận thông báo

Admin mở **Chuông → Gửi thông báo**, chọn một trong bốn thẻ phạm vi, nhập nội dung và kiểm tra **số người nhận dự kiến** trước khi gửi. Cũng có thể mở hội thoại của một học viên và chọn **Gửi thông báo** để điền sẵn người nhận.

| Phạm vi | Người nhận |
|---|---|
| Tất cả | Mọi tài khoản có vai trò user, kể cả tài khoản đang khóa. |
| Theo ngành | Người có quyền học ít nhất một môn thuộc ngành. Mỗi tài khoản nhận một lần dù có nhiều môn trong ngành. |
| Theo môn | Người được cấp quyền học môn đã chọn. |
| Theo người dùng | Một tài khoản user cụ thể. |

Hộp thoại xanh–kem có biểu tượng chuông, linh vật mèo đưa thư, dấu chọn trên thẻ đang dùng và nút **Hủy** cạnh **Gửi thông báo**. Bốn thẻ xếp thành hai cột trên điện thoại. Nội dung tối đa 2.000 ký tự. Nút gửi bị vô hiệu khi số người nhận dự kiến bằng 0. Máy chủ xác định lại danh sách tại thời điểm gửi, lưu trong một giao dịch và trả về số người nhận thực tế.

Trên trang học viên, **chuông cạnh đồng hồ** sáng màu vàng và hiển thị số thông báo mới từ admin. Bấm chuông để đọc nội dung, rồi chọn **Đánh dấu đã đọc** cho từng thông báo. Tin nhắn trò chuyện chỉ cập nhật nút chat. Trạng thái đọc thông báo được lưu trong bảng `user_notices`.

### Mã nguồn và kiểm tra local

| Vị trí | Nội dung |
|---|---|
| `frontend/app.tsx`, `frontend/admin-header-tools.tsx` | Sidebar, hộp thư, menu chuông, biểu mẫu gửi và danh sách thông báo học viên. |
| `frontend/shared.tsx`, `frontend/types.ts`, `public/style.css`, `public/assets/notice-postcat.png` | Biểu tượng, kiểu dữ liệu, bố cục responsive và hình mèo đưa thư. |
| `api.mjs`, `server.mjs` | Quyền gửi, chọn người nhận, lưu số chưa đọc, khởi tạo SQLite và phát sự kiện local. |
| `cloud/chat-unread.sql`, `cloud/user-notices.sql` | Hai bảng dữ liệu mới. Bản D1 còn dùng hai tệp `*-revision.sql` tương ứng, `cloud/database.mjs` và `functions/api/[[route]].js`. |
| `subject-ui.test.mjs`, `subject-ui.browser.mjs` | Kiểm thử API và thao tác trình duyệt cho admin và học viên. |

Từ thư mục `on-tap`, dùng PowerShell để build frontend, kiểm tra và chạy máy chủ local:

```powershell
npm.cmd run build
npm.cmd run check
node subject-ui.test.mjs
node subject-ui.browser.mjs
npm.cmd start
```

Mở [Learning local](http://127.0.0.1:3000). Lệnh build cập nhật `public/app.js`. Khởi động lại máy chủ khi thay đổi API hoặc cấu trúc SQLite. Để thử bằng tay, đăng nhập admin và học viên trong hai phiên trình duyệt riêng, gửi một tin chat và một thông báo đến cùng học viên, rồi đọc từng loại để đối chiếu hai huy hiệu.

**Kết quả đã kiểm tra:** API và trình duyệt local đã xác nhận các phạm vi gửi, số chưa đọc theo từng hội thoại và hoạt động độc lập của chuông với chat. Bài kiểm tra bố cục admin chạy ở chiều rộng 390, 800, 1600 và 2560 px. Sau các lần đổi vị trí menu cuối cùng, đã build và kiểm tra TypeScript thành công. Các mốc triển khai dưới đây là lịch sử phát hành trước đợt cập nhật local này.

Cập nhật ngày **01/12/2026**. Learning là website tiếng Việt để luyện tập và thi thử môn Quản trị kho hàng và tồn kho. Website đã triển khai trên Cloudflare Pages, có API, cơ sở dữ liệu, trang quản trị và trang học viên. Người dùng có thể sử dụng khi máy phát triển đã tắt. [Mở Learning](https://learning-6os.pages.dev)

## Bắt đầu trong session mới

> Tôi đang tiếp tục dự án Learning. Hãy đọc tài liệu này, mở thư mục `C:\Users\Nitro 5\Desktop\PhucHuu\on-tap` và đối chiếu mã liên quan trước khi sửa. Website chính dùng Cloudflare Pages `learning` và D1 `im-db`. Hãy thử thay đổi bằng dữ liệu preview trước khi cập nhật website thật. Yêu cầu tiếp theo của tôi là …

Nếu chuyển sang máy khác, cần mang theo mã nguồn `on-tap` và mở nó trong workspace mới. File bàn giao cung cấp ngữ cảnh. Database đang phục vụ người dùng nằm trên tài khoản Cloudflare của chủ dự án. Tài liệu không chứa mật khẩu, cookie phiên, khóa API hay nội dung chat riêng.

## Môi trường và mốc bàn giao

| Môi trường | Điểm truy cập | Nơi lưu dữ liệu |
|---|---|---|
| Production | [learning-6os.pages.dev](https://learning-6os.pages.dev), nhánh Pages `main` | D1 `im-db`, binding `DB` |
| Preview | [api-preview.learning-6os.pages.dev](https://api-preview.learning-6os.pages.dev), nhánh `api-preview` | D1 `learning-preview`, binding `DB`, có tài khoản thử riêng |
| Local | `http://127.0.0.1:3000` | SQLite `on-tap/data/study.sqlite`, có thể đổi bằng `STUDY_DB` |

Dự án Pages triển khai trực tiếp bằng Wrangler. Cấu hình tên dự án, ID của hai D1, ngày tương thích và thư mục xuất bản nằm trong `on-tap/wrangler.toml`. SQLite local, D1 preview và D1 production là ba kho độc lập. Sau khi chuyển dữ liệu, chỉnh trên máy chỉ ảnh hưởng bản local.

**Mốc chuyển dữ liệu.** Đã đối chiếu từng bản ghi của 11 bảng nghiệp vụ và kiểm tra khóa ngoại. Tại mốc chuyển có 1 admin, 3 user, 1 môn, 201 câu hỏi, 3 quyền môn học, 5 lượt làm bài (1 đã nộp, 4 đang dở), 149 bản ghi ôn câu sai, 5 tin nhắn và 2 bản ghi phiên đăng nhập. Các số này là ảnh chụp tại thời điểm chuyển và sẽ thay đổi theo hoạt động thật. Hệ thống bổ sung bảng kỹ thuật `app_revision` khi triển khai API.

**Mốc kiểm thử.** Bản production ngày 01/12 có mã triển khai rút gọn `d3fbf61a`. Đã kiểm tra trang chủ, tài nguyên, API phiên khách, chuyển hướng khách khỏi trang admin, từ chối yêu cầu thiếu quyền và đăng nhập sai. Đăng nhập thành công bằng hai vai trò, nộp bài, tra cứu kết quả, ôn sai và chat đã được thử trên preview bằng tài khoản thử. [Bản production tại mốc bàn giao](https://d3fbf61a.learning-6os.pages.dev)

**Cập nhật chức năng.** Bản `56bcdbcf` bổ sung số câu thi thử tùy chọn, `POST /api/admin/questions/bulk` và đặt lại toàn bộ lịch sử theo user. Ba thay đổi đã được kiểm thử trên preview với môn và tài khoản riêng.

## Trải nghiệm học viên

Trang chủ hiển thị theo môn đang chọn, lần lượt là **Tỷ lệ hoàn thành** (số bài đang mở đã đạt từ 90% ở Testing chia cho tổng số bài đang mở), **Số lần làm bài** (lượt Testing đã nộp) và **Số giờ làm bài** (tổng thời lượng từ bắt đầu đến kết thúc của các lượt Training, Testing, Thi thử đã nộp). Số giờ hiển thị làm tròn lên đến một chữ số thập phân, ví dụ 1,16 giờ thành 1,2 giờ. Các tỷ lệ phần trăm kết quả được làm tròn đến số nguyên gần nhất, từ 0,5 làm tròn lên. Việc xét đạt vẫn dùng điểm gốc.

**Bản source local ngày 02/12/2026, chờ chủ dự án deploy.** Training và Testing mở trên trang làm bài như Thi thử. Màn hình rộng đặt đáp án bên trái và danh sách câu bên phải. Trên màn hình nhỏ hai phần xếp dọc, trang cuộn tự nhiên kể cả khi đáp án dài. Trong Training, ô số câu dùng màu xanh cho đáp án đúng và đỏ cho đáp án sai sau khi chấm. Trong Testing và Thi thử, sau khi chọn một đáp án, dùng ↑/↓ để đổi lựa chọn, ←/→ để chuyển câu. Lịch sử Testing và Thi thử hiển thị bảng lượt làm bên trái (ngày giờ nộp, điểm, đúng/sai, thời gian) và kết quả của lượt đã chọn bên phải, xếp dọc trên điện thoại. Xem lại đáp án mở trên trang riêng, có danh sách số câu và phím ←/→. Lịch sử cho phép chọn cả dòng (hoặc Tab rồi Enter). Nút **Xem lại câu đã chọn** mở bản đề đã nộp, gồm lựa chọn, đáp án đúng, giải thích và trạng thái bỏ trống. Nút **Ôn lại câu sai** tiếp tục mở lượt ôn tương tác. Giao diện chuẩn bị trước yêu cầu đọc lịch sử và ôn tập khi người dùng trỏ chuột hoặc đưa tiêu điểm đến nút, còn lượt làm chỉ bắt đầu khi người dùng bấm.

Trong **Lịch luyện tập**, bấm vào ngày để thêm, sửa hoặc xóa ghi chú cá nhân (tối đa 2.000 ký tự). Khi mở ngày chưa có ghi chú, ô nhập để trống và không hiển thị câu ví dụ. Chấm màu đánh dấu ngày có ghi chú. Dữ liệu nằm trong bảng `calendar_notes`, khóa chính gồm user và ngày. Ghi chú dùng chung giữa các môn của cùng tài khoản. Migration D1 là `cloud/calendar-notes.sql`. API đọc theo tháng qua `GET /api/calendar-notes?month=YYYY-MM` và ghi theo ngày qua `PUT /api/calendar-notes/YYYY-MM-DD` với nội dung mới và nội dung cũ để đối chiếu.

Trang học lấy phiên, môn đầu tiên, tiến độ và ghi chú tháng trong một lần gọi `/api/session?study=1&notesMonth=YYYY-MM`. Khi chuyển câu, giao diện đổi ngay, ghi vị trí lần lượt ở nền và gộp các vị trí trung gian. Thao tác chọn đáp án cũng cập nhật lựa chọn và bộ đếm ngay trên giao diện. Hệ thống lưu lựa chọn cùng vị trí ở nền. Training chờ máy chủ chấm rồi hiện đúng/sai và giải thích. Nộp bài chờ các thay đổi đang lưu hoàn tất.

| Chức năng | Hành vi cần giữ khi sửa |
|---|---|
| Đăng nhập và hồ sơ | Hỗ trợ ghi nhớ đăng nhập. Bánh răng bên trái nút đăng xuất mở phần đổi họ, tên, tên tài khoản và mật khẩu. Học viên chỉ truy cập môn đang mở và được cấp quyền. |
| Trang môn | Hiển thị bài được chia tự động, tiến độ, kết quả Testing, lịch hoạt động, lượt đang dở và câu sai. Số bài của câu bằng `ceil(slot / size)`, với `size` do admin cấu hình cho môn. |
| Training | Có danh sách câu, số câu đã làm, đánh dấu và nút nộp như Testing. Training không có đồng hồ đếm ngược. Luyện theo bài, giữ thứ tự câu theo vị trí trong ngân hàng và đảo các lựa chọn cho mỗi lượt mới. Sau khi chọn, hiện đáp án và giải thích. Lựa chọn đã trả lời được giữ lại. Phải trả lời hết mới hoàn tất. |
| Testing | Mỗi lượt mới xáo trộn cả thứ tự câu lẫn các lựa chọn. Tiếp tục lượt cũ dùng lại đúng đề đã lưu. Thời lượng mỗi lượt bằng số câu thực tế nhân với số giây mỗi câu của môn (mặc định 90 giây/câu). Có chuyển câu, đánh dấu, tiếp tục lượt đang dở và nộp bài. Mốc hoàn thành bài là điểm Testing tốt nhất từ 90% cho nhóm câu tương ứng. |
| Thi thử | Chọn từ 1 đến tổng số câu đang mở trong môn. Mặc định là 50 hoặc toàn bộ nếu môn có ít hơn 50. Đề chọn ngẫu nhiên các câu khác nhau, thời gian 60 phút. Lưu câu hỏi, lựa chọn, vị trí, dấu đánh dấu, thời điểm bắt đầu và hạn nộp. |
| Ôn câu sai | Sai ở Testing hoặc Thi thử sẽ vào danh sách ôn, kể cả câu bỏ trống. Có thể ôn theo bài hoặc từ một lượt đã nộp. Trả lời đúng khi ôn sẽ gỡ mục tương ứng nếu nội dung câu còn khớp. |
| Kết quả | Lưu điểm, số câu, tỷ lệ, thời điểm và thời lượng. Lượt làm lưu bản chụp câu hỏi để còn xem được kết quả sau khi ngân hàng thay đổi. |
| Chat | Nút chat mở hội thoại với admin. Tiêu đề dùng họ tên hiển thị và hậu tố `(Admin)` khi xác định được admin. Hỗ trợ emoji và nhận tin khi khung chat đang mở. |

**Phím tắt.** Trong Training, Testing, Thi thử và Ôn câu sai, `←` về câu trước và `→` sang câu sau. Trên trang làm bài Training/Testing, `Enter` kích hoạt nút **Nộp bài** khi nút khả dụng, theo luồng xác nhận của giao diện. Trong ô chat, `Enter` gửi và `Shift+Enter` xuống dòng. Giữ xử lý bộ gõ tiếng Việt để Enter khi đang ghép chữ không gửi nhầm. Giao diện dùng ảnh nền tĩnh, có điều khiển âm thanh.

## Trang quản trị

| Mục | Chức năng và quy tắc |
|---|---|
| Tên Môn | Thêm/sửa tên môn, số câu mỗi bài, mở/khóa và xóa môn. Khi xóa môn, xóa cả câu hỏi, quyền môn, lượt làm và lỗi ôn của môn đó. |
| Câu hỏi | Sửa môn, nội dung, 2–26 phương án, một đáp án đúng, giải thích, nguồn và trạng thái. Nút **Thêm hàng loạt** cho phép dán nhiều câu cho một môn theo mẫu trong hộp thoại. API kiểm tra toàn bộ nhóm rồi ghi trong một giao dịch. Thùng rác xóa câu. Câu bị xóa được dọn khỏi danh sách sai và lượt đang làm. Lượt đang làm hết câu sẽ được xóa. Lịch sử đã nộp vẫn giữ bản chụp. |
| Bảng danh sách | Cột hiển thị mang nhãn **ID** theo yêu cầu số thứ tự. API sửa/xóa dùng khóa thật trong DB. Trên trang Tên Môn và Câu hỏi, `←` và `→` đổi trang khi không nhập liệu hoặc mở hộp thoại. |
| User | Tạo/sửa tài khoản, vai trò và quyền môn. Admin có thể đặt mật khẩu từ 1 ký tự cho tài khoản vai trò user khi tạo hoặc sửa. Đổi mật khẩu qua hồ sơ cá nhân có quy tắc riêng. Trạng thái mở/khóa và cột Hoạt động Online/Offline là hai thuộc tính riêng. |
| Xóa tài khoản | Thùng rác xóa tài khoản cùng phiên, quyền môn, lượt làm, câu sai và tin nhắn có liên quan. Có bước xác nhận. Admin đang đăng nhập được bảo vệ khỏi thao tác tự xóa. |
| Lịch sử kết quả | Xem các lượt đã nộp. Lọc theo người dùng và bài, tìm theo từ khóa, chọn 10/20/50 mục mỗi trang. Hiển thị thời gian, tên, bài, chế độ, điểm, thời gian làm bài. Xóa một lượt sẽ gỡ mục ôn sai chỉ thuộc lượt đó. Xóa tất cả theo user đặt lại mọi lượt đã nộp, đang dở, lịch hoạt động và danh sách ôn sai trên tất cả môn. |
| Chat và hồ sơ | Hộp thư admin có danh sách hội thoại theo người gửi, dùng họ tên hiển thị, cho phép trả lời và xóa cả hội thoại. Admin cũng có trang đổi thông tin và lối sang giao diện người dùng. |

Trình duyệt đang hiển thị trang kiểm tra phiên khoảng 30 giây một lần. Máy chủ xác định Online từ tài khoản đang mở, phiên còn hạn và hoạt động trong 90 giây gần nhất. Chat dùng Server-Sent Events (SSE). Bản local thông báo qua kết nối đang mở. Bản Cloudflare đọc thay đổi từ D1 khoảng 1,5 giây một lần trong lúc mở khung chat và cho trình duyệt kết nối lại định kỳ.

## Mã nguồn và đường đi của yêu cầu

Các đường dẫn dưới đây tính từ thư mục `on-tap`.

| Tệp | Khi nào cần mở |
|---|---|
| `public/index.html`, `public/app.js`, `public/style.css`, `public/assets/` | Giao diện, bộ lọc, bảng, hộp thoại, phím tắt, gọi API, hình nền và ảnh kết quả. `public/_headers` đặt header cho tài nguyên Pages. |
| `api.mjs` | Nghiệp vụ dùng chung cho local và Cloudflare. Kiểm tra phiên, quyền, tài khoản, chấm bài, lịch sử, ôn sai và xử lý các route. Bắt đầu ở `createApi` khi kết quả giữa hai môi trường khác nhau. |
| `server.mjs`, `chay-local.cmd` | Điểm vào local, Node HTTP, SQLite, tạo schema, khởi tạo DB mới, phục vụ tệp tĩnh, SSE và kiểm tra lượt hết giờ. |
| `functions/api/[[route]].js` | Điểm vào API trên Pages. Kiểm tra origin cho thao tác ghi, JSON, cookie, chat SSE rồi chuyển yêu cầu vào nghiệp vụ chung. |
| `functions/admin/[[page]].js` | Kiểm tra vai trò trước khi phục vụ đường dẫn admin trên Pages. Khách về trang đăng nhập, user về trang học. Khi đọc tên tệp có dấu ngoặc vuông trong PowerShell, dùng `-LiteralPath`. |
| `cloud/database.mjs`, `cloud/revision.sql` | Cầu nối SQL.js/WASM với D1 và các trigger quản lý phiên bản dữ liệu. |
| `cloud/attempt-progress.mjs` | Trên Pages, lưu chọn đáp án/chuyển câu bằng thao tác cập nhật có kiểm tra quyền, hạn nộp và phiên bản đề trực tiếp trên D1. Trình duyệt nhận thay đổi tiến độ và phản hồi Training. Khi lượt hết hạn hoặc đề thay đổi, API dùng luồng nghiệp vụ đầy đủ. |
| `seed.mjs`, `study-questions.mjs`, `im-db-import.sql` | Nguồn khởi tạo ngân hàng câu và SQL nhập ban đầu. Tài khoản thật, lịch sử và thay đổi mới nhất nằm trong database của từng môi trường. |
| `wrangler.toml`, `package.json`, `package-lock.json` | Cấu hình Pages/D1, phiên bản Node, script và phụ thuộc. |

**Cách ghi trên Cloudflare.** Pages lấy bản chụp các bảng nghiệp vụ từ D1 để chạy logic SQLite bằng SQL.js. Mỗi yêu cầu mượn riêng một bản chụp. Các lệnh ghi được gửi về D1 trong cùng một batch, kèm điều kiện phiên bản. Trigger tăng phiên bản khi bảng thay đổi. Nếu có xung đột, adapter tải lại và thử lại. Khi thêm bảng nghiệp vụ, cập nhật schema local, migration D1, danh sách bảng trong adapter và trigger tương ứng. Khi dữ liệu tăng mạnh, cần đo thời gian và bộ nhớ của bước tải bản chụp.

### Bản đồ API

Các đường dẫn có tiền tố `/api`. Cookie `study_session` là HttpOnly. Bản Cloudflare bật Secure. DB lưu mã băm của token phiên và mật khẩu dẫn xuất bằng scrypt kèm salt. Máy chủ kiểm tra quyền cho từng API.

| Nhóm | Đường dẫn và phương thức chính |
|---|---|
| Đăng nhập và hồ sơ | `POST /login`, `GET /session`, `POST /logout`, `POST /profile`, `POST /admin/profile` |
| Học theo môn | `GET /courses`, `GET /courses/{id}`, `GET /courses/{id}/history`, `GET/POST /courses/{id}/review` |
| Làm bài | `POST /attempts`, `GET/PATCH /attempts/{id}`, `POST /attempts/{id}/submit` |
| Quản trị | `GET /admin/data`, `GET /admin/activity`. Các nhóm `/admin/courses`, `/admin/questions`, `/admin/users` dùng POST để tạo, PUT/PATCH/DELETE theo ID để sửa, đổi trạng thái hoặc xóa. |
| Kết quả | `GET /admin/results` với `owner, lesson, search, page, limit`. `GET/DELETE /admin/users/{id}/results`. Xóa một lượt qua `DELETE /admin/users/{id}/results/{attemptId}` kèm thời điểm `ended` để đối chiếu. |
| Hội thoại | `GET/POST /chat`, `GET /chat/events`, `GET /admin/chats`, `GET/POST/DELETE /admin/chats/{userId}` |

### Bản đồ dữ liệu

| Bảng | Vai trò |
|---|---|
| `users`, `sessions`, `grants` | Hồ sơ và vai trò, phiên đăng nhập, quyền học theo cặp user–môn. |
| `courses`, `questions` | Môn, kích thước bài, vị trí câu trong môn, phương án, đáp án, giải thích, nguồn, trạng thái. |
| `attempts` | Bài đang dở và đã nộp. Lưu bản chụp câu hỏi, đáp án đã chọn, đánh dấu, vị trí, hạn nộp, kết quả và chữ ký nhóm câu. |
| `mistakes` | Mỗi mục gắn với user, môn và câu hỏi. Giữ bản chụp và lựa chọn sai để ôn lại. |
| `chat_messages` | Chủ hội thoại, người gửi, chiều trả lời, nội dung và thời điểm. |
| `question_id_watermark`, `user_id_watermark`, `course_id_watermark` | Ghi ID đã xóa cao nhất để khi tạo lại không dùng nhầm ID cũ mà dữ liệu lịch sử từng tham chiếu. |
| `app_revision` | Bảng kỹ thuật ở D1. Các trigger trong `cloud/revision.sql` cập nhật phiên bản sau khi thêm, sửa hoặc xóa dữ liệu nghiệp vụ. |

## Chạy, kiểm thử và phát hành

Mở PowerShell tại thư mục ứng dụng. Máy đã dùng Node.js 26, dự án yêu cầu từ 24.2. Wrangler 4.169.1 là phiên bản dùng cho lần triển khai đã kiểm thử.

```powershell
Set-Location -LiteralPath 'C:\Users\Nitro 5\Desktop\PhucHuu\on-tap'
npm.cmd ci
npm.cmd run check
.\chay-local.cmd
```

Lệnh cuối chạy website local đến khi nhấn Ctrl+C. `npm.cmd run check` kiểm tra cú pháp của `server.mjs` và `public/app.js`. Để thử thay đổi dữ liệu trên DB local mới, đặt `$env:STUDY_DB` thành đường dẫn tệp thử trước khi chạy. Sau khi sửa nghiệp vụ hoặc Functions, kiểm thử thêm trên preview.

**Phát hành preview.** Từ cùng thư mục, chạy lần lượt các lệnh sau. Nếu `whoami` báo chưa đăng nhập, chạy `npx.cmd --yes wrangler@4.169.1 login` rồi kiểm tra lại.

```powershell
npx.cmd --yes wrangler@4.169.1 whoami
npx.cmd --yes wrangler@4.169.1 pages deploy public --project-name learning --branch api-preview --commit-dirty=true
```

Dùng URL Wrangler trả về để kiểm tra đúng phiên bản vừa tải lên. Thử đăng nhập bằng hai vai trò, chặn user khỏi admin, chọn môn, tiếp tục lượt đang dở, nộp Testing, thi thử 50 câu, ôn sai, lọc lịch sử, gửi/nhận và xóa chat. Chạy các thao tác xóa bằng dữ liệu thử của preview. Khi bản preview đạt và cần phát hành, chạy:

```powershell
npx.cmd --yes wrangler@4.169.1 pages deploy public --project-name learning --branch main --commit-dirty=true
```

Mở tên miền chính, kiểm tra tài nguyên, `GET /api/session` khi chưa đăng nhập (trả `{"user":null}`), và `/admin` chuyển khách về trang đăng nhập. Sau đó kiểm tra phần vừa thay đổi theo đúng vai trò.

**Sao lưu trước khi sửa D1.** Lệnh dưới đây tạo bản sao SQL mới trong thư mục dữ liệu riêng trên máy.

```powershell
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
npx.cmd --yes wrangler@4.169.1 d1 export im-db --remote --output ".\data\im-db-$stamp.sql"
```

Bản `data/im-db-before-20261201-143956.sql` được tạo **trước** khi nhập tài khoản và lịch sử. Muốn sao lưu trạng thái đang vận hành, cần xuất bản mới. `im-db-import.sql` là dữ liệu khởi tạo. Quá trình deploy thông thường chỉ tải mã và tài nguyên từ `public` cùng Functions. Không chạy lại lệnh nhập SQL ban đầu khi chỉ cập nhật giao diện hoặc API.

## Tra lỗi từ triệu chứng

| Triệu chứng | Kiểm tra đầu tiên |
|---|---|
| PowerShell báo không nhận `npx.cmd` | Kiểm tra Node/npm đã cài và có trong PATH của cửa sổ PowerShell hiện tại. Dùng `Get-Command node,npx.cmd` để xem đường dẫn. |
| Wrangler báo không đọc được file SQL | Xem thư mục hiện tại bằng `Get-Location`, kiểm tra tệp bằng `Test-Path -LiteralPath`. Đường dẫn tương đối được tính từ thư mục đang đứng. |
| Trang tải được nhưng API lỗi hoặc trả HTML | Xem mã trạng thái và nội dung phản hồi của `/api/session`, deployment đang mở và binding `DB` của đúng môi trường. Deploy từ thư mục `on-tap` để Wrangler tìm thấy `functions/`. |
| “Không tìm thấy chức năng” | Đối chiếu phương thức và đường dẫn mà `public/app.js` gọi với route trong `api.mjs`. Kiểm tra giao diện và Functions đã lên cùng deployment. |
| Đăng nhập được trên máy nhưng dữ liệu khác trên web | Kiểm tra tên miền preview/production, tên D1 và binding. Lệnh Wrangler kiểm tra D1 thật cần có `--remote`. |
| D1 đã thay đổi nhưng API đọc cũ hoặc ghi lỗi phiên bản | Kiểm tra bảng `app_revision`, trigger của bảng vừa sửa và danh sách bảng trong `cloud/database.mjs`. Xem log đúng deployment trong Workers & Pages → learning → Deployments. |

## Học liệu và tài liệu cũ

Thư mục cha `PhucHuu` giữ 7 PDF chủ đề, 3 PDF chương Quản trị kho hàng – Tồn kho, ghi chú theo trang, ảnh demo và các bản bàn giao trước. Khi bổ sung câu hỏi, đối chiếu nội dung với trang nguồn, chọn một đáp án đúng và ghi lý do chọn. Có thể tra lại yêu cầu bố cục ở các ảnh `Demo*.png`.

- [Ghi nhớ tài liệu Quản trị kho hàng](../Ghi%20nhớ%20tài%20liệu%20Quản%20trị%20kho%20hàng.txt) lưu ghi chú học liệu.
- [Bàn giao dự án và mục lục theo trang](../Ban%20giao%20du%20an%20On%20tap%20Quan%20tri%20kho%20hang.md) giúp lần ngược từ chủ đề về PDF.
- [Bàn giao giao diện admin](../Ban%20giao%20giao%20dien%20admin.md) lưu các quyết định thiết kế ban đầu.
- [README local](README.md) hướng dẫn chạy bản trên máy. Các mô tả “chỉ chạy local”, “8 câu”, chat dự kiến và video nền trong tài liệu đời đầu đã được thay thế bởi phiên bản bàn giao ở đây.

## Phân cấp ngành, môn học và câu hỏi

Admin quản lý **Tên ngành → Tên môn → Câu hỏi**. Mỗi môn thuộc một ngành. Khi thêm câu hỏi lẻ hoặc hàng loạt, chọn môn theo nhãn ngành › môn. Sidebar của người học nhóm các môn được cấp quyền theo ngành. Chuyển môn sang ngành khác giữ nguyên ID môn, câu hỏi, quyền truy cập và lịch sử.

SQLite local tự thêm bảng `majors` và khóa ngoại `courses.major` khi khởi động phiên bản mới. Môn Quản trị kho hàng và tồn kho được xếp vào ngành **Logictics**. Các môn cũ khác, nếu có, được đưa vào **Chưa phân ngành** để admin phân loại. Chỉ xóa được ngành trống.

Khi quyết định triển khai lên D1 sau này, chạy `cloud/majors.sql` đúng một lần trên từng database, sau đó chạy `cloud/majors-revision.sql` trước khi phát hành code. Các bước này chưa được chạy trên Cloudflare.

## Cập nhật ngày 03/12/2026

- Trong **Admin → Tên môn → Chỉnh sửa**, admin nhập thời gian Thi thử theo phút (mặc định 60 phút) và thời gian Testing theo **giây/câu** (để trống dùng 90 giây/câu). Khi bắt đầu lượt Testing, hệ thống lấy số câu thực tế nhân với số giây mỗi câu. Ví dụ đã kiểm tra trên local: **20 câu × 90 giây/câu = 1.800 giây (30 phút)**. Khi tiếp tục lượt đang làm dở, hệ thống dùng thời hạn đã lưu lúc bắt đầu lượt.
- Lịch sử Testing và Thi thử có tìm kiếm theo các cột hiển thị, phân trang 10, 20 hoặc 50 mục. Ôn câu sai tải thông tin giải thích cùng danh sách câu để phản hồi ngay, rồi lưu lên máy chủ. Nếu lưu thất bại, giao diện thông báo và cho chọn lại.
- Trang đang mở kiểm tra phiên mỗi 5 giây và khi quay lại tab. Khi phiên bị thu hồi, trình duyệt trở về trang đăng nhập. Trang chờ hiển thị ảnh động DogRun.gif.

Trước khi deploy bản này, chạy tệp tạo bảng thời gian trên D1 của môi trường đích từ thư mục `on-tap`. Tệp có thể chạy lại. SQLite local tự tạo bảng khi khởi động.

```powershell
# Preview (nếu dùng)
npx.cmd --yes wrangler@4.169.1 d1 execute learning-preview --remote --file=cloud/course-timing.sql
# Production
npx.cmd --yes wrangler@4.169.1 d1 execute im-db --remote --file=cloud/course-timing.sql
```

Màn hình Ôn lại câu sai từ trang môn và lịch sử dùng bố cục Testing. Người học có thể chọn câu từ danh sách, đánh dấu trong lượt ôn, xem số câu đã trả lời và hoàn tất sau khi trả lời hết. Danh sách tô xanh câu đúng và đỏ câu sai.

## Deploy bản phân cấp ngành và thời gian Testing lên Cloudflare

Dự án Pages là `learning`, nhánh chính thức là `main`, database D1 là `im-db`. Chạy từng lệnh trong PowerShell và chờ thành công trước khi sang lệnh tiếp theo.

### 1. Mở thư mục và kiểm tra tài khoản

```powershell
cd "C:\Users\Nitro 5\Desktop\PhucHuu\on-tap"
npx.cmd --yes wrangler@4.169.1 whoami
```

Nếu chưa đăng nhập, chạy `npx.cmd --yes wrangler@4.169.1 login` rồi xác nhận trong trình duyệt.

### 2. Kiểm tra D1 đang ở phiên bản nào

```powershell
npx.cmd --yes wrangler@4.169.1 d1 execute im-db --remote --command="SELECT EXISTS(SELECT 1 FROM sqlite_schema WHERE type='table' AND name='majors') AS majors_table, EXISTS(SELECT 1 FROM pragma_table_info('courses') WHERE name='major') AS major_column;"
```

- Nếu nhận **0 và 0**, chạy lệnh sau đúng một lần để thêm ngành và gán môn hiện có.
- Nếu nhận **1 và 1**, bỏ qua lệnh ngay bên dưới và sang bước 3.
- Nếu hai số khác nhau hoặc truy vấn báo lỗi, dừng tại đây để kiểm tra trạng thái D1.

```powershell
npx.cmd --yes wrangler@4.169.1 d1 execute im-db --remote --file=cloud/majors.sql
```

### 3. Cập nhật phần đồng bộ ngành và cấu hình thời gian

Hai tệp ở bước này có thể chạy lại. Khi Wrangler hỏi xác nhận với database từ xa, nhập `y` rồi nhấn Enter.

```powershell
npx.cmd --yes wrangler@4.169.1 d1 execute im-db --remote --file=cloud/majors-revision.sql
npx.cmd --yes wrangler@4.169.1 d1 execute im-db --remote --file=cloud/course-timing.sql
npx.cmd --yes wrangler@4.169.1 d1 execute im-db --remote --command="SELECT c.name AS mon, m.name AS nganh FROM courses c LEFT JOIN majors m ON m.id=c.major ORDER BY c.id;"
```

Kiểm tra mỗi môn đều có ngành. Khi nâng cấp lần đầu, môn **Quản trị kho hàng và tồn kho** được gán vào **Logictics**. Các môn cũ khác vào **Chưa phân ngành** để admin sắp xếp sau. Nếu có môn có ngành `NULL`, kiểm tra dữ liệu trước khi deploy.

### 4. Phát hành và kiểm tra website

```powershell
npx.cmd --yes wrangler@4.169.1 pages deploy public --project-name learning --branch main --commit-dirty=true
```

Sau khi Wrangler báo thành công, mở [website Learning](https://learning-6os.pages.dev) và nhấn **Ctrl + F5**. Vào **Admin → Tên ngành** kiểm tra ngành, rồi vào **Tên môn** kiểm tra môn trực thuộc. Đăng nhập bằng tài khoản được cấp môn và kiểm tra sidebar, lịch sử làm bài. Với cấu hình 90 giây/câu, một lượt Testing mới gồm 20 câu có thời lượng 30 phút.

Tham khảo cú pháp chính thức trong [tài liệu D1](https://developers.cloudflare.com/d1/wrangler-commands/) và [tài liệu Cloudflare Pages](https://developers.cloudflare.com/pages/get-started/direct-upload/).


Thanh bên người dùng cho phép bấm tên hoặc mũi tên của từng chuyên ngành để thu gọn hoặc mở danh sách môn riêng. Mặc định các ngành đều mở. Khi đóng rồi mở lại mục Môn học, mỗi ngành giữ trạng thái đã chọn trong phiên trang hiện tại.

## Bookmark trong lịch sử Testing và Thi thử

Trong khung **Kết quả lượt làm**, nút **🔖 Bookmark (3)** xuất hiện khi lượt đang chọn có 3 câu đánh dấu. Nút nằm bên phải **Ôn lại câu sai** khi cả hai cùng hiển thị. Nếu lượt có 0 câu đánh dấu, giao diện ẩn nút Bookmark.

Bấm **Bookmark** để xem đáp án đã chọn, đáp án đúng và lời giải của các câu đã đánh dấu. Ví dụ, nếu đã đánh dấu câu 4, 12 và 18, danh sách hiển thị đúng ba số này. Dùng phím **← / →** để chuyển giữa các câu đó. Nút **Xem lại câu đã chọn** vẫn mở toàn bộ bài.

Danh sách và số đếm lấy từ `attempts.marks` của từng lượt. Bản cập nhật này chỉ cần deploy mã nguồn. Đã kiểm thử hai chế độ, trường hợp ẩn nút khi lượt Testing có 0 bookmark, điều hướng bằng bàn phím và quay về đúng lượt trong lịch sử.

Sau khi nộp Testing hoặc Thi thử, câu bỏ trống được tính sai, tô đỏ trong danh sách xem lại và ghi **Sai (bỏ trống)**. Trong lúc làm bài, nút đánh dấu và biểu tượng trên số câu phản hồi ngay. Bookmark dùng chung hàng đợi lưu với đáp án và vị trí câu. Khi người dùng bấm nộp, giao diện đợi lưu xong.

## Đánh dấu trong Training

Nút **Đánh dấu** giữ nguyên nhãn, chuyển nền xanh lá nhạt như đáp án đúng khi bật và hiện dấu trang vàng trên ô số câu. Bấm lần nữa để bỏ dấu. Training lưu theo tài khoản và ID câu hỏi, nên dấu xuất hiện lại trong lượt Training mới dù vị trí đáp án thay đổi. Testing và Thi thử lưu theo từng lượt.

Khi tải lại trang người học, mỗi tab mở lại đúng môn được cấp quyền và đúng lượt Training, Testing hoặc Thi thử còn đang làm, tại vị trí câu đã lưu. Bộ đếm dùng thời hạn cũ. Nếu lượt đã kết thúc, trang trở về môn học; nếu quyền môn bị thu hồi, trang chọn môn còn được cấp quyền.


## Deploy bản Bookmark Training và khôi phục lượt làm sau F5

Dự án Pages là `learning`, nhánh production là `main`, database là `im-db`. Nếu D1 chưa cập nhật cấp ngành và thời gian Testing, hoàn thành **các bước D1** trong mục [Deploy bản phân cấp ngành và thời gian Testing](#deploy-bản-phân-cấp-ngành-và-thời-gian-testing-lên-cloudflare) trước khi tiếp tục.

**1. Mở PowerShell tại thư mục dự án và kiểm tra bảng lưu bookmark.**

```powershell
cd "C:\Users\Nitro 5\Desktop\PhucHuu\on-tap"
npx.cmd --yes wrangler@4.169.1 d1 execute im-db --remote --command="SELECT COUNT(*) AS da_co_bang FROM sqlite_schema WHERE type='table' AND name='training_bookmarks';"
```

**2. Nếu kết quả là 0**, chạy lệnh dưới đây một lần. Tệp SQL tạo bảng và nhập dấu từ các lượt Training đã lưu. Nếu kết quả là **1**, chuyển thẳng sang bước 3.

```powershell
npx.cmd --yes wrangler@4.169.1 d1 execute im-db --remote --file=cloud/training-bookmarks.sql
```

**3. Sau khi D1 sẵn sàng**, phát hành mã nguồn.

```powershell
npx.cmd --yes wrangler@4.169.1 pages deploy public --project-name learning --branch main --commit-dirty=true
```

Nếu Wrangler yêu cầu đăng nhập, chạy `npx.cmd --yes wrangler@4.169.1 login`, xác nhận trên trình duyệt rồi chạy lại lệnh đang thực hiện.

**4. Kiểm tra trên [website Learning](https://learning-6os.pages.dev).** Mở một môn khác môn đầu tiên, bắt đầu Training, bấm **Đánh dấu** và chuyển sang câu tiếp theo. Sau khi lưu, nhấn F5 để kiểm tra đúng môn, lượt và câu. Quay lại câu đã đánh dấu để kiểm tra nút xanh nhạt và dấu vàng trên ô số câu. Với Testing hoặc Thi thử, kiểm tra đồng hồ tiếp tục theo thời hạn của lượt đang làm.

## Phát hành PWA và quyền chat ngày 03/12/2026

| Môi trường | Nhánh Pages | Bản đã phát hành |
|---|---|---|
| Preview | api-preview | [d36a0c15](https://d36a0c15.learning-6os.pages.dev) |
| Production | main | [bbb7950a](https://bbb7950a.learning-6os.pages.dev) |

Trên [Learning chính thức](https://learning-6os.pages.dev), trang học viên đặt biểu tượng tải xuống ngay bên trái đồng hồ. Nút mở hộp thoại cài của trình duyệt hoặc hướng dẫn cài. Trên iPhone dùng Safari → Chia sẻ → Thêm vào Màn hình chính. Trên Android dùng Chrome → Cài đặt ứng dụng. Khi mở Learning ở chế độ ứng dụng độc lập, giao diện ẩn nút cài. Trang đăng nhập và trang admin cũng ẩn nút này. Đăng nhập, làm bài, nộp bài và chat cần Internet.

Trong trang admin, bánh răng ngay bên trái nút đăng xuất mở Thông tin admin. Trong bong bóng chat, chọn học viên rồi bấm **Tắt quyền chat** hoặc **Cho phép chat**. Học viên bị tắt quyền vẫn đọc được hội thoại. Máy chủ kiểm tra quyền khi học viên gửi tin.

**D1.** Hai môi trường đã có cột `users.chat_allowed`. Production đã có các bảng cần thiết. Trước khi phát hành preview, đã sao lưu vào `data/learning-preview-before-20261203-155316.sql` và chạy lần lượt `cloud/majors.sql`, `cloud/majors-revision.sql`, `cloud/course-timing.sql` và `cloud/training-bookmarks.sql` trên `learning-preview`.

**Kiểm tra phát hành.** Đã chạy `npm.cmd run check`. Trên cả hai tên miền preview và production, đã đối chiếu nội dung HTML, JavaScript, CSS, manifest, service worker và bốn biểu tượng với bản local. API trả phiên khách và trang admin chuyển hướng khách đúng như dự kiến. Phạm vi kiểm tra trực tuyến lần này chưa gồm thao tác sau đăng nhập hoặc cài trên iPhone và Android thật.

## IC3 Spark Level 3 — bộ Training 2526OT

Ngân hàng local gồm 159 câu, giữ thứ tự bốn đề nguồn. Bài 1–3 có 42 câu mỗi bài, bài 4 có 33 câu. Mỗi câu có mã đề và số câu gốc để đối chiếu. Các câu phân loại được dựng thành bảng từng phát biểu. Hệ thống ghi nhận ngay khi học viên chọn đủ đáp án hợp lệ. Nút chuyển câu và phím mũi tên phải yêu cầu hoàn tất câu hiện tại. Mũi tên trái quay về câu trước. Một số câu ghép yêu cầu dùng mỗi phương án một lần, còn các dòng Có/Không được phép chọn giống nhau. Chấm điểm theo toàn bộ câu và khóa đáp án theo chế độ làm bài hiện tại.

Dữ liệu chuyển đổi nằm trong `data/ic3-spark-level-3.json`. Để nhập lại vào một cơ sở dữ liệu local đã có môn **IC3 Spark Level 3**, chạy `node import-spark-level3.mjs` tại thư mục dự án. Script dùng cùng biến `STUDY_DB` với máy chủ, kiểm tra vị trí và nguồn trước khi thêm và bổ sung diễn giải dễ hiểu cho các câu đã nhập còn nguyên nội dung và đáp án gốc. Các hình chứa logo nền trong đề gốc được thay bằng nội dung HTML hoặc emoji.

Trang **Câu hỏi** của admin có bộ lọc ngành và môn kết hợp với tìm kiếm. Trong bài làm, phím trái/lên quay về câu trước, phải/xuống chuyển câu tiếp theo. Với câu nhiều lựa chọn, học sinh bấm trực tiếp vào ô vuông. Diễn giải của bộ Spark ẩn mã tệp nguồn.

**Quản lý bài làm** hiển thị cả tài khoản học sinh và admin. Khi máy chủ ghi nhận lượt bắt đầu hoặc hoàn thành, trang quản trị đang mở nhận sự kiện và cập nhật danh sách, điểm và chi tiết. Màn hình tự đồng bộ lại khi quay về tab và định kỳ trong lúc mở. Chi tiết từng câu có các phương án, lựa chọn đã làm và diễn giải khi đã nộp.

## Quản lý bài làm và học sinh online (08/12/2026)

- Trong **Quản lý bài làm**, chọn 10, 20 hoặc 50 mục mỗi trang. Nút thùng rác xóa một lượt. **Xóa tất cả bài làm** yêu cầu xác nhận và tác động tới mọi trang, mọi tài khoản, kể cả bài đang làm và dữ liệu ôn câu sai.
- Trong **Học sinh online**, danh sách cập nhật mỗi 5 giây khi admin mở trang. Bài đang làm hiển thị môn học, chế độ và số bài nếu có. Tab làm bài gửi tín hiệu mỗi 15 giây khi đang hiển thị. Khi mất kết nối, tín hiệu bài làm hết hạn sau 35 giây và trạng thái online hết hạn sau 90 giây kể từ hoạt động gần nhất.
- Menu điều hướng, các bảng chọn và menu tài khoản/thông báo dùng chuyển động mở/đóng, có hỗ trợ tùy chọn giảm chuyển động của thiết bị. Trình duyệt dùng bộ chọn hệ thống sẽ sử dụng hiệu ứng của hệ điều hành.
- SQLite local tự tạo bảng theo dõi khi khởi động lại server. Nếu tự triển khai lên Cloudflare D1, chạy migration `cloud/live-attempt-tabs.sql` trên đúng database trước khi đưa phiên bản này lên.
Trang **Học sinh online** hiển thị tổng số học sinh trực tuyến, đang làm bài và chưa mở bài. Danh sách hỗ trợ tìm theo tên hoặc tài khoản, lọc theo môn, chế độ, trạng thái, chọn 10/20/50 học sinh mỗi trang và làm mới. Mỗi học sinh xuất hiện một lần dù mở nhiều bài.

## Dọn tệp local ngày 08/12/2026

Đã dọn các bundle Wrangler tạm và bản cài Playwright của nhóm script kiểm tra cũ trong `.wrangler`. Để chạy lại các script đó, từ thư mục `on-tap` chạy `npm.cmd install --prefix .wrangler/browser-test --no-save playwright-core@1.65.1`. Bài kiểm thử chính `subject-ui.browser.mjs` dùng Chromium trực tiếp.

Hai bản sao lưu preview có hậu tố `181054` và `181342` ngày 08/12/2026 trùng SHA-256 với bản được giữ tại `data/learning-preview-before-full-deploy-20261208-184347.sql`.
