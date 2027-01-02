# Lumi / THIC3

Ghi nhớ từ bản bàn giao Learning tại mốc 8372b94. Đối chiếu lại với nhánh, mã nguồn và database hiện hành trước khi áp dụng. Trả lời bằng tiếng Việt.

## Quy trình

- Kiểm tra git status và commit gần nhất. Giữ thay đổi của người dùng. Chỉ stage từng tệp cần thiết. Giữ kín dữ liệu học sinh, bản xuất SQL, bản sao lưu, thông tin đăng nhập và cấu hình riêng.
- Sau mỗi nhiệm vụ có thay đổi mã hoặc tệp đã hoàn thành và kiểm thử đạt, tự commit phần việc của nhiệm vụ và push lên nhánh đang theo dõi, trừ khi người dùng dặn khác. Không force push. Xác minh commit trên remote và báo kết quả.
- Chỉ deploy, xóa tệp hoặc sửa dữ liệu thật khi người dùng yêu cầu rõ. Phân biệt local, preview và production. Kiểm tra binding, schema và bản sao lưu trước khi ghi dữ liệu.
- Sửa React/TypeScript trong frontend rồi build bằng Vite. CSS ở public/style.css. Kiểm tra API chung, các đường xử lý D1 và frontend/types.ts khi thay đổi hợp đồng dữ liệu.
- Chạy kiểm thử phù hợp với phạm vi sửa, báo kết quả thực tế và giới hạn. Phân biệt trạng thái local, commit và bản triển khai.

## Tên chế độ học trên giao diện

- Luôn hiển thị `training` là **Training**, `testing` là **Testing** trên mọi trang học sinh, quản trị và chủ đề, kể cả lịch sử, thông báo và phần thưởng. Giữ nguyên Thi thử, nội dung đề và các động từ thông thường như “kiểm tra kết nối”.

## IC3 Spark

- Kiểm tra ngành, môn, số câu, cách chia bài và dữ liệu đang có. Tách số câu trong đề nguồn khỏi cấu hình kích thước bài luyện. Đối chiếu study-questions.mjs, answer-code.mjs và import-spark-level3.mjs. Script Level 3 dành riêng cho bộ đề đó.
- Xác minh câu hỏi, hình ảnh, đáp án, thứ tự và diễn giải theo nguồn. Câu ghép chỉ cấm lặp khi đề yêu cầu. Các dòng Có/Không có thể chọn giống nhau. Diễn giải ngắn, phù hợp học sinh tiểu học, bỏ tên tệp nguồn.
- Thử trên bản sao, kiểm tra trùng lặp, chấm điểm và số lượng trước và sau nhập. Bảo toàn ID, lịch sử và tiến độ. Sao lưu SQLite nhất quán khi có WAL.
- Phân biệt Training, Testing, Thi thử và Ôn lại câu sai. Kiểm tra thời hạn phía máy chủ, tải lại, điều hướng bàn phím, câu trả lời còn thiếu và xác nhận nộp bài. Chỉ hiện đáp án khi có quyền xem kết quả.

## Giao diện và quản trị

- Giữ giao diện kem và xanh lá, hình mèo, theme hiện có, thao tác bàn phím và giảm chuyển động. Kiểm tra mobile, tràn ngang, modal, phân trang và bộ chọn hệ thống. Đồng bộ aria-expanded và inert với state React.
- Giữ phân quyền phía máy chủ, bộ lọc ngành → môn → câu hỏi, trạng thái nháp và xuất bản. Khi sửa chat, kiểm thử hai vai trò riêng, quyền nhắn tin, số chưa đọc và trạng thái online.
