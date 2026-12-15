# Cấu hình giao diện theo ngành

**Cập nhật local 06/12/2026.** Hàng tiêu đề ngành được ghim ở đầu khung chỉnh sửa khi cuộn. **Lưu bản nháp**, **Lưu & Áp dụng** và menu **⋯** nằm cạnh tên ngành. Menu chứa **Hủy thay đổi** và **Khôi phục mặc định**. Khi khung hẹp, **Lưu bản nháp** cũng nằm trong menu. Dùng tab **Xem trước học sinh** để kiểm tra cấu hình hiện tại.

Trong sidebar admin, mở **Cấu hình giao diện theo ngành**, chọn ngành rồi chọn môn đại diện khi xem trước. Bản nháp, phiên bản xuất bản, nhân bản và rollback thuộc về ngành. Ngành chưa có môn vẫn chỉnh và lưu được cấu hình. Khi học sinh mở một môn, server ưu tiên bản đã xuất bản của ngành hiện tại. Nếu ngành chưa xuất bản, server dùng cấu hình cũ của từng môn. Xuất bản ngành với tùy chỉnh tắt sẽ đưa các môn về giao diện mặc định.

Migration local tự chạy từ `cloud/major-ui.sql`. API quản trị ngành dùng `GET /api/admin/ui/majors` và `POST /api/admin/ui/majors/{id}/{draft|publish|rollback}`.

## Tài liệu phiên bản cấu hình theo môn trước đây

# Học Vui · Cấu hình giao diện theo môn học

## Chạy trên máy local

Trong thư mục `on-tap`, dùng Node theo phiên bản trong `package.json`. Chạy `npm.cmd run build`, sau đó `npm.cmd start`. Nếu đang chạy server cũ, khởi động lại tiến trình đó. Mở địa chỉ local do server in ra, đăng nhập tài khoản quản trị và vào **Cấu hình giao diện (UI)** trên sidebar. SQLite tự chạy migration khi server khởi động. Không cần nhập lại dữ liệu môn học.

## Công việc của quản trị viên

1. **Thêm môn** bằng nút **Thêm môn học**. Điền biểu mẫu môn hiện có và chọn ngành. Môn mới xuất hiện trong danh sách cấu hình và dùng giao diện học tập mặc định. Vào **Quản lý người dùng**, chỉnh sửa tài khoản và chọn các môn tài khoản được học.
2. **Chọn môn** bằng danh sách hoặc hộp chọn trên điện thoại. Có thể tìm tên, lọc ngành, lọc trạng thái, hoặc chọn một môn nguồn rồi nhấn **Nhân bản cấu hình**. Khi nguồn có bản nháp, hệ thống sao chép bản nháp đó trước.
3. **Chỉnh giao diện** bằng sáu tab hoặc bảng Thiết lập nhanh. Chọn một gói sẽ nạp các giá trị mặc định của gói vào bản đang chỉnh. Chỉnh lời chào ở Tổng quan. Tab Banner & Background cho phép chọn hoặc bỏ banner, nền Desktop và nền Mobile. Tab Biểu tượng & Minh họa quản lý linh vật, biểu tượng môn, ảnh bài học và huy hiệu.
4. **Quản lý gói** ở menu **Gói chủ đề**. Chọn một gói làm mẫu, chỉnh màu, ảnh, bố cục và module. Ở tab Màu sắc & Chủ đề, nhập tên, mô tả, thumbnail rồi nhấn **Tạo gói từ cấu hình này** để tạo hoặc nhân bản. **Cập nhật gói đã chọn** sửa mẫu dùng chung. Muốn đưa thay đổi của mẫu tới một môn đã xuất bản, chọn lại gói trong môn đó và xuất bản phiên bản mới.
5. **Xem trước** ngay trong tab hoặc mở hộp xem trước rộng toàn màn hình. Chọn Desktop, Tablet hoặc Mobile. Bật so sánh để xem bản đã xuất bản và bản đang chỉnh. Preview dùng component Home thực tế, với số liệu tiến độ minh họa và tối đa sáu bài; các nút làm bài trong preview ở trạng thái không tương tác.
6. **Lưu bản nháp** để tiếp tục chỉnh trên máy khác hoặc chọn **Lưu & Áp dụng** và xác nhận tên môn. Học sinh nhận phiên bản mới khi mở lại môn hoặc tải lại trang. Mở **Tổng quan → Lịch sử xuất bản → Khôi phục** để tạo một phiên bản mới từ phiên bản trước. Thao tác khôi phục giữ lịch sử các phiên bản.
7. **Tắt giao diện tùy chỉnh** bằng công tắc theo môn hoặc trong Tổng quan, rồi **Lưu & Áp dụng**. **Khôi phục mặc định** chỉ thay đổi bản đang chỉnh cho đến khi lưu. Nếu trình duyệt có bản nháp từ phiên bản cũ, Tổng quan có nút nhập bản nháp đó.

