import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { EyeOff } from 'lucide-react';

/**
 * DM (Game Master) Mode
 *
 * A single app-wide switch that reveals information the table should not see:
 * future campaign chapters, true enemy statblocks, secret check rolls, hidden map
 * waypoints and locked rewards. Everything shown only because DM Mode is on is
 * rendered dimmed with a dashed violet outline and a "DM" tag, so it is never
 * mistaken for player-facing content.
 */

const STORAGE_KEY = 'wayfinder:dm-mode';

interface DmModeContextValue {
  dmMode: boolean;
  setDmMode: (next: boolean) => void;
  toggleDmMode: () => void;
}

const DmModeContext = createContext<DmModeContextValue>({
  dmMode: false,
  setDmMode: () => {},
  toggleDmMode: () => {},
});

function readStoredDmMode(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export const DmModeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [dmMode, setDmModeState] = useState<boolean>(readStoredDmMode);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, dmMode ? '1' : '0');
    } catch {
      // storage unavailable (private mode); DM Mode just won't persist
    }
  }, [dmMode]);

  const setDmMode = useCallback((next: boolean) => setDmModeState(next), []);
  const toggleDmMode = useCallback(() => setDmModeState((v) => !v), []);

  return (
    <DmModeContext.Provider value={{ dmMode, setDmMode, toggleDmMode }}>{children}</DmModeContext.Provider>
  );
};

export const useDmMode = (): DmModeContextValue => useContext(DmModeContext);

/** Classes applied to every DM-only block: dimmed, dashed violet outline. */
export const DM_DIM_CLASS = 'opacity-50 border border-dashed border-[#A78BFA]/60 rounded-md';
/** Text-only variant for inline DM spans. */
export const DM_DIM_TEXT_CLASS = 'opacity-60 text-[#C4B5FD] italic';

export const DmTag: React.FC<{ label?: string; className?: string }> = ({ label = 'DM', className = '' }) => (
  <span
    className={`inline-flex items-center gap-0.5 px-1 py-[1px] rounded bg-[#A78BFA]/20 text-[#C4B5FD] text-[9px] font-bold uppercase tracking-wider leading-none not-italic align-middle shrink-0 ${className}`}
    title="Visible only in DM Mode"
  >
    <EyeOff className="w-2.5 h-2.5" />
    {label}
  </span>
);

/**
 * Renders children only when DM Mode is on, wrapped in the dimmed DM style.
 * `as` lets it sit inline (span) or as a block (div).
 */
export const DmOnly: React.FC<{
  children: React.ReactNode;
  as?: 'div' | 'span';
  className?: string;
  label?: string;
}> = ({ children, as = 'div', className = '', label }) => {
  const { dmMode } = useDmMode();
  if (!dmMode) return null;
  if (as === 'span') {
    return (
      <span className={`inline-flex items-center gap-1 ${DM_DIM_TEXT_CLASS} ${className}`}>
        <DmTag label={label} />
        <span>{children}</span>
      </span>
    );
  }
  return (
    <div className={`${DM_DIM_CLASS} px-2 py-1.5 text-xs text-[#DDD6FE] ${className}`}>
      <div className="flex items-start gap-1.5">
        <DmTag label={label} className="mt-[1px]" />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
};
