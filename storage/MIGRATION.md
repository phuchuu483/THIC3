# Lumi · Kiểm tra trước khi đổi kho dữ liệu

## Tài nguyên công khai

- Chạy `npm.cmd run storage:audit` để đối chiếu public/assets với danh mục và từng tệp trong LumiMedia-v1 bằng SHA-256. Lệnh kiểm tra ổ Drive trên máy giáo viên. Trạng thái tải lên tài khoản Google cần kiểm tra riêng.
- `npm.cmd run storage:enable` tạo .env.media sau khi đối chiếu thành công. Khởi động lại máy chủ local để nạp cấu hình. Máy chủ ưu tiên bản local, chỉ đọc bản Drive đã kiểm tra khi tệp bị thiếu. Bản dùng lại nằm trong %LOCALAPPDATA%\LumiBackup\MediaCache. Với tệp lớn, lần dùng đầu phải tải xong và kiểm tra trước khi phục vụ từng đoạn.
- Đổi tên .env.media và khởi động lại để tắt. Khi cập nhật tài nguyên cần tạo danh mục mới và đối chiếu lại trước khi thay cấu hình. Phạm vi hiện tại là tệp công khai cấp đầu trong public/assets mà mirror.mjs hỗ trợ. Loại trừ KV, ảnh riêng tư, tệp phông chữ và các thư mục con. Không công khai thư mục Drive hoặc khóa khôi phục.

## Kiểm tra PostgreSQL

Từ D:\THIC3, dùng Node 26 và các gói của dự án. Chỉ dùng bản xuất SQL tin cậy do quản trị viên cung cấp. Không đưa bản xuất mới hay khóa kết nối vào Git.

- `npm.cmd run storage:pg -- data/study.sqlite` đọc SQLite trong một giao dịch chỉ đọc. PostgreSQL thử nghiệm chạy trong bộ nhớ bằng PGlite và đóng sau đối chiếu.
- `npm.cmd run storage:pg -- "đường-dẫn-bản-xuất.sql"` dựng nguồn D1 trong SQLite bộ nhớ rồi thực hiện cùng quy trình.
- `node storage/rehearse-d1.mjs "đường-dẫn-wrangler.js"` kiểm tra cấu trúc D1 production qua --no-data. Cần tài khoản Cloudflare có quyền đọc và thư mục LumiBackup riêng. Không chuyển bản ghi.
- Chỉ khi đã phê duyệt đích riêng và dữ liệu được phép chuyển, đặt LUMI_PG_STAGE_URL trong môi trường máy chủ rồi chạy `npm.cmd run storage:pg -- "đường-dẫn-nguồn" stage`. Công cụ dùng TLS xác minh chứng chỉ và tạo schema lumi_stage_* riêng, không thay schema đang chạy. Không thêm query string vào URL.

Công cụ kiểm tra tính toàn vẹn SQLite, tạo bảng, khóa chính, các chỉ mục duy nhất được hỗ trợ và khóa ngoại. So sánh số lượng và băm từng dòng sau khi đọc lại. Nếu kiểm tra thất bại, giao dịch PostgreSQL bị hủy. Kiểm tra manualIndexes trong báo cáo. Kiểu numeric giữ thời lượng lẻ. URL ảnh quá dài được lập chỉ mục bằng SHA-256. Các bảng nội bộ sqlite_*, _cf_* và d1_* được loại trừ.

## Kiểm tra khả năng ghi sau chuyển đổi

Bản thử chuyển giá trị mặc định dạng hằng, CHECK được hỗ trợ, chỉ mục thường và một số chỉ mục có điều kiện, cùng hành vi ON DELETE và ON UPDATE. Với khóa INTEGER PRIMARY KEY tự sinh, ID tiếp theo vượt cả ID lớn nhất hiện có và mốc sqlite_sequence nếu nguồn cung cấp. Nếu bản xuất thiếu mốc này, cần đối chiếu lại ID đã xóa trước khi cho phép ghi. Khi nhập thêm ID tường minh sau chuyển đổi, cần kiểm tra lại bộ đếm PostgreSQL.

