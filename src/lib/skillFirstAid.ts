import type { Combatant, ConditionInstance, DegreeOfSuccess } from '../types/pf2e';
function getConditionValue(c: Combatant, name: ConditionInstance['name']): number {
  const found = c.conditions.find(k => k.name === name);
  return found?.value ?? (found ? 1 : 0);
}

export function isBleeding(c: ConditionInstance): boolean {
  return c.name === 'Persistent Damage' && ['bleed', 'bleeding'].includes((c.damageType ?? 'bleed').toLowerCase());
}
export function removeBleeding(conditions: ConditionInstance[]): ConditionInstance[] {
  return conditions.filter(c => !isBleeding(c));
}
export function stabilizationDC(target: Combatant): number {
  const toughness = (target.feats ?? []).some(f => f.name.trim().toLowerCase() === 'toughness') ? 1 : 0;
  const stoutness = (target.feats ?? []).some(f => /mountain.s stoutness/i.test(f.name)) ? 1 : 0;
  const recoveryBase = toughness && stoutness ? 6 : toughness || stoutness ? 9 : 10;
  return 5 + recoveryBase + getConditionValue(target, 'Dying');
}
export function stabilizePatient(target: Combatant, degree: DegreeOfSuccess): Combatant {
  const dying = getConditionValue(target, 'Dying');
  if (target.defeated || target.currentHp > 0 || dying < 1) return target;
  const conditions = target.conditions.filter(c => c.name !== 'Dying');
  if (degree === 'success' || degree === 'criticalSuccess') {
    const wounded = getConditionValue(target, 'Wounded') + 1;
    const next = conditions.filter(c => c.name !== 'Wounded');
    next.push({ name: 'Wounded', value: wounded });
    if (!next.some(c => c.name === 'Unconscious')) next.push({ name: 'Unconscious' });
    return { ...target, conditions: next, actionsRemaining: 0 };
  }
  if (degree !== 'criticalFailure') return target;
  const deathAt = Math.max(1, 4 - getConditionValue(target, 'Doomed'));
  const nextDying = Math.min(deathAt, dying + 1);
  return { ...target, conditions: [...conditions, { name: 'Dying', value: nextDying }], defeated: nextDying >= deathAt };
}
