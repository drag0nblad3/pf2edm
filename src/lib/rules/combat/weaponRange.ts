import type {WeaponAttack} from '../../../types/pf2e';
import {normalizeTraits} from '../traits/traitRegistry';

type FixedStrikeRange={limitFt:number}|{issue:string};
/** Monster attack Range is a finite maximum, unlike Range Increment or
 * Thrown. Older projections store both kinds in rangeIncrementFt; the explicit
 * canonical trait takes precedence only when the retained value agrees.
 * Conflicting/malformed facts fail closed; never infer held ammunition here.
 */
export function fixedStrikeRange(weapon:Pick<WeaponAttack,'traits'|'isRanged'|'rangeIncrementFt'>):FixedStrikeRange|undefined{
 const traits=normalizeTraits(weapon.traits,'weapon');
 const ranges=traits.inputs.filter(t=>t.id==='range');
 if(!ranges.length)return;
 const fixed=traits.active.find(t=>t.id==='range')?.parameter;
 if(!weapon.isRanged||ranges.some(t=>t.status!=='recognized')||fixed?.kind!=='feet'||
  traits.inputs.some(t=>t.id==='range-increment'||t.id==='thrown')||
  (weapon.rangeIncrementFt!==undefined&&weapon.rangeIncrementFt!==fixed.value)){
  return {issue:'Invalid or conflicting fixed Strike range'};
 }
 return {limitFt:fixed.value};
}

// Share the legal ceiling between validation and targeting. The caller
// supplies the effective increment (after any owned range-increment feats).
// The optional increment count also supports AI's tactical preference for
// short-range shots without turning that preference into a fixed-range rule.
export function rangedStrikeLimit(weapon:Pick<WeaponAttack,'traits'|'isRanged'|'rangeIncrementFt'>,effectiveIncrement:number|undefined,incrementCount=6):FixedStrikeRange{
 const fixed=fixedStrikeRange(weapon);
 if(fixed)return fixed;
 return {limitFt:(effectiveIncrement??60)*incrementCount};
}
