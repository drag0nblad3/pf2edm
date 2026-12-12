import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {heldByGrappler} from '../combat/athleticsManeuvers';
import {withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {abstractEnemyDisarmWeapon,ELBOW_GRIP_PREFIX} from './enemyEquipmentRecovery';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {explicitConditionImmunity} from './creatureImmunity';

export const ELBOW_BREAKER='feat:elbow-breaker';
const source={id:'feats:hENWnoZNljeJnZBR',kind:'feat' as const,name:'Elbow Breaker',edition:'remaster' as const};
export const ELBOW_BREAKER_SETTLE='strike.elbow-breaker-settle';
export const elbowBreakerDefinition:ActionDefinition={id:ELBOW_BREAKER,source,automation:'automated',traits:{action:[{id:'attack'}]},
 costs:[{id:ELBOW_BREAKER+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:ELBOW_BREAKER+':resolve',type:'strike.resolve',data:{}}]};
export function elbowBreakerRequest(id:string,actorId:string,targetId:string,weaponId:string):ActionRequest{
 return {id,actorId,actionId:ELBOW_BREAKER,targetIds:[targetId],choices:{weaponId}};
}
/** Only the existing abstract single-weapon NPC inventory has an
 * unambiguous drop/recovery route. Explicit multi-item copies need their
 * own physical placement and item-choice authority before admission. */
export function elbowBreakerAvailable(a:Combatant,t:Combatant|undefined,w:WeaponAttack|undefined):boolean{
 return !!ownedArchetypeGrant(a,'elbowBreaker')&&!a.finisherUsed&&!!t&&!t.defeated&&
  !t.shield&&!t.shieldHeld&&!t.carriedItems?.length&&!Object.keys(t.heldItemHands??{}).length&&
  !!abstractEnemyDisarmWeapon(t)&&!t.conditions.some(c=>c.name==='Disarmed'&&(c.value??1)>=2)&&
  !!w&&!w.isRanged&&w.traits.some(k=>k.trim().toLowerCase()==='unarmed')&&heldByGrappler(t,a.id).length>0&&withinCreatureReach(a,t,meleeReachFt(a,w));
}
export function elbowBreakerSettlement(id:string,a:Combatant,t:Combatant,weaponId:string,critical:boolean):StateChange{
 const item=abstractEnemyDisarmWeapon(t);
 if(!item)throw Error('No unambiguous held enemy weapon');
 return {id:id+':elbow-breaker',type:ELBOW_BREAKER_SETTLE,entityId:a.id,source,data:{targetId:t.id,weaponId,itemId:item.id,critical}};
}
export function applyElbowBreakerSettlement(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,a=state.find(c=>c.id===change.entityId),t=state.find(c=>c.id===d.targetId),w=a?.weapons.find(w=>w.id===d.weaponId);
 if(change.type!==ELBOW_BREAKER_SETTLE||Object.keys(d).length!==4||JSON.stringify(change.source)!==JSON.stringify(source)||
 !a||!t||!elbowBreakerAvailable(a,t,w)||abstractEnemyDisarmWeapon(t)?.id!==d.itemId||typeof d.critical!=='boolean')throw Error('Invalid Elbow Breaker settlement');
 if(explicitConditionImmunity(t,{name:'Disarmed'}))return [...state];
 const cleared=state.map(c=>c.id===t.id?{...c,conditions:c.conditions.filter(k=>k.name!=='Disarmed')}:c);
 return settleCombatConditionGrants(cleared,t.id,[{name:'Disarmed',value:d.critical?2:1,sourceId:a.id,applicationId:ELBOW_GRIP_PREFIX+change.id}]);
}
