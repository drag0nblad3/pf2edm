import type {Combatant,DamagePacket} from '../../../types/pf2e';
import {canonicalDamageType} from '../../damagePackets';
import {durationActivity,type DurationClockContext,type EffectDuration} from '../effects/durations';
import {settleRecurringHealing,type RecurringHealingGrant} from './combatHealing';

/** Reviewed source occurrence, not a creature name or a guessed ability
 * description. Suppression is until the end of the recipient's next turn.
 * The owning transaction supplies its monotonic primary-slot turn index. */
export interface RegenerationGrant {
 recipientId:string;
 sourceId:string;
 amount:number;
 deactivationTypes:readonly string[];
 activation:'active'|'inactive'|'unknown';
 duration?:EffectDuration;
}
export interface RegenerationSuppression {
 recipientId:string;
 sourceId:string;
 throughTurnEnd:number;
}
const id=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const integer=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const key=(v:Pick<RegenerationGrant,'recipientId'|'sourceId'>)=>JSON.stringify([v.recipientId,v.sourceId]);
const types=new Set(['acid','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void','bleed']);
function validateGrants(grants:readonly RegenerationGrant[]){
 const keys=new Set<string>();
 for(const g of grants){
  if(!id(g.recipientId)||!id(g.sourceId)||!integer(g.amount)||g.amount===0||
   !['active','inactive','unknown'].includes(g.activation)||!Array.isArray(g.deactivationTypes)||!g.deactivationTypes.length||
   g.deactivationTypes.some(t=>!types.has(t))||new Set(g.deactivationTypes).size!==g.deactivationTypes.length||keys.has(key(g)))
   throw Error('Invalid reviewed regeneration grant');
  keys.add(key(g));
 }
 return keys;
}
export function validateRegenerationSuppressions(grants:readonly RegenerationGrant[],state:readonly RegenerationSuppression[]){
 const keys=validateGrants(grants),seen=new Set<string>();
 for(const s of state){
  const k=key(s);
  if(!keys.has(k)||seen.has(k)||!integer(s.throughTurnEnd))throw Error('Invalid regeneration suppression');
  seen.add(k);
 }
}
function active(g:RegenerationGrant,clock?:DurationClockContext){
 return g.activation==='active'&&(!g.duration||durationActivity(g.duration,clock)===true);
}
/** Input must be actual positive damage packets after immunity, resistance
 * and any packet-specific reduction. Raw damage and HP loss are not evidence.
 * In particular, caller must not supply ambiguous post-block packet attribution. */
export function suppressRegenerationFromDamage(grants:readonly RegenerationGrant[],state:readonly RegenerationSuppression[],
 recipientId:string,packets:readonly DamagePacket[],recipientTurnIndex:number,clock?:DurationClockContext):RegenerationSuppression[]{
 validateRegenerationSuppressions(grants,state);
 if(!id(recipientId)||!integer(recipientTurnIndex)||!Number.isSafeInteger(recipientTurnIndex+1)||
  packets.some(p=>!id(p.type)||!integer(p.amount)))throw Error('Invalid regeneration damage facts');
 const incoming=new Set(packets.filter(p=>p.amount>0).map(p=>canonicalDamageType(p.type)));
 const next=new Map(state.map(s=>[key(s),s]));
 for(const g of grants){
  if(g.recipientId!==recipientId||!active(g,clock)||!g.deactivationTypes.some(t=>incoming.has(t)))continue;
  const k=key(g),until=Math.max(next.get(k)?.throughTurnEnd??0,recipientTurnIndex+1);
  next.set(k,{recipientId,sourceId:g.sourceId,throughTurnEnd:until});
 }
 return [...next.values()].sort((a,b)=>key(a)<key(b)?-1:key(a)>key(b)?1:0);
}
/** Expire after the affected creature's next turn, not the attacker's turn.
 * A skipped primary turn is still a boundary supplied by the owner. */
export function finishRegenerationTurn(grants:readonly RegenerationGrant[],state:readonly RegenerationSuppression[],
 recipientId:string,turnIndex:number):RegenerationSuppression[]{
 validateRegenerationSuppressions(grants,state);
 if(!id(recipientId)||!integer(turnIndex))throw Error('Invalid regeneration turn');
 return state.filter(s=>s.recipientId!==recipientId||s.throughTurnEnd>turnIndex);
}
/** Fail closed for unknown activation/lifetime. Any independently active,
 * unsuppressed source prevents a regeneration-governed death transition.
 * Specific exceptional deaths remain the caller's reviewed policy. */
