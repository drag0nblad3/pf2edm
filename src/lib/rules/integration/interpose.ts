import type {Combatant} from '../../../types/pf2e';
import type {ReactionChoice,RuleEvent,StateChange} from '../core/contracts';
import {compiledInterposes} from '../imports/compiledCreatureStrikes';
import {standsBetween} from '../combat/defensiveGeometry';
import {withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';

/** "Trigger A creature or object within the sarglagon's reach is targeted by an
 * attack": it gives that ally standard cover, or greater cover when it already
 * stood in the way. Like the other game-run defenses it is used only when it
 * turns the hit. Objects, and attacks that are not Strikes, are not read. */
export const INTERPOSE='reaction:interpose',INTERPOSE_PAYMENT='strike.interpose';
export type InterposeOffer={reactorId:string;value:number};
const ruleOf=(a:Combatant)=>a.side==='enemy'?compiledInterposes.get(a.monsterSaveRoot?.parentId??''):undefined;
function offer(reactor:Combatant,target:Combatant,attacker:Combatant):InterposeOffer|undefined{
 const rule=ruleOf(reactor);
 if(!rule||reactor.id===target.id||reactor.side!==target.side||reactor.side===attacker.side||reactor.defeated||reactor.currentHp<=0||cannotAct(reactor)||hasCondition(reactor,'Confused')||
  reactor.abilities?.filter(a=>a.name===rule.name&&a.actions==='reaction').length!==1||!combatReactionEligible(reactor)||!withinCreatureReach(reactor,target,Math.max(5,...reactor.weapons.filter(w=>!w.isRanged).map(w=>meleeReachFt(reactor,w)))))return;
 return {reactorId:reactor.id,value:standsBetween(attacker,target,reactor)?rule.greaterAc:rule.ac};
}
export const interposeOffers=(state:readonly Combatant[],target:Combatant,attacker:Combatant):InterposeOffer[]=>state.flatMap(r=>offer(r,target,attacker)??[]);
export function interposeChoices(trigger:RuleEvent):ReactionChoice[]{
 return Array.isArray(trigger.data.interpose)?(trigger.data.interpose as unknown as InterposeOffer[]).map(o=>({id:JSON.stringify([trigger.id,o.reactorId,'interpose']),eventId:trigger.id,reactorId:o.reactorId,actionId:INTERPOSE})):[];
}
export function interposePayment(state:readonly Combatant[],choice:ReactionChoice,trigger:RuleEvent):StateChange{
 const reactor=state.find(c=>c.id===choice.reactorId),rule=reactor&&ruleOf(reactor),row=(trigger.data.interpose as unknown as InterposeOffer[]|undefined)?.find(o=>o.reactorId===choice.reactorId);
 if(!rule||!row)throw Error('Unbound interposing reaction');
 return {id:choice.id+':spend',type:INTERPOSE_PAYMENT,entityId:choice.reactorId,source:{id:rule.sourceId,kind:'creature',name:rule.name},data:{eventId:trigger.id,value:row.value}};
}
export function applyInterposePayment(state:readonly Combatant[],change:StateChange):Combatant[]{
 const reactor=state.find(c=>c.id===change.entityId),rule=reactor&&ruleOf(reactor);
 if(change.type!==INTERPOSE_PAYMENT||!reactor||!rule||change.source.id!==rule.sourceId||![rule.ac,rule.greaterAc].includes(Number(change.data.value)))throw Error('Invalid interposing receipt');
 return state.map(c=>c.id===reactor.id?spendCombatReaction(c):c);
}
