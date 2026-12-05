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
import {planSustainSummon,summonSustainReady,sustainConditionChoices,planSustainCondition,dismissSustainChoices,planNativeEffectLifecycle,compiledSustainChoices,planLiveCompiledSustain,eligibleAuraSustain} from '../lib/rules/integration/combatSustain';
import {
  buildCombatantInspect,
  buildConsumableInspect,
  buildFeatInspect,
  buildSpellInspect,
  buildWeaponInspect,
  useInspect,
} from './InspectOverlay';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

export function CombatBoardCompanionStrip({context}: {context:TacticalBoardViewContext}) {
  const { longPressProps, combatants, setMoveMode, centerCameraOn, setControlledUnitId, turnOwner, linkedCompanions, activeCombatant, getEffectiveActions, ownerActionsRemaining, handleCommandOrSustainMinion, handleActTogether } = context;
  if(!activeCombatant)return null;
  return (<>
              {/* Slim Companion Switcher Strip (only when active hero has companions/eidolons) */}
              {turnOwner && linkedCompanions.length > 0 && !hasCondition(turnOwner, 'Dying') && (
                <div className="px-2 py-1 border-b border-white/10 bg-[#11141B] shrink-0 flex items-center gap-1 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => {
                      setControlledUnitId(null);
                      setMoveMode('none');
                      centerCameraOn(turnOwner.x, turnOwner.y);
                    }}
                    className={`px-2 py-1 rounded text-[10px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                      activeCombatant.id === turnOwner.id
                        ? 'bg-[#D4A24C] text-[#11141B]'
                        : 'bg-[#1A1F2B] text-[#B4BAC6] border border-white/10'
                    }`}
                  >
                    {turnOwner.name.split(' ')[0]} ({ownerActionsRemaining}◆)
                  </button>
                  {linkedCompanions.map((comp) => {
                    const isSel = activeCombatant.id === comp.id;
                    const compActs = getEffectiveActions(comp);
                    const needsSustain = !!turnOwner&&summonSustainReady(comp,turnOwner.id);
                    const compLp = longPressProps(() => buildCombatantInspect(comp, false));
                    return (
                      <button
                        key={comp.id}
                        type="button"
                        {...compLp}
                        onClick={() => {
                          setControlledUnitId(comp.id);
                          setMoveMode('none');
                          centerCameraOn(comp.x, comp.y);
                        }}
                        className={`px-2 py-1 rounded text-[10px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                          isSel
                            ? 'bg-[#D4A24C] text-[#11141B]'
                            : needsSustain
                            ? 'bg-[#E26A66]/20 text-[#F3F4F6] border border-[#E26A66]/50'
                            : 'bg-[#1A1F2B] text-[#F3F4F6] border border-white/10'
                        }`}
                      >
                        {comp.name.split(' ')[0]} {comp.companionKind === 'eidolon' ? 'EID' : needsSustain ? '!Sus' : `${compActs}◆`}
                      </button>
                    );
                  })}
                  {linkedCompanions.some((c) => c.companionKind === 'eidolon') && !turnOwner.actTogetherUsedThisTurn && (
                    <button
                      type="button"
                      onClick={handleActTogether}
                      className="px-2 py-1 rounded bg-[#D4A24C]/20 text-[#E5B85C] text-[10px] font-semibold border border-[#D4A24C]/40 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Act Together +1◆
                    </button>
                  )}
                  {linkedCompanions
                    .filter((c) => c.companionKind !== 'eidolon' && !c.commandedThisTurn)
                    .map((comp) => (
                      <button
                        key={`cmd-${comp.id}`}
                        type="button"
                        disabled={comp.isSummoned?(!turnOwner||!planSustainSummon(combatants,turnOwner.id,turnOwner.id,comp.id)):ownerActionsRemaining < 1}
                        onClick={() => handleCommandOrSustainMinion(comp)}
                        className="px-2 py-1 rounded bg-[#62C38E]/20 text-[#62C38E] text-[10px] font-semibold border border-[#62C38E]/40 whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer"
                      >
                        {comp.isSummoned ? 'Sustain' : 'Command'} {comp.name.split(' ')[0]}
                      </button>
                    ))}
                </div>
              )}
  </>);
}
