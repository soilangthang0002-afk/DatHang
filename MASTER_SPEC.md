# MASTER SPEC 1.1 — ỨNG DỤNG ĐẶT HÀNG NHANH

- **Trạng thái**: Đặc tả nền tảng (Đang triển khai đầy đủ)
- **Phiên bản**: 1.1
- **Đối tượng sử dụng**: Cá nhân
- **Thiết bị ưu tiên**: iPhone (Safari PWA) & hỗ trợ đa màn hình
- **Ngôn ngữ giao diện**: Tiếng Việt
- **Ngôn ngữ đặt hàng**: Tiếng Việt và tiếng Séc (`vi` / `cs`)

## Nguyên tắc cốt lõi

1. **PWA Offline-First**: Cài đặt lên màn hình chính iPhone qua Safari, hoạt động offline bằng Service Worker (`vite-plugin-pwa`).
2. **Lưu trữ nội bộ trên thiết bị**: Toàn bộ dữ liệu lưu trong IndexedDB (`dat_hang_nhanh_db`), không cần đăng nhập, không backend, không gửi dữ liệu ra ngoài.
3. **Quy trình đặt hàng cốt lõi**:
   - Chọn đối tác -> Chọn ngày giao (không tự động chọn ngày hôm nay khi mở ứng dụng).
   - Ngay khi chọn ngày, tự động hiển thị toàn bộ danh sách sản phẩm của đối tác đang chọn.
   - Ngày mới có tất cả ô số lượng để trống (không tự điền `1`).
   - Ngày đã có đơn tự điền lại số lượng đã lưu để xem/sửa.
   - Xác nhận ngày lưu chính xác theo khóa duy nhất `(supplierId, deliveryDate)` không trùng đơn.
4. **Bảo vệ dữ liệu lịch sử**:
   - Mỗi dòng sản phẩm trong đơn lưu snapshot `productName`, `unit`, `categoryName` tại thời điểm đặt.
   - Sửa tên sản phẩm, đổi đơn vị, đổi tên nhóm hoặc ẩn sản phẩm không làm thay đổi nội dung các đơn cũ.
5. **Xuất tin nhắn song ngữ**:
   - Mẫu tin nhắn độc lập theo từng đối tác (tiếng Việt / tiếng Séc).
   - Hỗ trợ xuất 1 ngày hoặc gộp nhiều ngày, chỉnh sửa tự do trước khi sao chép/chia sẻ mà không ghi đè mẫu gốc.
6. **Sao lưu & khôi phục JSON**:
   - Xuất file JSON toàn bộ dữ liệu.
   - Kiểm tra hợp lệ file trước khi khôi phục và xác nhận trước khi ghi đè.
