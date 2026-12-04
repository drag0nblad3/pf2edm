import type { AttributeKey, SkillKey } from '../../../types/pf2e';
export interface IconicPlan {
  boosts: readonly AttributeKey[];
  skills: readonly SkillKey[];
  preferred: readonly string[];
}
