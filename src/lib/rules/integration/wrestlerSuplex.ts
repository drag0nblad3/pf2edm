import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {heldByGrappler} from '../combat/athleticsManeuvers';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';

export const SUPLEX='feat:suplex';
export const suplexSource={id:'feats:9yko78REsaw7i2gr',kind:'feat' as const,name:'Suplex',edition:'remaster' as const};
export const SUPLEX_SETTLE='strike.suplex-settle';
export const suplexDefinition:ActionDefinition={id:SUPLEX,source:suplexSource,automation:'automated',traits:{action:[{id:'attack'}]},
 costs:[{id:SUPLEX+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:SUPLEX+':resolve',type:'strike.resolve',data:{}}]};
export function suplexRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:SUPLEX,targetIds:[targetId],choices:{weaponId}};
}
export function suplexAvailable(a:Combatant,t:Combatant|undefined,w:WeaponAttack|undefined):boolean{
 return !!ownedArchetypeGrant(a,'suplex')&&!a.finisherUsed&&!!t&&t.side==='enemy'&&!t.defeated&&
  !!w&&!w.isRanged&&w.traits.some(k=>k.trim().toLowerCase()==='unarmed')&&heldByGrappler(t,a.id).length>0&&withinCreatureReach(a,t,meleeReachFt(a,w));
}
export function suplexSettlement(id:string,actorId:string,targetId:string,weaponId:string,degree:string):StateChange{
 return {id:id+':suplex-settle',type:SUPLEX_SETTLE,entityId:actorId,source:suplexSource,data:{targetId,weaponId,degree}};
}
/** Release only the attacker's hold. Prone is a normal condition grant;
 * critical-only damage belongs to the enclosing Strike's damage packet. */
export function applySuplexSettlement(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,a=state.find(c=>c.id===change.entityId),t=state.find(c=>c.id===d.targetId),w=a?.weapons.find(w=>w.id===d.weaponId);
 if(change.type!==SUPLEX_SETTLE||Object.keys(d).length!==3||change.source.id!==suplexSource.id||change.source.name!==suplexSource.name||change.source.kind!==suplexSource.kind||change.source.edition!==suplexSource.edition||
 !a||!t||!suplexAvailable(a,t,w)||!['success','criticalSuccess','failure','criticalFailure','flatFailure'].includes(String(d.degree)))throw Error('Invalid Suplex settlement');
 const held=heldByGrappler(t,a.id);
 const released=state.map(c=>c.id===t.id?{...c,conditions:c.conditions.filter(k=>!held.includes(k))}:c);
 return d.degree==='success'||d.degree==='criticalSuccess'?settleCombatConditionGrants(released,t.id,[{name:'Prone'}],{sourceId:a.id,applicationId:change.id}):released;
}
