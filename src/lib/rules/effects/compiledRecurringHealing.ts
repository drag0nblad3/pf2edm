import type {RuleSource} from '../core/contracts';
import {isRecord} from '../core/predicates';
import {durationActivity,type DurationClockContext} from './durations';
import {validateEffectGroups} from './effectGroups';
import type {CompiledEffectState} from './compiledEffects';

/** Reviewed fixed fast healing at the recipient's start. The group owns
 * duration, and the combat healing arbiter owns the HP transition. */
export interface CompiledRecurringHealingMember {
 id:string;kind:'recurring-healing';family:'fast-healing';amount:number;
 eligibility:'any'|'living'|'void-healing'|'undead';
 /** Independent temporary HP pool granted on application and the first successful Sustain each turn. */
 temporaryHpOnSustain?:number;
 /** Explicitly declared action trait, used for source-owned composition replacement. */
 composition?:true;
}
export interface AppliedRecurringHealing {
 id:string;groupId:string;recipientId:string;source:RuleSource;member:CompiledRecurringHealingMember;
}
export function validCompiledRecurringHealing(v:unknown):v is CompiledRecurringHealingMember{
 return isRecord(v)&&Object.keys(v).every(k=>['id','kind','family','amount','eligibility','temporaryHpOnSustain','composition'].includes(k))&&typeof v.id==='string'&&v.id.length>0&&
  v.kind==='recurring-healing'&&v.family==='fast-healing'&&typeof v.amount==='number'&&Number.isSafeInteger(v.amount)&&v.amount>0&&v.amount<=100&&
  ['any','living','void-healing','undead'].includes(String(v.eligibility))&&
  (v.temporaryHpOnSustain===undefined||typeof v.temporaryHpOnSustain==='number'&&Number.isSafeInteger(v.temporaryHpOnSustain)&&v.temporaryHpOnSustain>0&&v.temporaryHpOnSustain<=100)&&(v.composition===undefined||v.composition===true);
}
export function compiledRecurringHealing(state:CompiledEffectState|undefined,recipientId:string,clock?:DurationClockContext):AppliedRecurringHealing[]{
 if(!state||!Array.isArray(state.recurringHealing)||validateEffectGroups(state.groups))return [];
 const counts=new Map<string,number>();
 for(const row of state.recurringHealing)counts.set(row.id,(counts.get(row.id)??0)+1);
 return state.recurringHealing.filter(row=>{
  if(counts.get(row.id)!==1||row.recipientId!==recipientId||!validCompiledRecurringHealing(row.member)||
   !row.source?.id||!row.member.id.startsWith(row.source.id+'/rule:'))return false;
  const group=state.groups.find(g=>g.id===row.groupId&&g.sourceId===row.source.id&&!g.auraParent&&durationActivity(g.duration,clock)===true);
  return !!group&&row.id===JSON.stringify([group.id,recipientId,row.member.id])&&
   group.members.some(link=>link.kind==='recurring-healing'&&link.entityId===recipientId&&link.occurrenceId===row.id);
 });
}
