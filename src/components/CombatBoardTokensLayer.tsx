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
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

export function CombatBoardTokensLayer({context}: {context:TacticalBoardViewContext}) {
  const { encounter, inspect, combatants, selectedTargetId, setSelectedTargetId, lightSources, tilePx, setInspectedTile, floatingTexts, movingUnits, vfxEvents, pendingSpellCast, activeCombatant, spellTargetingInfo, executeSpellCast } = context;
  return (<>
              {/* Localized Light Sources */}
              {lightSources.map((ls) => (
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
              {combatants
                .filter((c) => !c.defeated)
                .map((c) => {
                  const isActive = activeCombatant?.id === c.id;
                  const isTarget = selectedTargetId === c.id;
                  const flanked = Boolean(
                    activeCombatant &&
                      c.side !== activeCombatant.side &&
                      isFlankedBy(c, activeCombatant, combatants)
                  );
                  const isSpellTargetable =
                    Boolean(pendingSpellCast) &&
                    spellTargetingInfo.validTargets.some((t) => t.id === c.id);
                  return (
                    <CombatantStandeeToken
                      key={c.id}
                      combatant={c}
                      tilePx={tilePx}
                      tinySlot={c.size==='Tiny'?Math.max(0,combatants.filter(t=>!t.defeated&&t.size==='Tiny'&&t.x===c.x&&t.y===c.y&&!t.mountedOnId).findIndex(t=>t.id===c.id)):0}
                      isActive={isActive}
                      isTarget={isTarget}
                      flanked={flanked}
                      moveTransitionMs={movingUnits[c.id]}
                      isSpellTargetable={isSpellTargetable}
                      spellTargetTone={spellTargetingInfo.mode === 'ally' ? 'ally' : 'enemy'}
                      onSelect={() => {
                        if (pendingSpellCast) {
                          if (isSpellTargetable || spellTargetingInfo.mode === 'tile') {
                            executeSpellCast(pendingSpellCast.spell, pendingSpellCast.actionCost, c, { x: c.x, y: c.y });
                          }
                          return;
                        }
                        setSelectedTargetId(c.id);
                        setInspectedTile(null);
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
                  className={`absolute z-45 pointer-events-none font-mono font-extrabold text-base md:text-lg tracking-tight whitespace-nowrap drop-shadow-[0_2px_4px_rgba(0,0,0,0.98)] animate-combat-float ${
                    ft.tone === 'crit'
                      ? 'text-[#F5C563] text-lg md:text-xl'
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
