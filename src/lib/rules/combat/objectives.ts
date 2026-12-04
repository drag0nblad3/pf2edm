import type { Combatant, CombatObjective } from '../../../types/pf2e';
import { getEffectiveSkill, getPf2eDistanceFt3D, addOrUpdateCondition } from '../../combatEngine';
import { evaluateDegreeOfSuccess } from '../../pf2eRules';
import type { DieRoller } from '../resolution/checks';
export function planObjectiveAttempt(activeCombatant:Combatant|undefined,obj:CombatObjective,round:number,completedObjectiveIds:readonly string[],progress:number,roll:DieRoller){
    if (!activeCombatant || activeCombatant.side !== 'pc') return;
    if (completedObjectiveIds.includes(obj.id)) return;
    if (obj.maxRound && round > obj.maxRound) return;
    const cost = obj.actions ?? 1;
    if (activeCombatant.actionsRemaining < cost) return;

    if (typeof obj.x === 'number' && typeof obj.y === 'number') {
      const dist = getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, obj.x, obj.y, 0);
      if (dist > (obj.rangeFt ?? 10)) return;
    }

    const skills = obj.skills && obj.skills.length > 0 ? obj.skills : (['thievery'] as const);
    let chosenSkill = skills[0];
    let bestMod = -99;
    for (const sk of skills) {
      const m = getEffectiveSkill(activeCombatant, sk);
      if (m > bestMod) {
        bestMod = m;
        chosenSkill = sk;
      }
    }
    const dc = obj.dc ?? 18;
    const nat = roll(20);
    const total = nat + bestMod;
    const deg = evaluateDegreeOfSuccess(nat, total, dc);
    const gain = deg === 'criticalSuccess' ? 2 : deg === 'success' ? 1 : 0;
    const req = obj.requiredSuccesses ?? (obj.kind === 'morale_surrender' ? 1 : 2);
    const nextProg = progress + gain;
    const nowComplete = gain > 0 && nextProg >= req;

    return {actorId:activeCombatant.id,cost,chosenSkill,dc,nat,total,deg,gain,req,nextProg,nowComplete};
}
export function applyObjectiveAttempt(prev:Combatant[],obj:CombatObjective,attempt:NonNullable<ReturnType<typeof planObjectiveAttempt>>){
 const {actorId,cost,nowComplete}=attempt;
 return       prev.map((c) => {
        let updated = c.id === actorId ? { ...c, actionsRemaining: Math.max(0, c.actionsRemaining - cost) } : c;
        if (nowComplete) {
          if (obj.tacticalReward === 'strip_enemy_resistance' && updated.side === 'enemy' && !updated.defeated) {
            updated = { ...updated, resistances: [] };
          } else if (obj.tacticalReward === 'enemies_frightened_1' && updated.side === 'enemy' && !updated.defeated) {
            updated = { ...updated, conditions: addOrUpdateCondition(updated.conditions, { name: 'Frightened', value: 1 }) };
          } else if (obj.tacticalReward === 'pc_blessed' && updated.side === 'pc' && !updated.defeated) {
            updated = { ...updated, conditions: addOrUpdateCondition(updated.conditions, { name: 'Blessed' }) };
          } else if (obj.tacticalReward === 'enemy_boss_off_guard' && updated.side === 'enemy' && !updated.defeated) {
            updated = { ...updated, conditions: addOrUpdateCondition(updated.conditions, { name: 'Off-Guard', durationRounds: 2 }) };
          }
        }
        return updated;
      });
}
