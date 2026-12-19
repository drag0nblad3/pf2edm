import type {Combatant,GridTile} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest} from '../core/contracts';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {combatActionRestrictions} from './combatConditionProjection';
import {conditionTransition} from './conditionTransitionDefinitions';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';

export const GUARDIAN_TAUNT='class:guardian-taunt';
const source={id:'actions:4DYFJ4TUsNkgFBDb',kind:'basic',name:'Taunt'} as const;
export const guardianTauntDefinition:ActionDefinition={
 id:GUARDIAN_TAUNT,source,automation:'automated',traits:{action:[{id:'concentrate'}]},
 costs:[{id:GUARDIAN_TAUNT+':action',resource:'actions',amount:1}],
 target:{min:1,max:1,kind:'creature'},effects:[conditionTransition(GUARDIAN_TAUNT+':target',{
 operation:'grant-target',name:'Taunted',rounds:1,recipient:'selected',sourceTag:'origin',exclusive:'replace',value:1})],
};
export function ownsGuardianTaunt(actor:Combatant){
 return actor.side==='pc'&&(actor.className==='Guardian'&&actor.level>=1&&actor.feats?.some(f=>f.publishedFeatSourceId==='class-features:e6PhXRpuyZkVoCQb'&&f.category==='Feature'&&f.level===1)===true||!!ownedArchetypeGrant(actor,'guardian'));
}
export function guardianTauntReady(actor:Combatant|undefined,target:Combatant|undefined,tileMap?:Map<string,GridTile>){
 return !!actor&&!!target&&ownsGuardianTaunt(actor)&&target.side==='enemy'&&!target.defeated&&creatureDistanceFt(actor,target)<=30&&
 !combatActionRestrictions(actor,{id:GUARDIAN_TAUNT,traits:['concentrate']}).length&&
 !actor.conditions.some(c=>c.name==='Confused'||c.name==='Fleeing')&&
 !(target.conditions.some(c=>c.name==='Blinded')&&target.conditions.some(c=>c.name==='Deafened'))&&
 (!tileMap||!checkCreatureLine(actor,target,tileMap).blocked);
}
export function guardianTauntRequest(id:string,actorId:string,targetId:string):ActionRequest{
 return {id,actorId,actionId:GUARDIAN_TAUNT,targetIds:[targetId]};
}
/** Resolve one hostile action against its entire recipient set. This helper
 * does not assume a check targets the taunter just because the taunter is
 * within the area. The caller supplies the actual affected creatures. */
export function violatedTaunts(attacker:Combatant,targets:readonly Combatant[]){
 if(attacker.side!=='enemy'||!targets.some(t=>t.side!=='enemy'))return [];
 return attacker.conditions.filter(c=>c.name==='Taunted'&&c.sourceId&&c.sourceId===c.expiresOnId&&
 !targets.some(t=>t.id===c.sourceId));
}
export function tauntAttackModifiers(actor:Combatant,target:Combatant|null){
 return target&&violatedTaunts(actor,[target]).length?[{source:'Taunt',type:'circumstance' as const,value:-1}]:[];
}
export function tauntOffGuard(actor:Combatant,targets:readonly Combatant[]):Combatant{
 if(!violatedTaunts(actor,targets).length)return actor;
 const name='Off-Guard' as const,sourceId=source.id;
 const conditions=actor.conditions.filter(c=>c.name!==name||c.sourceId!==sourceId);
 return {...actor,conditions:[...conditions,{name,sourceId,durationRounds:1,expiresOnId:actor.id,expiresAt:'start'}]};
}
