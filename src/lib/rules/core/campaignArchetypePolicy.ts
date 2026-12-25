/**
 * Reusable PF2e campaign archetype policy helpers.
 * Supports restricted Free Archetype campaigns (such as mandatory multiclass
 * caster dedications) and explicit bonus dedication grants that bypass the
 * normal two-feat dedication lock (e.g., academy branch promotion at level 3).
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

/**
 * True when a bonus dedication feat explicitly states it bypasses the standard
 * "must take 2 other feats from your previous archetype" lock.
 */
export function canBypassDedicationLockViaGrant(params: {
  readonly grantSource: 'branch-promotion' | 'class-feature' | 'campaign-boon';
  readonly bypassesDedicationLock: boolean;
}): boolean {
  return params.bypassesDedicationLock;
}
