import { useMemo } from 'react';
import {useReceiptMovement} from './useReceiptMovement';
import {
  isFlankedBy,
  occupiesSquare,
} from '../lib/combatEngine';
import {
  CombatVfxLayer,
} from './CombatVfxLayer';
import { CombatParticleCanvas } from './CombatParticleCanvas';
import { CombatantStandeeToken } from './CombatBoardTokens';
import { deriveTokenImpactCue, type TokenImpactCue } from '../lib/vfx/combatParticleEngine';
import type { MapLightSource } from '../types/pf2e';
import { overTokenLiftPx } from '../lib/tabletopView';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

export function CombatBoardTokensLayer({context,visualLights,richVfx=true}: {context:TacticalBoardViewContext;visualLights?:readonly MapLightSource[];richVfx?:boolean}) {
  const { encounter, inspect, combatants, selectedTargetId, setSelectedTargetId, lightSources, tilePx, setInspectedTile, floatingTexts, enemyBarks, movingUnits, vfxEvents, pendingSpellCast, activeCombatant, spellTargetingInfo, boardAim, multiSpellTargetIds, handleTileClick } = context;
  // A pending transaction owns its tentative position; no action input reads
  // this display projection. Keep the committed state untouched until receipt.
  const displayedCombatants=(context.combatantSnapshot.pending?.workingState??combatants).filter(c=>!c.mergedFamiliar);
  const motions=useReceiptMovement(context.combatantSnapshot);
  // Latest transient impact cue (hit / crit / heal) per target combatant.
  const impactByUnit = useMemo(() => {
    const map = new Map<string, TokenImpactCue & { id: string }>();
    for (const fx of vfxEvents) {
      const cue = deriveTokenImpactCue(fx);
      if (!cue) continue;
      const cells = fx.affectedCells && fx.affectedCells.length > 0 ? fx.affectedCells : [{ x: fx.toX, y: fx.toY }];
      for (const unit of displayedCombatants) {
        if (unit.defeated) continue;
        if (cells.some((pt) => occupiesSquare(unit, Math.round(pt.x), Math.round(pt.y)))) map.set(unit.id, { ...cue, id: fx.id });
      }
    }
    return map;
  }, [vfxEvents, displayedCombatants]);
  const activeCasting = context.mapFocus === 'spell' && Boolean(pendingSpellCast);
  return (<>
              {/* Localized Warm Flickering Light Sources */}
              {(visualLights??lightSources).map((ls) => {
                const brightTiles = Math.max(1.8, Math.min(5, ((ls.brightRadiusFt ?? 20) / 5) * 0.45));
                const haloPx = Math.round(brightTiles * tilePx * 2);
                return (
                  <div
                    key={ls.id}
                    style={{ left: (ls.x + 0.5) * tilePx - haloPx / 2, top: (ls.y + 0.5) * tilePx - haloPx / 2, width: haloPx, height: haloPx }}
                    title={ls.label ?? 'Light Source'}
                    className="absolute pointer-events-none z-[7] flex items-center justify-center"
                  >
                    {richVfx && (
                      <span
                        className="absolute inset-0 rounded-full vfx-torch-flicker"
                        style={{ background: 'radial-gradient(circle, rgba(245,197,99,0.28) 0%, rgba(251,146,60,0.12) 44%, rgba(0,0,0,0) 74%)' }}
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
                  const isTarget = context.resolverPending?.targetSelection ? context.resolverPending.selectedTargetIds.includes(c.id) : context.mapFocus==='spell'&&context.areaExclusionLimit>0?context.areaExcludedIds.includes(c.id): context.mapFocus==='spell' && pendingSpellCast ? multiSpellTargetIds.includes(c.id)||context.spellAimTargetId===c.id||spellTargetingInfo.mode==='tile'&&!!boardAim&&occupiesSquare(c,boardAim.x,boardAim.y) : selectedTargetId === c.id;
                  const flanked = Boolean(
                    activeCombatant &&
                      c.side !== activeCombatant.side &&
                      isFlankedBy(c, displayedCombatants.find(a=>a.id===activeCombatant.id)??activeCombatant, displayedCombatants)
                  );
                  const isSpellTargetable = context.resolverPending?.targetSelection&&context.resolverPending.reactorSide!=='enemy' ? context.resolverPending.choices.some(o=>o.targetId===c.id) :
                    context.mapFocus==='spell' && Boolean(pendingSpellCast) &&
                    (context.areaExclusionLimit>0?context.areaExclusionCandidates.some(t=>t.id===c.id):spellTargetingInfo.validTargets.some((t) => t.id === c.id));
                  return (
                    <CombatantStandeeToken
                      key={c.id}
                      combatant={c}
                      tilePx={tilePx}
                      tinySlot={c.size==='Tiny'?Math.max(0,displayedCombatants.filter(t=>!t.defeated&&t.size==='Tiny'&&t.x===c.x&&t.y===c.y&&!t.mountedOnId).findIndex(t=>t.id===c.id)):0}
                      isActive={isActive}
                      isTarget={isTarget}
                      flanked={flanked}
                      moveTransitionMs={movingUnits[c.id]}
                      routeMotion={motions[c.id]}
                      isSpellTargetable={isSpellTargetable}
                      highRules={context.mapLayerMode==='rules_high'}
                      spellTargetTone={spellTargetingInfo.mode === 'ally' ? 'ally' : 'enemy'}
                      impactCue={impactByUnit.get(c.id) ?? null}
                      isCasting={isActive && activeCasting}
                      richVfx={richVfx}
                      onSelect={() => {
                        if(context.resolverPending?.targetSelection){context.selectPendingTarget(c.id);return;}
                        if(context.mapFocus==='spell'&&context.areaExclusionLimit>0){context.toggleAreaExclusion(c.id);return;}
                        if(context.mapFocus==='spell'&&context.spellTargetingInfo.mode!=='tile'&&context.spellTargetingInfo.mode!=='fixed'){context.selectSpellTargetId(c.id);return;}
                        handleTileClick(c.x,c.y);
                      }}
                    />
                  );
                })}

              {/* Effects and numbers float above the wooden pieces. */}
              <div className={`absolute inset-0 pointer-events-none z-40 ${context.camera.tiltDeg?'tabletop-vfx':''}`} style={{transform:`translateZ(${overTokenLiftPx(tilePx)}px)`}}>
              {/* Painterly canvas particle, rune, lightning and slash layer */}
              <CombatParticleCanvas
                effects={vfxEvents}
                tilePx={tilePx}
                gridWidth={encounter.gridWidth}
                gridHeight={encounter.gridHeight}
                richVfx={richVfx}
              />
              {/* SVG Special Effects Layer */}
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

              {/* Brief Shared-Language Hierarchical Enemy Combat Bark Speech Bubbles */}
              {enemyBarks.map((bark) => {
                const speaker = displayedCombatants.find((c) => c.id === bark.speakerId && !c.defeated);
                const bx = speaker ? speaker.x : bark.x;
                const by = speaker ? speaker.y : bark.y;
                return (
                  <div
                    key={bark.id}
                    style={{
                      left: (bx + 0.5) * tilePx,
                      top: Math.max(8, by * tilePx - 14),
                    }}
                    aria-live="polite"
                    className="absolute z-[46] pointer-events-none -translate-x-1/2 -translate-y-full"
                  >
                    <div className="relative max-w-[220px] min-w-[130px] rounded-lg bg-[#0F172A]/95 border border-white/15 px-2.5 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.65)] backdrop-blur-xs animate-enemy-bark">
                      <div className="text-[10px] font-medium tracking-wide text-[#94A3B8] leading-tight">
                        {bark.understoodByParty && bark.stance === 'advice'
                          ? `${bark.language}`
                          : `${bark.language} · ${bark.tone}`}
                      </div>
                      <div
                        className={`mt-0.5 text-[11px] leading-snug ${
                          bark.understoodByParty ? 'text-[#F1F5F9] font-medium' : 'text-[#CBD5E1] italic'
                        }`}
                      >
                        {bark.understoodByParty ? `“${bark.displayText}”` : bark.displayText}
                      </div>
                      <span
                        aria-hidden="true"
                        className="absolute left-1/2 -bottom-[5px] -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-[#0F172A]/95 border-r border-b border-white/15"
                      />
                    </div>
                  </div>
                );
              })}
              </div>
  </>);
}
