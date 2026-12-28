import { perchOf } from '../lib/rules/combat/gridGeometry';
import { useCallback, useMemo, useRef } from 'react';
import {useReceiptMovement} from './useReceiptMovement';
import {
  isFlankedBy,
  occupiedSquareKeys,
  occupiesSquare,
} from '../lib/combatEngine';
import { wallPiecePx } from '../lib/tabletopView';
import { CombatantStandeeToken, FallenMarker } from './CombatBoardTokens';
import { deriveTokenImpactCue, type TokenImpactCue } from '../lib/vfx/combatParticleEngine';
import type { Combatant, MapLightSource } from '../types/pf2e';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

export function CombatBoardTokensLayer({context,visualLights,richVfx=true,standing=false}: {context:TacticalBoardViewContext;visualLights?:readonly MapLightSource[];richVfx?:boolean;standing?:boolean}) {
  const { combatants, selectedTargetId, lightSources, tilePx, movingUnits, vfxEvents, pendingSpellCast, activeCombatant, spellTargetingInfo, boardAim, multiSpellTargetIds } = context;
  const rawActors = context.combatantSnapshot.pending?.workingState ?? combatants;
  // A pending transaction owns its tentative position; no action input reads
  // this display projection. Keep the committed state untouched until receipt.
  const displayedCombatants = useMemo(() => rawActors.filter(c => !c.mergedFamiliar), [rawActors]);
  const motions = useReceiptMovement(context.combatantSnapshot);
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
  const pickable = context.mapFocus === 'ability' ? context.areaAim?.pickable : undefined;
  const activeCasting = context.mapFocus === 'spell' && Boolean(pendingSpellCast);

  const selectCtxRef = useRef({ context, pickable });
  selectCtxRef.current = { context, pickable };
  const handleSelectToken = useCallback((c: Combatant, at: { clientX: number; clientY: number }) => {
    const { context: ctx, pickable: curPickable } = selectCtxRef.current;
    // The piece stands over the square behind it, so a tap may be meant for either.
    if (ctx.mapChoice) { ctx.tapMapChoice(ctx.squareAt(at.clientX, at.clientY) ?? undefined, c.id); return; }
    if (ctx.mapFocus === 'spell' && ctx.areaExclusionLimit > 0) { ctx.toggleAreaExclusion(c.id); return; }
    if (ctx.mapFocus === 'spell' && ctx.spellTargetingInfo.mode !== 'tile' && ctx.spellTargetingInfo.mode !== 'fixed') { ctx.selectSpellTargetId(c.id); return; }
    if (curPickable) { ctx.selectAbilityAim(c.x, c.y, c.id); return; }
    ctx.handleTileClick(c.x, c.y);
  }, []);

  /** Height in pixels of the mound a creature is over and of the wall just in front of it, or 0. */
  const raisedAt = (c: Combatant) => {
    const px = (feet: number) => (feet ? wallPiecePx(feet, tilePx) : 0), turn = context.mapTurn;
    // The wall between it and the viewer is on another side of its squares once the map is turned.
    const side = turn % 2 ? 'west' : 'north', below = occupiedSquareKeys({ ...c, x: c.x + (turn === 1 ? 1 : 0), y: c.y + (turn === 0 ? 1 : 0) });
    return {
      groundPx: px(perchOf(c)?.feet ?? 0) || px(Math.max(0, ...occupiedSquareKeys(c).map(k => context.visibleTileMap.get(k)?.mound?.heightFt ?? 0))),
      frontPx: px(Math.max(0, ...below.map(k => context.visibleTileMap.get(k)?.raised?.[side]?.heightFt ?? 0))),
    };
  };
  const activeActorInDisplay = useMemo(
    () => (activeCombatant ? displayedCombatants.find(a => a.id === activeCombatant.id) ?? activeCombatant : undefined),
    [activeCombatant, displayedCombatants],
  );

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

              {displayedCombatants.filter(c=>c.defeated&&!c.isSummoned).map(c=><FallenMarker key={'fallen-'+c.id} combatant={c} tilePx={tilePx} tiltDeg={context.camera.tiltDeg}/>)}
              {/* Whole-Body Transparent Standee Combat Tokens (Long-press any token to inspect!) */}
              {displayedCombatants
                .filter((c) => !c.defeated)
                .map((c) => {
                  const isActive = activeCombatant?.id === c.id;
                  const isTarget = context.resolverPending?.targetSelection ? context.resolverPending.selectedTargetIds.includes(c.id) : context.mapFocus==='spell'&&context.areaExclusionLimit>0?context.areaExcludedIds.includes(c.id): context.mapFocus==='spell' && pendingSpellCast ? multiSpellTargetIds.includes(c.id)||context.spellAimTargetId===c.id||spellTargetingInfo.mode==='tile'&&!!boardAim&&occupiesSquare(c,boardAim.x,boardAim.y) : pickable ? context.areaAim!.targetIds.includes(c.id) : selectedTargetId === c.id;
                  const flanked = Boolean(
                    activeActorInDisplay &&
                      c.side !== activeActorInDisplay.side &&
                      isFlankedBy(c, activeActorInDisplay, displayedCombatants)
                  );
                  const isSpellTargetable = context.mapChoice ? context.mapChoice.options.some(o=>o.targetId===c.id) :
                    pickable ? pickable.includes(c.id) :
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
                      tiltDeg={context.camera.tiltDeg}
                      standing={standing}
                      mapTurn={context.mapTurn}
                      {...raisedAt(c)}
                      moveTransitionMs={movingUnits[c.id]}
                      routeMotion={motions[c.id]}
                      isSpellTargetable={isSpellTargetable}
                      highRules={context.mapLayerMode==='rules_high'}
                      spellTargetTone={(pickable ? c.side !== 'enemy' : spellTargetingInfo.mode === 'ally') ? 'ally' : 'enemy'}
                      impactCue={impactByUnit.get(c.id) ?? null}
                      isCasting={isActive && activeCasting}
                      richVfx={richVfx}
                      onSelect={handleSelectToken}
                    />
                  );
                })}

  </>);
}
