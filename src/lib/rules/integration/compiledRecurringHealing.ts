import type {Combatant} from '../../../types/pf2e';
import {isLiving,receivesVoidHealing} from '../../spellEffects';
import {compiledRecurringHealing} from '../effects/compiledRecurringHealing';
import {validateLiveCompiledEffects} from './liveCompiledEffects';
import {settleRecurringHealing,type RecurringHealingGrant} from './combatHealing';

/** Called once by the shared native/board turn transition after the previous
 * owner's end and before the new actor's start-duration expiration. A fixed
 * four-round self grant therefore heals four times, not three. No spell-name
 * lookups, extra effect store or direct HP writes. */
export function settleCompiledRecurringHealing(state:Combatant[],startingIds:readonly string[]):Combatant[]{
 const ids=new Set(state.map(a=>a.id)),starting=new Set(startingIds),grants:RecurringHealingGrant[]=[];
 if(ids.size!==state.length)throw Error('Duplicate recurring healing actor');
 for(const actor of state){
  if(!starting.has(actor.id)||actor.defeated||!actor.compiledEffects?.recurringHealing?.length)continue;
  const issue=validateLiveCompiledEffects(actor.compiledEffects,actor.id,ids);
  if(issue)throw Error(issue);
  for(const row of compiledRecurringHealing(actor.compiledEffects,actor.id)){
   const member=row.member;
   if(member.eligibility==='living'&&!isLiving(actor)||member.eligibility==='void-healing'&&!receivesVoidHealing(actor))continue;
   grants.push({recipientId:actor.id,sourceId:row.source.id,familyId:member.family,amount:member.amount});
  }
 }
 return grants.length?settleRecurringHealing(state,startingIds,grants):state;
}
