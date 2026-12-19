import {containedById} from '../lib/rules/effects/internalContainment';
import {applyCombatConditionGrants} from '../lib/rules/integration/combatConditionGrants';
import {useEffect,type Dispatch,type SetStateAction} from 'react';
import type {Combatant,CombatEncounterData,CombatLogEntry,CombatObjective} from '../types/pf2e';
import {hasCondition} from '../lib/combatEngine';
import {applyObjectiveAttempt,objectiveAttemptIssue,rollObjective} from '../lib/combatObjectives';
import {degreeLabel,rollD20} from '../lib/pf2eRules';
import {playSfx} from '../lib/sfx';
type Outcome='active'|'victory'|'defeat';
interface ObjectivePorts {
 encounter:CombatEncounterData;combatants:Combatant[];battleOutcome:Outcome;setBattleOutcome:Dispatch<SetStateAction<Outcome>>;
 completedObjectiveIds:string[];setCompletedObjectiveIds:Dispatch<SetStateAction<string[]>>;round:number;
 pushLog:(entry:Omit<CombatLogEntry,'id'|'round'>)=>void;setCombatants:Dispatch<SetStateAction<Combatant[]>>;
 activeCombatant:Combatant|undefined;objectiveProgress:Record<string,number>;setObjectiveProgress:Dispatch<SetStateAction<Record<string,number>>>;setHazardsDisabled:Dispatch<SetStateAction<boolean>>;
}
/** Owns board-level victory/defeat observation and scenario objective interaction. */
export function useTacticalObjectives({encounter,combatants,battleOutcome,setBattleOutcome,completedObjectiveIds,setCompletedObjectiveIds,round,pushLog,setCombatants,activeCombatant,objectiveProgress,setObjectiveProgress,setHazardsDisabled}:ObjectivePorts){
  // Check victory / defeat (only primary PCs count toward party defeat, not minions/companions)
  useEffect(() => {
    if (battleOutcome !== 'active') return;
    const liveEnemies = combatants.filter((c) => c.side === 'enemy' && !c.defeated);
    const livePcs = combatants.filter(
      (c) => c.side === 'pc' && !c.masterCombatantId && !c.defeated && !hasCondition(c, 'Dying') && !(c.currentHp===0&&hasCondition(c,'Unconscious'))
    );
    const rescuePending=combatants.some(c=>c.side==='pc'&&!c.defeated&&containedById(c));
    const objectiveWon=encounter.objectives?.some(o=>o.endsCombatOnComplete&&completedObjectiveIds.includes(o.id));
    if ((liveEnemies.length === 0||objectiveWon) && !rescuePending) {
      setBattleOutcome('victory');
      playSfx('victory');
    } else if (livePcs.length === 0) {
      setBattleOutcome('defeat');
    }
  }, [combatants, battleOutcome,completedObjectiveIds,encounter.objectives]);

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
                ? applyCombatConditionGrants(c,[{name:'Blessed'}])
                : c,
            ),
          );
        }
        if (obj.endsCombatOnComplete && !combatants.some(c=>c.side==='pc'&&!c.defeated&&containedById(c))) {
          setBattleOutcome('victory');
          playSfx('victory');
        }
      }
    }
  }, [round, battleOutcome, encounter.objectives, completedObjectiveIds]);

  const handleAttemptObjective = (obj: CombatObjective) => {
    if (!activeCombatant || battleOutcome !== 'active') return;
    if (objectiveAttemptIssue(obj, activeCombatant, combatants, round, completedObjectiveIds)) return;
    const attempt = rollObjective(obj, activeCombatant, objectiveProgress[obj.id] ?? 0, rollD20());
    const {skill:chosenSkill,total,dc,degree:deg,gain,progress:nextProg,required:req,complete:nowComplete} = attempt;
    setCombatants((prev) => applyObjectiveAttempt(prev, obj, activeCombatant.id, nowComplete));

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
      if (obj.endsCombatOnComplete && !combatants.some(c=>c.side==='pc'&&!c.defeated&&containedById(c))) {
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

  return handleAttemptObjective;
}
