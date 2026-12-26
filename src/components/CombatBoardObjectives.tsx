import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {formatMod} from '../lib/pf2eRules';
import {enemyHpPercent,objectiveAttemptIssue,objectiveCheck,objectiveInRange,objectiveRequiredSuccesses} from '../lib/combatObjectives';

/** The button's words: how many are done, the nearest deadline, and one that still needs a success this round. */
export function objectivesSummary({encounter,round,objectiveProgress,completedObjectiveIds}:TacticalBoardViewContext){
 const objectives=encounter.objectives??[];
 const deadlines=objectives.filter(o=>!completedObjectiveIds.includes(o.id)&&o.maxRound!==undefined&&round<=o.maxRound).map(o=>o.maxRound!);
 return {
  total:objectives.length,done:completedObjectiveIds.length,
  roundsLeft:deadlines.length?Math.max(0,Math.min(...deadlines)-round+1):undefined,
  unheld:objectives.find(o=>o.kind==='sustain_rounds'&&objectiveProgress[o.id]!==round),
 };
}

export function CombatBoardObjectives({context}:{context:TacticalBoardViewContext}){
 const {encounter,round,objectiveProgress,completedObjectiveIds,activeCombatant,combatants,battleOutcome,handleAttemptObjective}=context;
 return <div className="flex flex-wrap gap-1.5 p-1.5">
                  {(encounter.objectives ?? []).map((obj) => {
                    const done = completedObjectiveIds.includes(obj.id);
                    const expired = !done && Boolean(obj.maxRound && round > obj.maxRound);
                    const prog = obj.kind === 'survive_rounds' ? Math.min(round, obj.requiredSuccesses ?? 3) : objectiveProgress[obj.id] ?? 0;
                    const req = objectiveRequiredSuccesses(obj);
                    const sustained = obj.kind === 'sustain_rounds';
                    const held = sustained && objectiveProgress[obj.id] === round;
                    const check = sustained && activeCombatant ? objectiveCheck(obj, activeCombatant) : undefined;
                    const cost = obj.actions ?? 1;
                    const inRange = objectiveInRange(obj, activeCombatant);
                    const moraleUnlocked = obj.kind !== 'morale_surrender' || enemyHpPercent(combatants) <= (obj.unlockWhenEnemyHpPctBelow ?? 55);
                    const canTry = battleOutcome === 'active' && !objectiveAttemptIssue(obj, activeCombatant, combatants, round, completedObjectiveIds);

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
                            {done ? 'DONE' : expired ? 'MISSED' : sustained ? (held ? 'HELD THIS ROUND' : 'NEEDS A SUCCESS') : `${prog}/${req}`}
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
                            Attempt ({cost}◆{check ? ` ${check.skill} ${formatMod(check.modifier)} vs DC ${check.dc}` : ''})
                          </button>
                        )}
                      </div>
                    );
                  })}
 </div>;
}
