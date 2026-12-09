# Ôn tập Quản trị kho hàng — bản chạy local

Ứng dụng dùng **Node.js 24.2 trở lên** và SQLite tích hợp. Giao diện đăng nhập, trang học viên và trang quản trị dùng React + TypeScript với kiểm tra kiểu nghiêm ngặt. Vite biên dịch mã nguồn trong `frontend/` thành `public/app.js`.

Khi cài mới trên Windows, chạy `.\setup.cmd` từ thư mục này để cài phụ thuộc, kiểm tra TypeScript và biên dịch frontend. Sau khi sửa frontend, chạy `npm.cmd run check` và `npm.cmd run build`, rồi tải lại trang local.

## Chạy trên Windows

Mở PowerShell rồi chạy:

```powershell
Set-Location 'C:\Users\Nitro 5\Desktop\PhucHuu\on-tap'
.\chay-local.cmd
```

Lệnh khởi động tự tìm Node.js 24.2 trở lên, kể cả Node đi kèm Codex trên máy này. Để kiểm tra phiên bản được chọn, chạy `.\chay-local.cmd --version`.

Mở [http://127.0.0.1:3000](http://127.0.0.1:3000). Giữ cửa sổ PowerShell mở trong lúc sử dụng. Nhấn **Ctrl+C** để dừng. Khi đang sửa mã, có thể dùng `.\chay-local.cmd --watch` để tự khởi động lại khi thay đổi mã máy chủ.

Nếu cổng 3000 đang được dùng:

```powershell
$env:PORT = '3001'
.\chay-local.cmd
```

Mở cổng mới theo địa chỉ được in trong terminal. Để xem giao diện điện thoại ngay trên máy, dùng chế độ mô phỏng thiết bị trong công cụ dành cho nhà phát triển của trình duyệt.

## Tài khoản và dữ liệu mẫu

| Role | Tên đăng nhập | Mật khẩu local mặc định |
|---|---|---|
| Admin | `admin` | `1` |
| User | `user` | `UserLocal2026!` |

Chỉ dùng mật khẩu `1` để thử nghiệm local. Khi chạy trên loopback với database mặc định và không đặt `STUDY_ADMIN_PASSWORD`, máy chủ chuyển mật khẩu mẫu cũ của admin sang `1` và kết thúc các phiên admin cũ. Mật khẩu riêng được giữ nguyên.

Các tài khoản mẫu được tạo khi chạy lần đầu với thiết lập local mặc định. Muốn dùng mật khẩu admin riêng ngay khi tạo cơ sở dữ liệu, đặt biến môi trường `STUDY_ADMIN_PASSWORD` trước lần chạy đầu tiên. Với cấu hình này, hãy tạo tài khoản User từ admin. Đăng nhập có thể giữ phiên bằng cookie HttpOnly khi chọn ô ghi nhớ.

SQLite lưu mặc định tại `data/study.sqlite`. Các lần khởi động sau dùng lại dữ liệu. Có thể trỏ `STUDY_DB` đến một tệp khác để thử nghiệm trên dữ liệu riêng. Giữ tệp dữ liệu khi chuyển máy hoặc sao lưu.

## Luồng thử nhanh

1. Đăng nhập admin. Trong **Tên Môn**, có thể chỉnh số câu mỗi bài để xem trước cách chia. Trong **Câu hỏi**, thêm câu, mở hoặc tắt câu theo môn.
2. Trong **User**, tạo tài khoản và tích quyền truy cập môn. Tài khoản dùng được ngay. Bạn cũng có thể đăng nhập bằng tài khoản `user` mẫu để thử nhanh.
3. Vào trang người dùng, mở **Training** để nhận giải thích ngay. Mở **Testing**, thử đánh dấu một câu, tải lại trang và bấm **Tiếp tục**.
4. Nộp Testing, xem điểm và mở **Lịch sử Testing** của bài. Các câu sai có thể ôn ngay từ kết quả hoặc ôn theo bài từ khung **Các câu sai**.
5. **Thi Thử** cần ít nhất 50 câu đang mở của môn. Bản đầu có 8 câu minh họa soạn từ tài liệu. Để kiểm tra Thi Thử trên giao diện với dữ liệu của bạn, hãy bổ sung câu qua admin.

## Cấu trúc mã

- `server.mjs` — Máy chủ, kiểm tra quyền, SQLite, chia bài, điểm, lịch sử và dữ liệu ôn.
- `seed.mjs` — Câu hỏi minh họa cho lần khởi tạo đầu tiên.
- `public/app.js` — Màn hình và tương tác của người dùng, admin.
- `public/style.css` — Giao diện và layout cho desktop, điện thoại.
- `public/assets/` — Ảnh nền và hình minh họa kết quả đã tối ưu.

**Phạm vi bản đầu.** Ứng dụng hiện dùng để chạy local. Ngân hàng 200 câu và luồng Chat sẽ làm theo yêu cầu tiếp theo. Nền mèo dùng clip WebM ngắn dựng từ ảnh mẫu, với WebP dự phòng. Nhạc nền là âm thanh tổng hợp phát sau khi người dùng bật.

## Giao diện chính: Học vui

Trang học viên của THIC3 giờ là giao diện Học vui. Trang admin vẫn là trang quản trị THIC3 (khung, menu và các mục dữ liệu giữ nguyên). Riêng nội dung mục **Cấu hình giao diện** và **Gói chủ đề** là UI cấu hình giao diện của Học vui, nhúng thẳng vào trang admin (`frontend/hoc-vui/src/admin/ThemeAdminSection.tsx`).

| Đường dẫn | Nội dung |
|---|---|
| `/dang-nhap` | Đăng nhập (tài khoản THIC3). Admin vào `/admin`, học viên vào trang chủ. |
| `/`, `/nganh/...`, `/khoa-hoc/...`, `/bai-tap/...`, `/bai-hoc/...`, `/lam-bai/...`, `/cua-hang` | Giao diện Học vui. `/study` cũ chuyển về `/`. |
| `/admin`, `/admin?tab=questions` … | Trang quản trị THIC3 (`public/admin.html` + `public/app.js`). Tham số `?tab=` mở thẳng đúng mục. |
| `/admin?tab=appearance`, `/admin?tab=packs` | Cấu hình giao diện và Gói chủ đề, nội dung là UI Học vui với các tab: giao diện theo môn học, giao diện Khóa học (ngành), gói chủ đề, chế độ học theo môn (bật/tắt Training, Testing, Thi thử của cấu hình cũ). CSS của phần này ra `public/admin-ui.css`; style chung của Học vui được thu phạm vi vào `.adm-embed` nên không ảnh hưởng `public/style.css` của admin. |

Mã nguồn:

- `frontend/hoc-vui/` là giao diện Học vui (React + Vite + React Router). Build ra `public/index.html` và `public/hoc-vui/static/`. Cấu hình build ở `vite.hoc-vui.config.ts`, kiểm tra kiểu ở `tsconfig.hoc-vui.json`.
- `frontend/*.tsx` là trang admin cũ, build ra `public/app.js` qua `vite.config.mjs`.
- `npm.cmd run build` build cả hai. `npm.cmd run check` kiểm tra cú pháp và kiểu của cả hai. `npm.cmd test` chạy test của Học vui.
- Ảnh của các gói tài nguyên nằm trong `public/hoc-vui/`. Khi gói ảnh thay đổi, chạy `npm.cmd run assets:hoc-vui` để chép lại từ các thư mục gói nằm cạnh THIC3, xem `frontend/hoc-vui/scripts/asset-packs.json`.
- Chạy dev có hot reload: giữ `chay-local.cmd` chạy, rồi chạy `npm.cmd run dev:ui` và mở `http://localhost:5173/`. Vite chuyển `/api` và `/admin` sang `http://127.0.0.1:3000` (đổi bằng biến `THIC3_URL`).

Dữ liệu:

- Dữ liệu thật đi qua `frontend/hoc-vui/src/api/thic3.ts`: đăng nhập, ngành, môn, bài, tiến độ, Bài tập (Training), Kiểm tra (Testing), Thi thử, lưu nháp, nộp bài, kết quả và xem lại. API mới là `GET /api/courses/:id/attempts`, trả các lượt làm của chính người dùng trong môn.
- **Dữ liệu ảo, sẽ thay bằng API thật sau:** xu, điểm quy đổi, nhiệm vụ, huy hiệu, cửa hàng, ví và lịch sử đổi xu, chứng nhận, cùng bảng xếp hạng khi môn chưa bật bảng xếp hạng. Phần này lấy từ `frontend/hoc-vui/src/api/mock.ts` và lưu trong localStorage của trình duyệt. Môn THIC3 không có dữ liệu ảo riêng sẽ dùng dữ liệu của môn kho hàng.
- **Cấu hình giao diện lưu trong database:** theme môn, theme trang Khóa học của ngành, bản nháp và lịch sử phiên bản nằm ở bảng `hv_theme_configs` và `hv_theme_versions` (`cloud/hoc-vui-themes.sql`, máy chủ tự tạo khi khởi động), theo id môn/ngành của THIC3. Bản đã xuất bản áp dụng cho mọi học viên. API: `GET /api/ui-themes/(course|major)/:id` cho học viên; `/api/admin/ui-themes…` (nháp, xuất bản, khôi phục, lịch sử) cho admin (`hoc-vui-themes.mjs`). Lần chạy đầu gán sẵn giao diện mặc định: môn kho hàng → Warehouse Cinematic V3, môn IC3 → IC3 Spark Cinematic, ngành Logistics → bộ Logistics, ngành THQT → THQT Cinematic. Bật/tắt Training, Testing, Thi thử theo môn vẫn nằm ở tab "Chế độ học theo môn" (cấu hình cũ, máy chủ kiểm tra quyền).
- **Dữ liệu tự sinh ngành THQT:** `node data/04-seed-thqt.mjs` tạo (nếu chưa có) ngành THQT, môn IC3 Spark với 120 câu trắc nghiệm ngẫu nhiên chia 6 bài theo chủ đề như Học vui (Sử dụng máy tính cơ bản, Soạn thảo văn bản, Xử lý bảng tính, Trình chiếu hiệu quả, Internet và an toàn số, Quản lý tệp và thư mục; 20 câu/bài), cấp quyền môn cho tài khoản mẫu `user` và gán giao diện THQT. Tên và icon từng bài lưu ở bảng `hv_lesson_topics`. Chạy lại không tạo trùng; nếu môn đã có câu hỏi thật thì giữ nguyên câu hỏi. Dùng `STUDY_DB` để chọn database khác, `--seed` để đổi bộ sinh ngẫu nhiên.
- **Cloudflare D1:** trước khi phát hành code này, chạy một lần `cloud/hoc-vui-themes.sql` rồi `cloud/hoc-vui-themes-revision.sql` trên từng database (`npx wrangler d1 execute <db> --remote --file=…`). Chưa chạy trên Cloudflare.
