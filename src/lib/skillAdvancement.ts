import type { AttributeKey, CharacterSheet, ProficiencyRank, SkillKey } from '../types/pf2e';
import { ALL_SKILLS } from './pf2eRules';

const skillAbilities = Object.fromEntries(ALL_SKILLS.map(s => [s.key, s.ability])) as Record<SkillKey, AttributeKey>;

/** Preserve automatic specialization preference, but spend an otherwise unusable
 * increase on becoming trained. Untrained proficiency is zero, not level + zero.
 */
export function advanceSkills(
  skills: CharacterSheet['skills'],
  keyAbility: AttributeKey,
  fromLevel: number,
  toLevel: number,
  attributeDeltas: Record<AttributeKey, number>,
  grantIncrease: boolean,
  preferred: readonly SkillKey[] = [],
): { skills: CharacterSheet['skills']; promotedSkill: SkillKey | null; increase: number } {
  const cap = toLevel >= 15 ? 8 : toLevel >= 7 ? 6 : 4;
  const candidates = (Object.keys(skills) as SkillKey[]).filter(k => skills[k].profRank < cap);
  const preference = (key: SkillKey) => { const index = preferred.indexOf(key); return index < 0 ? preferred.length : index; };
  candidates.sort((a, b) =>
    Number(skills[b].profRank > 0) - Number(skills[a].profRank > 0) ||
    preference(a) - preference(b) ||
    Number(skillAbilities[b] === keyAbility) - Number(skillAbilities[a] === keyAbility) ||
    skills[b].modifier - skills[a].modifier
  );
  const promotedSkill = grantIncrease ? candidates[0] ?? null : null;
  const proficiency = (rank: ProficiencyRank, level: number) => rank > 0 ? rank + level : 0;
  let increase = 0;
  const updated = Object.fromEntries(
    (Object.entries(skills) as [SkillKey, CharacterSheet['skills'][SkillKey]][]).map(([key, value]) => {
      const rank = key === promotedSkill ? (value.profRank + 2) as ProficiencyRank : value.profRank;
      const delta = proficiency(rank, toLevel) - proficiency(value.profRank, fromLevel);
      if (key === promotedSkill) increase = rank === 2 ? toLevel + 2 : 2;
      return [key, { ...value, profRank: rank, modifier: value.modifier + delta + attributeDeltas[skillAbilities[key]] }];
    })
  ) as CharacterSheet['skills'];
  return { skills: updated, promotedSkill, increase };
}
