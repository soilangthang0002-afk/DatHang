# CHANGELOG — ĐẶT HÀNG NHANH

## [1.1.0] - 2026-12-12
Quy trình triển khai

• Kết nối GitHub repository với Cloudflare Workers, kích hoạt tự động Build/Deploy khi có commit mới.
### Đã triển khai
- Bổ sung ảnh đại diện cho từng sản phẩm: chọn từ thư viện Photos trên iPhone, thu nhỏ/nén JPEG và lưu bản sao độc lập trong IndexedDB (`productImages`, nâng cấp `DB_VERSION = 2` không phá hủy dữ liệu).
- Hỗ trợ thêm, thay, xóa và chạm xem ảnh lớn hơn (`ImagePreviewModal`) trong cả màn hình Quản lý sản phẩm và Đặt hàng.
- Xử lý rõ ràng khi hủy chọn ảnh, tệp không hợp lệ, lỗi giải mã HEIC/HEIF và lỗi đầy bộ nhớ (`QuotaExceededError`), chỉ báo lưu thành công sau khi ghi IndexedDB hoàn tất.
- Mở rộng sao lưu & khôi phục JSON kèm ảnh sản phẩm theo `productId`, giữ tương thích ngược với tệp sao lưu cũ không chứa ảnh.

## [1.0.0] - 2026-12-12
### Đã triển khai
- Khởi tạo ứng dụng web PWA tiếng Việt tối ưu cho iPhone (`vite-plugin-pwa`, manifest, icon PNG đầy đủ cho iOS Safari và Android).
- Xây dựng tầng lưu trữ IndexedDB (`dat_hang_nhanh_db`) lưu đối tác, nhóm hàng, sản phẩm, đơn hàng và bản nháp tự động.
- Triển khai quy trình đặt hàng cốt lõi: không tự chọn ngày khi mở ứng dụng, chọn ngày tự động hiện toàn bộ danh sách sản phẩm với ô số lượng để trống, xác nhận ngày không tạo đơn trùng, giữ độc lập dữ liệu từng ngày.
- Hỗ trợ quản lý nhiều đối tác (thêm, sửa, xóa có xác nhận, sao chép cấu hình), nhóm hàng (thêm, sửa, xóa, sắp xếp thứ tự), sản phẩm (thêm, sửa, ẩn/hiện, xóa có bảo toàn lịch sử đơn cũ).
- Hỗ trợ mẫu tin nhắn song ngữ tiếng Việt và tiếng Séc riêng cho từng đối tác, xem trước trực tiếp, xuất 1 ngày hoặc gộp nhiều ngày, sao chép Clipboard API và Web Share API.
- Thêm chức năng xuất/nhập sao lưu JSON có kiểm tra hợp lệ và xác nhận trước khi ghi đè.
