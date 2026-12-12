import type {Combatant,ConditionInstance,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest} from '../core/contracts';
import type {NumericModifier} from '../resolution/modifiers';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
export const STAGGERING_FIRE='feat:staggering-fire';
export const staggeringFireSource={id:'feats:fngPLUD4Sltho2kn',kind:'feat' as const,name:'Staggering Fire',edition:'remaster' as const};
export const staggeringFireDefinition:ActionDefinition={id:STAGGERING_FIRE,source:staggeringFireSource,automation:'automated',traits:{action:[{id:'attack'}]},costs:[{id:STAGGERING_FIRE+':cost',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:1},effects:[{id:STAGGERING_FIRE+':resolve',type:'strike.resolve',data:{}}]};
export function staggeringFireRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:STAGGERING_FIRE,targetIds:[targetId],choices:{weaponId}};
}
export function staggeringFireAvailable(a:Combatant,w:WeaponAttack|undefined):boolean{
 return !!ownedArchetypeGrant(a,'staggeringFire')&&!a.finisherUsed&&!!w&&w.isRanged===true&&['bow','crossbow'].includes(w.group??'');
}
export function staggeringFireCondition(actorId:string,targetId:string,critical:boolean):ConditionInstance{
 return {name:'Staggering Fire',value:critical?10:5,sourceId:actorId,applicationId:staggeringFireSource.id,durationRounds:1,expiresOnId:targetId,expiresAt:'end'};
}
/** Typed circumstance candidates, not persisted base speed edits. */
export function staggeringFireSpeedModifiers(actor:Pick<Combatant,'id'|'conditions'>):NumericModifier[]{
 return actor.conditions.flatMap(c=>c.name==='Staggering Fire'&&c.applicationId===staggeringFireSource.id&&!!c.sourceId&&c.durationRounds===1&&c.expiresOnId===actor.id&&c.expiresAt==='end'&&(c.value===5||c.value===10)?[{source:staggeringFireSource.id+':'+c.sourceId,type:'circumstance' as const,value:-c.value}]:[]);
}
