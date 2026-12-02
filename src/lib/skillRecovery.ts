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
export function medicineCheck(pc: CharacterSheet, mod: number, assurance: boolean, natural = rollD20(), skill: 'medicine' | 'nature' = 'medicine') {
  const rank = pc.skills[skill]?.profRank ?? 0;
  const fixed = assurance ? sheetAssurance(pc, skill) : undefined;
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

export type IncomeSkill = SkillKey | `lore:${number}`;
export function incomeSkillData(pc: CharacterSheet, skill: IncomeSkill) {
  if (skill.startsWith('lore:')) {
    const index = Number(skill.slice(5));
    const lore = Number.isInteger(index) && index >= 0 ? pc.lores?.[index] : undefined;
    return lore ? { label: lore.name, modifier: lore.modifier, profRank: lore.profRank } : undefined;
  }
  const entry = pc.skills[skill as SkillKey];
  return entry ? { label: ALL_SKILLS.find(s => s.key === skill)?.label ?? skill, ...entry } : undefined;
}
export function trainedIncomeSkills(pc: CharacterSheet): Array<{ key: IncomeSkill; label: string; modifier: number; profRank: number }> {
  const keys: IncomeSkill[] = [...ALL_SKILLS.map(s => s.key), ...(pc.lores ?? []).map((_, i): IncomeSkill => `lore:${i}`)];
  return keys.flatMap(key => {
    const data = incomeSkillData(pc, key);
    return data && data.profRank >= 2 ? [{ key, ...data }] : [];
  }).sort((a,b) => b.modifier - a.modifier);
}

/** Repair activity length in minutes; 3 actions are one round, one action is
 * represented as one third of a round on the exploration clock. */
export function repairMinutes(pc: CharacterSheet): number {
  const rank = pc.skills.crafting?.profRank ?? 0;
  if (rank < 2 || !hasRecoveryFeat(pc, 'Quick Repair')) return 10;
  return rank >= 8 ? 1 / 30 : rank >= 6 ? 1 / 10 : 1;
}
export function repairDurationLabel(pc: CharacterSheet): string {
  const minutes = repairMinutes(pc);
  return minutes < 1 ? minutes < 0.1 ? '1 action' : '3 actions' : `${minutes} min`;
}
export function riskySurgeryCheck(pc: CharacterSheet, mod: number, natural = rollD20()) {
  const check = medicineCheck(pc, mod + 2, false, natural);
  return { ...check, degree: check.degree === 'success' ? 'criticalSuccess' as const : check.degree };
}
