import type {CampaignState} from '../../../types/pf2e';
import type {RestClock} from '../../restTracking';
import {campaignElapsedSeconds} from '../../campaigns/campaignElapsedTime';
import {advanceScopedEffects,isValidScopedEffect,scopedEffectId,scopedInventoryIssue,type SourceScopedEffect} from '../effects/sourceScopedEffects';
import type {DurationEvent,EffectDuration} from '../effects/durations';

/** The campaign persistence owner independently reviews exactly which
 * source/option identities have portable semantics. No inference from an
 * effect name or merely from the presence of an elapsed clock. */
export interface PortableScopePolicy {
 sourceId:string;
 option:string;
 durationKinds:readonly ('elapsed'|'daily-preparations')[];
}
type CampaignClock=Pick<CampaignState,'completedSessions'|'activeSessionId'>;
type ActiveClock={sessionId:string;clock:Pick<RestClock,'totalMinutes'>};
const id=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
function inventoryIssue(effects:readonly SourceScopedEffect[]):void{
 if(!Array.isArray(effects)||effects.some(e=>!isValidScopedEffect(e))||new Set(effects.map(e=>e.id)).size!==effects.length)throw Error('Invalid scoped effect inventory');
}
function policyMap(policies:readonly PortableScopePolicy[]){
 const result=new Map<string,PortableScopePolicy>();
 for(const p of policies){
  if(!id(p.sourceId)||!id(p.option)||!Array.isArray(p.durationKinds)||!p.durationKinds.length||
    p.durationKinds.some(k=>k!=='elapsed'&&k!=='daily-preparations')||new Set(p.durationKinds).size!==p.durationKinds.length)throw Error('Invalid portable effect policy');
  const key=JSON.stringify([p.sourceId,p.option]);
  if(result.has(key))throw Error('Duplicate portable effect policy');
  result.set(key,p);
 }
 return result;
}
/** Portable effects share the authoritative campaign clock. Caller supplies
 * a complete independent identity map from the current namespace to the
 * destination namespace, e.g. combatant ID -> character ID. Exact actor
 * identity is not guessed from a prefix. Unknown/unportable entries are
 * returned for explicit disposition by the boundary owner, never erased
 * or silently interpreted as a different lifetime. */
export function transferPortableScopedEffects(effects:readonly SourceScopedEffect[],policies:readonly PortableScopePolicy[],identity:ReadonlyMap<string,string>,nowSeconds:number){
 inventoryIssue(effects);
 if(!Number.isSafeInteger(nowSeconds)||nowSeconds<0)throw Error('Unknown portable effect clock');
 const byPolicy=policyMap(policies),destinations=[...identity.values()];
 if([...identity.keys(),...destinations].some(x=>!id(x))||new Set(destinations).size!==destinations.length)throw Error('Invalid portable identity map');
 const portable:SourceScopedEffect[]=[],expired:SourceScopedEffect[]=[],blocked:{effect:SourceScopedEffect;reason:string}[]=[];
 for(const e of effects){
  const p=byPolicy.get(JSON.stringify([e.sourceId,e.option]));
  if(!p||!(e.duration.kind==='elapsed'||e.duration.kind==='daily-preparations')||!p.durationKinds.includes(e.duration.kind)){
   blocked.push({effect:e,reason:'No reviewed portable lifetime'});continue;
  }
  if(e.duration.kind==='elapsed'&&e.duration.expiresAtSeconds<=nowSeconds){expired.push(e);continue;}
  const ownerId=identity.get(e.ownerId),targetId=identity.get(e.targetId);
  const durationActor=e.duration.kind==='daily-preparations'?identity.get(e.duration.actorId):undefined;
  if(!ownerId||!targetId||e.duration.kind==='daily-preparations'&&!durationActor){
   blocked.push({effect:e,reason:'Unbound portable actor identity'});continue;
  }
  const duration:EffectDuration=e.duration.kind==='elapsed'?{...e.duration}:{kind:'daily-preparations',actorId:durationActor!};
  const next={ownerId,targetId,sourceId:e.sourceId,option:e.option,duration};
  portable.push({...next,id:scopedEffectId(next)});
 }
 inventoryIssue(portable);
 return {portable,expired,blocked};
}
/** Use only committed session/campaign boundaries. A daily preparation is
 * a distinct explicit actor event, never inferred from midnight or time
 * spent. Existing duration advancement remains the sole expiry kernel. */
export function advancePortableScopedEffects(effects:readonly SourceScopedEffect[],campaign:CampaignClock,active:ActiveClock|undefined,previousSeconds:number,preparedActorIds:readonly string[]=[]){
 inventoryIssue(effects);
 const now=campaignElapsedSeconds(campaign,active);
 if(now===undefined||!Number.isSafeInteger(previousSeconds)||previousSeconds<0||now<previousSeconds)throw Error('Unknown or reversed campaign clock');
 if(new Set(preparedActorIds).size!==preparedActorIds.length||preparedActorIds.some(x=>!id(x)))throw Error('Invalid preparation event inventory');
 if(effects.some(e=>e.duration.kind!=='elapsed'&&e.duration.kind!=='daily-preparations'))throw Error('Nonportable duration in campaign inventory');
 const events:DurationEvent[]=[{kind:'time',nowSeconds:now},...preparedActorIds.map(actorId=>({kind:'daily-preparations' as const,actorId}))];
 let current=[...effects];const expired:SourceScopedEffect[]=[];
 for(const event of events){
  const next=advanceScopedEffects(current,event);
  if(next.invalid.length)throw Error('Invalid scoped effect boundary');
  current=next.active;expired.push(...next.expired);
 }
 return {active:current,expired,nowSeconds:now};
}

/** Stable party actor IDs are already the encounter namespace for physical
 * characters and companions. Scoped targets in a transient encounter
 * namespace cannot be equated with a different creature in the next fight.
 * An absent durable target is an identity, not a requirement to deploy it. */
const durableTarget=(value:string)=>/^(comb-pc-|comb-comp-).+/.test(value);
/** Retain independently elapsed scoped records, including both kinds of
 * temporary immunity, without selecting individual source definitions.
 * Explicit encounter/turn/preparation-bound lifetimes are not reinterpreted. */
export function portableElapsedScopedIssue(value:unknown,recipientId:string,settledAtSeconds:number):string|undefined{
 const issue=scopedInventoryIssue(value,recipientId);if(issue)return issue;
 if((value as SourceScopedEffect[]).some(e=>e.duration.kind!=='elapsed'||e.duration.expiresAtSeconds<=settledAtSeconds||!durableTarget(e.targetId)))return 'Invalid portable scoped lifetime or target';
}
export function collectElapsedScopedEffects(effects:readonly SourceScopedEffect[],recipientId:string,encounterId:string,nowSeconds:number):SourceScopedEffect[]{
 const issue=scopedInventoryIssue(effects,recipientId);if(issue)throw Error(issue);
 const afterEncounter=advanceScopedEffects(effects,{kind:'encounter-end',encounterId,nowSeconds}).active;
 const afterTime=advanceScopedEffects(afterEncounter,{kind:'time',nowSeconds}).active;
 const active=afterTime.filter(e=>e.duration.kind==='elapsed'&&durableTarget(e.targetId));
 const invalid=portableElapsedScopedIssue(active,recipientId,nowSeconds);if(invalid)throw Error(invalid);
 return structuredClone(active);
}
export function ageElapsedScopedEffects(effects:readonly SourceScopedEffect[],nowSeconds:number):SourceScopedEffect[]{
 return structuredClone(advanceScopedEffects(effects,{kind:'time',nowSeconds}).active);
}
