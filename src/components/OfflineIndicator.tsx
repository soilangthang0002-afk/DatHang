import {WifiOff} from 'lucide-react';
import React from 'react';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import {useViewport} from '../hooks/useViewport';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const viewport = useViewport();

  if (isOnline || viewport.isKeyboardOpen) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 lg:bottom-4 left-4 right-4 sm:right-auto sm:max-w-sm z-40 flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 shadow-md"
    >
      <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
      <span>Đang ngoại tuyến — Dữ liệu vẫn được lưu trên thiết bị.</span>
    </div>
  );
};
