import type { Combatant, ConditionInstance, SpellEntry } from '../../../types/pf2e';
import { evaluateDegreeOfSuccess, getLevelDC } from '../../pf2eRules';

/** Composition source identity is the caster, never the recipient or spell name.
 * Keep separate instances from two bards so expiration of one cannot erase the
 * other's bonus; the existing typed status stack prevents numeric stacking. */
export function isBardComposition(spell:Pick<SpellEntry,'name'|'traits'>):boolean {
  return spell.traits?.some(t=>t.trim().toLowerCase()==='composition')===true||
    ['courageous anthem','inspire courage'].includes(spell.name.trim().toLowerCase());
}
const managed=(c:ConditionInstance,sourceId:string)=>(c.name==='Courageous'||c.name==='Song of Strength')&&c.sourceId===sourceId;
export function clearBardComposition(units:Combatant[],sourceId:string):Combatant[]{
  return units.map(c=>c.conditions.some(k=>managed(k,sourceId))?{...c,conditions:c.conditions.filter(k=>!managed(k,sourceId))}:c);
}
export function applyBardCompositionCondition(conditions:ConditionInstance[],sourceId:string,effect:ConditionInstance):ConditionInstance[]{
  return [...conditions.filter(c=>c.name!==effect.name||c.sourceId!==sourceId),
    {...effect,sourceId,expiresOnId:sourceId,expiresAt:'start'}];
}

/** The board offers the free spellshape and immediate cantrip as one explicit
 * compound choice. On a failed Performance check the focus point is refunded. */
export function lingeringCompositionOutcome(natural:number,modifier:number,levels:readonly number[],casterLevel:number){
  const dc=getLevelDC(levels.length?Math.max(...levels):casterLevel);
  const degree=evaluateDegreeOfSuccess(natural,natural+modifier,dc);
  return {dc,degree,rounds:degree==='criticalSuccess'?4:degree==='success'?3:1,
    refund:degree==='failure'||degree==='criticalFailure'};
}
export function supportsLingeringComposition(spell:SpellEntry):boolean {
  return spell.isCantrip===true&&isBardComposition(spell)&&!spell.manualOnly&&
    (spell.conditionApplied?.name==='Courageous'||spell.conditionApplied?.name==='Song of Strength')&&spell.conditionApplied.durationRounds===1;
}
