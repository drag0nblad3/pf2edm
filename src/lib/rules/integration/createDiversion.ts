import type {Combatant,GridTile} from '../../../types/pf2e';
import {checkCreatureLine} from '../combat/visibility';
import {resolveCombatPerceptionDC,resolveCombatSkillCheck} from '../combat/statistics';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {actionDisruption} from '../effects/conditionChecks';
import {resolveFlatCheck,type DieRoller} from '../resolution/checks';
import {hasCondition} from '../combat/conditionState';
const spokenTraits=['mental','auditory','linguistic'];
/** A chosen line-of-effect opponent known to understand distracting words.
 * Gesture/trick variants require a separate Manipulate window. */
export function spokenDiversionEligible(actor:Combatant,target:Combatant|undefined,tileMap:Map<string,GridTile>):target is Combatant{
 return !!target&&!actor.defeated&&!target.defeated&&target.side!==actor.side&&
   !hasCondition(target,'Deafened')&&!hasCondition(target,'Unconscious')&&
   !explicitEffectTraitImmunities(target,spokenTraits).length&&
   !combatActionRestrictions(actor,{id:'create-a-diversion',traits:spokenTraits}).length&&
   !!actor.languages?.some(l=>target.languages?.some(t=>t.trim().toLowerCase()===l.trim().toLowerCase()))&&
   Number.isFinite(target.perception)&&!checkCreatureLine(actor,target,tileMap).blocked;
}
export function diversionAlertDC(target:Combatant,actorId:string):number{
 const alert=target.conditions.some(c=>c.name==='Diversion Alert'&&c.vsId===actorId);
 return resolveCombatPerceptionDC(target,actorId,[{source:'create-a-diversion:alert',type:'circumstance',value:alert?4:0}]).dc;
}
export function rollSpokenDiversion(actor:Combatant,target:Combatant,die:DieRoller){
 const requirement=actionDisruption(projectCombatConditions(actor),{id:'create-a-diversion',traits:spokenTraits});
 if(requirement&&!resolveFlatCheck(requirement.dc,die).success)return {disrupted:true as const};
 const natural=die(20),total=natural+resolveCombatSkillCheck(actor,'deception').total,dc=diversionAlertDC(target,actor.id);
 return {disrupted:false as const,natural,total,dc,success:total>=dc};
}
