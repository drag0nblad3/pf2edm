import type {Combatant,DamagePacket} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {hasCondition} from '../combat/conditionState';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {physicalDamage} from '../../damagePackets';

/** Scars of Steel (PC2 barbarian L4, feats:j8ycCi7ghTtpRjEW; rage, Fury
 * instinct prerequisite checked at feat selection). Once per day, when an
 * opponent critically hits you with an attack that deals physical damage:
 * resistance to the triggering attack equal to Con modifier + half level.
 * Offered in the native Strike damage window (beside Shield Block); the
 * resistance rides the strike.damage receipt as reactionResistance. */
export const SCARS_OF_STEEL='reaction:scars-of-steel';
export const SCARS_OF_STEEL_PAYMENT='strike.scars-of-steel';
const source={id:'feats:j8ycCi7ghTtpRjEW',kind:'feat' as const,name:'Scars of Steel'};
const action={id:SCARS_OF_STEEL,traits:['rage'] as string[],reaction:true};
export const scarsOfSteelResistance=(a:Combatant)=>Math.max(0,(a.conMod??0)+Math.floor(a.level/2));
export function scarsOfSteelEligible(defender:Combatant,attacker:Combatant|undefined,critical:boolean,packets:readonly DamagePacket[]):boolean{
 return defender.side==='pc'&&!!attacker&&attacker.side!==defender.side&&critical&&acquiredClassFeat(defender,'barbarian','scars of steel',4)&&hasCondition(defender,'Raging')&&
  !defender.daily?.classFeatureDailyUses?.includes(source.id)&&packets.some(p=>p.amount>0&&physicalDamage(p.type))&&scarsOfSteelResistance(defender)>0&&
  combatReactionEligible(defender,action);
}
export function scarsOfSteelPayment(id:string,defender:Combatant,eventId:string):StateChange{
 return {id,type:SCARS_OF_STEEL_PAYMENT,entityId:defender.id,source,data:{eventId,resistance:scarsOfSteelResistance(defender)}};
}
export function applyScarsOfSteelPayment(state:readonly Combatant[],change:StateChange):Combatant[]{
 const t=state.find(c=>c.id===change.entityId);
 if(change.type!==SCARS_OF_STEEL_PAYMENT||change.source.id!==source.id||!t||typeof change.data.eventId!=='string'||change.data.resistance!==scarsOfSteelResistance(t)||
  t.daily?.classFeatureDailyUses?.includes(source.id)||!combatReactionEligible(t,action))throw Error('Invalid Scars of Steel payment');
 return state.map(c=>c.id!==t.id?c:{...spendCombatReaction(c,action),daily:{...c.daily,classFeatureDailyUses:[...c.daily?.classFeatureDailyUses??[],source.id]}});
}
