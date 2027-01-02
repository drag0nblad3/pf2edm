import {portableElapsedScopedIssue,collectElapsedScopedEffects,ageElapsedScopedEffects} from './portableScopedEffects';
import type {SourceScopedEffect} from '../effects/sourceScopedEffects';
import type {CharacterSheet,Combatant,CompanionProfile} from '../../../types/pf2e';
import {advanceCompiledEffects,removeCompiledEffect,emptyCompiledEffects,type CompiledEffectState} from '../effects/compiledEffects';
import {endsAtPreparations} from '../../compendium/compiledSpells';
import {liveCompiledModifiers,validateLiveCompiledEffects,withoutAuraChildren} from './liveCompiledEffects';

export interface PortableCompiledEffects { settledAtSeconds:number; state:CompiledEffectState; scoped?:SourceScopedEffect[] }
export type PartyCompiledEffects=Record<string,PortableCompiledEffects>;
const time=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const actorId=(id:string)=>'comb-pc-'+id;
export type PortablePartyMember={id:string;companions?:readonly {id:string;kind?:CompanionProfile['kind'];stabled?:boolean}[]};
export const companionEffectKey=(id:string)=>'companion:'+id;
export function portableRecipients(party:readonly PortablePartyMember[]){
 const recipients=party.flatMap(pc=>[{key:pc.id,actorId:actorId(pc.id),ownerId:pc.id,companionId:undefined as string|undefined,kind:undefined as CompanionProfile['kind']|undefined,stabled:false},
  ...(pc.companions??[]).map(c=>({key:companionEffectKey(c.id),actorId:'comb-comp-'+c.id,ownerId:pc.id,companionId:c.id,kind:c.kind,stabled:c.stabled===true&&c.kind==='animal_companion'}))]);
 if(new Set(recipients.map(r=>r.key)).size!==recipients.length||new Set(recipients.map(r=>r.actorId)).size!==recipients.length)throw Error('Duplicate portable recipient identity');
 return recipients;
}
const idsFor=(party:readonly PortablePartyMember[])=>new Set(portableRecipients(party).map(r=>r.actorId));
/** Isolated hazard boards only project primary actors. The full session
 * resume gate validates companion inventory against the actual roster. */
export function primaryCompiledInventory(inventory:PartyCompiledEffects){
 return Object.fromEntries(Object.entries(inventory).filter(([key])=>!key.startsWith('companion:')));
}

/** Recipient identity controls where a grant is stored; origin identity
 * is provenance, not a requirement that the source remain on the board.
 * An independently expiring group does not need a live turn owner. Aura
 * children and unimplemented recurring lifecycles retain their own boundary. */
function eligible(state:CompiledEffectState,g:CompiledEffectState['groups'][number],ids:ReadonlySet<string>){
 return !g.auraParent&&g.members.length>0&&g.members.every(m=>(m.kind==='modifier'||m.kind==='damage-defense')&&ids.has(m.entityId))&&
  !state.modifiers.some(m=>m.groupId===g.id&&m.member.selectors.some(s=>['attack-other-than-origin','reactions-prohibited','vitality-healing-half','save-fortune-grant','speed-modifiers-locked'].includes(s)));
}
export function portableCompiledIssue(value:unknown,party:readonly PortablePartyMember[]):string|undefined{
 try{
  if(!value||typeof value!=='object'||Array.isArray(value))return 'Invalid portable compiled inventory';
  const recipients=portableRecipients(party),ids=new Set(recipients.map(r=>r.actorId)),owners=new Map(recipients.map(r=>[r.key,r.actorId]));
  for(const [id,record] of Object.entries(value as PartyCompiledEffects)){
   if(!owners.has(id)||!record||!time(record.settledAtSeconds)||!record.state||!Array.isArray(record.state.groups)||(!record.state.groups.length&&!record.scoped?.length)||!Array.isArray(record.state.modifiers)||!Array.isArray(record.state.conditions)||record.state.conditions.length||record.state.recurringHealing?.length)return 'Invalid portable compiled owner or inventory';
   if(record.state.groups.some(g=>!eligible(record.state,g,ids)||g.duration.kind!=='elapsed'||!time(g.duration.expiresAtSeconds)||g.duration.expiresAtSeconds<=record.settledAtSeconds))return 'Nonportable compiled group';
   const issue=validateLiveCompiledEffects(record.state,owners.get(id)!,ids)??(record.scoped===undefined?undefined:portableElapsedScopedIssue(record.scoped,owners.get(id)!,record.settledAtSeconds));
   if(issue)return issue;
  }
 }catch{return 'Malformed portable compiled effects';}
}
/** Export only effects with independently bound deadlines, retaining the
 * complete group/member records. Campaign exit time includes the final round. */
