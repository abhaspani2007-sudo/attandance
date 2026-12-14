import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 right-4 sm:right-auto z-40 inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium text-amber-950 bg-amber-100 border border-amber-300 rounded-xl shadow-md"
    >
      <WifiOff className="w-4 h-4 text-amber-800 shrink-0" aria-hidden="true" />
      <span>
        Offline Mode — Attendance and rosters continue saving locally. Photo OCR
        requires internet.
      </span>
    </div>
  );
}
