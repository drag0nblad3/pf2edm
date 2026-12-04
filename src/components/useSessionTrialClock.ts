import { useEffect, useRef, useState } from 'react';
import type { SavedSessionProgress } from '../lib/campaigns/sessionProgress';

export function useSessionTrialClock(savedProgress: SavedSessionProgress | null) {
  // Local timing for the session-length trial. Count foreground activity, not
  // background time or more than two minutes of inactivity. Persist with progress.
  const [trialActiveMs, setTrialActiveMs] = useState(() => Math.max(0, savedProgress?.trialActiveMs ?? 0));
  const [trialTimingPartial, setTrialTimingPartial] = useState(() => savedProgress?.trialTimingPartial ?? Boolean(savedProgress && savedProgress.trialActiveMs === undefined));
  const trialClock = useRef({ tick: performance.now(), activity: performance.now(), visible: document.visibilityState === 'visible' });
  useEffect(() => {
    const clock = trialClock.current;
    clock.tick = clock.activity = performance.now();
    clock.visible = document.visibilityState === 'visible';
    const sample = () => {
      const now = performance.now();
      const elapsed = clock.visible ? Math.max(0, Math.min(now, clock.activity + 120000) - clock.tick) : 0;
      clock.tick = now;
      // Bound the sample to avoid charging for a suspended process.
      if (elapsed > 0) setTrialActiveMs(prev => prev + Math.min(elapsed, 20000));
    };
    const activity = () => { const now = performance.now(); if (now - clock.activity > 120000) sample(); clock.activity = now; };
    const visibility = () => {
      sample();
      clock.visible = document.visibilityState === 'visible';
      if (clock.visible) clock.activity = performance.now();
    };
    const timer = window.setInterval(sample, 15000);
    window.addEventListener('pointerdown', activity, {passive:true});
    window.addEventListener('keydown', activity);
    window.addEventListener('wheel', activity, {passive:true});
    window.addEventListener('touchstart', activity, {passive:true});
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pointerdown', activity);
      window.removeEventListener('keydown', activity);
      window.removeEventListener('wheel', activity);
      window.removeEventListener('touchstart', activity);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);

  const resetTrialClock = () => {
    setTrialActiveMs(0);
    setTrialTimingPartial(false);
    trialClock.current.tick = trialClock.current.activity = performance.now();
  };
  return { trialActiveMs, trialTimingPartial, resetTrialClock };
}