## Kiến trúc và dữ liệu

React, TypeScript và Vite tiếp tục dùng các entry point hiện tại. API dùng chung nằm trong `api.mjs`. Local chạy Node HTTP với SQLite. Dashboard học sinh và Live Preview cùng render `Home`; mỗi môn dùng một cấu hình dữ liệu.

Migration `cloud/subject-ui.sql` tạo các bảng `ui_templates`, `ui_theme_packs`, `ui_assets`, `subject_ui_configs`, `subject_ui_config_versions`, seed bốn theme và thư viện hình. Khoá môn tham chiếu `courses.id`. Cấu hình, trạng thái các module và thứ tự widget được lưu bằng JSON. Phiên bản xuất bản chụp lại giá trị sau khi hợp nhất Base Layout, Theme Pack và tùy chỉnh môn. Bản nháp và bản xuất bản được lưu riêng. Trường revision phát hiện ghi đè giữa hai phiên quản trị. Rollback, ghi phiên bản và cập nhật cấu hình chạy cùng giao dịch.

Adapter cloud hiện có đã được bổ sung bảng. Nếu sau này chủ dự án sử dụng adapter D1, cần áp dụng `cloud/subject-ui.sql` và `cloud/subject-ui-revision.sql` cho database đã có `app_revision` trước khi dùng mã mới. Không có thao tác cloud trong đợt bàn giao.

| API | Công dụng |
| --- | --- |
| GET /api/admin/ui | Base Layout, gói, danh mục ảnh, trạng thái môn và lịch sử |
| POST /api/admin/ui/packs | Tạo hoặc nhân bản gói. Truyền id để cập nhật gói |
| POST /api/admin/ui/assets | Kiểm tra và lưu ảnh đã chuẩn hóa |
| POST /api/admin/ui/{course}/draft | Lưu bản nháp với revision hiện tại |
| POST /api/admin/ui/{course}/publish | Xuất bản và tăng version |
| POST /api/admin/ui/{course}/rollback | Phục hồi snapshot của version đã chọn |
| GET /api/ui-image/{id} | Phục vụ ảnh đã tải lên cho phiên đã đăng nhập |
| GET /api/courses/{id} | API Dashboard trả cấu hình đang áp dụng và dữ liệu học tập theo quyền học môn |

## Tài nguyên và module

Ảnh PNG, JPEG, WebP và GIF đầu vào giới hạn 5 MB. Trình duyệt chuyển về PNG tĩnh và thu nhỏ để phù hợp giới hạn request của hệ thống. Server kiểm tra header, kích thước, checksum và dữ liệu pixel trước khi lưu. SVG tĩnh tối đa 200 KB chỉ nhận các hình vector và thuộc tính trong danh sách cho phép, sau đó cũng được chuyển thành PNG. HTML, video nền và hoạt ảnh tải lên chưa được hỗ trợ.

Training, Testing, Thi thử, Ôn câu sai, Thống kê, Lịch luyện tập và Bảng xếp hạng Testing được nối với dashboard. Bảng xếp hạng theo điểm phần trăm trung bình các lượt Testing đã nộp trong môn. Có thể đổi thứ tự, ẩn widget hoặc thay đổi mật độ và số cột bài học. Khi quản trị viên khóa một chế độ, backend chặn yêu cầu bắt đầu mới; bài đang mở vẫn có thể gửi tiến độ và nộp qua API lượt làm. Lịch sử bài đã nộp được giữ lại. Các cờ điểm/xu, cửa hàng, trò chơi, đấu trường, cuộc thi, nhiệm vụ, chuỗi ngày học, trợ lý và thành tích mở rộng được lưu cho từng môn. Những module chưa có nghiệp vụ trong bản Learning này được ghi rõ ở mục Module mở rộng.

## Danh mục thay đổi

