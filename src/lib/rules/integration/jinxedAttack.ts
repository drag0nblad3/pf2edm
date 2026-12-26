import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import type {RuleEvent,RuleSource,StateChange} from '../core/contracts';
import type {DieRoller} from '../resolution/checks';
import {attackMisfortune,spendAttackMisfortune} from '../combat/attackMisfortune';
import {findCompiledEntry} from '../imports/compiledEntries';
import {rollFormula} from '../../pf2eRules';
import {applyCombatDamage} from './combatDamage';

/** An attack roll that a misfortune changed, and that failed, hurts whoever rolled it. */
export const JINXED_ATTACK='strike.jinxed-attack';
/** The change for one attack roll of `attacker`, as it was before the roll used the misfortune up. */
export function jinxedAttackChange(id:string,attacker:Combatant,degree:DegreeOfSuccess,roll:DieRoller):StateChange|undefined{
 const held=attackMisfortune(attacker),harm=held?.attackMisfortune;
 if(!held||!harm?.formula||!harm.type||degree!=='failure'&&degree!=='criticalFailure')return;
 const action=findCompiledEntry(held.applicationId)?.actions[0];
 if(!action)throw Error('Unbound attack misfortune');
 const source:RuleSource={...action.source};
 return {id,type:JINXED_ATTACK,entityId:attacker.id,source,data:{amount:rollFormula(harm.formula,roll).total,damageType:harm.type,originId:held.sourceId??attacker.id}};
}
export function applyJinxedAttack(state:readonly Combatant[],change:StateChange,turnOwnerId?:string):Combatant[]{
 const {amount,damageType,originId}=change.data;
 if(change.type!==JINXED_ATTACK||!state.some(c=>c.id===change.entityId)||!Number.isSafeInteger(amount)||Number(amount)<1||typeof damageType!=='string'||typeof originId!=='string')throw Error('Invalid jinxed attack');
 return applyCombatDamage([...state],{targetId:change.entityId,rawDamage:Number(amount),damageType,extra:{magical:true,spell:true,spellSourceId:change.source.id,damageSource:{magical:true,directEffectTraits:[damageType]}}},turnOwnerId,()=>{throw Error('A jinxed attack rolls no more dice');}).state;
}
export const jinxedAttackLine=(attacker:Pick<Combatant,'name'>,change:StateChange)=>attacker.name+' takes '+change.data.amount+' '+change.data.damageType+' damage for the failed attack.';
export const jinxedAttackEvent=(attacker:Combatant,change:StateChange,transactionId:string):RuleEvent=>({id:change.id+':event',transactionId,type:'check.after',actorId:attacker.id,actionId:change.source.id,targetIds:[attacker.id],data:{kind:'class-feat',label:change.source.name,detail:jinxedAttackLine(attacker,change)}});
/** For attack routes that settle at once: the roll is spent and the harm done. */
export function settleJinxedAttack(state:readonly Combatant[],attacker:Combatant,degree:DegreeOfSuccess,lowered:boolean,id:string,roll:DieRoller,turnOwnerId?:string){
 const spent=state.map(c=>c.id===attacker.id?spendAttackMisfortune(c):c),change=lowered?jinxedAttackChange(id+':jinxed',attacker,degree,roll):undefined;
 return {state:change?applyJinxedAttack(spent,change,turnOwnerId):spent,change};
}