export function collectPortableCompiledEffects(party:readonly PortablePartyMember[],actors:readonly Combatant[],encounterId:string,nowSeconds:number|undefined):PartyCompiledEffects{
 if(!time(nowSeconds))return {};
 const ids=idsFor(party),result:PartyCompiledEffects={};
 for(const recipient of portableRecipients(party)){
  const rows=actors.filter(c=>c.id===recipient.actorId);
  if(rows.length>1)throw Error('Duplicate effect recipient actor');
  const a=rows[0];
  if(!a)continue;
  if(a.side!=='pc'||a.isSummoned||(recipient.companionId?a.masterCombatantId!==actorId(recipient.ownerId)||recipient.kind!==undefined&&a.companionKind!==recipient.kind:a.sourceCharacterId!==recipient.ownerId||!!a.masterCombatantId))throw Error('Invalid portable effect recipient actor');
  const scoped=collectElapsedScopedEffects(a.sourceScopedEffects??[],a.id,encounterId,nowSeconds);
  let state=withoutAuraChildren(a.compiledEffects??emptyCompiledEffects());
  // First dispatch the shared transition. Only durations that independently
  // survive as elapsed clocks can enter this finite inventory. Do not
  // require the previous origin to exist in the departing actor roster.
  state=advanceCompiledEffects(state,{kind:'encounter-end',encounterId,nowSeconds}).state;
  state=advanceCompiledEffects(state,{kind:'time',nowSeconds}).state;
  for(const g of state.groups){
   if(g.duration.kind!=='elapsed'||!eligible(state,g,ids))state=removeCompiledEffect(state,g.id,g.ownerId).state;
  }
  if(validateLiveCompiledEffects(state,a.id,ids))throw Error('Invalid portable compiled effect at encounter exit');
  if(state.groups.length||scoped.length)result[recipient.key]={settledAtSeconds:nowSeconds,state:structuredClone(state),...(scoped.length?{scoped}:{})};
 }
 const issue=portableCompiledIssue(result,party);if(issue)throw Error(issue);
 return result;
}
/** Unknown or reversed campaign time is not permission to activate a grant. */
export function restorePortableCompiledEffects(inventory:PartyCompiledEffects,party:readonly PortablePartyMember[],recipient:string,nowSeconds:number|undefined):CompiledEffectState|undefined{
 const issue=portableCompiledIssue(inventory,party);if(issue)throw Error(issue);
 const record=inventory[recipient];if(!record||!time(nowSeconds)||nowSeconds<record.settledAtSeconds)return;
 const state=advanceCompiledEffects(record.state,{kind:'time',nowSeconds}).state;
 return state.groups.length?structuredClone(state):undefined;
}

/** The party makes its daily preparations: what lasts until then is over. */
export function endAtDailyPreparations(inventory:PartyCompiledEffects):PartyCompiledEffects{
 return Object.fromEntries(Object.entries(inventory).flatMap(([id,record])=>{
  const over=record.state.groups.filter(g=>endsAtPreparations(g.sourceId));
  if(!over.length)return [[id,record]];
  const state=over.reduce((s,g)=>removeCompiledEffect(s,g.id,g.ownerId).state,record.state);
  return state.groups.length||record.scoped?.length?[[id,{...record,state}]]:[];
 }));
}

/** Restore the exact recipient-owned scoped identity and original deadline. */
export function restorePortableScopedEffects(inventory:PartyCompiledEffects,party:readonly PortablePartyMember[],recipient:string,nowSeconds:number|undefined):SourceScopedEffect[]|undefined{
 const issue=portableCompiledIssue(inventory,party);if(issue)throw Error(issue);
 const record=inventory[recipient];if(!record?.scoped||!time(nowSeconds)||nowSeconds<record.settledAtSeconds)return;
 const active=ageElapsedScopedEffects(record.scoped,nowSeconds);
 return active.length?active:undefined;
}

/** Read-only exploration projection. Keep the absolute clock rather than
 * converting it into encounter turns. The same modifier resolver owns stacking. */
export interface ExplorationCompiledProjection {state:CompiledEffectState;nowSeconds:number}
export function projectPortableExplorationEffects(inventory:PartyCompiledEffects,party:readonly PortablePartyMember[],nowSeconds:number|undefined):Record<string,ExplorationCompiledProjection>{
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

/** Transfer a validated inventory across a roster boundary. The recipient
 * must be represented in the destination; the source need not be present.
 * Prune expired groups and preserve application IDs and absolute deadlines. */
export function transferPortableCompiledInventory(inventory:PartyCompiledEffects,sourceParty:readonly PortablePartyMember[],destinationParty:readonly PortablePartyMember[],nowSeconds:number|undefined):PartyCompiledEffects{
 const issue=portableCompiledIssue(inventory,sourceParty);if(issue)throw Error(issue);
 if(!time(nowSeconds))return {};
 const recipients=portableRecipients(destinationParty),ids=new Set(recipients.map(r=>r.actorId)),keys=new Set(recipients.map(r=>r.key)),result:PartyCompiledEffects={};
 for(const [id,record] of Object.entries(inventory)){
  if(!keys.has(id))continue;
  if(nowSeconds<record.settledAtSeconds)throw Error('Portable effect settlement is in the future');
  let state=advanceCompiledEffects(record.state,{kind:'time',nowSeconds}).state;
  for(const group of state.groups)if(!eligible(state,group,ids))state=removeCompiledEffect(state,group.id,group.ownerId).state;
  const scoped=ageElapsedScopedEffects(record.scoped??[],nowSeconds);
  if(state.groups.length||scoped.length)result[id]={settledAtSeconds:nowSeconds,state:structuredClone(state),...(scoped.length?{scoped}:{})};
 }
 const destinationIssue=portableCompiledIssue(result,destinationParty);if(destinationIssue)throw Error(destinationIssue);
 return result;
}

/** Combat completion replaces effects only for recipients who participated.
 * A stabled companion has no combat mutation and retains its independent
 * deadline until another committed boundary advances it. */
export function mergeEncounterPortableInventory(previous:PartyCompiledEffects,settled:PartyCompiledEffects,party:readonly PortablePartyMember[],nowSeconds:number|undefined):PartyCompiledEffects{
 const issue=portableCompiledIssue(settled,party);if(issue)throw Error(issue);
 const retained=transferPortableCompiledInventory(previous,party,party,nowSeconds);
 const absent=new Set(portableRecipients(party).filter(r=>r.stabled).map(r=>r.key));
 return {...Object.fromEntries(Object.entries(retained).filter(([key])=>absent.has(key))),...settled};
}
