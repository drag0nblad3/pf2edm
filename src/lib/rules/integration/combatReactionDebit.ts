import type {Combatant} from '../../../types/pf2e';
import type {ConditionAction} from '../effects/conditions';
import {combatActionRestrictions} from './combatConditionProjection';
import {spendAction} from '../resolution/resources';

import {scopedEffectId,refreshScopedEffect,scopedInventoryIssue,scopedEffectActivity,type ScopedEffectIdentity} from '../effects/sourceScopedEffects';
import type {EffectDuration} from '../effects/durations';

type Reactor=Pick<Combatant,'reactionAvailable'|'defeated'|'conditions'>&Partial<Pick<Combatant,'id'|'compiledEffects'>>;
const defaultReaction:ConditionAction={id:'reaction',traits:[],reaction:true};
/** The trigger owner still proves the actual trigger and source-specific
 * eligibility. This function owns common permission and resource checks. */
export function combatReactionEligible(actor:Reactor,action:ConditionAction=defaultReaction,alreadyPaid=false):boolean{
 return (alreadyPaid||actor.reactionAvailable)&&!combatActionRestrictions(actor,{...action,reaction:true}).length;
}
export function spendCombatReaction<T extends Reactor>(actor:T,action:ConditionAction=defaultReaction):T{
 if(!combatReactionEligible(actor,action))throw Error('Reaction unavailable');
 const paid=spendAction({regular:0,quickened:0,quickenedActions:[],reactionAvailable:actor.reactionAvailable},action.id,'reaction');
 if(!paid.ok)throw Error(paid.reason);
 return {...actor,reactionAvailable:paid.pool.reactionAvailable};
}

/** An extra reaction is an explicit source occurrence, not a second
 * unrestricted boolean. The activity/turn owner supplies the independently
 * authorized live policy and the exact current window. Saved marks alone
 * cannot authorize a reaction or mint an action/trigger. */
export interface RestrictedReactionPolicy {
 readonly grantorId:string;
 readonly recipientId:string;
 readonly sourceId:string;
 readonly occurrenceId:string;
 readonly actionIds:readonly string[];
 readonly encounterId:string;
 readonly scope:{kind:'window';windowId:string}|{kind:'recipient-start'};
}
export interface RestrictedReactionClock {encounterId:string;windowId?:string}
const text=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
function validPolicy(p:RestrictedReactionPolicy){
 return !!p&&[p.grantorId,p.recipientId,p.sourceId,p.occurrenceId,p.encounterId].every(text)&&
 Array.isArray(p.actionIds)&&p.actionIds.length>0&&p.actionIds.every(text)&&new Set(p.actionIds).size===p.actionIds.length&&
 (p.scope?.kind==='recipient-start'||p.scope?.kind==='window'&&text(p.scope.windowId));
}
function scope(p:RestrictedReactionPolicy):ScopedEffectIdentity{
 return {ownerId:p.recipientId,sourceId:p.sourceId,targetId:p.grantorId,option:JSON.stringify(['restricted-reaction',p.encounterId,p.occurrenceId,p.scope.kind,p.scope.kind==='window'?p.scope.windowId:null,[...p.actionIds].sort()])};
}
function duration(p:RestrictedReactionPolicy):EffectDuration{
 return p.scope.kind==='window'?{kind:'encounter',encounterId:p.encounterId}:{kind:'turns',actorId:p.recipientId,boundary:'start',remaining:1};
}
type RestrictedReactor=Reactor&Pick<Combatant,'id'|'sourceScopedEffects'>;
const inScope=(p:RestrictedReactionPolicy,c:RestrictedReactionClock)=>p.encounterId===c.encounterId&&(p.scope.kind!=='window'||p.scope.windowId===c.windowId);
/** Called once by the authorized grant-producing transaction or turn boundary.
 * Replaying a producer is the existing transaction owner's responsibility;
 * an active occurrence cannot be granted twice. */
export function grantRestrictedReaction<T extends RestrictedReactor>(actor:T,p:RestrictedReactionPolicy,c:RestrictedReactionClock):T{
 const inventory=actor.sourceScopedEffects??[];
 if(!validPolicy(p)||actor.defeated||actor.id!==p.recipientId||!inScope(p,c)||scopedInventoryIssue(inventory,actor.id)||inventory.some(e=>e.id===scopedEffectId(scope(p))))throw Error('Invalid or duplicate restricted reaction grant');
 return {...actor,sourceScopedEffects:refreshScopedEffect(inventory,scope(p),duration(p))};
}
/** Query the actual source-scoped resource and the canonical condition gate.
 * Callers must prove source ownership and trigger eligibility before passing
 * p; arbitrary UI requests cannot supply this policy. */
export function restrictedReactionEligible(actor:RestrictedReactor,action:ConditionAction,p:RestrictedReactionPolicy,c:RestrictedReactionClock):boolean{
 const inventory=actor.sourceScopedEffects??[];
 if(!validPolicy(p)||actor.id!==p.recipientId||!p.actionIds.includes(action.id)||!inScope(p,c)||
  scopedInventoryIssue(inventory,actor.id)||!combatReactionEligible(actor,action,true))return false;
 const key=scope(p),mark=inventory.find(e=>e.id===scopedEffectId(key));
 const d=mark?.duration;
 const matches=p.scope.kind==='window'?d?.kind==='encounter'&&d.encounterId===p.encounterId:d?.kind==='turns'&&d.actorId===p.recipientId&&d.boundary==='start'&&d.remaining===1;
 return matches&&scopedEffectActivity(inventory,key,c)===true;
}
/** Prefer an explicitly selected restricted pool without consuming an
 * ordinary reaction; absent that selection the existing debit is unchanged. */
export function spendRestrictedReaction<T extends RestrictedReactor>(actor:T,action:ConditionAction,p:RestrictedReactionPolicy,c:RestrictedReactionClock):T{
 if(!restrictedReactionEligible(actor,action,p,c))throw Error('Restricted reaction unavailable');
 return {...actor,sourceScopedEffects:(actor.sourceScopedEffects??[]).filter(e=>e.id!==scopedEffectId(scope(p)))};
}
/** Optional declined/unused window grants are removed by the owner at window
 * closure; recipient-start grants instead use ordinary source effect expiry. */
export function closeRestrictedReactionWindow<T extends RestrictedReactor>(actor:T,p:RestrictedReactionPolicy,c:RestrictedReactionClock):T{
 if(!validPolicy(p)||p.scope.kind!=='window'||actor.id!==p.recipientId||!inScope(p,c))throw Error('Invalid restricted reaction window closure');
 const id=scopedEffectId(scope(p));
 return {...actor,sourceScopedEffects:(actor.sourceScopedEffects??[]).filter(e=>e.id!==id)};
}
