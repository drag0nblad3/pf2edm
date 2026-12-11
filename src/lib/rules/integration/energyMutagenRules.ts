import type {Combatant,ConditionInstance,ConsumableItem,WeaponAttack} from '../../../types/pf2e';
import {activeReviewedMutagens} from './reviewedMutagenLifecycle';
import {energyProfile,ENERGY_TYPES,validEnergyChoice,type EnergyGrant} from './energyMutagenProfiles';

export function storedEnergyChoice(item:ConsumableItem){
 return validEnergyChoice(item.equipmentSourceId,item.id,item.mutagenEnergyChoice);
}
export function validEnergyGrant(c:ConditionInstance):boolean{
 const g=c.mutagenEnergy;
 return !!g&&!!g.recipientId&&!!validEnergyChoice(c.sourceId,g.itemId,g)&&c.name==='Consumable Effect'&&c.applicationId==='activation:preventive-dose'&&
    c.value===energyProfile(c.sourceId)?.value&&Number.isSafeInteger(c.expiresAtSeconds)&&c.expiresAtSeconds!>=0&&c.durationRounds===undefined&&c.expiresAt===undefined&&c.expiresOnId===undefined;
}
export function activeEnergyGrant(actor:Pick<Combatant,'id'|'sourceCharacterId'|'conditions'>){
 const matches=actor.conditions.filter(c=>energyProfile(c.sourceId));
 if(matches.length!==1||!validEnergyGrant(matches[0])||activeReviewedMutagens(actor.conditions).some(c=>c!==matches[0]))return;
 const condition=matches[0],grant=condition.mutagenEnergy!;
 if(grant.recipientId!==actor.id&&grant.recipientId!=='comb-pc-'+actor.sourceCharacterId)return;
 return {condition,grant,profile:energyProfile(condition.sourceId)!};
}
export function bindEnergyGrant(item:ConsumableItem,recipientId:string):EnergyGrant|undefined{
 const choice=storedEnergyChoice(item);
 return choice&&recipientId?{...choice,recipientId}:undefined;
}
export function energyDefenses(actor:Pick<Combatant,'id'|'sourceCharacterId'|'conditions'>){
 const a=activeEnergyGrant(actor);
 return a?{resistances:[{type:a.grant.energy,value:a.profile.value}],weaknesses:ENERGY_TYPES.filter(t=>t!==a.grant.energy).map(type=>({type,value:5}))}:{resistances:[],weaknesses:[]};
}
/** Only a melee weapon hit, not unarmed Strikes, ranged attacks or spell damage. */
export function energyWeaponDamage(actor:Combatant,weapon:Pick<WeaponAttack,'isRanged'|'traits'>){
 const a=activeEnergyGrant(actor);
 return a&&!weapon.isRanged&&!weapon.traits.some(t=>t.trim().toLowerCase()==='unarmed')?{formula:a.profile.damage,type:a.grant.energy}:undefined;
}
/** Source-owned whole-interval scaling for the two high-level cone actions. */
export function energyBurstPlan(actor:Pick<Combatant,'id'|'sourceCharacterId'|'conditions'>,nowSeconds:number){
 const a=activeEnergyGrant(actor);
 if(!a||!('burst' in a.profile)||!Number.isSafeInteger(nowSeconds)||nowSeconds<0||a.condition.expiresAtSeconds!<=nowSeconds)return;
 const intervals=Math.floor((a.condition.expiresAtSeconds!-nowSeconds)/600);
 const dice=Math.min(a.profile.burst.maxDice,intervals*a.profile.burst.dicePerInterval);
 return {sourceId:a.grant.sourceId,applicationId:a.condition.applicationId!,expiresAtSeconds:a.condition.expiresAtSeconds!,type:a.grant.energy,dc:a.profile.burst.dc,dice,area:{kind:'cone' as const,feet:30},actions:2};
}
