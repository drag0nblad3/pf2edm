import type {Combatant} from '../../../types/pf2e';
import {ownedStandingRules,type OwnedCheckOwner} from './ownedCheckRules';

/** Range in feet of a sense that the character's own feats publish. An entry
 * without a range has none to state and is not a ranged sense. */
export function ownedRuleSenseRange(owner:OwnedCheckOwner,sense:'bloodsense'|'echolocation'|'lifesense'|'scent'|'spiritsense'|'tremorsense'):number|undefined{
 const ranges=ownedStandingRules(owner,'Sense').flatMap(({rule,selectors,number})=>selectors.includes(sense)&&rule.acuity!=='precise'?number(rule.range)??[]:[]);
 return ranges.length?Math.max(...ranges):undefined;
}
export const ownedRuleDarkvision=(owner:OwnedCheckOwner):boolean=>ownedStandingRules(owner,'Sense').some(({selectors})=>selectors.includes('darkvision')||selectors.includes('greater-darkvision'));
export const ownedRuleLowLight=(owner:OwnedCheckOwner):boolean=>ownedStandingRules(owner,'Sense').some(({selectors})=>selectors.includes('low-light-vision'));

/** A blood-specific sense must not detect a bloodless creature just because it is nearby. */
export function bloodBearingTarget(target:Combatant):boolean{
 return !target.immunities?.some(i=>i.trim().toLowerCase()==='bleed')&&!target.traits?.some(t=>['construct','elemental','incorporeal','spirit'].includes(t.trim().toLowerCase()));
}
