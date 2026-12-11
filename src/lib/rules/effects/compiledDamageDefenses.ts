import type {RuleSource} from '../core/contracts';
import {isRecord} from '../core/predicates';
import {validateEffectGroups} from './effectGroups';
import {durationActivity} from './durations';
import type {CompiledEffectState,CompiledEffectClockContext} from './compiledEffects';

/** Fixed, distinct damage-type grants. Damage exceptions and broad defenses
 * require their own source-context contracts; never infer them from names. */
export interface CompiledDefenseMember {
 id:string;kind:'damage-defense';defense:'resistance'|'weakness'|'immunity';damageType:string;value:number;
}
export interface AppliedDefense {
 id:string;groupId:string;recipientId:string;source:RuleSource;member:CompiledDefenseMember;
}
const types=new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void']);
export function validCompiledDefense(v:unknown):v is CompiledDefenseMember{
 return isRecord(v)&&Object.keys(v).length===5&&typeof v.id==='string'&&v.id.length>0&&v.kind==='damage-defense'&&
  typeof v.damageType==='string'&&typeof v.value==='number'&&Number.isSafeInteger(v.value)&&
  (v.defense==='immunity'?(types.has(v.damageType)||['precision','fall-damage'].includes(v.damageType))&&v.value===1:(v.defense==='resistance'||v.defense==='weakness')&&types.has(v.damageType)&&v.value>0);
}
/** Project only exact, live, source-owned members; same-type alternatives
 * use the highest value, not additive modifier stacking. */
export function compiledDamageDefenses(state:CompiledEffectState|undefined,recipientId:string|undefined,clock?:CompiledEffectClockContext){
 const resistance=new Map<string,number>(),weakness=new Map<string,number>(),immunity=new Set<string>();
 const output=()=>({resistances:[...resistance].map(([type,value])=>({type,value})),weaknesses:[...weakness].map(([type,value])=>({type,value})),immunities:[...immunity]});
 if(!recipientId||!state||validateEffectGroups(state.groups)||!Array.isArray(state.damageDefenses))return output();
 const counts=new Map<string,number>();
 for(const m of state.damageDefenses)counts.set(m.id,(counts.get(m.id)??0)+1);
 for(const row of state.damageDefenses){
  if(row.recipientId!==recipientId||counts.get(row.id)!==1||!validCompiledDefense(row.member)||!row.source?.id||!row.member.id.startsWith(row.source.id+'/rule:'))continue;
  const group=state.groups.find(g=>g.id===row.groupId&&g.sourceId===row.source.id&&!g.auraParent&&durationActivity(g.duration,clock)===true);
  if(!group||row.id!==JSON.stringify([group.id,recipientId,row.member.id])||!group.members.some(l=>l.kind==='damage-defense'&&l.entityId===recipientId&&l.occurrenceId===row.id))continue;
  if(row.member.defense==='immunity'){immunity.add(row.member.damageType);continue;}
  const map=row.member.defense==='resistance'?resistance:weakness;
  map.set(row.member.damageType,Math.max(map.get(row.member.damageType)??0,row.member.value));
 }
 return output();
}
