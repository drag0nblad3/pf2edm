import React, { useLayoutEffect, useRef, useState } from 'react';

/**
 * Prose that starts at a few lines and opens in place. The button shows only when something is
 * actually cut off, so short text looks like any other paragraph.
 */
export function ReadMore({ lines = 3, className = '', children }: { lines?: number; className?: string; children: React.ReactNode }) {
  const text = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  useLayoutEffect(() => {
    const element = text.current;
    if (!element || open) return;
    const measure = () => setCut(element.scrollHeight > element.clientHeight + 2);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    return () => watch.disconnect();
  }, [open, children, lines]);
  return (
    <div className={className}>
      <div ref={text} style={open ? undefined : { display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: lines, overflow: 'hidden' }}>{children}</div>
      {(cut || open) && (
        <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="min-h-[32px] pr-4 text-xs font-semibold text-[#E5B85C] cursor-pointer">
          {open ? 'Show less' : 'Read more'}
        </button>
      )}
    </div>
  );
}
