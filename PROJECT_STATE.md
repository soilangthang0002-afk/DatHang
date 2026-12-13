# PROJECT STATE — ĐẶT HÀNG NHANH

## Trạng thái hiện tại
- **Phiên bản ứng dụng**: 1.2.0
- **Cơ sở dữ liệu**: IndexedDB (`dat_hang_nhanh_db`, `DB_VERSION = 2`) với các object store `suppliers`, `categories`, `products`, `orders`, `drafts`, `productImages`. Trạng thái mặt hàng không đặt được lưu qua trường tùy chọn `excludedProductIds?: string[]` ngay trên từng bản ghi `Order` theo khóa `${supplierId}__${deliveryDate}` (tương thích ngược với bản ghi cũ).
- **PWA**: Đã cấu hình `vite-plugin-pwa` (Workbox precache + font cache), Web App Manifest (`short_name: "Đặt Hàng"`), biểu tượng PNG 192/512/maskable và `apple-touch-icon.png` 180x180 cho iOS Safari.

## Cấu trúc module
- `src/types/models.ts`: Định nghĩa dữ liệu `Supplier`, `Category`, `Product`, `ProductImage`, `Order` (kèm `excludedProductIds`), `OrderItemSnapshot`, `PendingEditDraft`, `BackupPayload`.
- `src/db/indexedDb.ts`: Tầng lưu trữ IndexedDB không phá hủy dữ liệu khi nâng cấp phiên bản (`DB_VERSION = 2`), khóa chính đơn hàng `${supplierId}__${deliveryDate}` chống trùng ngày, lưu bản sao ảnh độc lập theo `productId` và xử lý lỗi đầy bộ nhớ (`QuotaExceededError`).
- `src/utils/imageUtils.ts`: Kiểm tra định dạng, xử lý ảnh HEIC/HEIF, thu nhỏ/nén JPEG độc lập cho IndexedDB.
- `src/utils/dateUtils.ts`: Nút ngày nhanh, định dạng ngày Việt & Séc.
- `src/utils/messageFormatter.ts`: Lọc `getVisibleOrderItems` loại trừ `excludedProductIds` độc lập theo từng ngày trước khi sinh tin nhắn 1 ngày hoặc gộp nhiều ngày theo mẫu riêng của từng đối tác.
- `src/utils/backupUtils.ts`: Tạo và kiểm tra hợp lệ file sao lưu JSON (bao gồm `productImages` và `excludedProductIds`, tương thích ngược với bản sao lưu cũ).
- `src/utils/sampleData.ts`: Dữ liệu mẫu tùy chọn (tiếng Việt & tiếng Séc).
- `src/components/OrderingView.tsx`: Luồng đặt hàng cốt lõi (chọn đối tác -> chọn ngày -> tự động hiện danh sách sản phẩm kèm ảnh thumbnail -> nhập số lượng, ẩn/khôi phục mặt hàng không đặt theo ngày -> xác nhận).
- `src/components/OrdersView.tsx`: Quản lý đơn hàng, lọc, chọn nhiều ngày xuất tin (chỉ hiển thị và xuất các mặt hàng không bị ẩn).
- `src/components/SuppliersView.tsx`: Quản lý đối tác, nhóm hàng, sản phẩm (thêm/thay/xóa ảnh), sao chép cấu hình và mẫu tin nhắn song ngữ.
- `src/components/ImagePreviewModal.tsx`: Hộp thoại xem phóng to ảnh sản phẩm dùng `ViewportModal`.
- `src/components/ExportMessageModal.tsx`: Xem trước, chỉnh sửa tạm, sao chép và chia sẻ qua Web Share API.
- `src/components/BackupView.tsx`: Thống kê lưu trữ, sao lưu/khôi phục JSON, hướng dẫn cài iPhone.
- `src/components/PWAInstallButton.tsx` & `src/components/OfflineIndicator.tsx`: Cài đặt PWA và trạng thái ngoại tuyến.
