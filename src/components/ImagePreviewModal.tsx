import {X} from 'lucide-react';
import React, {useEffect} from 'react';
import type {ProductImage} from '../types/models';
import {ViewportModal} from './ViewportModal';

interface ImagePreviewModalProps {
  open: boolean;
  productName: string;
  unit?: string;
  image: ProductImage | null;
  onClose: () => void;
}

export const ImagePreviewModal: React.FC<ImagePreviewModalProps> = ({
  open,
  productName,
  unit,
  image,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  return (
    <ViewportModal open={open && !!image} labelledBy="image-preview-title" maxWidthClass="max-w-lg">
      {image && (
        <div className="flex flex-1 min-h-0 flex-col overflow-hidden">
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
            <div className="min-w-0">
              <h3
                id="image-preview-title"
                className="text-base sm:text-lg font-bold text-slate-900 truncate"
              >
                {productName}
              </h3>
              {unit && (
                <p className="text-xs text-slate-500 mt-0.5">Đơn vị: {unit}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[44px] min-w-[44px] -mr-2 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              aria-label="Đóng xem ảnh"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Image Body */}
          <div
            data-modal-scroll
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-slate-50 p-4 flex items-center justify-center"
          >
            <img
              src={image.dataUrl}
              alt={productName}
              className="max-h-[60dvh] w-auto max-w-full rounded-xl object-contain shadow-xs bg-white"
            />
          </div>

          {/* Footer */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-3">
            <span className="text-xs text-slate-500 tabular-nums">
              {image.width}×{image.height}px · {Math.max(1, Math.round(image.sizeBytes / 1024))} KB
            </span>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </ViewportModal>
  );
};
