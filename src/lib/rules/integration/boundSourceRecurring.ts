import type {Combatant} from '../../../types/pf2e';
import type {BoundSourceBundle} from '../core/primitiveSourceBundle';
import {isNonemptyString} from '../core/predicates';
import {validateCompiledActionState} from './liveCompiledEffects';
import {bindReviewedRecurringPrimitive,type RecurringPrimitiveReview} from './reviewedRecurringPrimitive';
import type {ReviewedValueScope} from './reviewedPrimitiveValues';
import type {ReviewedRecurringHealing} from './reviewedLifecycleEffects';

/** Use the bound source template only for an independently authorized live
 * compiled application. Caller still owns original activation provenance,
 * current clock, suppression and complete boundary subscription inventory.
 * No new effect store, scheduler, or implicit application from source ID. */
export function bindSourceRecurringInstance(bundle:BoundSourceBundle,entryId:string,
 state:readonly Combatant[],instance:Pick<RecurringPrimitiveReview,'originId'|'recipientId'|'groupId'|'subscriptionId'|'amount'|'suppression'>,
 values:ReviewedValueScope):{ok:true;grant:ReviewedRecurringHealing}|{ok:false;reason:string}{
 const reject=(reason:string)=>({ok:false as const,reason});
 if(!bundle.ok||!isNonemptyString(entryId))return reject('Unbound source bundle');
 const t=bundle.recurringTemplates.find(r=>r.entryId===entryId)?.template;
 const ids=new Set(state.map(a=>a.id)),actor=state.find(a=>a.id===instance.recipientId);
 if(!t||ids.size!==state.length||!ids.has(instance.originId)||!actor?.compiledEffects||
  validateCompiledActionState(actor.compiledEffects,actor.id,ids))return reject('Missing reviewed native effect application');
 const g=actor.compiledEffects.groups.find(g=>g.id===instance.groupId);
 if(!g||g.sourceId!==t.sourceId||g.ownerId!==instance.originId||!g.members.some(m=>m.entityId===actor.id))
  return reject('Application source or ownership differs');
 return bindReviewedRecurringPrimitive(t,{...t,...instance},values);
}
