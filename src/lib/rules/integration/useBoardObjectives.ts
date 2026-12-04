import { useEffect, useState } from 'react';
import type { Combatant, CombatEncounterData, CombatObjective, CombatLogEntry } from '../../../types/pf2e';
import { addOrUpdateCondition, hasCondition, getPf2eDistanceFt3D, getEffectiveSkill } from '../../combatEngine';
import { rollD20, evaluateDegreeOfSuccess, degreeLabel } from '../../pf2eRules';
import { playSfx } from '../../sfx';

type Outcome = 'active' | 'victory' | 'defeat';
interface BoardObjectivesContext {
  combatants: Combatant[];
  activeCombatant: Combatant | null | undefined;
  encounter: CombatEncounterData;
  round: number;
  battleOutcome: Outcome;
  setBattleOutcome: (outcome: Outcome) => void;
  setCombatants: (update: (prev: Combatant[]) => Combatant[]) => void;
  pushLog: (entry: Omit<CombatLogEntry, 'id' | 'round'>) => void;
}

/** Encounter-local objective progress and terminal outcome detection. */
export function useBoardObjectives({ combatants, activeCombatant, encounter, round, battleOutcome, setBattleOutcome, setCombatants, pushLog }: BoardObjectivesContext) {
  const [objectiveProgress, setObjectiveProgress] = useState<Record<string, number>>({});
  const [completedObjectiveIds, setCompletedObjectiveIds] = useState<string[]>([]);
  const [hazardsDisabled, setHazardsDisabled] = useState(false);
  // Check victory / defeat (only primary PCs count toward party defeat, not minions/companions)
  useEffect(() => {
    if (battleOutcome !== 'active') return;
    const liveEnemies = combatants.filter((c) => c.side === 'enemy' && !c.defeated);
    const livePcs = combatants.filter(
      (c) => c.side === 'pc' && !c.masterCombatantId && !c.defeated && !hasCondition(c, 'Dying')
    );
    if (liveEnemies.length === 0) {
      setBattleOutcome('victory');
      playSfx('victory');
    } else if (livePcs.length === 0) {
      setBattleOutcome('defeat');
    }
  }, [combatants, battleOutcome]);

  // Survive-rounds secondary objectives auto-complete once the target round is reached
  useEffect(() => {
    if (battleOutcome !== 'active' || !encounter.objectives?.length) return;
    for (const obj of encounter.objectives) {
      if (obj.kind !== 'survive_rounds' || completedObjectiveIds.includes(obj.id)) continue;
      const targetRounds = obj.requiredSuccesses ?? 3;
      if (round >= targetRounds) {
        setCompletedObjectiveIds((prev) => (prev.includes(obj.id) ? prev : [...prev, obj.id]));
        pushLog({
          actorName: 'Objective Complete',
          side: 'system',
          action: obj.title,
          detail: obj.completionText,
        });
        if (obj.tacticalReward === 'pc_blessed') {
          setCombatants((prev) =>
            prev.map((c) =>
              c.side === 'pc' && !c.defeated
                ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Blessed' }) }
                : c,
            ),
          );
        }
        if (obj.endsCombatOnComplete) {
          setBattleOutcome('victory');
          playSfx('victory');
        }
      }
    }
  }, [round, battleOutcome, encounter.objectives, completedObjectiveIds]);

  const handleAttemptObjective = (obj: CombatObjective) => {
    if (!activeCombatant || activeCombatant.side !== 'pc' || battleOutcome !== 'active') return;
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
    const nat = rollD20();
    const total = nat + bestMod;
    const deg = evaluateDegreeOfSuccess(nat, total, dc);
    const gain = deg === 'criticalSuccess' ? 2 : deg === 'success' ? 1 : 0;
    const req = obj.requiredSuccesses ?? (obj.kind === 'morale_surrender' ? 1 : 2);
    const nextProg = (objectiveProgress[obj.id] ?? 0) + gain;
    const nowComplete = gain > 0 && nextProg >= req;

    setCombatants((prev) =>
      prev.map((c) => {
        let updated = c.id === activeCombatant.id ? { ...c, actionsRemaining: Math.max(0, c.actionsRemaining - cost) } : c;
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
      })
    );

    setObjectiveProgress((prev) => ({ ...prev, [obj.id]: nextProg }));
    if (nowComplete) {
      setCompletedObjectiveIds((prev) => (prev.includes(obj.id) ? prev : [...prev, obj.id]));
      if (obj.tacticalReward === 'disable_hazards') setHazardsDisabled(true);
      playSfx('victory');
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: obj.title,
        degree: deg,
        detail: `${chosenSkill.toUpperCase()} ${total} vs DC ${dc} (${degreeLabel(deg)}) — Objective Complete! ${obj.completionText}`,
      });
      if (obj.endsCombatOnComplete) {
        setBattleOutcome('victory');
      }
    } else {
      if (gain > 0) playSfx('click');
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: obj.title,
        degree: deg,
        detail: `${chosenSkill.toUpperCase()} ${total} vs DC ${dc} (${degreeLabel(deg)}) — ${
          gain > 0 ? `Progress ${nextProg}/${req}.` : 'No progress on the objective yet.'
        }`,
      });
    }
  };
  return { objectiveProgress, completedObjectiveIds, hazardsDisabled, handleAttemptObjective };
}
