import type {Combatant,CombatEncounterData} from '../../../types/pf2e';
import {hasCondition} from './conditionState';
import {containedById} from '../effects/internalContainment';

type Objectives=Pick<CombatEncounterData,'objectives'|'decidedByEnemyId'>;
export type EncounterOutcome='active'|'victory'|'defeat';

export function completedVictoryObjective(encounter:Objectives,completed:readonly string[]):boolean{
 return !!encounter.objectives?.some(o=>o.endsCombatOnComplete&&completed.includes(o.id));
}

/** Won by something other than leaving no enemy standing: an objective, or the fall of the one who decides the fight. */
export function decidedVictory(state:readonly Combatant[],encounter:Objectives,completed:readonly string[]):boolean{
 return completedVictoryObjective(encounter,completed)||!!encounter.decidedByEnemyId&&state.some(c=>c.sourceEnemyId===encounter.decidedByEnemyId&&c.defeated);
}
/** Independent actors, including newly created and released hostile actors,
 * count towards elimination just like the original encounter roster. */
export function encounterOutcome(state:readonly Combatant[],encounter:Objectives,completed:readonly string[]):EncounterOutcome{
 const rescuePending=state.some(c=>c.side==='pc'&&!c.defeated&&containedById(c));
 if(!rescuePending&&(!state.some(c=>c.side==='enemy'&&!c.defeated)||decidedVictory(state,encounter,completed)))return 'victory';
 if(!state.some(c=>c.side==='pc'&&!c.masterCombatantId&&(!c.defeated||!!c.outOfTime)&&!hasCondition(c,'Dying')&&!(c.currentHp===0&&hasCondition(c,'Unconscious'))))return 'defeat';
 return 'active';
}