export function regenerationPreventsDeath(grants:readonly RegenerationGrant[],state:readonly RegenerationSuppression[],
 recipientId:string,clock?:DurationClockContext):boolean{
 validateRegenerationSuppressions(grants,state);
 const suppressed=new Set(state.map(key));
 return grants.some(g=>g.recipientId===recipientId&&active(g,clock)&&!suppressed.has(key(g)));
}
/** Reuse normal recurring healing and shared HP pooling. No regeneration
 * healing while suppressed, and no revival of actors already marked dead. */
export function settleRegenerationHealing(actors:Combatant[],startingIds:readonly string[],grants:readonly RegenerationGrant[],
 state:readonly RegenerationSuppression[],clock?:DurationClockContext):Combatant[]{
 validateRegenerationSuppressions(grants,state);
 const suppressed=new Set(state.map(key));
 const healing:RecurringHealingGrant[]=grants.map(g=>({recipientId:g.recipientId,sourceId:g.sourceId,familyId:'regeneration',amount:g.amount,
  activation:g.activation,duration:g.duration,suppression:suppressed.has(key(g))?'suppressed':'clear'}));
 return settleRecurringHealing(actors,startingIds,healing,clock);
}
/** Exact acquisition removal clears only its own suppression state. */
export function reconcileRegenerationSuppressions(grants:readonly RegenerationGrant[],state:readonly RegenerationSuppression[]):RegenerationSuppression[]{
 const keys=validateGrants(grants);
 const next=state.filter(s=>keys.has(key(s)));
 validateRegenerationSuppressions(grants,next);
 return next;
}

/** Saved only in the native combatant snapshot, never in a second clock or UI store.
 * Boundary stamps are replay guards against the caller's authoritative turn index. */
export interface RegenerationActorState {
 ownerId:string;
 encounterId:string;
 suppressions:RegenerationSuppression[];
 lastStart?:number;
 lastEnd?:number;
}
export function validateRegenerationActorState(actor:Pick<Combatant,'id'|'regenerationState'>,grants:readonly RegenerationGrant[],encounterId:string,turnIndex:number):void{
 const state=actor.regenerationState;
 if(!id(encounterId)||!integer(turnIndex)||!Number.isSafeInteger(turnIndex+1))throw Error('Invalid regeneration encounter clock');
 const own=grants.filter(g=>g.recipientId===actor.id);
 validateGrants(own);
 if(!state)return;
 if(state.ownerId!==actor.id||state.encounterId!==encounterId||!Array.isArray(state.suppressions)||
  state.lastStart!==undefined&&(!integer(state.lastStart)||state.lastStart>turnIndex)||
  state.lastEnd!==undefined&&(!integer(state.lastEnd)||state.lastEnd>turnIndex)||
  state.lastStart!==undefined&&state.lastEnd!==undefined&&Math.abs(state.lastStart-state.lastEnd)>1||
  state.lastStart!==undefined&&state.lastEnd!==undefined&&state.lastEnd>state.lastStart)
  throw Error('Invalid regeneration actor state');
 validateRegenerationSuppressions(own,state.suppressions);
 if(state.suppressions.some(s=>s.recipientId!==actor.id||s.throughTurnEnd>turnIndex+1||
  s.throughTurnEnd<turnIndex||state.lastEnd!==undefined&&s.throughTurnEnd<=state.lastEnd))
  throw Error('Regeneration suppression outside authoritative turn window');
}
export function regenerationActorState(actor:Combatant,grants:readonly RegenerationGrant[],encounterId:string,turnIndex:number):RegenerationActorState{
 validateRegenerationActorState(actor,grants,encounterId,turnIndex);
 return actor.regenerationState??{ownerId:actor.id,encounterId,suppressions:[]};
}
/** Authoritative per-recipient boundaries are applied once. Start healing uses
 * the existing native healing transition; end removes suppression only after
 * the recipient's turn. A grant first acquired mid-turn can receive end first. */
