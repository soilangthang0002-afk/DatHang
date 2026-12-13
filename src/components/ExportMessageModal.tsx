import {Check, Copy, RotateCcw, Share2, X} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import type {Order, Supplier} from '../types/models';
import {formatCompactVNDate} from '../utils/dateUtils';
import {buildMultiOrderMessage, getVisibleOrderItems} from '../utils/messageFormatter';
import {ViewportModal} from './ViewportModal';

interface ExportMessageModalProps {
  open: boolean;
  supplier: Supplier | null;
  orders: Order[];
  onClose: () => void;
  onMarkExported: (orderIds: string[]) => Promise<void>;
}

export const ExportMessageModal: React.FC<ExportMessageModalProps> = ({
  open,
  supplier,
  orders,
  onClose,
  onMarkExported,
}) => {
  const sortedOrders = useMemo(
    () =>
      orders
        .filter((o) => getVisibleOrderItems(o).length > 0)
        .sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate)),
    [orders],
  );

  const generatedMessage = useMemo(() => {
    if (!supplier || sortedOrders.length === 0) return '';
    return buildMultiOrderMessage(supplier, sortedOrders);
  }, [supplier, sortedOrders]);

  const [messageText, setMessageText] = useState('');
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMessageText(generatedMessage);
      setCopied(false);
      setStatusMessage(null);
    }
  }, [open, generatedMessage]);

  if (!open || !supplier || sortedOrders.length === 0) return null;

  const canWebShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopy = async () => {
    let success = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(messageText);
        success = true;
      }
    } catch {
      success = false;
    }

    if (!success) {
      const textarea = document.createElement('textarea');
      textarea.value = messageText;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        success = document.execCommand('copy');
      } catch {
        success = false;
      }
      document.body.removeChild(textarea);
    }

    if (success) {
      setCopied(true);
      setStatusMessage('Đã sao chép tin nhắn vào bộ nhớ tạm.');
      await onMarkExported(sortedOrders.map((o) => o.id));
    } else {
      setStatusMessage('Không thể sao chép tự động. Hãy chọn toàn bộ nội dung ở trên để chép tay.');
    }
  };

  const handleShare = async () => {
    if (!canWebShare) return;
    try {
      await navigator.share({
        title: `Đơn hàng ${supplier.name}`,
        text: messageText,
      });
      setStatusMessage('Đã mở chia sẻ và đánh dấu đơn là đã xuất tin nhắn.');
      await onMarkExported(sortedOrders.map((o) => o.id));
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setStatusMessage('Không thể mở hộp thoại chia sẻ trên thiết bị này.');
      }
    }
  };

  const dateListLabel = sortedOrders.map((o) => formatCompactVNDate(o.deliveryDate)).join(', ');

  return (
    <ViewportModal
      open={open}
      labelledBy="export-msg-title"
      maxWidthClass="max-w-xl"
    >
      <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
        <div className="min-w-0">
          <h3 id="export-msg-title" className="text-base sm:text-lg font-bold text-slate-900 truncate">
            {sortedOrders.length > 1
              ? `Gộp ${sortedOrders.length} ngày · ${supplier.name}`
              : `Xuất tin nhắn · ${supplier.name}`}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {sortedOrders.length === 1
              ? `Ngày giao: ${dateListLabel}`
              : `${sortedOrders.length} ngày giao: ${dateListLabel}`}{' '}
            · {supplier.language === 'cs' ? 'Tiếng Séc' : 'Tiếng Việt'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-[44px] min-w-[44px] -mr-2 -mt-1 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          aria-label="Đóng"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div
        data-modal-scroll
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="export-textarea" className="text-xs font-semibold text-slate-700">
            Nội dung tin nhắn (có thể chỉnh sửa trước khi sao chép)
          </label>
          <button
            type="button"
            onClick={() => {
              setMessageText(generatedMessage);
              setCopied(false);
              setStatusMessage(null);
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 py-1 px-2"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Tạo lại từ mẫu</span>
          </button>
        </div>

        <textarea
          id="export-textarea"
          rows={8}
          value={messageText}
          onChange={(e) => {
            setMessageText(e.target.value);
            setCopied(false);
          }}
          className="w-full rounded-xl border border-slate-300 bg-slate-50/50 p-3.5 text-base text-slate-900 leading-relaxed focus:border-emerald-700 focus:bg-white focus:outline-none"
        />

        <p className="text-xs text-slate-500 leading-relaxed">
          Chỉnh sửa tại đây không làm thay đổi mẫu gốc của đối tác. Ứng dụng không tự động gửi tin nhắn cho đối tác.
        </p>

        {statusMessage && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900"
          >
            {statusMessage}
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-slate-200 bg-white px-5 py-3.5 flex flex-col sm:flex-row gap-2.5">
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 active:scale-[0.98] transition-colors"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          <span>{copied ? 'Đã sao chép tin nhắn' : 'Sao chép tin nhắn'}</span>
        </button>

        {canWebShare && (
          <button
            type="button"
            onClick={() => void handleShare()}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 active:scale-[0.98] transition-colors"
          >
            <Share2 className="h-4 w-4" />
            <span>Chia sẻ</span>
          </button>
        )}
      </div>
    </ViewportModal>
  );
};
