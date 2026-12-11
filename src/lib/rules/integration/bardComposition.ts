import type { Combatant, ConditionInstance, SpellEntry, SkillKey, DegreeOfSuccess } from '../../../types/pf2e';
import { evaluateDegreeOfSuccess, getLevelDC } from '../../pf2eRules';
import { ownsBardFeat } from './bardFeatures';
import {removeCompiledEffect} from '../effects/compiledEffects';
import {reconcileCompiledSustainTemporaryHp} from './compiledSustainTemporaryHp';
import {expireCombatTemporaryHp,reconcileCombatTemporaryHp} from './combatTemporaryHp';

/** Composition source identity is the caster, never the recipient or spell name.
 * Keep separate instances from two bards so expiration of one cannot erase the
 * other's bonus; the existing typed status stack prevents numeric stacking. */
export function isBardComposition(spell:Pick<SpellEntry,'name'|'traits'>):boolean {
  return spell.traits?.some(t=>t.trim().toLowerCase()==='composition')===true||
    ['courageous anthem','inspire courage'].includes(spell.name.trim().toLowerCase());
}
const anthem=(c:ConditionInstance)=>c.name==='Courageous'||c.name==='Song of Strength';
const managed=(c:ConditionInstance,sourceId:string)=>(anthem(c)||c.name==='Uplifting Overture'||c.name==='Hymn of Healing')&&c.sourceId===sourceId;
export function clearBardComposition(units:Combatant[],sourceId:string):Combatant[]{
  return units.map(c=>{
    const ownsTemp=c.hymnTempHpSourceId===sourceId;
    let next=c.conditions.some(k=>managed(k,sourceId))||ownsTemp?reconcileCombatTemporaryHp({...(ownsTemp?expireCombatTemporaryHp(c,'hymn:'+sourceId):c),conditions:c.conditions.filter(k=>!managed(k,sourceId))}):c;
    let compiled=next.compiledEffects;
    if(compiled){
      for(const group of compiled.groups.filter(g=>g.ownerId===sourceId&&compiled!.recurringHealing?.some(r=>r.groupId===g.id&&r.member.composition===true)))
        compiled=removeCompiledEffect(compiled,group.id,sourceId).state;
      if(compiled!==next.compiledEffects)next=reconcileCompiledSustainTemporaryHp({...next,compiledEffects:compiled.groups.length?compiled:undefined});
    }
    return next;
  });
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

/** Called only by actual Strike damage settlement, after immunity, resistance
 * and hardness. Temporary HP absorption still counts as damage. */
export function extendMartialPerformance(units:Combatant[],sourceId:string,targetId:string,damage:number):Combatant[]{
 const source=units.find(c=>c.id===sourceId),target=units.find(c=>c.id===targetId);
 if(!source||!target||source.side!=='pc'||target.side!=='enemy'||!(damage>0)||!ownsBardFeat(source,'Martial Performance'))return units;
 const eligible=(c:ConditionInstance)=>anthem(c)&&managed(c,sourceId)&&c.expiresOnId===sourceId&&c.expiresAt==='start'&&
  Number.isSafeInteger(c.durationRounds)&&(c.durationRounds??0)>0;
 const effects=units.flatMap(c=>c.conditions.filter(eligible));
 if(!effects.length||effects.some(c=>c.compositionExtended))return units;
 return units.map(c=>c.conditions.some(eligible)?{...c,conditions:c.conditions.map(k=>eligible(k)?{...k,durationRounds:k.durationRounds!+1,compositionExtended:true as const}:k)}:c);
}

/** Only checks with live combat Aid adapters are offered by the current board. */
export const OVERTURE_COMBAT_SKILLS:readonly SkillKey[]=['athletics','deception','intimidation','performance'];
export function overtureForSkill(caster:Combatant,recipientId:string,skill?:SkillKey):ConditionInstance|undefined{
 if(!skill||!OVERTURE_COMBAT_SKILLS.includes(skill))return;
 return caster.conditions.find(c=>c.name==='Uplifting Overture'&&c.sourceId===caster.id&&c.expiresOnId===caster.id&&
   c.aidSkill===skill&&c.affectedIds?.length===1&&c.affectedIds[0]===recipientId&&(c.durationRounds??0)>0);
}
export function overtureAidDegree(degree:DegreeOfSuccess,performanceRank:number):DegreeOfSuccess{
 return performanceRank>=8?'criticalSuccess':degree==='failure'?'success':degree;
}
