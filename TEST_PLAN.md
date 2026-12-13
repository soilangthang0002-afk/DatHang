# TEST PLAN — ĐẶT HÀNG NHANH (T01 – T18)

| Mã | Kịch bản kiểm thử | Kết quả mong đợi | Trạng thái |
|---|---|---|---|
| T01 | Mở ứng dụng không tự chọn ngày | `selectedDate === null`, chưa mở danh sách sản phẩm khi chưa chạm ngày | Kiểm tra trên mã nguồn & trình duyệt |
| T02 | Chọn ngày tự động hiển thị danh sách sản phẩm | Chạm ngày nhanh hoặc lịch là hiển thị ngay danh sách sản phẩm | Kiểm tra trên mã nguồn & trình duyệt |
| T03 | Ngày mới có các ô số lượng trống | Toàn bộ ô input có giá trị rỗng `""` | Kiểm tra trên mã nguồn & trình duyệt |
| T04 | Không có số lượng mặc định là 1 | Không điền sẵn `1` ở bất kỳ sản phẩm nào | Kiểm tra trên mã nguồn & trình duyệt |
| T05 | Xác nhận ngày lưu chính xác | Lưu vào IndexedDB đúng số lượng (kể cả số thập phân) và đánh dấu `confirmed` | Kiểm tra trên mã nguồn & trình duyệt |
| T06 | Chọn ngày mới không làm mất đơn trước | Đơn ngày cũ vẫn nguyên vẹn trong IndexedDB | Kiểm tra trên mã nguồn & trình duyệt |
| T07 | Ngày mới tự động hiển thị danh sách sản phẩm | Chọn ngày tiếp theo hiện ngay danh sách trống | Kiểm tra trên mã nguồn & trình duyệt |
| T08 | Quay lại ngày cũ hiển thị đúng số lượng | Tải lại đúng số lượng đã lưu (vd: ba chỉ 10 kg, vai 5 kg) | Kiểm tra trên mã nguồn & trình duyệt |
| T09 | Sửa ngày cũ không tạo đơn trùng | Dùng khóa `${supplierId}__${deliveryDate}` cập nhật đè bản ghi cũ | Kiểm tra trên mã nguồn & trình duyệt |
| T10 | Đổi đối tác hiển thị đúng danh sách hàng | Sản phẩm tách biệt theo `supplierId` | Kiểm tra trên mã nguồn & trình duyệt |
| T11 | Mẫu tiếng Việt và tiếng Séc hoạt động độc lập | Mỗi đối tác có `messageTemplate` và `language` riêng | Kiểm tra trên mã nguồn & trình duyệt |
| T12 | Xuất riêng từng ngày chính xác | Tạo tin nhắn 1 ngày đúng ngôn ngữ & số lượng | Kiểm tra trên mã nguồn & trình duyệt |
| T13 | Xuất nhiều ngày chính xác | Gộp các ngày đã chọn theo thứ tự thời gian | Kiểm tra trên mã nguồn & trình duyệt |
| T14 | Đóng và mở lại ứng dụng không mất dữ liệu | Toàn bộ dữ liệu đọc lại từ IndexedDB khi mở lại | Kiểm tra trên mã nguồn & trình duyệt |
| T15 | Offline vẫn sử dụng được các chức năng chính | Service Worker precache asset và IndexedDB hoạt động không cần mạng | Đã cấu hình Workbox (`vite-plugin-pwa`); cần kiểm tra thực tế trên iPhone |
| T16 | Sao lưu và khôi phục thành công | Xuất JSON, kiểm tra hợp lệ file nhập và khôi phục chính xác | Kiểm tra trên mã nguồn & trình duyệt |
| T17 | Cập nhật phiên bản không làm mất database | `onupgradeneeded` dùng kiểm tra `oldVersion`, không xóa store cũ | Kiểm tra trên mã nguồn |
| T18 | Kiểm thử trực tiếp trên Safari iPhone | Cài vào MH chính qua Safari, kiểm tra bàn phím, cuộn và thao tác một tay | Chờ người dùng kiểm thử thực tế trên iPhone Safari |

## Kiểm thử chức năng Mặt hàng không đặt trong màn hình Đặt hàng (v1.2.0)

| Mã | Kịch bản kiểm thử | Kết quả |
|---|---|---|
| T01–T03 | Ẩn sản phẩm từ danh sách chính -> vào "Mặt hàng không đặt" -> khôi phục với số lượng trống | Kiểm tra logic & UI trên mã nguồn; chờ thử thao tác chạm trên trình duyệt/iPhone |
| T04, T10, T11 | Lọc mặt hàng ẩn khỏi xuất tin nhắn 1 ngày & nhiều ngày độc lập theo từng ngày | PASS (kiểm thử unit `messageFormatter.ts`) |
| T05–T09 | Xóa số lượng khi ẩn, khôi phục giữ ô trống, lưu IndexedDB riêng theo đối tác & ngày | Kiểm tra logic IndexedDB & state trên mã nguồn; chờ thử reload thực tế trên Safari iPhone |
| T12, T13 | Backup/Restore JSON bảo toàn `excludedProductIds`, tương thích ngược backup cũ | PASS (kiểm thử unit `backupUtils.ts`) |
| T14 | Hồi quy luồng đặt hàng, xác nhận, sửa đơn và xuất Việt/Séc | PASS (`tsc --noEmit`, `vite build`, kiểm thử unit xuất tin) |
