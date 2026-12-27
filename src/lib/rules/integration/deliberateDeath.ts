import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ReactionChoice,StateChange} from '../core/contracts';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {weaponReady} from '../../playerEquipmentRules';
import {withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {strikePilotIssues} from './atomicStrike';
import type {StrikeGeometry} from './atomicStrike';

/** Deliberate Death (duskwalker, once a day): about to start dying from a creature within
 * melee reach, Strike it before you fall. Only a Strike's damage opens it so far. */
export const DELIBERATE_DEATH='feats:30e9SdbmI3t5OJQE';
export const DELIBERATE_DEATH_PAYMENT='strike.deliberate-death';
const source={id:DELIBERATE_DEATH,kind:'feat' as const,name:'Deliberate Death'};
const reaction={id:DELIBERATE_DEATH,traits:['duskwalker']};
const ready=(a:Combatant)=>ownsPublishedFeat(a,DELIBERATE_DEATH,['Ancestry'])&&!a.daily?.classFeatureDailyUses?.includes(DELIBERATE_DEATH)&&combatReactionEligible(a,reaction);
/** The hardest-hitting melee weapon that can make this Strike. */
export function deliberateDeathStrike(state:readonly Combatant[],actor:Combatant,foe:Combatant,geometry:StrikeGeometry):WeaponAttack|undefined{
 const average=(w:WeaponAttack)=>w.damageDice*(w.damageDie+1)/2+w.damageBonus;
 return actor.weapons.filter(w=>!w.isRanged&&weaponReady(actor,w)&&withinCreatureReach(actor,foe,meleeReachFt(actor,w))&&
  !strikePilotIssues(state,actor.id,foe.id,w.id,{...geometry,defensiveWindows:false,outcomeWindows:false},'reaction',0,true).length).sort((a,b)=>average(b)-average(a))[0];
}
export function deliberateDeathWeapon(state:readonly Combatant[],actor:Combatant,foe:Combatant,damage:number,nonlethal:boolean,geometry:StrikeGeometry):WeaponAttack|undefined{
 return nonlethal||actor.currentHp<=0||damage<actor.currentHp+actor.tempHp||foe.defeated||!ready(actor)?undefined:deliberateDeathStrike(state,actor,foe,geometry);
}
export const deliberateDeathPayment=(choice:ReactionChoice):StateChange=>({id:choice.id+':spend',type:DELIBERATE_DEATH_PAYMENT,entityId:choice.reactorId,source,data:{eventId:choice.eventId}});
export function applyDeliberateDeath(state:readonly Combatant[],change:StateChange):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId);
 if(!actor||typeof change.data.eventId!=='string'||change.source.id!==DELIBERATE_DEATH||!ready(actor))throw Error('Deliberate Death unavailable');
 const paid=spendCombatReaction(actor,reaction);
 return state.map(c=>c.id===actor.id?{...paid,daily:{...paid.daily,classFeatureDailyUses:[...paid.daily?.classFeatureDailyUses??[],DELIBERATE_DEATH]}}:c);
}
