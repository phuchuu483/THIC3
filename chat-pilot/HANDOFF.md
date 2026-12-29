# Đăng ký Lumi Chat 2.7 Preview

Chỉ dùng cho hai tài khoản giả Demo Minh và Demo An. Nhờ bên vận hành Chat xác nhận môi trường Preview riêng trước khi đăng ký. Không đổi cấu hình Chat trường hoặc thay cấu hình của nhóm thử khác chưa được phép.

| Thông số | Giá trị |
|---|---|
| LMS24_PREVIEW_ORIGIN | `https://lumi-chat27-pilot.phuchuu0120.workers.dev` |
| LMS24_PUBLIC | `6KKPAnHjTFgExwsSsKvsZ3e-IrqDLMYXUDpUriSpvbA` |
| Chat Preview | `https://lumi-standalone11.mkhoi3241.workers.dev` |
| Issuer | `lumi-lms-preview` |
| Audience đăng nhập | `lumi-chat-preview-24` |
| Audience thu hồi | `lumi-chat-revoke-25` |
| Học sinh thử | `27062001`, `27062002` |
| Hạn mở phòng | 11 giờ 37 ngày 05/01/2027 theo giờ Việt Nam |

Vui lòng xác nhận hai mã học sinh không trùng tài khoản sẵn có, địa chỉ và khóa công khai đã được đăng ký đúng, máy chủ nhận vé một lần qua POST /v1/lms-entry và hỗ trợ /v1/lms-revoke. Không gửi mật khẩu, khóa riêng hay thông tin học sinh thật.
