import type { CharacterSheet, ConditionInstance, SkillKey } from '../types/pf2e';
import { ALL_SKILLS, chooseMedicineTier, evaluateDegreeOfSuccess, rollD20, rollFormula } from './pf2eRules';

export function sheetSkillModifier(pc: CharacterSheet, skill: SkillKey, conditions: ConditionInstance[] = []): number {
  const value = (name: ConditionInstance['name']) => Math.max(0, ...conditions.filter(c => c.name === name).map(c => c.value ?? 1));
  const ability = ALL_SKILLS.find(s => s.key === skill)?.ability;
  const penalty = Math.max(value('Frightened'), value('Sickened'),
    ability === 'str' ? value('Enfeebled') : 0,
    ability === 'dex' ? Math.max(value('Clumsy'), value('Encumbered') ? 1 : 0) : 0,
    ability === 'int' || ability === 'wis' || ability === 'cha' ? value('Stupefied') : 0,
    value('Fascinated') ? 2 : 0);
  return (pc.skills[skill]?.modifier ?? 0) - penalty;
}

export function hasRecoveryFeat(pc: CharacterSheet, name: string): boolean {
  return [...(pc.feats ?? []).map(f => f.name), ...(pc.specials ?? [])].some(f => f.trim().toLowerCase() === name.toLowerCase());
}
export function wardMedicCapacity(pc: CharacterSheet): number {
  const rank = pc.skills.medicine?.profRank ?? 0;
  if (rank < 2) return 0;
  if (rank < 4 || !hasRecoveryFeat(pc, 'Ward Medic')) return 1;
  return rank >= 8 ? 8 : rank >= 6 ? 4 : 2;
}
export function sheetAssurance(pc: CharacterSheet, skill: SkillKey): number | undefined {
  const rank = pc.skills[skill]?.profRank ?? 0;
  if (rank < 2) return undefined;
  const has = (pc.feats ?? []).some(f => f.name.trim().toLowerCase() === `assurance (${skill})` || (f.name.trim().toLowerCase() === 'assurance' && f.extra?.trim().toLowerCase() === skill));
  return has ? 10 + pc.level + rank : undefined;
}
export function medicineCheck(pc: CharacterSheet, mod: number, assurance: boolean, natural = rollD20()) {
  const rank = pc.skills.medicine?.profRank ?? 0;
  const fixed = assurance ? sheetAssurance(pc, 'medicine') : undefined;
  const tiers = [{ dc: 15, bonus: 0, rank: 2 }, { dc: 20, bonus: 10, rank: 4 }, { dc: 30, bonus: 30, rank: 6 }, { dc: 40, bonus: 50, rank: 8 }];
  const tier = fixed === undefined ? chooseMedicineTier(mod, rank) : tiers.filter(t => rank >= t.rank && fixed >= t.dc).pop() ?? tiers[0];
  const total = fixed ?? natural + mod;
  const degree = evaluateDegreeOfSuccess(fixed === undefined ? natural : 10, total, tier.dc);
  return { total, degree, tier, assured: fixed !== undefined };
}
export function treatmentHealing(check: ReturnType<typeof medicineCheck>, roll = rollFormula): number {
  return check.degree === 'criticalSuccess' ? roll('4d8').total + check.tier.bonus :
    check.degree === 'success' ? roll('2d8').total + check.tier.bonus :
    check.degree === 'criticalFailure' ? -roll('1d8').total : 0;
}
