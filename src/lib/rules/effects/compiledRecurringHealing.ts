import type {RuleSource} from '../core/contracts';
import {isRecord} from '../core/predicates';
import {durationActivity,isValidEffectDuration,type EffectDuration,type DurationClockContext} from './durations';
import {validateEffectGroups} from './effectGroups';
import type {CompiledEffectState} from './compiledEffects';

/** Reviewed fixed fast healing at the recipient's start. The group owns
 * duration, and the combat healing arbiter owns the HP transition. */
export interface CompiledRecurringHealingMember {
 id:string;kind:'recurring-healing';family:'fast-healing'|'regeneration';amount:number;
 deactivationTypes?:readonly string[];
 eligibility:'any'|'living'|'void-healing'|'undead';
 /** Independent temporary HP pool granted on application and the first successful Sustain each turn. */
 temporaryHpOnSustain?:number;
 /** Explicitly declared action trait, used for source-owned composition replacement. */
 composition?:true;
}
export interface AppliedRecurringHealing {
 id:string;groupId:string;recipientId:string;source:RuleSource;member:CompiledRecurringHealingMember;
 suppressedUntil?:Extract<EffectDuration,{kind:'turns'}>;
}
export function validCompiledRecurringHealing(v:unknown):v is CompiledRecurringHealingMember{
 return isRecord(v)&&Object.keys(v).every(k=>['id','kind','family','amount','eligibility','temporaryHpOnSustain','composition','deactivationTypes'].includes(k))&&typeof v.id==='string'&&v.id.length>0&&
  v.kind==='recurring-healing'&&(v.family==='fast-healing'?v.deactivationTypes===undefined:v.family==='regeneration'&&Array.isArray(v.deactivationTypes)&&v.deactivationTypes.length>0&&new Set(v.deactivationTypes).size===v.deactivationTypes.length&&v.deactivationTypes.every(t=>['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void'].includes(t))&&v.temporaryHpOnSustain===undefined&&v.composition===undefined)&&typeof v.amount==='number'&&Number.isSafeInteger(v.amount)&&v.amount>0&&v.amount<=100&&
  ['any','living','void-healing','undead'].includes(String(v.eligibility))&&
  (v.temporaryHpOnSustain===undefined||typeof v.temporaryHpOnSustain==='number'&&Number.isSafeInteger(v.temporaryHpOnSustain)&&v.temporaryHpOnSustain>0&&v.temporaryHpOnSustain<=100)&&(v.composition===undefined||v.composition===true);
}
export function validCompiledRegenerationSuppression(row:AppliedRecurringHealing):boolean{
 const d=row.suppressedUntil;
 return d===undefined||row.member.family==='regeneration'&&isValidEffectDuration(d)&&d.kind==='turns'&&d.actorId===row.recipientId&&d.boundary==='end'&&(d.remaining===1||d.remaining===2);
}
export function compiledRecurringHealing(state:CompiledEffectState|undefined,recipientId:string,clock?:DurationClockContext):AppliedRecurringHealing[]{
 if(!state||!Array.isArray(state.recurringHealing)||validateEffectGroups(state.groups))return [];
 const counts=new Map<string,number>();
 for(const row of state.recurringHealing)counts.set(row.id,(counts.get(row.id)??0)+1);
 return state.recurringHealing.filter(row=>{
  if(counts.get(row.id)!==1||row.recipientId!==recipientId||!validCompiledRecurringHealing(row.member)||!validCompiledRegenerationSuppression(row)||
   !row.source?.id||!row.member.id.startsWith(row.source.id+'/rule:'))return false;
  const group=state.groups.find(g=>g.id===row.groupId&&g.sourceId===row.source.id&&!g.auraParent&&durationActivity(g.duration,clock)===true);
  return !!group&&row.id===JSON.stringify([group.id,recipientId,row.member.id])&&
   group.members.some(link=>link.kind==='recurring-healing'&&link.entityId===recipientId&&link.occurrenceId===row.id);
 });
}
