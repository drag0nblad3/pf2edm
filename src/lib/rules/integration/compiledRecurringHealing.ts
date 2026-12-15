import type {Combatant} from '../../../types/pf2e';
import {isLiving,receivesVoidHealing} from '../../spellEffects';
import type {CompiledRecurringHealingMember} from '../effects/compiledRecurringHealing';
import {compiledRecurringHealing} from '../effects/compiledRecurringHealing';
import type {DurationClockContext} from '../effects/durations';
import {validateLiveCompiledEffects} from './liveCompiledEffects';
import {settleRecurringHealing,type RecurringHealingGrant} from './combatHealing';

/** Shared eligibility is applied at both cast and every recipient turn. */
export function recurringHealingEligible(actor:Pick<Combatant,'traits'|'voidHealing'>,eligibility:CompiledRecurringHealingMember['eligibility']):boolean{
 switch(eligibility){
  case 'any':return true;
  case 'living':return isLiving(actor);
  case 'void-healing':return receivesVoidHealing(actor);
  case 'undead':return !!actor.traits?.some(t=>t.toLowerCase()==='undead');
 }
}
/** Called once by the shared native/board turn transition after the previous
 * owner's end and before the new actor's start-duration expiration. A fixed
 * four-round self grant therefore heals four times, not three. No spell-name
 * lookups, extra effect store or direct HP writes. */
export function projectCompiledRecurringHealing(state:readonly Combatant[],startingIds:readonly string[],clock?:DurationClockContext):RecurringHealingGrant[]{
 const ids=new Set(state.map(a=>a.id)),starting=new Set(startingIds),grants:RecurringHealingGrant[]=[];
 if(ids.size!==state.length)throw Error('Duplicate recurring healing actor');
 for(const actor of state){
  if(!starting.has(actor.id)||actor.defeated||!actor.compiledEffects?.recurringHealing?.length)continue;
  const issue=validateLiveCompiledEffects(actor.compiledEffects,actor.id,ids);
  if(issue)throw Error(issue);
  for(const row of compiledRecurringHealing(actor.compiledEffects,actor.id,clock)){
   const member=row.member;
   if(row.suppressedUntil||!recurringHealingEligible(actor,member.eligibility))continue;
   grants.push({recipientId:actor.id,sourceId:row.source.id,familyId:member.family,amount:member.amount});
  }
 }
 return grants;
}
export function settleCompiledRecurringHealing(state:Combatant[],startingIds:readonly string[],clock?:DurationClockContext):Combatant[]{
 return settleRecurringHealing(state,startingIds,projectCompiledRecurringHealing(state,startingIds,clock),clock);
}
