import type {CharacterSheet,Combatant} from '../../../types/pf2e';
import {advanceCompiledEffects,removeCompiledEffect,type CompiledEffectState} from '../effects/compiledEffects';
import {liveCompiledModifiers,validateLiveCompiledEffects,withoutAuraChildren} from './liveCompiledEffects';

export interface PortableCompiledEffects { settledAtSeconds:number; state:CompiledEffectState }
export type PartyCompiledEffects=Record<string,PortableCompiledEffects>;
const time=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const actorId=(id:string)=>'comb-pc-'+id;
const idsFor=(party:readonly Pick<CharacterSheet,'id'>[])=>new Set(party.map(p=>actorId(p.id)));

/** Only already-supported ordinary modifier/defense groups can cross this
 * boundary. Recurring healing, aura children, enemy/companion ownership and
 * explicitly encounter-local clocks retain their existing lifecycle. */
function eligible(state:CompiledEffectState,g:CompiledEffectState['groups'][number],ids:ReadonlySet<string>){
 return !g.auraParent&&ids.has(g.ownerId)&&g.members.length>0&&g.members.every(m=>(m.kind==='modifier'||m.kind==='damage-defense')&&ids.has(m.entityId))&&
  !state.modifiers.some(m=>m.groupId===g.id&&m.member.selectors.some(s=>['attack-other-than-origin','reactions-prohibited','vitality-healing-half','save-fortune-grant'].includes(s)));
}
/** Rebind the same application from its saved absolute deadline. Do not
 * re-cast, refresh resources, or create a fresh application ID. */
function rebind(state:CompiledEffectState,nowSeconds:number):CompiledEffectState{
 return {...state,groups:state.groups.map(g=>{
  if(g.duration.kind!=='elapsed'||!time(g.duration.expiresAtSeconds)||g.duration.expiresAtSeconds<=nowSeconds)throw Error('Invalid portable elapsed group');
  const remaining=Math.ceil((g.duration.expiresAtSeconds-nowSeconds)/6);
  return {...g,duration:{kind:'turns' as const,actorId:g.ownerId,boundary:'start' as const,remaining,elapsedExpiresAtSeconds:g.duration.expiresAtSeconds}};
 })};
}
export function portableCompiledIssue(value:unknown,party:readonly Pick<CharacterSheet,'id'>[]):string|undefined{
 try{
  if(!value||typeof value!=='object'||Array.isArray(value))return 'Invalid portable compiled inventory';
  const ids=idsFor(party),owners=new Set(party.map(p=>p.id));
  if(ids.size!==party.length)return 'Duplicate party identity';
  for(const [id,record] of Object.entries(value as PartyCompiledEffects)){
   if(!owners.has(id)||!record||!time(record.settledAtSeconds)||!record.state||!Array.isArray(record.state.groups)||!record.state.groups.length||!Array.isArray(record.state.modifiers)||!Array.isArray(record.state.conditions)||record.state.conditions.length||record.state.recurringHealing?.length)return 'Invalid portable compiled owner or inventory';
   if(record.state.groups.some(g=>!eligible(record.state,g,ids)||g.duration.kind!=='elapsed'))return 'Nonportable compiled group';
   const issue=validateLiveCompiledEffects(rebind(record.state,record.settledAtSeconds),actorId(id),ids);
   if(issue)return issue;
  }
 }catch{return 'Malformed portable compiled effects';}
}
/** Export only effects with independently bound deadlines, retaining the
 * complete group/member records. Campaign exit time includes the final round. */
