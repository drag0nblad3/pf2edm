import type {Combatant,GridTile} from '../../../types/pf2e';
import {checkCreatureLine} from '../combat/visibility';
import {resolveCombatPerceptionDC,resolveCombatSkillCheck} from '../combat/statistics';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {actionDisruption} from '../effects/conditionChecks';
import {resolveFlatCheck,type DieRoller} from '../resolution/checks';
import {hasCondition} from '../combat/conditionState';
import type {ActionDefinition,ActionRequest} from '../core/contracts';
import {defenseEffect,interactionHistoryModifiers,interactionHistoryCondition,type DefenseBinding,type SkillDefensePolicy,type SkillInteractionHistory} from './skillDefenseEffects';
const diversionHistory:SkillInteractionHistory={condition:'Diversion Alert',rounds:10,dcBonus:4,
 rankedAdjustment:{sourceId:'feats:6Z4e3B9vePYpibcy',skill:'deception',minimumLevel:2,rankValues:[{rank:4,bonus:2},{rank:6,bonus:1},{rank:8,bonus:0}]}};
export const diversionHistoryCondition=(actorId:string)=>interactionHistoryCondition(actorId,diversionHistory);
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
export function diversionAlertDC(target:Combatant,actorId:string,actor?:Combatant):number{
 return resolveCombatPerceptionDC(target,actorId,interactionHistoryModifiers(target,actorId,diversionHistory,'create-a-diversion:alert',actor)).dc;
}
export function rollSpokenDiversion(actor:Combatant,target:Combatant,die:DieRoller){
 const requirement=actionDisruption(projectCombatConditions(actor),{id:'create-a-diversion',traits:spokenTraits});
 if(requirement&&!resolveFlatCheck(requirement.dc,die).success)return {disrupted:true as const};
 const natural=die(20),total=natural+resolveCombatSkillCheck(actor,'deception').total,dc=diversionAlertDC(target,actor.id,actor);
 return {disrupted:false as const,natural,total,dc,success:total>=dc};
}

/** Pinned Player Core action, distracting-words variant. */
export const CREATE_DIVERSION='basic:create-a-diversion';
const diversionPolicy:SkillDefensePolicy={skill:'deception',defense:'perception',shared:true,auditory:true,
 criticalFailureImmunity:false,grants:[],totalThreshold:true,
 interactionHistory:diversionHistory,observerGrant:{state:'hidden',rounds:1}};
export const createDiversionDefinition:ActionDefinition={id:CREATE_DIVERSION,
 source:{id:'actions:GkmbTGfg8KcgynOA',kind:'basic',name:'Create a Diversion (Distracting Words)'},automation:'automated',
 traits:{action:spokenTraits.map(id=>({id}))},costs:[{id:CREATE_DIVERSION+':action',resource:'actions',amount:1}],
 target:{kind:'creature',min:1,max:Number.MAX_SAFE_INTEGER},effects:[defenseEffect(CREATE_DIVERSION,diversionPolicy)]};
export const createDiversionBinding:DefenseBinding={definition:createDiversionDefinition,admit:(state,c,g)=>{
 const actor=state.find(x=>x.id===c.actorId);
 if(!actor||g.turnOwnerId!==actor.id||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return 'Create a Diversion requires your own turn';
 if(c.targetIds.some(id=>!spokenDiversionEligible(actor,state.find(x=>x.id===id),g.tileMap)))return 'Choose opponents able to hear and understand the distracting words';
 return undefined;
}};
export function createDiversionRequest(id:string,actorId:string,targetIds:readonly string[]):ActionRequest{
 return {id,actorId,actionId:CREATE_DIVERSION,targetIds:[...targetIds]};
}
