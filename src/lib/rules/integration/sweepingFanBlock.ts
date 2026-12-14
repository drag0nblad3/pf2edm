import type {Combatant} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {weaponAmmunitionDemand} from './playerAmmunition';
import {publishedReloadBinding} from './publishedReloadStock';
import {hasCondition} from '../combat/conditionState';

export const SWEEPING_FAN_BLOCK='reaction:sweeping-fan-block';
export const FAN_BLOCK_PAYMENT='strike.sweeping-fan-block';
const source={id:'feats:dY8LGT6KDcGy93GY',kind:'feat' as const,name:'Sweeping Fan Block'};
const action={id:SWEEPING_FAN_BLOCK,traits:['air'],reaction:true};
/** Two distinct held Fighting Fans; do not infer fan identity or hand
 * occupancy from the weapon label. Other fan equipment is not yet bound. */
export function sweepingFanBlockOwned(actor:Combatant):boolean{
 const fans=actor.weapons.filter(w=>w.equipmentSourceId==='equipment:76AqNZB5xuFWxgJI'&&actor.heldWeaponHands?.[w.id]===1);
 return !!ownedArchetypeGrant(actor,'sweepingFanBlock')&&fans.length===2&&new Set(fans.map(w=>w.id)).size===2&&
 Object.values(actor.heldWeaponHands??{}).reduce((sum,n)=>sum+n,0)===2&&!actor.shieldHeld&&
 !Object.values(actor.heldItemHands??{}).some(n=>n>0);
}
export function sweepingFanBlockEligible(defender:Combatant,attacker:Combatant,weaponId:string,alreadyPaid=false):boolean{
 const weapons=attacker.weapons.filter(w=>w.id===weaponId),weapon=weapons[0];
 return defender.id!==attacker.id&&sweepingFanBlockOwned(defender)&&!defender.defeated&&defender.currentHp>0&&
 !hasCondition(defender,'Confused')&&combatReactionEligible(defender,action,alreadyPaid)&&
 weapons.length===1&&weapon.isRanged&&!!(weaponAmmunitionDemand(weapon)||publishedReloadBinding(attacker,weaponId));
}
export function sweepingFanBlockPayment(id:string,defenderId:string,attackerId:string,weaponId:string,eventId:string):StateChange{
 return {id,type:FAN_BLOCK_PAYMENT,entityId:defenderId,source,data:{attackerId,weaponId,eventId}};
}
export function applySweepingFanBlockPayment(state:readonly Combatant[],change:StateChange):Combatant[]{
 const {attackerId,weaponId,eventId}=change.data;
 const defender=state.find(c=>c.id===change.entityId),attacker=state.find(c=>c.id===attackerId);
 if(change.type!==FAN_BLOCK_PAYMENT||JSON.stringify(change.source)!==JSON.stringify(source)||Object.keys(change.data).length!==3||
 typeof eventId!=='string'||!eventId||typeof weaponId!=='string'||!defender||!attacker||!sweepingFanBlockEligible(defender,attacker,weaponId))throw Error('Invalid Sweeping Fan Block payment');
 return state.map(c=>c.id===defender.id?spendCombatReaction(c,action):c);
}
