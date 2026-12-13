import {AlertTriangle} from 'lucide-react';
import React from 'react';
import {ViewportModal} from './ViewportModal';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  destructive = false,
  onConfirm,
  onCancel,
}) => {
  return (
    <ViewportModal open={open} labelledBy="confirm-dialog-title">
      <div
        data-modal-scroll
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-6"
      >
        <div className="flex items-start gap-3">
          {destructive && (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
              <AlertTriangle className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h3 id="confirm-dialog-title" className="text-base font-bold text-slate-900">
              {title}
            </h3>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed whitespace-pre-line">
              {description}
            </p>
          </div>
        </div>
      </div>

      <div className="shrink-0 border-t border-slate-200 bg-white px-5 py-3.5 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`min-h-[44px] rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-colors whitespace-nowrap ${
            destructive
              ? 'bg-rose-700 hover:bg-rose-800'
              : 'bg-emerald-700 hover:bg-emerald-800'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </ViewportModal>
  );
};
