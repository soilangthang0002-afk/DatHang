# PROJECT STATE — ĐẶT HÀNG NHANH

## Trạng thái hiện tại
- **Phiên bản ứng dụng**: 1.1.0
- **Cơ sở dữ liệu**: IndexedDB (`dat_hang_nhanh_db`, `DB_VERSION = 2`) với các object store `suppliers`, `categories`, `products`, `orders`, `drafts`, `productImages` (nâng cấp không phá hủy từ v1).
- **PWA**: Đã cấu hình `vite-plugin-pwa` (Workbox precache + font cache), Web App Manifest (`short_name: "Đặt Hàng"`), biểu tượng PNG 192/512/maskable và `apple-touch-icon.png` 180x180 cho iOS Safari.

## Cấu trúc module
- `src/types/models.ts`: Định nghĩa dữ liệu `Supplier`, `Category`, `Product`, `ProductImage`, `Order`, `OrderItemSnapshot`, `PendingEditDraft`, `BackupPayload`.
- `src/db/indexedDb.ts`: Tầng lưu trữ IndexedDB không phá hủy dữ liệu khi nâng cấp phiên bản (`DB_VERSION = 2`), khóa chính đơn hàng `${supplierId}__${deliveryDate}` chống trùng ngày, lưu bản sao ảnh độc lập theo `productId` và xử lý lỗi đầy bộ nhớ (`QuotaExceededError`).
- `src/utils/imageUtils.ts`: Kiểm tra định dạng, xử lý ảnh HEIC/HEIF, thu nhỏ/nén JPEG độc lập cho IndexedDB.
- `src/utils/dateUtils.ts`: Nút ngày nhanh, định dạng ngày Việt & Séc.
- `src/utils/messageFormatter.ts`: Sinh tin nhắn 1 ngày và gộp nhiều ngày theo mẫu riêng của từng đối tác.
- `src/utils/backupUtils.ts`: Tạo và kiểm tra hợp lệ file sao lưu JSON (bao gồm `productImages`, tương thích ngược với bản sao lưu cũ không có ảnh).
- `src/utils/sampleData.ts`: Dữ liệu mẫu tùy chọn (tiếng Việt & tiếng Séc).
- `src/components/OrderingView.tsx`: Luồng đặt hàng cốt lõi (chọn đối tác -> chọn ngày -> tự động hiện danh sách sản phẩm kèm ảnh thumbnail -> nhập số lượng -> xác nhận).
- `src/components/OrdersView.tsx`: Quản lý đơn hàng, lọc, chọn nhiều ngày xuất tin.
- `src/components/SuppliersView.tsx`: Quản lý đối tác, nhóm hàng, sản phẩm (thêm/thay/xóa ảnh), sao chép cấu hình và mẫu tin nhắn song ngữ.
- `src/components/ImagePreviewModal.tsx`: Hộp thoại xem phóng to ảnh sản phẩm dùng `ViewportModal`.
- `src/components/ExportMessageModal.tsx`: Xem trước, chỉnh sửa tạm, sao chép và chia sẻ qua Web Share API.
- `src/components/BackupView.tsx`: Thống kê lưu trữ, sao lưu/khôi phục JSON, hướng dẫn cài iPhone.
- `src/components/PWAInstallButton.tsx` & `src/components/OfflineIndicator.tsx`: Cài đặt PWA và trạng thái ngoại tuyến.
