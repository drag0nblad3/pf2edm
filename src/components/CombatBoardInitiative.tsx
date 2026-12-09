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
  dcBoundToModBound,
  deduceBaseTargetFromRoll,
  deduceSaveModFromHiddenSave,
  formatEnemyAcLabel,
  formatEnemyHpStatus,
  formatNumericBound,
  getEnemyKnowledge,
  getEnemyWoundStatus,
  getRecallEscalationInfo,
  mergeBound,
  RecallSkillOption,
  resolveOrganizedPlayRecallKnowledge,
  updateCombatantsWithEnemyIntel,
} from '../lib/enemyIntel';
import { DM_DIM_TEXT_CLASS, DmTag, useDmMode } from '../lib/dmMode';
import {
  buildCombatantInspect,
  buildConsumableInspect,
  buildFeatInspect,
  buildSpellInspect,
  buildWeaponInspect,
  useInspect,
} from './InspectOverlay';
import { CombatAvatarThumb, CombatantStandeeToken } from './CombatBoardTokens';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

export function CombatBoardInitiative({context}: {context:TacticalBoardViewContext}) {
  const { inspect, longPressProps, dmMode, combatants, turnIndex, round, selectedTargetId, setSelectedTargetId, centerCameraOn, setInspectedTile, activeCombatant } = context;
  return (<>
      {/* Slim 1-Row Initiative Ribbon (Zero wrapping on phones; hold any chip to inspect!) */}
      <div className="shrink-0 rounded-lg bg-[#1A1F2B] border border-white/10 px-2 py-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
        <span className="text-[11px] font-mono font-bold text-[#E5B85C] shrink-0 mr-1 tabular-nums">
          R{round}
        </span>
        {combatants.map((c, idx) => {
          if (c.masterCombatantId) return null;
          const isCur = idx === turnIndex;
          const petCount = combatants.filter((p) => p.masterCombatantId === c.id && !p.defeated).length;
          const chipLp = longPressProps(() =>
            buildCombatantInspect(
              c,
              Boolean(activeCombatant && c.side !== activeCombatant.side && isFlankedBy(c, activeCombatant, combatants)),
              undefined,
              combatants
            )
          );
          return (
            <button
              key={c.id}
              type="button"
              {...chipLp}
              onClick={() => {
                setSelectedTargetId(c.id);
                setInspectedTile(null);
                centerCameraOn(c.x, c.y);
              }}
              className={`inline-flex items-center gap-1 pl-1 pr-2 py-0.5 min-h-[30px] rounded-md text-[11px] whitespace-nowrap border transition-colors shrink-0 cursor-pointer ${
                c.defeated
                  ? 'bg-white/5 border-white/5 text-[#6B7280] line-through'
                  : isCur
                  ? 'bg-[#D4A24C] border-[#E5B85C] text-[#11141B] font-bold'
                  : selectedTargetId === c.id
                  ? 'bg-[#262E40] border-white/50 text-[#F3F4F6]'
                  : c.side === 'pc'
                  ? 'bg-[#11141B] border-[#62C38E]/35 text-[#F3F4F6]'
                  : 'bg-[#11141B] border-[#E26A66]/40 text-[#F3F4F6]'
              }`}
            >
              <CombatAvatarThumb
                src={c.portraitUrl}
                name={c.name}
                color={c.tokenColor}
                className={`w-4 h-4 ${c.defeated ? 'opacity-40 grayscale' : ''}`}
              />
              <span>
                {c.name.split(' ')[0]}
                {petCount > 0 && <span className="ml-0.5 opacity-75">+{petCount}</span>}{' '}
                <span className="font-mono tabular-nums opacity-85">
                  {c.side === 'enemy' ? getEnemyWoundStatus(c).shortLabel : c.currentHp}
                </span>
                {dmMode && c.side === 'enemy' && (
                  <span className={`ml-1 font-mono tabular-nums ${DM_DIM_TEXT_CLASS}`} title="DM Mode: true HP">
                    {c.currentHp}/{c.maxHp}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
  </>);
}
