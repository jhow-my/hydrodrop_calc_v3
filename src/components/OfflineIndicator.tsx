import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="offline-indicator"
      className="fixed bottom-10 left-4 z-40 flex items-center gap-2 bg-[#121212] text-white border-2 border-[#d90000] px-3 py-1.5 font-mono text-[10px] font-medium shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#ff4d4d] shrink-0" />
      <span>Offline Mode — Running locally from cache</span>
    </div>
  );
};
