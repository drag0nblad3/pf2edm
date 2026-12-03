import type { Combatant, DegreeOfSuccess, ImportedFeat, ProficiencyRank, SkillKey } from '../types/pf2e';
import { ALL_SKILLS, computeMAP, evaluateDegreeOfSuccess } from './pf2eRules';

type SkillActor = { level: number; feats?: ImportedFeat[]; skillRanks?: Partial<Record<SkillKey, ProficiencyRank>> };

/** Read the choice from the feat name or Pathbuilder's separate extra field.
 * A bare Assurance feat never grants Assurance in every skill.
 */
export function assuranceSkills(actor: SkillActor): SkillKey[] {
  const result = new Set<SkillKey>();
  for (const feat of actor.feats ?? []) {
    const name = feat.name.trim().toLowerCase();
    const selected = /^assurance\s*\(([^)]+)\)$/.exec(name)?.[1] ??
      (name === 'assurance' ? feat.extra?.trim().toLowerCase() : undefined);
    const skill = ALL_SKILLS.find(s => s.key === selected);
    if (skill && (actor.skillRanks?.[skill.key] ?? 0) >= 2) result.add(skill.key);
  }
  return [...result];
}

export function assuranceTotal(actor: SkillActor, skill: SkillKey): number | undefined {
  if (!assuranceSkills(actor).includes(skill)) return undefined;
  return 10 + actor.level + actor.skillRanks![skill]!;
}

export interface SkillCheckResult {
  natural: number | null;
  modifier: number;
  total: number;
  degree: DegreeOfSuccess;
  assured: boolean;
}

/** Assurance is optional and removes every modifier except proficiency. A fixed
 * result never receives a natural-1/20 degree shift.
 */
export function resolveSkillCheck(actor: SkillActor, skill: SkillKey, modifier: number, dc: number, natural: number, useAssurance: boolean): SkillCheckResult {
  const fixed = useAssurance ? assuranceTotal(actor, skill) : undefined;
  if (fixed !== undefined) return { natural: null, modifier: fixed - 10, total: fixed, degree: evaluateDegreeOfSuccess(10, fixed, dc), assured: true };
  const total = natural + modifier;
  return { natural, modifier, total, degree: evaluateDegreeOfSuccess(natural, total, dc), assured: false };
}

export function skillCheckText(check: SkillCheckResult): string {
  return check.assured ? `Assurance ${check.total}` : `d20=${check.natural} ${check.modifier >= 0 ? '+' : ''}${check.modifier} = ${check.total}`;
}

/** Escape may use Acrobatics, Athletics or an actual unarmed attack modifier.
 * Compare effective modifiers (not raw stats) before choosing the best option.
 */
export function escapeOptions(actor: Combatant, athletics: number, acrobatics: number, unarmedModifier: (w: Combatant['weapons'][number]) => number) {
  const map = computeMAP(actor.attacksThisTurn);
  const options: Array<{ label: string; skill?: SkillKey; modifier: number }> = [
    { label: 'Athletics', skill: 'athletics', modifier: athletics + map },
    { label: 'Acrobatics', skill: 'acrobatics', modifier: acrobatics + map },
  ];
  for (const w of actor.weapons) {
    if (!w.isRanged && w.traits.some(t => t.trim().toLowerCase() === 'unarmed')) {
      options.push({ label: w.name, modifier: unarmedModifier(w) });
    }
  }
  return options.sort((a, b) => b.modifier - a.modifier);
}

/** Choose the tier yielding the largest guaranteed healing with Assurance. */
export function assuredMedicineTier(total: number, rank: number): { dc: number; bonus: number } {
  const tiers = [{ dc: 15, bonus: 0, rank: 2 }, { dc: 20, bonus: 10, rank: 4 }, { dc: 30, bonus: 30, rank: 6 }, { dc: 40, bonus: 50, rank: 8 }];
  const available = tiers.filter(t => rank >= t.rank && total >= t.dc);
  const tier = available[available.length - 1] ?? tiers[0];
  return { dc: tier.dc, bonus: tier.bonus };
}
