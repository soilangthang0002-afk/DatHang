# PROJECT STATE — ĐẶT HÀNG NHANH

## Trạng thái hiện tại
- **Phiên bản ứng dụng**: 1.0.0
- **Cơ sở dữ liệu**: IndexedDB (`dat_hang_nhanh_db`, `DB_VERSION = 1`) với các object store `suppliers`, `categories`, `products`, `orders`, `drafts`.
- **PWA**: Đã cấu hình `vite-plugin-pwa` (Workbox precache + font cache), Web App Manifest (`short_name: "Đặt Hàng"`), biểu tượng PNG 192/512/maskable và `apple-touch-icon.png` 180x180 cho iOS Safari.

## Cấu trúc module
- `src/types/models.ts`: Định nghĩa dữ liệu `Supplier`, `Category`, `Product`, `Order`, `OrderItemSnapshot`, `PendingEditDraft`, `BackupPayload`.
- `src/db/indexedDb.ts`: Tầng lưu trữ IndexedDB không phá hủy dữ liệu khi nâng cấp phiên bản, khóa chính đơn hàng `${supplierId}__${deliveryDate}` chống trùng ngày.
- `src/utils/dateUtils.ts`: Nút ngày nhanh, định dạng ngày Việt & Séc.
- `src/utils/messageFormatter.ts`: Sinh tin nhắn 1 ngày và gộp nhiều ngày theo mẫu riêng của từng đối tác.
- `src/utils/backupUtils.ts`: Tạo và kiểm tra hợp lệ file sao lưu JSON trước khi khôi phục.
- `src/utils/sampleData.ts`: Dữ liệu mẫu tùy chọn (tiếng Việt & tiếng Séc).
- `src/components/OrderingView.tsx`: Luồng đặt hàng cốt lõi (chọn đối tác -> chọn ngày -> tự động hiện danh sách sản phẩm -> nhập số lượng -> xác nhận).
- `src/components/OrdersView.tsx`: Quản lý đơn hàng, lọc, chọn nhiều ngày xuất tin.
- `src/components/SuppliersView.tsx`: Quản lý đối tác, nhóm hàng, sản phẩm, sao chép cấu hình và mẫu tin nhắn song ngữ.
- `src/components/ExportMessageModal.tsx`: Xem trước, chỉnh sửa tạm, sao chép và chia sẻ qua Web Share API.
- `src/components/BackupView.tsx`: Thống kê lưu trữ, sao lưu/khôi phục JSON, hướng dẫn cài iPhone.
- `src/components/PWAInstallButton.tsx` & `src/components/OfflineIndicator.tsx`: Cài đặt PWA và trạng thái ngoại tuyến.