export function collectPortableCompiledEffects(party:readonly Pick<CharacterSheet,'id'>[],actors:readonly Combatant[],encounterId:string,nowSeconds:number|undefined):PartyCompiledEffects{
 if(!time(nowSeconds))return {};
 const ids=idsFor(party),result:PartyCompiledEffects={};
 for(const pc of party){
  const a=actors.find(c=>c.id===actorId(pc.id)&&c.sourceCharacterId===pc.id&&c.side==='pc'&&!c.masterCombatantId);
  if(!a?.compiledEffects||a.defeated)continue;
  let state=withoutAuraChildren(a.compiledEffects);
  if(validateLiveCompiledEffects(state,a.id,new Set(actors.map(c=>c.id))))throw Error('Invalid compiled effect at encounter exit');
  for(const g of state.groups){
   if(!eligible(state,g,ids)||!(g.duration.kind==='elapsed'||g.duration.kind==='turns'&&g.duration.actorId===g.ownerId&&g.duration.boundary==='start'&&g.duration.elapsedExpiresAtSeconds!==undefined))
    state=removeCompiledEffect(state,g.id,g.ownerId).state;
  }
  state=advanceCompiledEffects(state,{kind:'encounter-end',encounterId,nowSeconds}).state;
  state=advanceCompiledEffects(state,{kind:'time',nowSeconds}).state;
  if(state.groups.length)result[pc.id]={settledAtSeconds:nowSeconds,state:structuredClone(state)};
 }
 const issue=portableCompiledIssue(result,party);if(issue)throw Error(issue);
 return result;
}
/** Unknown or reversed campaign time is not permission to activate a grant. */
export function restorePortableCompiledEffects(inventory:PartyCompiledEffects,party:readonly Pick<CharacterSheet,'id'>[],recipient:string,nowSeconds:number|undefined):CompiledEffectState|undefined{
 const issue=portableCompiledIssue(inventory,party);if(issue)throw Error(issue);
 const record=inventory[recipient];if(!record||!time(nowSeconds)||nowSeconds<record.settledAtSeconds)return;
 const state=advanceCompiledEffects(record.state,{kind:'time',nowSeconds}).state;
 return state.groups.length?rebind(structuredClone(state),nowSeconds):undefined;
}

/** Read-only exploration projection. Keep the absolute clock rather than
 * converting it into encounter turns. The same modifier resolver owns stacking. */
export interface ExplorationCompiledProjection {state:CompiledEffectState;nowSeconds:number}
export function projectPortableExplorationEffects(inventory:PartyCompiledEffects,party:readonly Pick<CharacterSheet,'id'>[],nowSeconds:number|undefined):Record<string,ExplorationCompiledProjection>{
 const issue=portableCompiledIssue(inventory,party);if(issue)throw Error(issue);
 const result:Record<string,ExplorationCompiledProjection>={};if(!time(nowSeconds))return result;
 for(const [id,record] of Object.entries(inventory)){
  if(nowSeconds<record.settledAtSeconds)continue;
  const state=advanceCompiledEffects(record.state,{kind:'time',nowSeconds}).state;
  if(state.groups.length)result[id]={state,nowSeconds};
 }
 return result;
}

/** No effect traits are inferred for a plain skill or Perception check. */
export function explorationCompiledModifiers(pc:Pick<CharacterSheet,'id'|'explorationCompiledEffects'>,selector:string){
 const projection=pc.explorationCompiledEffects;
 return projection?liveCompiledModifiers({id:actorId(pc.id),compiledEffects:projection.state},selector,undefined,{nowSeconds:projection.nowSeconds}):[];
}

/** Transfer a validated inventory across a roster boundary. The same source
 * and recipient must be deployed; never invent a missing turn owner. Prune
 * expired groups and retain original application IDs and absolute deadlines. */
export function transferPortableCompiledInventory(inventory:PartyCompiledEffects,sourceParty:readonly Pick<CharacterSheet,'id'>[],destinationParty:readonly Pick<CharacterSheet,'id'>[],nowSeconds:number|undefined):PartyCompiledEffects{
 const issue=portableCompiledIssue(inventory,sourceParty);if(issue)throw Error(issue);
 if(!time(nowSeconds))return {};
 const ids=idsFor(destinationParty),result:PartyCompiledEffects={};
 if(ids.size!==destinationParty.length)throw Error('Duplicate destination identity');
 for(const [id,record] of Object.entries(inventory)){
  if(!ids.has(actorId(id)))continue;
  if(nowSeconds<record.settledAtSeconds)throw Error('Portable effect settlement is in the future');
  let state=advanceCompiledEffects(record.state,{kind:'time',nowSeconds}).state;
  for(const group of state.groups)if(!eligible(state,group,ids))state=removeCompiledEffect(state,group.id,group.ownerId).state;
  if(state.groups.length)result[id]={settledAtSeconds:nowSeconds,state:structuredClone(state)};
 }
 const destinationIssue=portableCompiledIssue(result,destinationParty);if(destinationIssue)throw Error(destinationIssue);
 return result;
}
