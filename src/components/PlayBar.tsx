import React, { useState } from 'react';
import { ChevronLeft, Eye, EyeOff, Menu } from 'lucide-react';
import { useDmMode } from '../lib/dmMode';
import { Sheet } from './Sheet';

/** A square button in the bar, big enough for a thumb. */
export const PLAY_BAR_KEY = 'h-10 min-w-10 px-2 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer';

/**
 * The one bar shown during a session or an arena bout: the way out, where the party is, and a menu
 * for everything used now and then. On phones it stands in for the app's own top bar, so the scene
 * starts right under it.
 */
export function PlayBar({ onBack, backLabel, title, subtitle, menuTitle, menu, children }: {
  onBack: () => void;
  backLabel: string;
  title: string;
  subtitle?: React.ReactNode;
  menuTitle?: string;
  /** Leave out where nothing but leaving makes sense. */
  menu?: (close: () => void) => React.ReactNode;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const heading = (
    <>
      <span className="block truncate text-sm font-bold leading-tight text-[#F3F4F6]">{title}</span>
      {subtitle && <span className="block truncate text-[11px] leading-tight text-[#9CA3AF]">{subtitle}</span>}
    </>
  );
  return (
    <div className="play-bar z-30 border-b border-white/10 bg-[#11141B]/95 backdrop-blur-md">
      <div className="max-w-[1440px] mx-auto h-12 px-1 md:px-4 flex items-center gap-1">
        <button type="button" onClick={onBack} aria-label={backLabel} title={backLabel} className={`${PLAY_BAR_KEY} shrink-0 text-[#D1D5DB] hover:bg-white/10`}>
          <ChevronLeft className="w-5 h-5" />
          <span className="hidden md:inline">{backLabel}</span>
        </button>
        {menu ? (
          <button type="button" onClick={() => setOpen(true)} className="min-w-0 flex-1 h-10 text-left cursor-pointer">{heading}</button>
        ) : (
          <div className="min-w-0 flex-1">{heading}</div>
        )}
        <div className="flex items-center gap-1 shrink-0">
          {children}
          {menu && (
            <button type="button" onClick={() => setOpen(true)} aria-label={menuTitle} title={menuTitle} className={`${PLAY_BAR_KEY} text-[#D1D5DB] hover:bg-white/10`}>
              <Menu className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>
      {menu && open && <Sheet title={menuTitle} onClose={close}>{menu(close)}</Sheet>}
    </div>
  );
}

/** One full-width row of a play menu. */
export function PlayMenuRow({ icon, label, detail, note, tone = 'text-[#F3F4F6]', ...button }: {
  icon: React.ReactNode;
  label: React.ReactNode;
  /** A short value on the right. */
  detail?: React.ReactNode;
  /** A sentence under the label. */
  note?: React.ReactNode;
  tone?: string;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...button} className={`w-full min-h-[44px] px-3 py-1.5 rounded-lg border border-white/10 bg-[#11141B] flex items-center gap-2.5 text-left text-sm font-semibold cursor-pointer disabled:opacity-50 ${tone}`}>
      <span className="shrink-0">{icon}</span>
      <span className="min-w-0 flex-1">{label}{note && <span className="block text-xs font-normal leading-snug text-[#9CA3AF]">{note}</span>}</span>
      {detail && <span className="min-w-0 text-right text-xs font-normal text-[#9CA3AF]">{detail}</span>}
    </button>
  );
}

/** DM Mode lives in the app's top bar, which phones hide during play. */
export function DmModeRow() {
  const { dmMode, toggleDmMode } = useDmMode();
  return (
    <PlayMenuRow
      onClick={toggleDmMode}
      aria-pressed={dmMode}
      icon={dmMode ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
      label="DM Mode"
      detail={dmMode ? 'On: hidden info is shown dimmed' : 'Off'}
      tone={dmMode ? 'text-[#DDD6FE]' : undefined}
    />
  );
}
