import React, { useState } from 'react';
import { Download, Share, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 md:px-3 md:py-2 min-h-[32px] md:min-h-[40px] rounded-md bg-white/5 hover:bg-white/10 border border-[#D4A24C]/45 text-[#E5B85C] text-xs md:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        title="Install Wayfinder Chronicle to your device home screen"
      >
        <Download className="w-3.5 h-3.5 md:w-4 md:h-4 shrink-0" />
        <span className="hidden sm:inline">Install App</span>
        <span className="sm:hidden">Install</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 md:px-3 md:py-2 min-h-[32px] md:min-h-[40px] rounded-md bg-white/5 hover:bg-white/10 border border-[#D4A24C]/45 text-[#E5B85C] text-xs md:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Share className="w-3.5 h-3.5 shrink-0" />
          <span>Install</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-xl bg-[#161B26] border border-[#D4A24C]/40 p-5 shadow-2xl space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-base font-bold text-[#F3F4F6]">
                  Install on iPhone or iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="w-7 h-7 rounded-md bg-white/5 hover:bg-white/10 text-[#9CA3AF] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-xs text-[#D1D5DB] space-y-2 list-decimal list-inside leading-relaxed">
                <li>
                  Tap the <strong className="text-[#F3F4F6]">Share</strong> button in Safari’s toolbar.
                </li>
                <li>
                  Scroll down and tap <strong className="text-[#F3F4F6]">Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong className="text-[#F3F4F6]">Add</strong> to launch Wayfinder Chronicle fullscreen.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 min-h-[40px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 md:bottom-4 left-3 z-[75] flex items-center gap-2 rounded-lg bg-[#1A1F2B] border border-[#D4A24C]/55 px-3 py-2 text-xs font-medium text-[#E5B85C] shadow-xl"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Local saves &amp; cached assets active</span>
    </div>
  );
};
