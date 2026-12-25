import type { CampaignVariantRules } from '../../../types/pf2e/campaign';

/**
 * Reusable PF2e campaign archetype policy helpers.
 * Supports restricted Free Archetype campaigns, such as mandatory multiclass
 * caster dedications.
 */
export function normalizeDedicationSlug(nameOrSlug: string): string {
  return nameOrSlug
    .trim()
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Evaluate whether a feat is permitted in a campaign's Free Archetype slot.
 * - Non-dedication archetype feats are always permitted once their dedication is owned.
 * - If `allowedDedications` is absent or empty, any dedication is permitted.
 * - Otherwise, dedication feats must match one of the campaign's allowed slugs.
 */
export function isAllowedFreeArchetypeDedication(
  featName: string,
  allowedDedications?: readonly string[],
): boolean {
  if (!allowedDedications || allowedDedications.length === 0) return true;
  if (!/\bdedication$/i.test(featName.trim())) return true;
  const slug = normalizeDedicationSlug(featName);
  return allowedDedications.some((allowed) => normalizeDedicationSlug(allowed) === slug);
}

/** The campaign's Free Archetype entitlement: off, unrestricted, or limited to
 * a published list of dedications. Every builder, level-up and import check
 * takes this one value, so a restricted campaign cannot be bypassed by route. */
export type FreeArchetypeRule = boolean | {
  readonly allowedDedications: readonly string[];
  /** The campaign mandates these dedications, so it waives their attribute minimums. */
  readonly waivesAttributes?: boolean;
};

export function freeArchetypeRule(
  variantRules?: Pick<CampaignVariantRules, 'freeArchetype' | 'freeArchetypeAllowedDedications' | 'freeArchetypeWaivesAttributes'>,
): FreeArchetypeRule {
  if (!variantRules?.freeArchetype) return false;
  const allowedDedications = variantRules.freeArchetypeAllowedDedications;
  return allowedDedications?.length
    ? { allowedDedications, waivesAttributes: !!variantRules.freeArchetypeWaivesAttributes }
    : true;
}

/** True when this free archetype pick ignores its published attribute minimum. */
export function waivesDedicationAttributes(featName: string, rule: FreeArchetypeRule): boolean {
  return typeof rule !== 'boolean' && !!rule.waivesAttributes && /\bdedication$/i.test(featName.trim());
}

/** Why a feat may not fill a free archetype slot in this campaign, if it may not. */
export function freeArchetypeRestriction(featName: string, rule: FreeArchetypeRule): string | undefined {
  if (typeof rule === 'boolean' || isAllowedFreeArchetypeDedication(featName, rule.allowedDedications)) return undefined;
  const names = rule.allowedDedications.map((slug) =>
    slug.split('-').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' '));
  return `This campaign's free archetype must be ${names.join(' or ')}.`;
}
