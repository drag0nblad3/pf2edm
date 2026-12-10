import type {DamageSourceContext} from '../imports/monsterDamageDefenses';
import type {Combatant,DamagePacket,DamageComponent,ConditionInstance} from '../../../types/pf2e';
import {planBoneArmor} from './ruggedTravel';
import type {GridTile} from '../../../types/pf2e';
import {applyCombatDamage,resolveCombatDamageMitigation,type RegenerationDamageAuthority} from './combatDamage';
import {directRegenerationDamageAuthority,assertRegenerationMutation,settleRegenerationConditionOutcome} from './nativeRegenerationAuthority';
import {settleSpellOutcomeConditions,partitionSpellOutcomeConditions} from './spellSaveOutcomes';
import type {DieRoller} from '../resolution/checks';

export interface SaveOutcomePayload {
 packets:DamagePacket[];
 conditions:ConditionInstance[];
 persistent:DamageComponent[];
}
export interface SaveOutcomeSettlementContext {
 originId:string;
 /** Stable transaction/application identity shared by all recipients. */
 applicationId?:string;
 targetId:string;
 turnOwnerId:string|undefined;
 fallbackDamageType:string;
 criticalDamage:boolean;
 /** Explicit source trait; preserve ordinary nonlethal knockout semantics. */
 nonlethal?:boolean;
 magical:boolean;
 /** The outcome comes from a spell (Arcane Cascade resistance). */
 spell?:boolean;
 damageSource?:DamageSourceContext;
 /** The owning transaction may suspend immediately before actual damage. */
 protectDamage?:(state:readonly Combatant[],packets:DamagePacket[],roll:DieRoller,mitigatedAmount?:number)=>{state:Combatant[];packets:DamagePacket[];phaseFamiliarResistance?:number;magicShieldHardness?:number};
 /** Authoritative geometry for damage-triggered creature reactions. */
 tileMap?:Map<string,GridTile>;
 regeneration?:RegenerationDamageAuthority;
}
/** Shared post-check, post-reaction settlement. Call within the existing
 * transaction working state, never as a second application after commit.
 * The owning action must validate its definition, legality, immunities,
 * targeting, dice and reaction windows before this transition. */
export function settleSaveOutcome(state:readonly Combatant[],outcome:SaveOutcomePayload,context:SaveOutcomeSettlementContext,roll:DieRoller){
 if(new Set(state.map(c=>c.id)).size!==state.length||!state.some(c=>c.id===context.originId)||!state.some(c=>c.id===context.targetId))throw Error('Invalid outcome actor identity');
 const split=partitionSpellOutcomeConditions(outcome.conditions);
 const origin=context.applicationId?{sourceId:context.originId,applicationId:context.applicationId}:undefined;
 const beforeDamage=settleRegenerationConditionOutcome(state,context.targetId,context.turnOwnerId,context.regeneration,protectedByRegeneration=>settleSpellOutcomeConditions(state,context.targetId,split.before,origin,protectedByRegeneration));
 state=beforeDamage;
 const initialTarget=state.find(c=>c.id===context.targetId)!;
 const incoming=outcome.packets.reduce((sum,p)=>sum+p.amount,0);
 // Actual IWR, including spell resistance and source context, determines
 // whether there is any magical damage to block. No dice or state changes.
 const mitigated=context.protectDamage&&context.magical?resolveCombatDamageMitigation(state,initialTarget,{
   targetId:context.targetId,rawDamage:incoming,damageType:context.fallbackDamageType,
   extra:{spell:context.spell,packets:outcome.packets,attackerId:context.originId,magical:context.magical,damageSource:context.damageSource}
 }).total:undefined;
 const protection=context.protectDamage?.(state,outcome.packets,roll,mitigated);
 if(protection){assertRegenerationMutation(state,protection.state,undefined,context.regeneration);state=protection.state;}
 const packets=protection?.packets??outcome.packets;
 const amount=packets.reduce((sum,p)=>sum+p.amount,0);
 const target=state.find(c=>c.id===context.targetId)!;
 const boneArmor=context.tileMap&&outcome.packets.some(p=>p.type==='bludgeoning'&&p.amount>0)?planBoneArmor(target,state,context.tileMap):undefined;
 const result=amount||outcome.persistent.length?applyCombatDamage([...state],{
   targetId:context.targetId,rawDamage:amount,damageType:context.fallbackDamageType,isCrit:context.criticalDamage,
   extra:{nonlethal:context.nonlethal,phaseFamiliarResistance:protection?.phaseFamiliarResistance,magicShieldHardness:protection?.magicShieldHardness,spell:context.spell,packets,persistent:outcome.persistent,persistentOrigin:origin,attackerId:context.originId,magical:context.magical,damageSource:context.damageSource,boneArmor}
 },context.turnOwnerId,roll,directRegenerationDamageAuthority(context.regeneration,context.targetId,!!boneArmor)):{state:[...state],damage:0,hpDamage:0};
 const final=settleRegenerationConditionOutcome(result.state,context.targetId,context.turnOwnerId,context.regeneration,protectedByRegeneration=>settleSpellOutcomeConditions(result.state,context.targetId,split.after,origin,protectedByRegeneration));
 return {...result,state:final};
}
