import React from 'react';
import {useViewport} from '../hooks/useViewport';

interface ViewportModalProps {
  open: boolean;
  labelledBy: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

/**
 * Shared modal viewport shell:
 * - Anchors strictly inside the active visualViewport (top + height) so iOS Safari keyboard
 *   and Google AI Studio Preview iframe never clip or obscure the header/footer.
 * - Respects safe-area-inset-top / bottom once on the outer backdrop.
 * - Constrains dialog card height with max-h-full flex-col so a single inner body scrolls cleanly.
 */
export const ViewportModal: React.FC<ViewportModalProps> = ({
  open,
  labelledBy,
  maxWidthClass = 'max-w-md',
  children,
}) => {
  const viewport = useViewport();

  if (!open) return null;

  return (
    <div
      className="fixed left-0 right-0 z-50 flex items-center justify-center bg-slate-900/50 px-3 sm:px-4 modal-safe-padding backdrop-blur-xs"
      style={
        viewport.hasVisualViewport
          ? {top: `${viewport.offsetTop}px`, height: `${viewport.height}px`}
          : {top: 0, height: '100dvh'}
      }
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
    >
      <div
        className={`flex w-full ${maxWidthClass} max-h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl`}
      >
        {children}
      </div>
    </div>
  );
};