View attempt_points chỉ được tạo khi khớp công thức đã kiểm thử. Công cụ so sánh kết quả theo ID từng lô 100 bài. Kiểm tra manualChecks, manualDefaults, manualIndexes và manualObjects sau mỗi lần chạy. Danh sách còn mục nào thì cần xử lý trước khi chuyển production. Chạy `node --test storage-migration.test.mjs` để thử ghi trên dữ liệu giả, gồm số dư âm, ID đã xóa, vai trò, JSON, điểm và quan hệ cha con.

## Backend PostgreSQL thử nghiệm

### Diễn tập và đo tải

Máy chủ thử nghiệm dùng kết nối trực tiếp. Trên trình điều khiển pg, các bảng nhỏ được đọc theo nhóm tối đa 12 bảng, câu lệnh ghi được gửi theo lô trong giao dịch với tham số JSON tách khỏi SQL. Chỉ dùng kết nối riêng cho một tiến trình vì hàm ghi tạm tồn tại trong phiên.

Kịch bản đo tải bật LUMI_PG_GROUP=1 cho bản thử để gom tối đa 12 yêu cầu đăng nhập, khóa học hoặc bài làm. Mỗi yêu cầu có savepoint riêng. Máy chủ chỉ trả kết quả sau COMMIT. Khi PostgreSQL từ chối ghi vì vi phạm ràng buộc nhóm 23 và đã xác nhận ROLLBACK, máy chủ chia nhỏ nhóm để cô lập lỗi. Không phát lại khi mất kết nối hay chưa rõ COMMIT có thành công. Giao dịch mới mở lại kết nối và nạp lại bộ nhớ. Máy chủ thử thông thường tắt gom nhóm.

Sau khi đo, kịch bản gây lỗi ràng buộc trên schema giả và kiểm tra 11 tài khoản khác vẫn đăng nhập được. Chế độ neon ngắt riêng kết nối thử trong giao dịch trước COMMIT. Bản sao SQLite của dữ liệu giả được mã hóa, khôi phục ở thư mục tạm, kiểm tra tính toàn vẹn, khóa ngoại, 60 bài và 60 sự kiện. Phép thử này chưa xác minh khôi phục toàn bộ dự án Neon hay mất mạng LAN thực tế.

### Đối soát trước khi chuyển dữ liệu

#### Bước 7.4 · Kiểm tra nhóm đã xác minh

Trên trang đối soát, chọn **Đủ điều kiện** để kiểm tra danh sách. Hệ thống lấy quyết định mới nhất theo đúng tệp SQLite, yêu cầu hai bên khớp định danh, phân loại thật, lý do đã ghi và một nguồn ưu tiên. Hồ sơ đã thay đổi, chưa xác minh, thử nghiệm, giữ riêng hoặc có bài trùng mốc chưa phân biệt được đều bị bỏ qua. Không chọn nguồn chỉ vì có nhiều lượt làm hoặc số dư cao hơn.

**Chạy thử trên máy** dùng PGlite trong bộ nhớ, đọc lại D1 và SQLite và từ chối danh sách cũ. Không nhập tên, ID tài khoản, mật khẩu, ghi chú, nội dung câu hỏi hay đáp án vào PostgreSQL. Từng hồ sơ dùng mã ngẫu nhiên trong lượt thử. Chỉ số ví, điểm, EXP đã ghi, số ngày học, số giao dịch và kết quả từng bài lấy từ đúng nguồn được chọn. Các trường này vẫn là dữ liệu học tập, cần giới hạn quyền truy cập.

- `node storage/run-verified.mjs --demo` chạy 60 hồ sơ giả trong bộ nhớ.
- `node storage/run-verified.mjs` thử trên máy với quyết định đã lưu. Lệnh dùng nhật ký của đường dẫn mặc định data/study.sqlite.
- Thêm `--neon` chỉ khi được phép thử trên Neon riêng, dùng kết nối trực tiếp của lumi-staging ở dấu nhắc ẩn. Nếu không có hồ sơ đủ điều kiện thì lệnh dừng trước khi kết nối PostgreSQL.

