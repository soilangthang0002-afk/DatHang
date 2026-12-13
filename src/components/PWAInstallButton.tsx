import {Download, Share, Smartphone, X} from 'lucide-react';
import React, {useState} from 'react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {ViewportModal} from './ViewportModal';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({compact = false}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 active:scale-[0.98] whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4" />
        <span>{compact ? 'Cài ứng dụng' : 'Cài lên màn hình chính'}</span>
      </button>
    );
  }

  // Show iPhone/iPad Safari instructions button (or generic guide in backup view)
  if (isIOS || !compact) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 active:scale-[0.98] whitespace-nowrap shrink-0"
        >
          <Smartphone className="h-4 w-4 text-emerald-700" />
          <span>{compact ? 'Cài iPhone' : 'Hướng dẫn cài lên iPhone'}</span>
        </button>

        <ViewportModal open={showGuide} labelledBy="ios-install-title">
          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
            <h3 id="ios-install-title" className="text-lg font-bold text-slate-900">
              Cài đặt lên màn hình chính iPhone
            </h3>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="inline-flex min-h-[44px] min-w-[44px] -mr-2 -mt-1 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              aria-label="Đóng"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div
            data-modal-scroll
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4"
          >
            <ol className="space-y-3 text-sm text-slate-700 leading-relaxed">
              <li className="flex items-start gap-3">
                <span className="font-mono text-xs font-semibold text-emerald-700 pt-0.5">01.</span>
                <span>
                  Mở ứng dụng này bằng trình duyệt <strong>Safari</strong> trên iPhone.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-mono text-xs font-semibold text-emerald-700 pt-0.5">02.</span>
                <span className="flex items-center flex-wrap gap-1">
                  Nhấn nút <strong className="inline-flex items-center gap-1"><Share className="h-3.5 w-3.5" /> Chia sẻ</strong> ở thanh công cụ phía dưới Safari.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-mono text-xs font-semibold text-emerald-700 pt-0.5">03.</span>
                <span>
                  Cuộn xuống và chọn <strong>Thêm vào MH chính</strong> (Add to Home Screen), sau đó nhấn <strong>Thêm</strong>.
                </span>
              </li>
            </ol>

            <p className="mt-4 text-xs text-slate-500">
              Sau khi cài xong, mở ứng dụng từ màn hình chính để dùng toàn màn hình và hoạt động ngoại tuyến.
            </p>
          </div>

          <div className="shrink-0 border-t border-slate-200 bg-white px-5 py-3.5">
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
            >
              Đã hiểu
            </button>
          </div>
        </ViewportModal>
      </>
    );
  }

  return null;
};
