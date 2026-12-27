import React from 'react';
import { ArrowRight, Lock } from 'lucide-react';

/**
 * The way out of a scene, kept at the bottom of the screen while the scene above it scrolls. Until the
 * way is open it says where it leads and what is still missing. Goes last in its scene.
 */
export function NextStepBar({ label, lockedHint, onGo }: { label: React.ReactNode; lockedHint?: string | null; onGo: () => void }) {
  return (
    <div className="next-step sticky bottom-0 z-20 -mx-2 md:mx-0 px-2 md:px-3 pt-2 bg-[#11141B]/95 backdrop-blur-md border-t border-white/10 md:rounded-xl md:border">
      {lockedHint ? (
        <div className="min-h-[44px] flex items-center gap-2.5 px-1">
          <Lock className="w-4 h-4 shrink-0 text-[#E5B85C]" />
          <div className="min-w-0 text-xs leading-snug">
            <p className="text-[#F3F4F6]">{lockedHint}</p>
            <p className="truncate text-[#9CA3AF]">Then: {label}</p>
          </div>
        </div>
      ) : (
        <button type="button" onClick={onGo} className="w-full min-h-[44px] px-4 py-2 rounded-lg bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-sm font-bold leading-tight inline-flex items-center justify-center gap-2 cursor-pointer">
          <span>{label}</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>
      )}
    </div>
  );
}
