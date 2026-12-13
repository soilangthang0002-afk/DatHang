import {
  AlertCircle,
  CheckCircle2,
  Download,
  HardDrive,
  Upload,
} from 'lucide-react';
import React, {useRef, useState} from 'react';
import type {
  BackupPayload,
  Category,
  Order,
  Product,
  ProductImage,
  Supplier,
} from '../types/models';
import {
  type BackupValidationResult,
  createBackupPayload,
  downloadBackupJson,
  validateBackupJson,
} from '../utils/backupUtils';
import {ConfirmDialog} from './ConfirmDialog';
import {PWAInstallButton} from './PWAInstallButton';

interface BackupViewProps {
  suppliers: Supplier[];
  categories: Category[];
  products: Product[];
  orders: Order[];
  productImages: ProductImage[];
  onRestoreBackup: (payload: BackupPayload) => Promise<void>;
}

export const BackupView: React.FC<BackupViewProps> = ({
  suppliers,
  categories,
  products,
  orders,
  productImages,
  onRestoreBackup,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);
  const [validationResult, setValidationResult] = useState<BackupValidationResult | null>(null);
  const [confirmRestoreOpen, setConfirmRestoreOpen] = useState(false);
  const [restoreFeedback, setRestoreFeedback] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const handleExportBackup = () => {
    const payload = createBackupPayload({
      suppliers,
      categories,
      products,
      orders,
      productImages,
    });
    const filename = downloadBackupJson(payload);
    setExportFeedback(`Đã tải xuống tệp sao lưu: ${filename}`);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setRestoreFeedback(null);
    setRestoreError(null);
    if (!file) return;

    try {
      const text = await file.text();
      const result = validateBackupJson(text);
      setValidationResult(result);
    } catch {
      setValidationResult({
        valid: false,
        error: 'Không thể đọc tệp đã chọn.',
      });
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleConfirmRestore = async () => {
    if (!validationResult?.valid || !validationResult.payload) return;
    setRestoreError(null);
    try {
      await onRestoreBackup(validationResult.payload);
      setConfirmRestoreOpen(false);
      setValidationResult(null);
      setRestoreFeedback('Đã khôi phục toàn bộ dữ liệu từ bản sao lưu thành công.');
    } catch (err) {
      setConfirmRestoreOpen(false);
      setRestoreError(
        err instanceof Error ? err.message : 'Khôi phục dữ liệu thất bại trên thiết bị này.',
      );
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Storage overview */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <HardDrive className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Dữ liệu lưu trên thiết bị (IndexedDB)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">
              Mọi đơn hàng và danh mục được lưu trực tiếp trên iPhone hoặc trình duyệt này, không gửi lên máy chủ bên ngoài.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-1">
          {[
            {label: 'Đối tác', value: suppliers.length},
            {label: 'Nhóm hàng', value: categories.length},
            {label: 'Sản phẩm', value: products.length},
            {label: 'Ảnh sản phẩm', value: productImages.length},
            {label: 'Đơn hàng', value: orders.length},
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3"
            >
              <div className="text-xs text-slate-500">{stat.label}</div>
              <div className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                {stat.value}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Backup & Restore */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-5">
        <div>
          <h3 className="text-base font-bold text-slate-900">Sao lưu & khôi phục dữ liệu (JSON)</h3>
          <p className="mt-1 text-xs text-slate-500 leading-relaxed">
            Xuất file JSON để cất giữ trong Tệp (Files) / iCloud Drive trên iPhone hoặc chuyển sang máy khác.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={handleExportBackup}
            className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 active:scale-[0.98] transition-colors"
          >
            <Download className="h-4 w-4" />
            <span>Xuất file sao lưu JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 active:scale-[0.98] transition-colors"
          >
            <Upload className="h-4 w-4" />
            <span>Chọn file để khôi phục</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
        </div>

        {exportFeedback && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>{exportFeedback}</span>
          </div>
        )}

        {restoreFeedback && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>{restoreFeedback}</span>
          </div>
        )}

        {restoreError && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-900">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-700 mt-0.5" />
            <span>{restoreError}</span>
          </div>
        )}

        {/* Validation Preview */}
        {validationResult && (
          <div
            className={`rounded-xl border p-4 space-y-3 ${
              validationResult.valid
                ? 'border-emerald-200 bg-emerald-50/50'
                : 'border-rose-200 bg-rose-50'
            }`}
          >
            {!validationResult.valid ? (
              <div className="flex items-start gap-2.5 text-sm text-rose-800">
                <AlertCircle className="h-5 w-5 shrink-0 text-rose-700 mt-0.5" />
                <div>
                  <p className="font-semibold">Tệp sao lưu không hợp lệ</p>
                  <p className="mt-0.5 text-xs">{validationResult.error}</p>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700 mt-0.5" />
                  <div className="text-sm text-slate-900">
                    <p className="font-bold">Tệp sao lưu hợp lệ — Sẵn sàng khôi phục</p>
                    <p className="mt-1 text-xs text-slate-600 tabular-nums">
                      Gồm: {validationResult.summary?.suppliersCount} đối tác ·{' '}
                      {validationResult.summary?.categoriesCount} nhóm hàng ·{' '}
                      {validationResult.summary?.productsCount} sản phẩm ·{' '}
                      {validationResult.summary?.imagesCount ?? 0} ảnh ·{' '}
                      {validationResult.summary?.ordersCount} đơn hàng
                    </p>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setValidationResult(null)}
                    className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRestoreOpen(true)}
                    className="min-h-[40px] rounded-xl bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Khôi phục dữ liệu này
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </section>

      {/* iPhone PWA Install Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <h3 className="text-base font-bold text-slate-900">Cài đặt ứng dụng trên iPhone</h3>
        <p className="text-xs text-slate-600 leading-relaxed">
          Thêm ứng dụng lên màn hình chính qua Safari để mở nhanh như ứng dụng riêng và sử dụng được ngay cả khi mất mạng.
        </p>
        <div className="pt-1">
          <PWAInstallButton />
        </div>
      </section>

      <ConfirmDialog
        open={confirmRestoreOpen}
        title="Xác nhận ghi đè dữ liệu hiện tại?"
        description={`Thao tác này sẽ thay thế toàn bộ đối tác, sản phẩm, ảnh sản phẩm và đơn hàng hiện có bằng dữ liệu trong tệp sao lưu (${validationResult?.summary?.suppliersCount ?? 0} đối tác, ${validationResult?.summary?.productsCount ?? 0} sản phẩm, ${validationResult?.summary?.imagesCount ?? 0} ảnh, ${validationResult?.summary?.ordersCount ?? 0} đơn hàng).`}
        confirmLabel="Xác nhận khôi phục"
        destructive
        onConfirm={() => void handleConfirmRestore()}
        onCancel={() => setConfirmRestoreOpen(false)}
      />
    </div>
  );
};