Dữ liệu được ghi vào hai bảng tạm trong một giao dịch riêng và đọc lại từng bản ghi. Giao dịch luôn hoàn tác, kể cả khi đối chiếu thành công. Không thay thế database, không tạo tài khoản đăng nhập, không phát thưởng và không chạy đồng bộ liên tục.

Mở Lumi bằng `chay-local.cmd` trên máy giáo viên, đăng nhập admin tại `http://127.0.0.1:3000/admin`, vào Trang chủ → Đối soát dữ liệu → Mở đối soát. Chỉ admin truy cập trực tiếp từ máy chủ local mới dùng được. Máy cần Wrangler có quyền đọc im-db. Có thể đặt LUMI_WRANGLER_JS trỏ tới tệp wrangler.js trong môi trường tiến trình. Nếu không đặt, ứng dụng tìm trong node_modules rồi bộ nhớ đệm npx của tài khoản Windows.

1. Đọc lại hai nguồn. Từng cặp phải khớp ID, tên đăng nhập, thời điểm tạo và vai trò. Tài khoản trùng một phần được liệt kê riêng, có liên kết qua lại. Số dòng vì thế có thể lớn hơn số tài khoản trên từng máy.
2. Kiểm tra xu, điểm, EXP đã ghi, số giao dịch, ngày học và bài làm. Mục bài làm so sánh kết quả theo môn, bài, chế độ và thời điểm bắt đầu. Các lượt có cùng mốc được giữ riêng nếu không phân biệt được. Không xem đây là bằng chứng từng đáp án giống nhau.
3. Phân loại sau khi xác minh với giáo viên. Không dùng số dư lớn làm tiêu chí duy nhất. Tài khoản chưa rõ có thể chờ xử lý hoặc giữ riêng. Tài khoản thật đủ định danh có thể đề xuất ưu tiên D1 hoặc máy trường. Với tài khoản thử có thể đề xuất loại khỏi kế hoạch chuyển.
4. Ghi lý do rồi lưu. Trang đọc lại hai nguồn trước khi lưu, từ chối khi dữ liệu hoặc quyết định đã thay đổi. Mở lịch sử để xem 10 quyết định gần nhất. Chọn Chờ xử lý rồi lưu để rút phương án trước. Khi dữ liệu so sánh thay đổi, phân loại và phương án cũ được giữ trong lịch sử để xét lại.

Quyết định được ghi riêng tại `%LOCALAPPDATA%\LumiBackup\reconciliation.sqlite`. Không ghi bí mật vào ghi chú. Nhật ký này không thuộc bản sao study.sqlite. Không có quyết định nào tự ghép ví, áp dụng vào tài khoản, đổi số dư, xóa bài hoặc gửi sang Neon. Nếu mất kết nối hoặc vượt 20.000 dòng mỗi nguồn, đối soát sẽ dừng. Khắc phục rồi đọc lại trước khi tiếp tục.

Chạy `node storage/compare-d1.mjs "đường-dẫn-wrangler.js"` để đọc 15 số liệu tổng hợp D1 bằng một SELECT và so với SQLite cùng bản chuyển PGlite trong RAM. Mã thoát 2 báo chênh lệch, 1 báo lỗi, 0 báo khớp các tổng. Ngay cả khi các tổng khớp vẫn phải so khớp từng tài khoản, bài nộp và sổ giao dịch. Khi có chênh lệch, giữ nguyên hai nguồn, không cộng số dư hay dùng số bài nhiều hơn để chọn nguồn. Chưa bật đồng bộ ví hoặc chuyển production khi chưa phân biệt dữ liệu thử và dữ liệu thật.

