import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/** Open sheets, topmost last: Escape closes only the top one, and the page scrolls again once all are closed. */
const openSheets: symbol[] = [];

/**
 * Content opened by a tap, drawn over the current screen: from the bottom edge on phones, centered on
 * larger screens. The page underneath does not move, so closing leaves the player where they tapped.
 * Leave out onClose when the player must answer.
 */
export function Sheet({ title, aside, onClose, wide = false, children }: {
  title: React.ReactNode;
  aside?: React.ReactNode;
  onClose?: () => void;
  wide?: boolean;
  children: React.ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const id = Symbol('sheet');
    const opener = document.activeElement;
    openSheets.push(id);
    document.body.style.overflow = 'hidden';
    panel.current?.focus({ preventScroll: true });
    const onKeyDown = (e: KeyboardEvent) => {
      // Details opened by a long press sit above every sheet and take Escape first.
      if (e.key === 'Escape' && openSheets.at(-1) === id && !document.querySelector('[data-inspect-overlay]')) close.current?.();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      openSheets.splice(openSheets.indexOf(id), 1);
      if (!openSheets.length) document.body.style.overflow = '';
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return createPortal(
    <div
      data-sheet
      onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}
      className="fixed inset-0 z-[80] bg-black/60 flex items-end sm:items-center justify-center sm:p-4 font-sans text-[#F3F4F6]"
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        tabIndex={-1}
        className={`w-full ${wide ? 'sm:max-w-4xl' : 'sm:max-w-xl'} max-h-[86dvh] rounded-t-2xl sm:rounded-2xl bg-[#1A1F2B] border-t sm:border border-[#D4A24C]/45 shadow-2xl flex flex-col overflow-hidden outline-none`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-white/10 shrink-0">
          <h3 className="font-display text-base font-bold text-[#E5B85C] leading-tight min-w-0">{title}</h3>
          <div className="flex items-center gap-1.5 shrink-0">
            {aside}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-10 h-10 grid place-items-center rounded-lg text-[#D1D5DB] hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3">{children}</div>
      </div>
    </div>,
    document.body
  );
}

/**
 * The result of a tap, shown near the thumb whatever the page is scrolled to. Shows when noticeKey
 * changes after the first render, then leaves by itself or when tapped.
 */
export function TapNotice({ noticeKey, tone = 'ok', children }: {
  noticeKey: string | number | null | undefined;
  tone?: 'ok' | 'warn' | 'plain';
  children: React.ReactNode;
}) {
  const first = useRef(noticeKey);
  const text = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (noticeKey === first.current) return;
    first.current = noticeKey;
    setShown(noticeKey != null);
  }, [noticeKey]);
  // Long results stay long enough to read.
  useEffect(() => {
    if (!shown) return;
    const length = text.current?.textContent?.length ?? 0;
    const timer = window.setTimeout(() => setShown(false), Math.max(7000, length * 70));
    return () => window.clearTimeout(timer);
  }, [shown, noticeKey]);
  if (!shown) return null;
  const color = tone === 'ok' ? 'border-[#62C38E]/60' : tone === 'warn' ? 'border-amber-500/60' : 'border-white/25';
  return createPortal(
    <button
      type="button"
      onClick={() => setShown(false)}
      className={`fixed z-[85] inset-x-3 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] md:bottom-6 mx-auto max-w-lg rounded-xl border ${color} bg-[#11141B] shadow-2xl px-4 py-3 text-left text-sm leading-relaxed text-[#F3F4F6] font-sans cursor-pointer max-h-[40dvh] overflow-y-auto`}
    >
      <span ref={text} role="status">{children}</span>
    </button>,
    document.body
  );
}

/** Follows a CSS media query. */
export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);
  return matches;
}

/** After a choice redraws a panel further down, scroll only as far as needed to show it. */
export function revealAfterChoice(ref: React.RefObject<HTMLElement | null>) {
  requestAnimationFrame(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
}
