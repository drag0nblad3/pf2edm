import type {ActionRequest} from '../core/contracts';
import type {Combatant,ConditionInstance} from '../../../types/pf2e';
/** Forbidden Thought locks one action: a creature attempting it on its next turn
 * must first surmount the lock (Dark Archive, a Silent Whisper psi cantrip). */
export const FORBIDDEN_THOUGHT='spells:lpoWfblSMLcJfxsZ',FORBIDDEN_THOUGHT_AMP=FORBIDDEN_THOUGHT+'#amp';
export const isForbiddenThought=(sourceId:string|undefined)=>sourceId===FORBIDDEN_THOUGHT||sourceId===FORBIDDEN_THOUGHT_AMP;
export const FORBIDDEN_ACTIONS=['strike','stride','cast-a-spell'] as const;
export type ForbiddenAction=typeof FORBIDDEN_ACTIONS[number];
export const FORBIDDEN_NAMES=['Forbidden Thought','Forbidden Thought (Amp)'] as const;
export const SURMOUNT='basic:surmount-forbidden-thought';
const lockOf=(c:ConditionInstance)=>FORBIDDEN_NAMES.some(n=>n===c.name)&&FORBIDDEN_ACTIONS.some(a=>a===c.note)&&!!c.sourceId&&!!c.applicationId&&Number.isSafeInteger(c.spellDC)&&Number.isSafeInteger(c.value)&&c.value!>0;
/** Every lock the creature carries on one of its actions. */
export const forbiddenThoughts=(actor:Pick<Combatant,'conditions'>):ConditionInstance[]=>actor.conditions.filter(lockOf);
/** What hurts the creature for the spell it is about to cast (Rend Magic), once for each spell. */
export const castWounds=(actor:Pick<Combatant,'conditions'|'actionsRemaining'>):ConditionInstance[]=>actor.conditions.filter(c=>c.castWound&&!!c.sourceId&&!!c.applicationId&&c.castWound.paidAt!==actor.actionsRemaining);
/** Requests that Cast a Spell; a creature's cantrips and other save spells run as its save abilities. */
const CASTS=/^(?:spell:|cast:|monster-save:(?:cantrip|innate|prepared):)/;
/** Which lockable action a request attempts; activities that merely contain one are not that action. */
export function attemptedAction(request:Pick<ActionRequest,'actionId'>):ForbiddenAction|undefined{
 const id=request.actionId;
 return id==='basic:strike'?'strike':id==='basic:stride'?'stride':CASTS.test(id)?'cast-a-spell':undefined;
}
/** The lock to surmount, or the harm to take, before the request goes ahead, on the creature's own turn. */
export function lockBefore(actor:Pick<Combatant,'id'|'conditions'|'actionsRemaining'>|undefined,attempted:ForbiddenAction|undefined,turnOwnerId:string|undefined,id:string):ActionRequest|undefined{
 const lock=actor&&attempted&&actor.id===turnOwnerId?forbiddenThoughts(actor).find(c=>c.note===attempted)??(attempted==='cast-a-spell'?castWounds(actor)[0]:undefined):undefined;
 return lock&&{id,actorId:actor!.id,actionId:SURMOUNT,targetIds:[],choices:{applicationId:lock.applicationId!}};
}