- `node storage/rehearse-d1.mjs "đường-dẫn-wrangler.js"` chỉ tải cấu trúc D1. Lệnh so sánh tên bảng, cột, kiểu, khóa chính, mặc định và điều kiện NOT NULL với SQLite local. Bước ghép chỉ chạy trên cơ sở dữ liệu trống trong RAM. Nó nhận diện các trigger cập nhật app_revision theo mẫu, bỏ cơ chế này trong bản thử và thêm cấu trúc Lumi Play, cửa hàng, đồng bộ. PostgreSQL dùng bảng phiên bản riêng. Kết quả không xác nhận số dư, bài làm hoặc số lượng bản ghi production.
- `npm.cmd run storage:pg:bench` dùng PGlite trong RAM. Chạy với Node 26. Mỗi đợt có 60 tài khoản giả, mỗi tài khoản làm một câu rồi nộp và gửi lại. Chỉ số p95 là thời gian tính từ đầu từng đợt đến khi 57 yêu cầu hoàn tất. Đây là mô phỏng tải HTTP trên một máy.
- `npm.cmd run storage:pg:bench -- neon` chỉ dùng với dự án Neon thử nghiệm riêng và LUMI_PG_STAGE_URL dạng postgresql trực tiếp, không pooler, không tham số truy vấn. Kết nối dùng TLS kiểm tra chứng chỉ. Dữ liệu giả được tạo trong RAM, gửi tới schema ngẫu nhiên lumi_stage_bench_... và chương trình xóa riêng schema do chính lần chạy tạo khi kết thúc. Nếu tiến trình bị ngắt đột ngột, kiểm tra schema thử còn lại. Không dùng URL production. Không đưa URL chứa mật khẩu vào mã nguồn hoặc chat.

Chạy `npm.cmd run storage:pg:test` trên Node 26 để kiểm tra trong bộ nhớ bằng dữ liệu giả. Không cần tài khoản PostgreSQL. Bộ thử đăng nhập học sinh và admin, nộp bài trùng, đổi điểm, nhập bài, tạo thông báo, đọc đồng thời và thử hoàn tác khi PostgreSQL từ chối ghi.

Sau khi đối chiếu dữ liệu, công cụ cài 9 trigger nghiệp vụ từ các định nghĩa đã kiểm tra. Bốn trigger ví xử lý khởi tạo, giao dịch, điểm thi và chuỗi học. Hai trigger xử lý dọn phiên học và tạo hàng đợi thông báo. Ba trigger xử lý bài hoàn thành, thông tin nguồn và nhập bài. Công cụ giữ trigger lạ hoặc có định nghĩa khác trong manualObjects để rà soát. Trigger theo dõi phiên bản từng bảng được cài riêng để làm mới bộ nhớ đệm.

Để chạy máy chủ thử với PostgreSQL riêng, dùng một schema mới tạo bằng chế độ stage ở trên và dữ liệu thử. Chỉ tiếp tục khi báo cáo có backendReady=true và không còn mục cần rà soát. Đặt LUMI_PG_STAGE_URL và LUMI_PG_SCHEMA trong môi trường riêng của tiến trình. Dùng tên schema lumi_stage_... trong báo cáo. Tài khoản thử cần quyền đọc, ghi và sử dụng sequence của schema này. Giữ khóa kết nối ngoài Git.

Chạy `npm.cmd run storage:pg:serve` rồi mở http://127.0.0.1:3100 trong cửa sổ riêng. Dùng tài khoản có sẵn trong bản thử. Trình chạy không sao chép tài khoản mẫu vào PostgreSQL, không gửi thư hay thông báo đẩy thật và dùng cookie riêng. Dừng bằng Ctrl+C. Máy chủ chính vẫn chạy với cấu hình cũ.

PostgreSQL lưu bản ghi chính của bản thử. API đồng bộ của Node chạy câu lệnh SQLite trong bộ nhớ tạm, ghi các thay đổi trực tiếp theo thứ tự vào một giao dịch PostgreSQL và để trigger PostgreSQL xử lý phần phát sinh. Khi lỗi, giao dịch được hoàn tác và bộ nhớ tạm bị loại bỏ. Mỗi tiến trình giữ dữ liệu trong RAM, xử lý tuần tự và kiểm tra phiên bản bảng trước mỗi yêu cầu. Chỉ dùng một tiến trình thử. Theo dõi bộ nhớ, thời gian chờ khóa và độ trễ thực tế trước khi mở rộng.

