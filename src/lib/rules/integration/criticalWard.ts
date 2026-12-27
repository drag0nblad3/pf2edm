import type {Combatant} from '../../../types/pf2e';
import type {ActionInstance,RuleEvent,StateChange} from '../core/contracts';
import {compiledCriticalWards} from '../imports/compiledCreatureStrikes';
import {resolveFlatCheck,type DieRoller} from '../resolution/checks';
import {combatReactionEligible} from './combatReactionDebit';

/** "Trigger The dragon is critically hit with a weapon or unarmed attack": a
 * flat check that turns the critical hit into a normal one. An enemy always
 * spends its reaction on it. */
export function settleCriticalWard(state:readonly Combatant[],instance:ActionInstance,targetId:string,roll:DieRoller):{softened:boolean;spend:StateChange;event:RuleEvent}|undefined{
 const target=state.find(c=>c.id===targetId),rule=target?.side==='enemy'?compiledCriticalWards.get(target.monsterSaveRoot?.parentId??''):undefined;
 if(!target||!rule||target.defeated||target.id===instance.actorId||target.abilities?.filter(a=>a.name===rule.name&&a.actions==='reaction').length!==1||!combatReactionEligible(target))return;
 const flat=resolveFlatCheck(rule.dc,roll),source={id:rule.sourceId,kind:'creature' as const,name:rule.name};
 return {softened:flat.success,spend:{id:instance.id+':critical-ward',type:'strike.reaction',entityId:targetId,source,data:{}},
  event:{id:instance.id+':critical-ward',type:'check.after',transactionId:instance.rootId,actorId:targetId,actionId:rule.sourceId,targetIds:[instance.actorId],data:{kind:'class-feat',label:rule.name,natural:flat.natural,dc:flat.dc,success:flat.success,detail:target.name+' rolls '+flat.natural+' against DC '+flat.dc+': '+(flat.success?'the critical hit becomes a normal hit.':'it is still a critical hit.')}}};
}
