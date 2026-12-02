import { skillProficiency } from './skillProficiency';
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
  fromUntrainedBonus = 0,
  toUntrainedBonus = 0,
): { skills: CharacterSheet['skills']; promotedSkill: SkillKey | null; increase: number } {
  const cap = toLevel >= 15 ? 8 : toLevel >= 7 ? 6 : 4;
  const candidates = (Object.keys(skills) as SkillKey[]).filter(k => skills[k].profRank < cap);
  candidates.sort((a, b) =>
    Number(skills[b].profRank > 0) - Number(skills[a].profRank > 0) ||
    Number(skillAbilities[b] === keyAbility) - Number(skillAbilities[a] === keyAbility) ||
    skills[b].modifier - skills[a].modifier
  );
  const promotedSkill = grantIncrease ? candidates[0] ?? null : null;
  let increase = 0;
  const updated = Object.fromEntries(
    (Object.entries(skills) as [SkillKey, CharacterSheet['skills'][SkillKey]][]).map(([key, value]) => {
      const rank = key === promotedSkill ? (value.profRank + 2) as ProficiencyRank : value.profRank;
      const delta = skillProficiency(toLevel, rank, toUntrainedBonus) - skillProficiency(fromLevel, value.profRank, fromUntrainedBonus);
      if (key === promotedSkill) increase = value.profRank === 0 ? skillProficiency(toLevel,rank,toUntrainedBonus) - fromUntrainedBonus : 2;
      return [key, { ...value, profRank: rank, modifier: value.modifier + delta + attributeDeltas[skillAbilities[key]] }];
    })
  ) as CharacterSheet['skills'];
  return { skills: updated, promotedSkill, increase };
}
