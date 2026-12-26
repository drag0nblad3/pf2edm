import type {RuleSource} from '../core/contracts';
import {isRecord} from '../core/predicates';
import {validateEffectGroups} from './effectGroups';
import {durationActivity} from './durations';
import type {CompiledEffectGroup,CompiledEffectState,CompiledEffectClockContext} from './compiledEffects';

/** Fixed typed defenses and bounded physical material exceptions. */
export interface CompiledDefenseMember {
 id:string;kind:'damage-defense';defense:'resistance'|'weakness'|'immunity';damageType:string;value:number;exceptMaterials?:readonly string[];exceptTypes?:readonly string[];
}
export interface AppliedDefense {
 id:string;groupId:string;recipientId:string;source:RuleSource;member:CompiledDefenseMember;
}
/** Whether a group runs now. What an aura gives its members runs while its exact
 * parent does. Many attacks, checks and damage are settled far from the aura
 * records; without them the member's own group stands, because it is added and
 * removed as creatures enter, leave and the aura ends. */
export function groupIsLive(group:CompiledEffectGroup,recipientId:string,clock?:CompiledEffectClockContext):boolean{
 const link=group.auraParent,parents=clock?.auraGroups;
 if(!link)return durationActivity(group.duration,clock)===true;
 if(group.duration.kind!=='until-removed'||group.id!==JSON.stringify([link.groupId,recipientId,link.referenceId]))return false;
 if(!parents)return true;
 if(validateEffectGroups(parents))return false;
 const parent=parents.find(p=>p.id===link.groupId&&p.ownerId===group.ownerId&&p.sourceId===link.sourceId);
 return !!parent&&parent.members.some(m=>m.kind==='aura'&&m.entityId===group.ownerId)&&
  parent.members.some(m=>m.kind==='other'&&m.entityId===recipientId&&m.occurrenceId===group.id)&&durationActivity(parent.duration,clock)===true;
}
const types=new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void']);
export function validCompiledDefense(v:unknown):v is CompiledDefenseMember{
 const extras=(v&&isRecord(v)?Number(v.exceptMaterials!==undefined)+Number(v.exceptTypes!==undefined):0);
 return isRecord(v)&&Object.keys(v).length===5+extras&&Object.keys(v).every(k=>['id','kind','defense','damageType','value','exceptMaterials','exceptTypes'].includes(k))&&
  (v.exceptMaterials===undefined||v.defense==='resistance'&&v.damageType==='physical'&&Array.isArray(v.exceptMaterials)&&v.exceptMaterials.length===1&&['silver','adamantine'].includes(v.exceptMaterials[0]))&&
  (v.exceptTypes===undefined||v.defense==='resistance'&&v.damageType==='all-damage'&&Array.isArray(v.exceptTypes)&&v.exceptTypes.length>0&&v.exceptTypes.every(t=>typeof t==='string'&&types.has(t)))&&
  typeof v.id==='string'&&v.id.length>0&&v.kind==='damage-defense'&&
  typeof v.damageType==='string'&&typeof v.value==='number'&&Number.isSafeInteger(v.value)&&
  (v.defense==='immunity'?(types.has(v.damageType)||['precision','fall-damage'].includes(v.damageType))&&v.value===1:(v.defense==='resistance'||v.defense==='weakness')&&(types.has(v.damageType)||v.defense==='resistance'&&['physical','all-damage'].includes(v.damageType))&&v.value>0);
}
/** Project only exact, live, source-owned members; same-type alternatives
 * use the highest value, not additive modifier stacking. */
export function compiledDamageDefenses(state:CompiledEffectState|undefined,recipientId:string|undefined,clock?:CompiledEffectClockContext){
 const resistance=new Map<string,number>(),weakness=new Map<string,number>(),immunity=new Set<string>();
 const material=new Map<string,{type:string;value:number;exceptMaterials:readonly string[]}>();
 const output=()=>({resistances:[...resistance].map(([type,value])=>({type,value})),weaknesses:[...weakness].map(([type,value])=>({type,value})),immunities:[...immunity],...(material.size?{materialResistances:[...material.values()]}:{})});
 if(!recipientId||!state||validateEffectGroups(state.groups)||!Array.isArray(state.damageDefenses))return output();
 const counts=new Map<string,number>();
 for(const m of state.damageDefenses)counts.set(m.id,(counts.get(m.id)??0)+1);
 for(const row of state.damageDefenses){
  if(row.recipientId!==recipientId||counts.get(row.id)!==1||!validCompiledDefense(row.member)||!row.source?.id||!row.member.id.startsWith(row.source.id+'/rule:'))continue;
  const group=state.groups.find(g=>g.id===row.groupId&&g.sourceId===row.source.id&&groupIsLive(g,recipientId,clock));
  if(!group||row.id!==JSON.stringify([group.id,recipientId,row.member.id])||!group.members.some(l=>l.kind==='damage-defense'&&l.entityId===recipientId&&l.occurrenceId===row.id))continue;
  if(row.member.exceptMaterials){
   const key=JSON.stringify([row.member.damageType,row.member.exceptMaterials]);
   const previous=material.get(key);
   if(!previous||previous.value<row.member.value)material.set(key,{type:row.member.damageType,value:row.member.value,exceptMaterials:row.member.exceptMaterials});
   continue;
  }
  if(row.member.exceptTypes){
   const skip=new Set(row.member.exceptTypes);
   for(const t of types)if(!skip.has(t))resistance.set(t,Math.max(resistance.get(t)??0,row.member.value));
   continue;
  }
  if(row.member.defense==='immunity'){immunity.add(row.member.damageType);continue;}
  const map=row.member.defense==='resistance'?resistance:weakness;
  map.set(row.member.damageType,Math.max(map.get(row.member.damageType)??0,row.member.value));
 }
 return output();
}
