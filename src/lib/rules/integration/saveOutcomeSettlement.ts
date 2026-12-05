import {settleLinkedVitality} from './dyingState';
import type {DamageSourceContext} from '../imports/monsterDamageDefenses';
import type {Combatant,DamagePacket,DamageComponent,ConditionInstance} from '../../../types/pf2e';
import {planBoneArmor} from './ruggedTravel';
import type {GridTile} from '../../../types/pf2e';
import {applyCombatDamage} from './combatDamage';
import {applySpellOutcomeConditions,partitionSpellOutcomeConditions} from './spellSaveOutcomes';
import type {DieRoller} from '../resolution/checks';

export interface SaveOutcomePayload {
 packets:DamagePacket[];
 conditions:ConditionInstance[];
 persistent:DamageComponent[];
}
export interface SaveOutcomeSettlementContext {
 originId:string;
 targetId:string;
 turnOwnerId:string|undefined;
 fallbackDamageType:string;
 criticalDamage:boolean;
 magical:boolean;
 /** The outcome comes from a spell (Arcane Cascade resistance). */
 spell?:boolean;
 damageSource?:DamageSourceContext;
 /** Authoritative geometry for damage-triggered creature reactions. */
 tileMap?:Map<string,GridTile>;
}
/** Shared post-check, post-reaction settlement. Call within the existing
 * transaction working state, never as a second application after commit.
 * The owning action must validate its definition, legality, immunities,
 * targeting, dice and reaction windows before this transition. */
export function settleSaveOutcome(state:readonly Combatant[],outcome:SaveOutcomePayload,context:SaveOutcomeSettlementContext,roll:DieRoller){
 if(new Set(state.map(c=>c.id)).size!==state.length||!state.some(c=>c.id===context.originId)||!state.some(c=>c.id===context.targetId))throw Error('Invalid outcome actor identity');
 const split=partitionSpellOutcomeConditions(outcome.conditions);
 state=settleLinkedVitality(state,context.targetId,c=>applySpellOutcomeConditions(c,split.before));
 const amount=outcome.packets.reduce((sum,p)=>sum+p.amount,0);
 const target=state.find(c=>c.id===context.targetId)!;
 const boneArmor=context.tileMap&&outcome.packets.some(p=>p.type==='bludgeoning'&&p.amount>0)?planBoneArmor(target,state,context.tileMap):undefined;
 const result=amount||outcome.persistent.length?applyCombatDamage([...state],{
   targetId:context.targetId,rawDamage:amount,damageType:context.fallbackDamageType,isCrit:context.criticalDamage,
   extra:{spell:context.spell,packets:outcome.packets,persistent:outcome.persistent,attackerId:context.originId,magical:context.magical,damageSource:context.damageSource,boneArmor}
 },context.turnOwnerId,roll):{state:[...state],damage:0,hpDamage:0};
 return {...result,state:settleLinkedVitality(result.state,context.targetId,c=>applySpellOutcomeConditions(c,split.after))};
}
