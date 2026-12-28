import {BEGIN_CAST} from './beginCast';
import {SURMOUNT} from '../spellcasting/forbiddenThought';
import {L4_CLASS_FEAT_ACTION_SPECS} from './l4ClassFeatActionSpecs';
/** Free actions (no action cost) whose own handlers validate their trigger,
 * requirement and frequency. Payment admits these with no debit; add an id
 * here instead of another special case in basicCombatPayment. */
export const DECLARED_FREE_ACTIONS:ReadonlySet<string>=new Set([BEGIN_CAST,SURMOUNT,'feat:meddling-futures','feat:bespell-strikes','feat:apparitions-enhancement','feat:divine-weapon','feat:psi-strikes',
 ...L4_CLASS_FEAT_ACTION_SPECS.filter(s=>s.cost===0).map(s=>s.id)]);
export const isDeclaredFreeAction=(id:string)=>DECLARED_FREE_ACTIONS.has(id);