Đây là đường chạy riêng cho API của server.mjs, chưa thay Cloudflare Functions, local-server.mjs, tác vụ sao lưu SQLite hay worker đồng bộ. Cần đối chiếu schema và dữ liệu D1, thử giao dịch trên PostgreSQL độc lập, thử khôi phục và kiểm tra đầy đủ các tích hợp trước khi chuyển production. Giữ D1 cùng bản sao dự phòng trong suốt quá trình.

## 7.5 · Sao lưu Neon tại máy giáo viên

Lịch Lumi-Storage-Daily chạy lúc 17 giờ khi máy bật, tài khoản Windows đang đăng nhập và Google Drive đã kết nối. Đặt LUMI_PG_BACKUP=1 và LUMI_PG_LIMIT_BYTES=1000000000 trong .env.storage. Tắt riêng bằng LUMI_PG_BACKUP=0. Khi vượt hạn mức, tác vụ báo lỗi và giữ các bản cũ.

Công cụ PostgreSQL 17 nằm trong %LOCALAPPDATA%\LumiBackup\tools17\pgsql. Lệnh node storage/pg-credential.mjs nhận chuỗi kết nối Neon qua đầu vào ẩn trên Windows và lưu bằng DPAPI cho tài khoản hiện tại. Không đưa chuỗi kết nối vào Git. Giữ thêm bản recovery.key ở nơi an toàn ngoại tuyến, tách khỏi Drive. Mất khóa sẽ không giải mã được bản cũ.

pg_dump chỉ đọc một database, không lưu vai trò toàn cụm hay quyền ACL. Tệp .pgenc được mã hóa AES-256-GCM trước khi chép vào LumiPG-v1. Mỗi lượt đều phục hồi thử vào PostgreSQL tạm trên localhost trước khi công nhận bản sao. Xem trạng thái tải lên riêng trong Google Drive. Telegram chỉ nhận trạng thái và số liệu tổng hợp. Neon thử nghiệm trống không bảo vệ dữ liệu D1.

- npm run storage:pg:exercise kiểm tra 60 học sinh giả, khóa ngoại và trigger.
- npm run storage:pg:verify -- "G:\My Drive\Lumi\LumiPG-v1\ten-tep.pgenc" kiểm tra lại một bản sao. Cơ sở dữ liệu tạm được dọn khi kết thúc. Không ghi vào Neon hoặc D1.

## 7.6 · Kiểm tra trước khi chuyển dữ liệu

- npm run storage:pg:pilot chỉ đếm các hồ sơ học sinh khớp hai nguồn, đã duyệt dùng D1 và còn đúng phiên bản.
- npm run storage:pg:local-recovery dùng PostgreSQL tạm trên laptop, đọc lại quyết định trước khi commit, mã hóa và giải mã bản sao, khôi phục vào database khác và so sánh toàn bộ bản tóm tắt kể cả số bản ghi trùng. Không tải lên Drive hoặc Neon.
- npm run storage:pg:bench -- neon --protected kiểm tra 60 tài khoản giả trong schema tạm và dọn schema sau khi chạy. Cần cấu hình DPAPI của máy giáo viên. Không chạy đồng thời với lịch sao lưu.

Chế độ ghi thử chỉ dành cho lần chuyển đã được cho phép riêng. Giới hạn một học sinh và một lượt làm bài. Schema lumi_stage_76 chỉ lưu tóm tắt, không dùng để đăng nhập. Nếu bản hiện có khác thì dừng, không cập nhật hoặc xóa. Nếu bước sao lưu lỗi sau khi commit, bản thử vẫn tồn tại. Việc bỏ tên và ID không loại trừ khả năng nhận diện từ thời điểm và thành tích. Không dùng kết quả này để chuyển production.
