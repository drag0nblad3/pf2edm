import type { Combatant, ConditionInstance, ConditionName, DegreeOfSuccess } from '../types/pf2e';
import { getLevelDC } from './pf2eRules';

export function treatableConditions(medic: Combatant, patient: Combatant): ConditionInstance[] {
  const names = (medic.feats ?? []).map(f=>f.name.trim().toLowerCase());
  if (!names.includes('medic dedication') || !names.includes('treat condition') || (medic.skillRanks?.medicine ?? 0)<4) return [];
  const allowed: ConditionName[]=['Clumsy','Enfeebled','Sickened'];
  if(names.includes('holistic care'))allowed.push('Frightened','Stupefied','Stunned');
  return patient.conditions.filter(c=>allowed.includes(c.name) && (c.value??0)>0 && !c.continuouslyApplied && (c.sourceLevel===undefined || c.sourceLevel<=20 || names.includes('legendary medic')));
}
export function treatConditionDC(condition: ConditionInstance, source?: Combatant): number | undefined {
  const level=condition.sourceLevel??source?.level;
  if(level!==undefined && level>20) return (condition.sourceDC??getLevelDC(20))+10;
  return condition.sourceDC??(level!==undefined?getLevelDC(level):undefined);
}
export function treatConditionResult(conditions: ConditionInstance[], chosen: ConditionInstance, degree: DegreeOfSuccess): ConditionInstance[] {
  if(chosen.continuouslyApplied || degree==='failure')return conditions;
  const delta=degree==='criticalSuccess'?-2:degree==='success'?-1:1;
  const index=conditions.findIndex(c=>c.name===chosen.name&&c.sourceId===chosen.sourceId&&c.sourceDC===chosen.sourceDC);
  if(index<0)return conditions;
  return conditions.flatMap((c,i)=>{
    if(i!==index)return [c];
    const value=(c.value??1)+delta;
    return value>0?[{...c,value}]:[];
  });
}