| Nhóm | File |
| --- | --- |
| Tạo mới · Backend và migration | subject-ui.mjs, cloud/subject-ui.sql, cloud/subject-ui-revision.sql |
| Tạo mới · Frontend | frontend/studio-model.ts, frontend/studio-preview.tsx, public/ui-preview.html |
| Tạo mới · Minh họa | public/assets/theme-banner-modern.jpg, theme-banner-smart.jpg, theme-banner-supply.jpg, theme-banner-stock.jpg (cùng thư mục) |
| Tạo mới · Kiểm thử và bàn giao | subject-ui.test.mjs, subject-ui.browser.mjs, BAN-GIAO-GIAO-DIEN-MON-HOC.md |
| Chỉnh sửa · Backend | server.mjs, api.mjs, cloud/database.mjs, functions/api/[[route]].js |
| Chỉnh sửa · Frontend | frontend/admin.tsx, frontend/app.tsx, frontend/course-studio.tsx, frontend/student.tsx, frontend/types.ts, public/style.css, public/_headers |
| Build lại | public/app.js |

## Kiểm thử local

- `npm.cmd run check` kiểm tra cú pháp và TypeScript. `npm.cmd run build` tạo bundle phục vụ bởi server.
- `node --test subject-ui.test.mjs` kiểm tra HTTP và SQLite trong RAM. Bao gồm phân quyền, hai môn khác theme, mặc định, bản nháp, xuất bản, từ chối revision cũ, rollback, upload hợp lệ/không hợp lệ, chặn module và nộp bài Testing.
- `node subject-ui.browser.mjs` chạy Chrome headless qua server thật với dữ liệu riêng. Kiểm tra trang admin ở 1600, 800 và 390 px, xem trước bản chưa lưu, lưu nháp, xuất bản, sao chép cấu hình qua UI và tải Dashboard học sinh. Trên hệ máy khác, đặt biến môi trường `CHROME_PATH` trỏ tới Chrome/Chromium.
- Cơ sở dữ liệu của lớp học không tham gia kiểm thử. Safari/iOS, thiết bị Android vật lý và D1 từ xa chưa được xác minh.


## Bộ minh họa admin

Thư mục `Asset UI admin` lưu 22 bản vẽ gốc. Trang admin dùng bản ảnh tối ưu trong `public/assets/studio-*`. Server local tự chạy `cloud/studio-art.sql` sau migration giao diện môn học để đăng ký thư viện và cập nhật hình mặc định cho bốn gói chuẩn. Bản nháp và phiên bản đã xuất bản được giữ riêng. Nếu dùng adapter D1 ở môi trường khác, cần áp dụng thêm migration này.

## Gói chủ đề và linh vật · 15/12/2026

Mở **Gói chủ đề**, chọn ngành và phạm vi, chọn nền, linh vật và màu. Xem trước có ba kích thước. **Đặt lại** bỏ phần đang chỉnh. **Gỡ chủ đề** xóa gói và lịch trong phạm vi đã xác nhận. Môn chưa đặt riêng dùng thiết lập ngành. Khi không có gói, hệ thống dùng giao diện cũ. Đã gỡ mục **Cấu hình giao diện** và nút **Nâng cao** khỏi trang quản trị. Dữ liệu cấu hình cũ vẫn được giữ. Gói mới thay banner khi đang có hiệu lực và được lưu riêng với lịch sử này.

- 12 nền, 9 linh vật có sẵn và 4 bộ trang phục. Sự kiện và chủ đề đặc biệt dùng lại các bộ theo mùa. Ảnh tải lên dùng nguyên trang phục trong ảnh. Chọn ảnh ngang cho chủ đề, PNG vuông trong suốt cho linh vật.
- Một gói thường và một khoảng ngày ưu tiên cho mỗi phạm vi. Theo giờ Việt Nam, lịch kết thúc sau ngày cuối. Tự đổi theo mùa vào đầu tháng 3, 6, 9, 12. Máy chủ tính lại khi tải dữ liệu môn. Học sinh đang mở trang tải lại để nhận thay đổi.
- Lưu cho cả ngành giữ các môn đặt riêng. Áp dụng gói thường cho toàn hệ thống thay cấu hình riêng. Lên lịch toàn hệ thống thay lịch riêng và giữ gói thường để dùng sau sự kiện.
- Local tự tạo bảng khi khởi động. Với D1 đã có app_revision, chạy cloud/major-ui.sql rồi cloud/theme-studio-revision.sql trước khi cập nhật ứng dụng. Không tự deploy.
- Kiểm tra bằng npm run build, npm run check và node --test *.test.mjs.
