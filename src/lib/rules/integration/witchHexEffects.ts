import type {Combatant,ConditionInstance,ConditionName} from '../../../types/pf2e';
import {applyCombatHealing} from './combatHealing';
import {isLiving} from '../../spellEffects';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {cannotAct,hasCondition} from '../../combatEngine';
import {combatActionRestrictions} from './combatConditionProjection';

export type SustainedHexName='Clinging Ice'|'Stoke the Heart';
export function sustainedHexCondition(name:SustainedHexName,value:number,casterId:string):ConditionInstance{
 return {name,value,sourceId:casterId,expiresOnId:casterId,expiresAt:'end',durationRounds:2,hexSustainRemaining:10,hexSustainedThisTurn:true};
}
export function lifeBoostCondition(rank:number,casterId:string):ConditionInstance{
 return {name:'Life Boost',value:2*rank,sourceId:casterId,durationRounds:4,expiresAt:'start'};
}
export function witchConditionValue(actor:Pick<Combatant,'conditions'>,name:ConditionName):number{
 return Math.max(0,...actor.conditions.filter(c=>c.name===name).map(c=>c.value??1));
}
export function sustainHexChoices(state:readonly Combatant[],casterId:string){
 return state.flatMap(target=>target.defeated?[]:target.conditions.filter(c=>
  (c.name==='Clinging Ice'||c.name==='Stoke the Heart')&&c.sourceId===casterId&&
  !c.hexSustainedThisTurn&&(c.hexSustainRemaining??0)>1&&c.durationRounds===1
 ).map(c=>({targetId:target.id,targetName:target.name,name:c.name as SustainedHexName})));
}
export function planSustainHex(state:readonly Combatant[],casterId:string,turnOwnerId:string,targetId:string,name:SustainedHexName):Combatant[]|null{
 const caster=state.find(c=>c.id===casterId);
 if(!caster||turnOwnerId!==casterId||cannotAct(caster)||hasCondition(caster,'Confused')||hasCondition(caster,'Fleeing')||hasCondition(caster,'Raging')||
  combatActionRestrictions(caster,{id:'sustain-hex',traits:['concentrate']}).length||
  !sustainHexChoices(state,casterId).some(c=>c.targetId===targetId&&c.name===name))return null;
 const debit=planCombatActionDebit(state,casterId,1);
 if(!debit)return null;
 return applyCombatActionDebit(state,debit).map(c=>c.id===targetId?{...c,conditions:c.conditions.map(k=>k.name===name&&k.sourceId===casterId?{...k,durationRounds:2,hexSustainedThisTurn:true}:k)}:c);
}
/** Fast healing is an HP recovery effect, not a new cast. One highest value
 * per creature, before the target's start-of-turn duration tick. */
export function applyLifeBoostAtTurnStart(state:Combatant[],ids:readonly string[]):Combatant[]{
 let next=state;
 const healedPools=new Set<string>();
 for(const id of ids){
  const target=next.find(c=>c.id===id);
  if(!target||target.defeated||!isLiving(target))continue;
  const amount=witchConditionValue(target,'Life Boost');
  if(!amount)continue;
  const pool=target.companionKind==='eidolon'?target.masterCombatantId??id:id;
  if(healedPools.has(pool))continue;
  healedPools.add(pool);
  next=applyCombatHealing(next,id,amount).state;
 }
 return next;
}
