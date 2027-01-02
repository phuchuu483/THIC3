# Kaito Kid · Lumi Art Pro

Mở [Kaito-Kid.html](Kaito-Kid.html) bằng trình duyệt. Bản thử ngoại tuyến dùng chung tạo hình Kid cho hai dạng. Áo choàng và cánh được vẽ riêng trên Canvas. Bấm **Xem liên hoàn** để xem cả vòng và **1×** để giảm tốc còn **0,5×**.

| Thao tác | Siêu trộm | Tàu lượn trắng |
|---|---|---|
| Bấm trên sân hoặc phím 1 | Át cơ | Phi bài lượn |
| Bấm đúp hoặc phím 2 | Ảo ảnh tam bài | Cú bổ nhào |
| Giữ trên sân, rê rồi thả | Pháo bài ánh trăng | Mưa sao bạc |
| F hoặc chuột phải | Bật nhảy, mở cánh | Gấp cánh, tiếp đất |
| A và D | Chạy | Bay ngang |
| Space | Nhảy | Đổi độ cao |
| H | Trúng đòn và hồi phục | Chao cánh và hồi phục |

Ngắm vào viên kim cương. Các nút và phím số tự lấy đích. Khi giữ trên sân, sau 210 ms Kid vào thế ngắm. Thời gian giữ thêm ở mức đầy không tính vào mốc chiêu. Thả sớm sau khi vào thế ngắm sẽ phát nốt phần lấy đà. Esc hủy thao tác.

Mỗi chiêu trúng chỉ được tính một lần dù có nhiều lá bài. Hai lần trúng liên tiếp phải cách nhau tối đa 2,1 giây. Hụt hoặc bị ngắt sẽ mất chuỗi. Đủ ba lần trúng thì nghỉ 320 ms sau hồi thế. Thời gian trong [bảng chiêu](Chieu.csv) tính từ đầu chiêu. Biến hình mất 1,5 giây mỗi chiều.

## Tái tạo và kiểm thử

Chạy trong thư mục LAP-Kid với Node và sharp của dự án. Lệnh `node pack.mjs` tách 16 tư thế từ source.png thành kid.webp có alpha, lưới 4 × 4, mỗi ô 192 px. Tâm trụ tại (96, 188). Chạy `node build.mjs` để đóng gói bản HTML và `node test.mjs` để mô phỏng.

Đã kiểm tra ảnh chụp Chrome trên máy tính và khung 390 px, mô phỏng tại 390 và 960 px ở hai hướng và hai tốc độ. Chưa thử trên điện thoại thật. Bản HTML này dùng viên kim cương làm đích để tập combo. Trong Lumi, bật Kid và Conan cùng lúc để giao đấu. Hai nhân vật luân phiên áp sát, phản đòn và dùng tuyệt chiêu với các dạng đã sở hữu. Mở Tàu lượn trắng sau khi có Kaito Kid. Giữ Kid khoảng 340 ms trước khi rê để ngắm. Chuột phải để đổi giữa hai dạng đã sở hữu.

Chạy `node --test kid.test.mjs` từ thư mục gốc để thử bộ vẽ và danh mục trên SQLite tạm. Lệnh `node LAP-Kid/lumi-check.mjs` dựng trang thử React trong thư mục tạm của hệ thống. Mở `kid-lumi.html` với phần cuối địa chỉ `#cards`, `#skills`, `#mobile` hoặc `#desktop` để kiểm tra từng chế độ.
