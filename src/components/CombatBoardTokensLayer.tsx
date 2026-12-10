import {useReceiptMovement} from './useReceiptMovement';
import {
  addOrUpdateCondition,
  resolveRolledEffectSave,
  buildTileMap,
  cannotAct,
  checkLineAndCover,
  getAreaCoverBonus,
  resolveCombatPerceptionDC,
  getEffectiveSkill,
  resolveCombatSkillCheck,
  isOffGuardAgainst,
  isShieldBroken,
  statusBonus,
  statusPenalty,
  tickConditionDurations,
  unseenStateFor,
  computeReachableCells,
  computeSquareLightLevel,
  decideEnemyAction,
  findOpenTileNear,
  getBurstCells,
  getConeCells,
  getConditionValue,
  getEffectiveAC,
  getEffectiveAttackBonus,
  getEffectiveSave,
  resolveAthleticsDefenseDC,
  getEmanationCells,
  getLineCells,
  getPf2eDistanceFt3D,
  getTargetVisibilityState,
  getTileElevationFt,
  hasCondition,
  initializeEncounterWithExploration,
  isFlankedBy,
  removeCondition,
  tileKey,
  occupiedSquareKeys,
  creatureDistanceFt, withinCreatureReach, checkCreatureLine, occupiesSquare, canPlaceFootprint, creatureSizeRank, nearestLegalAnchor,
} from '../lib/combatEngine';
import {
  CombatResultBanner,
  CombatResultOverlay,
  CombatVfxEvent,
  CombatVfxLayer,
  PersistentDamageIcon,
  SpellTargetPromptIcon,
  StatModifierIcon,
  vfxColorForDamageType,
} from './CombatVfxLayer';
import { CombatAvatarThumb, CombatantStandeeToken } from './CombatBoardTokens';
import type { MapLightSource } from '../types/pf2e';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

export function CombatBoardTokensLayer({context,visualLights}: {context:TacticalBoardViewContext;visualLights?:readonly MapLightSource[]}) {
  const { encounter, inspect, combatants, selectedTargetId, setSelectedTargetId, lightSources, tilePx, setInspectedTile, floatingTexts, movingUnits, vfxEvents, pendingSpellCast, activeCombatant, spellTargetingInfo, boardAim, multiSpellTargetIds, handleTileClick } = context;
  // A pending transaction owns its tentative position; no action input reads
  // this display projection. Keep the committed state untouched until receipt.
  const displayedCombatants=context.combatantSnapshot.pending?.workingState??combatants;
  const motions=useReceiptMovement(context.combatantSnapshot);
  return (<>
              {/* Localized Light Sources */}
              {(visualLights??lightSources).map((ls) => (
                <div
                  key={ls.id}
                  style={{
                    left: ls.x * tilePx + tilePx / 2 - 7,
                    top: ls.y * tilePx + tilePx / 2 - 7,
                  }}
                  title={ls.label ?? 'Light Source'}
                  className="absolute w-3.5 h-3.5 rounded-full bg-[#F5C563]/85 shadow-[0_0_16px_4px_rgba(245,197,99,0.55)] pointer-events-none"
                />
              ))}

              {/* Whole-Body Transparent Standee Combat Tokens (Long-press any token to inspect!) */}
              {displayedCombatants
                .filter((c) => !c.defeated)
                .map((c) => {
                  const isActive = activeCombatant?.id === c.id;
                  const isTarget = context.mapFocus==='spell' && pendingSpellCast ? multiSpellTargetIds.includes(c.id)||context.spellAimTargetId===c.id||spellTargetingInfo.mode==='tile'&&!!boardAim&&occupiesSquare(c,boardAim.x,boardAim.y) : selectedTargetId === c.id;
                  const flanked = Boolean(
                    activeCombatant &&
                      c.side !== activeCombatant.side &&
                      isFlankedBy(c, displayedCombatants.find(a=>a.id===activeCombatant.id)??activeCombatant, displayedCombatants)
                  );
                  const isSpellTargetable =
                    context.mapFocus==='spell' && Boolean(pendingSpellCast) &&
                    spellTargetingInfo.validTargets.some((t) => t.id === c.id);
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
                      onSelect={() => {
                        if(context.mapFocus==='spell'&&context.spellTargetingInfo.mode!=='tile'&&context.spellTargetingInfo.mode!=='fixed'){context.selectSpellTargetId(c.id);return;}
                        handleTileClick(c.x,c.y);
                      }}
                    />
                  );
                })}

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
                  className={`absolute z-45 pointer-events-none font-mono font-extrabold text-xs md:text-base tracking-tight whitespace-nowrap drop-shadow-[0_2px_4px_rgba(0,0,0,0.98)] animate-combat-float ${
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
  </>);
}
