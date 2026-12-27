import { computeVfxDurationMs, footprintCenter as vfxFootprintCenter, type DefenseOverlayItem } from '../lib/rules/combat/attackVfx';
import React from 'react';
import { Combatant, DegreeOfSuccess, FloatingText } from '../types/pf2e';
import { CombatResultBanner, CombatVfxEvent } from './CombatVfxLayer';
import type { useTacticalCamera } from './useTacticalCamera';
interface VfxPorts {
 setFloatingTexts: React.Dispatch<React.SetStateAction<FloatingText[]>>;
 setVfxEvents: React.Dispatch<React.SetStateAction<CombatVfxEvent[]>>;
 setMovingUnits: React.Dispatch<React.SetStateAction<Record<string,number>>>;
 setResultBanner: React.Dispatch<React.SetStateAction<CombatResultBanner|null>>;
 bannerTimerRef: {current:number|null};
 focusActionAndReturn: ReturnType<typeof useTacticalCamera>['focusActionAndReturn'];
}
/** Text just announced over the board, known before React has drawn it. */
export const announcedTexts:{text:FloatingText;at:number;used:boolean}[]=[];
const REMEMBERED_MS=2600;

export function createTacticalVfxActions({setFloatingTexts,setVfxEvents,setMovingUnits,setResultBanner,bannerTimerRef,focusActionAndReturn}:VfxPorts){
  const spawnFloat = (x: number, y: number, text: string, tone: FloatingText['tone']) => {
    const id = `ft-${Date.now()}-${Math.random()}`;
    const now = Date.now();
    while (announcedTexts.length > 0 && now - announcedTexts[0].at > REMEMBERED_MS) announcedTexts.shift();
    announcedTexts.push({ text: { id, x, y, text, tone }, at: now, used: false });
    setFloatingTexts((prev) => [...prev, { id, x, y, text, tone }]);
    window.setTimeout(() => {
      setFloatingTexts((prev) => prev.filter((f) => f.id !== id));
    }, 2100);
  };

  const spawnVfx = (fx: Omit<CombatVfxEvent, 'id'>, durationMs = 760) => {
    const id = `vfx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    // Headroom for the slower tabletop animations (index.css .tabletop-vfx).
    const totalDurationMs = Math.round(computeVfxDurationMs(fx.affectedCells, durationMs, fx.diceCount) * 1.35);
    setVfxEvents((prev) => [...prev, { ...fx, id }]);
    window.setTimeout(() => {
      setVfxEvents((prev) => prev.filter((e) => e.id !== id));
    }, totalDurationMs);
  };

  const spawnSaveOverlay = (
    unit: Pick<Combatant, 'x' | 'y' | 'size' | 'spaceSquares'>,
    degree: DegreeOfSuccess,
    saveType?: 'fortitude' | 'reflex' | 'will',
    delayMs = 0
  ) => {
    const center = vfxFootprintCenter(unit);
    spawnVfx(
      {
        kind: 'save_badge',
        fromX: center.x,
        fromY: center.y,
        toX: center.x,
        toY: center.y,
        color: '#38BDF8',
        saveDegree: degree,
        saveType,
        ...(delayMs > 0 ? { affectedCells: [{ x: center.x, y: center.y, delayMs }] } : {}),
      },
      1240
    );
  };

  const spawnDefenseOverlay = (
    unit: Pick<Combatant, 'x' | 'y' | 'size' | 'spaceSquares'>,
    defenseItems: DefenseOverlayItem[]
  ) => {
    if (defenseItems.length === 0) return;
    const center = vfxFootprintCenter(unit);
    spawnVfx(
      {
        kind: 'defense_badge',
        fromX: center.x,
        fromY: center.y,
        toX: center.x,
        toY: center.y,
        color:
          defenseItems[0].kind === 'weakness'
            ? '#FB923C'
            : defenseItems[0].kind === 'resistance'
            ? '#60A5FA'
            : '#C084FC',
        defenseItems,
      },
      1240
    );
  };

  const spawnImmunityOverlay = (unit: Pick<Combatant, 'x' | 'y' | 'size' | 'spaceSquares'>) => {
    spawnDefenseOverlay(unit, [{ kind: 'immunity', label: 'IMMUNE' }]);
  };

  const showResultBanner = (banner: Omit<CombatResultBanner, 'id'>, durationMs = 2600) => {
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    const id = `ban-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setResultBanner({ ...banner, id });
    bannerTimerRef.current = window.setTimeout(() => {
      setResultBanner((cur) => (cur?.id === id ? null : cur));
    }, durationMs);
  };

  // Strict Map Edge Clamping — never allows dragging or zooming past the Flip-Mat border!

  // Trigger smooth sliding token animation + fading path trail + camera framing
  const triggerUnitSlide = (
    unitIds: string[],
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    side: 'pc' | 'enemy' | 'ally'
  ): number => {
    const distTiles = Math.hypot(toX - fromX, toY - fromY);
    const durMs = Math.round(Math.min(950, Math.max(420, distTiles * 125)));
    setMovingUnits((prev) => {
      const next = { ...prev };
      for (const id of unitIds) next[id] = durMs;
      return next;
    });
    window.setTimeout(() => {
      setMovingUnits((prev) => {
        const next = { ...prev };
        for (const id of unitIds) {
          if (next[id] === durMs) delete next[id];
        }
        return next;
      });
    }, durMs + 90);

    spawnVfx(
      {
        kind: 'move_trail',
        fromX,
        fromY,
        toX,
        toY,
        color: side === 'enemy' ? '#E26A66' : '#62C38E',
      },
      durMs + 360
    );
    focusActionAndReturn([{ x: fromX, y: fromY }, { x: toX, y: toY }], durMs + 340);
    return durMs;
  };

  return {spawnFloat, spawnVfx, spawnSaveOverlay, spawnDefenseOverlay, spawnImmunityOverlay, showResultBanner, triggerUnitSlide};
}
