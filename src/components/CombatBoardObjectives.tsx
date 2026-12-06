import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {getPf2eDistanceFt3D} from '../lib/combatEngine';

/** Keep secondary objectives out of the aiming and decision surfaces. */
export function CombatBoardObjectives({context}:{context:TacticalBoardViewContext}){
 const {encounter,round,objectiveProgress,completedObjectiveIds,activeCombatant,combatants,battleOutcome,handleAttemptObjective,mapPresentation}=context;
 const deadlines=(encounter.objectives??[]).filter(o=>!completedObjectiveIds.includes(o.id)&&o.maxRound!==undefined&&round<=o.maxRound).map(o=>o.maxRound!);
 const deadline=deadlines.length?Math.min(...deadlines):undefined;
 return <>
              {/* Secondary Combat Objectives Floating Strip */}
              {mapPresentation.showSecondary && encounter.objectives && encounter.objectives.length > 0 && battleOutcome === 'active' && (
                <details className="pointer-events-auto max-w-full rounded-lg bg-[#11141B]/95 border border-white/15 text-xs px-2 py-1">
                  <summary className="cursor-pointer py-1 text-[#E5B85C]">Objectives · {completedObjectiveIds.length}/{encounter.objectives.length}{deadline!==undefined?' · '+Math.max(0,deadline-round+1)+' rounds left':''}</summary>
                  <div className="max-h-32 overflow-auto flex flex-wrap gap-1.5 py-1">
                  {encounter.objectives.map((obj) => {
                    const done = completedObjectiveIds.includes(obj.id);
                    const expired = !done && Boolean(obj.maxRound && round > obj.maxRound);
                    const prog = obj.kind === 'survive_rounds' ? Math.min(round, obj.requiredSuccesses ?? 3) : objectiveProgress[obj.id] ?? 0;
                    const req = obj.requiredSuccesses ?? (obj.kind === 'morale_surrender' ? 1 : obj.kind === 'survive_rounds' ? 3 : 2);
                    const cost = obj.actions ?? 1;
                    const isPcTurn = activeCombatant?.side === 'pc' && !activeCombatant.defeated;
                    const inRange =
                      typeof obj.x !== 'number' ||
                      typeof obj.y !== 'number' ||
                      (activeCombatant
                        ? getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, obj.x, obj.y, 0) <= (obj.rangeFt ?? 10)
                        : false);
                    const totalEnemyMax = combatants.filter((c) => c.side === 'enemy').reduce((s, e) => s + e.maxHp, 0);
                    const totalEnemyCur = combatants.filter((c) => c.side === 'enemy' && !c.defeated).reduce((s, e) => s + Math.max(0, e.currentHp), 0);
                    const enemyHpPct = totalEnemyMax > 0 ? Math.round((totalEnemyCur / totalEnemyMax) * 100) : 100;
                    const moraleUnlocked =
                      obj.kind !== 'morale_surrender' || enemyHpPct <= (obj.unlockWhenEnemyHpPctBelow ?? 55);
                    const canTry =
                      !done &&
                      !expired &&
                      obj.kind !== 'survive_rounds' &&
                      isPcTurn &&
                      (activeCombatant?.actionsRemaining ?? 0) >= cost &&
                      inRange &&
                      moraleUnlocked;

                    return (
                      <div
                        key={obj.id}
                        className={`rounded-lg backdrop-blur-md border px-2.5 py-1.5 flex items-center gap-2 text-[11px] shadow-lg ${
                          done
                            ? 'bg-[#0F1E18]/92 border-[#62C38E]/55 text-[#D1FAE5]'
                            : expired
                            ? 'bg-[#1F1518]/90 border-white/15 text-[#9CA3AF]'
                            : 'bg-[#11141B]/92 border-[#D4A24C]/55 text-[#F3F4F6]'
                        }`}
                        title={obj.description}
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-[#E5B85C]">{obj.title}</span>{' '}
                          <span className="font-mono text-[#D1D5DB]">
                            {done ? 'DONE' : expired ? 'MISSED' : `${prog}/${req}`}
                          </span>
                          {!done && !expired && obj.maxRound && (
                            <span className="ml-1 text-[10px] text-[#FCA5A5] font-mono">≤R{obj.maxRound}</span>
                          )}
                          {!done && !expired && typeof obj.x === 'number' && typeof obj.y === 'number' && !inRange && (
                            <span className="ml-1 text-[10px] text-[#9CA3AF]">
                              ({obj.x},{obj.y})
                            </span>
                          )}
                          {!done && !expired && obj.kind === 'morale_surrender' && !moraleUnlocked && (
                            <span className="ml-1 text-[10px] text-[#9CA3AF]">
                              (≤{obj.unlockWhenEnemyHpPctBelow ?? 55}% foe HP)
                            </span>
                          )}
                        </div>
                        {canTry && (
                          <button
                            type="button"
                            onClick={() => handleAttemptObjective(obj)}
                            className="px-2 py-0.5 rounded bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] font-bold text-[10px] whitespace-nowrap cursor-pointer"
                          >
                            Attempt ({cost}◆)
                          </button>
                        )}
                      </div>
                    );
                  })}
                  </div>
                </details>
              )}


 </>;
}
