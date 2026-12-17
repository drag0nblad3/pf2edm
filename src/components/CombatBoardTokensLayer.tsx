import { useMemo } from 'react';
import { useReceiptMovement } from './useReceiptMovement';
import {
  isFlankedBy,
  occupiesSquare,
} from '../lib/combatEngine';
import { CombatVfxLayer } from './CombatVfxLayer';
import { CombatParticleCanvas } from './CombatParticleCanvas';
import { CombatantStandeeToken } from './CombatBoardTokens';
import { deriveTokenImpactCue, type TokenImpactCue } from '../lib/vfx/combatParticleEngine';
import type { MapLightSource } from '../types/pf2e';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

export function CombatBoardTokensLayer({
  context,
  visualLights,
  richVfx = true,
}: {
  context: TacticalBoardViewContext;
  visualLights?: readonly MapLightSource[];
  richVfx?: boolean;
}) {
  const {
    encounter,
    combatants,
    selectedTargetId,
    lightSources,
    tilePx,
    floatingTexts,
    movingUnits,
    vfxEvents,
    pendingSpellCast,
    activeCombatant,
    spellTargetingInfo,
    boardAim,
    multiSpellTargetIds,
    handleTileClick,
  } = context;
  // A pending transaction owns its tentative position; no action input reads
  // this display projection. Keep the committed state untouched until receipt.
  const displayedCombatants = context.combatantSnapshot.pending?.workingState ?? combatants;
  const motions = useReceiptMovement(context.combatantSnapshot);

  // Derive latest transient impact cue (hit / crit / heal) per target combatant
  const impactByUnit = useMemo(() => {
    const map = new Map<string, TokenImpactCue & { id: string }>();
    for (const fx of vfxEvents) {
      const cue = deriveTokenImpactCue(fx);
      if (!cue) continue;
      const cells =
        fx.affectedCells && fx.affectedCells.length > 0
          ? fx.affectedCells
          : [{ x: fx.toX, y: fx.toY }];
      for (const unit of displayedCombatants) {
        if (unit.defeated) continue;
        const hit = cells.some((pt) => occupiesSquare(unit, Math.round(pt.x), Math.round(pt.y)));
        if (hit) map.set(unit.id, { ...cue, id: fx.id });
      }
    }
    return map;
  }, [vfxEvents, displayedCombatants]);

  const activeCasting = context.mapFocus === 'spell' && Boolean(pendingSpellCast);

  return (
    <>
      {/* Localized Warm Flickering Light Sources */}
      {(visualLights ?? lightSources).map((ls) => {
        const brightTiles = Math.max(1.8, Math.min(5, ((ls.brightRadiusFt ?? 20) / 5) * 0.45));
        const haloPx = Math.round(brightTiles * tilePx * 2);
        return (
          <div
            key={ls.id}
            style={{
              left: (ls.x + 0.5) * tilePx - haloPx / 2,
              top: (ls.y + 0.5) * tilePx - haloPx / 2,
              width: haloPx,
              height: haloPx,
            }}
            title={ls.label ?? 'Light Source'}
            className="absolute pointer-events-none z-[7] flex items-center justify-center"
          >
            {richVfx && (
              <span
                className="absolute inset-0 rounded-full vfx-torch-flicker"
                style={{
                  background:
                    'radial-gradient(circle, rgba(245,197,99,0.28) 0%, rgba(251,146,60,0.12) 44%, rgba(0,0,0,0) 74%)',
                }}
              />
            )}
            <span className="w-3 h-3 rounded-full bg-[#FDE68A]/90 shadow-[0_0_16px_4px_rgba(245,197,99,0.65)]" />
          </div>
        );
      })}

      {/* Whole-Body Transparent Standee Combat Tokens (Long-press any token to inspect!) */}
      {displayedCombatants
        .filter((c) => !c.defeated)
        .map((c) => {
          const isActive = activeCombatant?.id === c.id;
          const isTarget =
            context.mapFocus === 'spell' && pendingSpellCast
              ? multiSpellTargetIds.includes(c.id) ||
                context.spellAimTargetId === c.id ||
                (spellTargetingInfo.mode === 'tile' &&
                  Boolean(boardAim) &&
                  occupiesSquare(c, boardAim.x, boardAim.y))
              : selectedTargetId === c.id;
          const flanked = Boolean(
            activeCombatant &&
              c.side !== activeCombatant.side &&
              isFlankedBy(
                c,
                displayedCombatants.find((a) => a.id === activeCombatant.id) ?? activeCombatant,
                displayedCombatants,
              ),
          );
          const isSpellTargetable =
            context.mapFocus === 'spell' &&
            Boolean(pendingSpellCast) &&
            spellTargetingInfo.validTargets.some((t) => t.id === c.id);
          return (
            <CombatantStandeeToken
              key={c.id}
              combatant={c}
              tilePx={tilePx}
              tinySlot={
                c.size === 'Tiny'
                  ? Math.max(
                      0,
                      displayedCombatants
                        .filter(
                          (t) =>
                            !t.defeated &&
                            t.size === 'Tiny' &&
                            t.x === c.x &&
                            t.y === c.y &&
                            !t.mountedOnId,
                        )
                        .findIndex((t) => t.id === c.id),
                    )
                  : 0
              }
              isActive={isActive}
              isTarget={isTarget}
              flanked={flanked}
              moveTransitionMs={movingUnits[c.id]}
              routeMotion={motions[c.id]}
              isSpellTargetable={isSpellTargetable}
              highRules={context.mapLayerMode === 'rules_high'}
              spellTargetTone={spellTargetingInfo.mode === 'ally' ? 'ally' : 'enemy'}
              impactCue={impactByUnit.get(c.id) ?? null}
              isCasting={isActive && activeCasting}
              richVfx={richVfx}
              onSelect={() => {
                if (
                  context.mapFocus === 'spell' &&
                  context.spellTargetingInfo.mode !== 'tile' &&
                  context.spellTargetingInfo.mode !== 'fixed'
                ) {
                  context.selectSpellTargetId(c.id);
                  return;
                }
                handleTileClick(c.x, c.y);
              }}
            />
          );
        })}

      {/* Painterly Fantasy Canvas Particle, Rune, Lightning & Slash Layer */}
      <CombatParticleCanvas
        effects={vfxEvents}
        tilePx={tilePx}
        gridWidth={encounter.gridWidth}
        gridHeight={encounter.gridHeight}
        richVfx={richVfx}
      />

      {/* Crisp SVG Glyphs, Save & Defense Badges Layer */}
      <CombatVfxLayer
        effects={vfxEvents}
        tilePx={tilePx}
        gridWidth={encounter.gridWidth}
        gridHeight={encounter.gridHeight}
      />

      {/* Large Animated Floating Damage / Heal / Condition Numbers */}
      {floatingTexts.map((ft) => (
        <div
          key={ft.id}
          style={{ left: (ft.x + 0.5) * tilePx, top: ft.y * tilePx - 6 }}
          className={`absolute z-45 pointer-events-none font-mono font-extrabold text-xs md:text-base tracking-tight whitespace-nowrap drop-shadow-[0_2px_4px_rgba(0,0,0,0.98)] animate-combat-float tabular-nums ${
            ft.tone === 'crit'
              ? 'text-[#F5C563] text-sm md:text-lg'
              : ft.tone === 'heal'
              ? 'text-[#6EE7B7]'
              : ft.tone === 'condition'
              ? 'text-[#D8B4FE] text-sm md:text-base'
              : ft.tone === 'miss'
              ? 'text-[#CBD5E1] text-sm md:text-base'
              : ft.tone === 'info'
              ? 'text-[#93C5FD] text-sm'
              : 'text-[#FF7875]'
          }`}
        >
          {ft.text}
        </div>
      ))}
    </>
  );
}
