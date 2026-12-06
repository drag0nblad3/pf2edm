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