export function settleRegenerationActorBoundary(actors:Combatant[],grants:readonly RegenerationGrant[],
 recipientId:string,encounterId:string,turnIndex:number,boundary:'start'|'end',clock?:DurationClockContext):Combatant[]{
 if(new Set(actors.map(a=>a.id)).size!==actors.length)throw Error('Duplicate regeneration actor');
 const actor=actors.find(a=>a.id===recipientId);
 if(!actor)throw Error('Missing regeneration recipient');
 const own=grants.filter(g=>g.recipientId===recipientId);
 if(!own.length&&!actor.regenerationState)return actors;
 if(actor.masterCombatantId||actor.companionKind||actor.isSummoned)throw Error('Linked regeneration turn requires reviewed authority');
 const state=regenerationActorState(actor,own,encounterId,turnIndex);
 if(boundary==='start'){
  if(state.lastStart===turnIndex||state.lastEnd===turnIndex)return actors;
  if(state.lastStart!==undefined&&state.lastEnd!==state.lastStart)throw Error('Previous regeneration turn not ended');
  if(state.lastEnd!==undefined&&turnIndex!==state.lastEnd+1)throw Error('Skipped regeneration turn boundary');
  const next=settleRegenerationHealing(actors,[recipientId],own,state.suppressions,clock);
  return next.map(a=>a.id===recipientId?{...a,regenerationState:{...state,lastStart:turnIndex}}:a);
 }
 if(state.lastEnd===turnIndex)return actors;
 if(state.lastStart!==undefined&&state.lastStart!==turnIndex||state.lastStart===undefined&&state.lastEnd!==undefined)throw Error('Mismatched regeneration turn end');
 const suppressions=finishRegenerationTurn(own,state.suppressions,recipientId,turnIndex);
 return actors.map(a=>a.id===recipientId?{...a,regenerationState:{...state,lastEnd:turnIndex,suppressions}}:a);
}

/** Exact state reconstructed by the authoritative encounter owner. A saved
 * suppression list cannot authorize its own disappearance or renewal. */
export interface RegenerationCheckpointAuthority {
 encounterId:string;
 grants:readonly RegenerationGrant[];
 recipientTurnIndices:ReadonlyMap<string,number>;
 committed:ReadonlyMap<string,RegenerationActorState>;
 pending?:ReadonlyMap<string,RegenerationActorState>;
}
const stateKey=(s:RegenerationActorState)=>JSON.stringify([s.ownerId,s.encounterId,s.lastStart??null,s.lastEnd??null,
 s.suppressions.map(e=>[e.recipientId,e.sourceId,e.throughTurnEnd]).sort((a,b)=>JSON.stringify(a)<JSON.stringify(b)?-1:JSON.stringify(a)>JSON.stringify(b)?1:0)]);
export function regenerationCheckpointIssue(actors:readonly Combatant[],encounterId:string|undefined,authority?:RegenerationCheckpointAuthority,pending=false):string|undefined{
 try{
  if(!authority)return actors.some(a=>a.regenerationState!==undefined)?'Regeneration checkpoint requires authoritative lifecycle':undefined;
  if(!encounterId||encounterId!==authority.encounterId)return 'Regeneration checkpoint encounter mismatch';
  validateGrants(authority.grants);
  const expected=pending?authority.pending:authority.committed;
  if(!expected)return 'Pending regeneration checkpoint requires working lifecycle authority';
  const byId=new Map(actors.map(a=>[a.id,a]));
  if([...expected.keys()].some(k=>!byId.has(k)))return 'Missing regeneration checkpoint recipient';
  for(const actor of actors){
   const actual=actor.regenerationState,wanted=expected.get(actor.id);
   if(Boolean(actual)!==Boolean(wanted))return 'Regeneration checkpoint state differs from authority';
   if(!actual||!wanted)continue;
   const turn=authority.recipientTurnIndices.get(actor.id);
   if(turn===undefined)return 'Missing regeneration checkpoint turn';
   validateRegenerationActorState(actor,authority.grants,encounterId,turn);
   validateRegenerationActorState({...actor,regenerationState:wanted},authority.grants,encounterId,turn);
   if(stateKey(actual)!==stateKey(wanted))return 'Regeneration checkpoint state differs from authority';
  }
 }catch(e){return e instanceof Error?e.message:'Malformed regeneration checkpoint';}
}

/** Reconcile an explicitly complete trusted acquisition inventory. Removing
 * one source does not reset another source's suppression or the turn stamps.
 * When the final source is removed, the entire actor-local state ends. */
export function reconcileRegenerationActor(actor:Combatant,grants:readonly RegenerationGrant[],encounterId:string,turnIndex:number):Combatant{
 const own=grants.filter(g=>g.recipientId===actor.id);
 validateGrants(own);
 const state=actor.regenerationState;
 if(!state)return actor;
 if(state.ownerId!==actor.id||state.encounterId!==encounterId)throw Error('Foreign regeneration state');
 const candidate={...actor,regenerationState:{...state,suppressions:reconcileRegenerationSuppressions(own,state.suppressions)}};
 validateRegenerationActorState(candidate,own,encounterId,turnIndex);
 return own.length?candidate:{...candidate,regenerationState:undefined};
}
