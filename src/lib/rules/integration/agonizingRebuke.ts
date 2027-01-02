import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {isNear} from '../combat/gridGeometry';
import {hasCondition} from '../combat/conditionState';
import {effectiveCombatSkillRank} from './temporaryMutagenSkills';

/** Agonizing Rebuke (hobgoblin 5): a creature you Demoralize takes mental damage at the
 * start of each of its turns while it stays frightened and within 30 feet of you, for a minute. */
const ID='feats:7hwTeZNq6Jmzmtz4',NAME='Agonizing Rebuke';
export function agonizingRebuke(actor:Combatant):ConditionInstance[]{
 if(!ownsPublishedFeat(actor,ID,['Ancestry']))return [];
 const rank=effectiveCombatSkillRank(actor,'intimidation')??0;
 return [{name:NAME,sourceId:actor.id,applicationId:ID,damageFormula:(rank>=8?3:rank>=6?2:1)+'d4',damageType:'mental',expiresWhileCondition:'Frightened',durationRounds:10,expiresOnId:actor.id,expiresAt:'start'}];
}
/** What the start of this creature's turn brings. Whoever it has left behind no longer hurts it. */
export function rebukesAt(state:readonly Combatant[],targetId:string):{state:Combatant[];ticks:{sourceId:string;formula:string}[]}{
 const target=state.find(c=>c.id===targetId),held=target&&!target.defeated?target.conditions.filter(k=>k.name===NAME):[];
 if(!target||!held.length)return {state:[...state],ticks:[]};
 const near=held.filter(k=>{const source=state.find(c=>c.id===k.sourceId);return !!source&&hasCondition(target,'Frightened')&&isNear(source,target,30);});
 return {state:near.length===held.length?[...state]:state.map(c=>c===target?{...c,conditions:c.conditions.filter(k=>k.name!==NAME||near.includes(k))}:c),
  ticks:near.map(k=>({sourceId:k.sourceId!,formula:k.damageFormula!}))};
}
