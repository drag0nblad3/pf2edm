import type { CharacterSheet, Combatant, DailyResources } from '../../../types/pf2e';
import type { NumericModifier } from '../resolution/modifiers';
import { hasCondition } from '../combat/conditionState';

/**
 * Combat and recovery effects of archetype dedications that need live state:
 * the dedication Rage AC penalty, Medic healing, and the Marshal's aura.
 * Rules text: Foundry PF2e feats Barbarian Dedication (WVU0c8rgcpGSRqSi),
 * Medic Dedication (MJg24e9fJd7OASvF), Marshal Dedication (MYzRfNExDYp25rro).
 */

type FeatOwner = { feats?: ReadonlyArray<{ name: string }> };
const hasFeat = (c: FeatOwner, name: string) => (c.feats ?? []).some((f) => f.name.trim().toLowerCase() === name.toLowerCase());

/** Barbarian Dedication: "While raging, you take a –1 penalty to AC." Barbarians themselves don't. */
export function dedicationRageAcModifier(c: Pick<Combatant, 'conditions' | 'className' | 'feats'>): NumericModifier {
  const applies = hasCondition(c as Combatant, 'Raging') && c.className?.trim().toLowerCase() !== 'barbarian' && hasFeat(c, 'Barbarian Dedication');
  return { source: 'Rage (Barbarian Dedication)', type: 'untyped', value: applies ? -1 : 0 };
}

/** Medic Dedication: +5 HP at DC 20, +10 at DC 30, +15 at DC 40 on a successful Battle Medicine or Treat Wounds. */
export function medicHealingBonus(medic: FeatOwner, dc: number): number {
  if (!hasFeat(medic, 'Medic Dedication')) return 0;
  return dc >= 40 ? 15 : dc >= 30 ? 10 : dc >= 20 ? 5 : 0;
}

/**
 * Medic Dedication: once per day, Battle Medicine on a creature that's temporarily immune;
 * once per hour at master in Medicine. Encounters are shorter than an hour, so at master
 * the use returns each encounter; otherwise it is spent for the day (daily resources).
 */
export function medicImmunityOverrideAvailable(medic: Pick<Combatant, 'feats' | 'daily' | 'skillRanks' | 'medicOverrideUsedThisEncounter'>): boolean {
  if (!hasFeat(medic, 'Medic Dedication')) return false;
  if (medic.medicOverrideUsedThisEncounter) return false;
  const master = (medic.skillRanks?.medicine ?? 0) >= 6;
  return master || !medic.daily?.medicOverrideUsed;
}

export function spendMedicImmunityOverride<T extends Pick<Combatant, 'daily' | 'medicOverrideUsedThisEncounter'>>(medic: T): T {
  return { ...medic, medicOverrideUsedThisEncounter: true, daily: { ...(medic.daily ?? {}), medicOverrideUsed: true } as DailyResources };
}

/** Marshal's aura: 15-foot emanation, +1 status bonus to saves against fear for you and allies. */
export const MARSHAL_AURA_RADIUS_FT = 15;
export function isMarshal(c: Pick<Combatant, 'side' | 'defeated' | 'feats'>): boolean {
  return c.side === 'pc' && !c.defeated && hasFeat(c, 'Marshal Dedication');
}

/** Derive the aura from current positions, like the Bless aura: never stored as a lasting buff. */
export function withMarshalAura(c: Combatant, all: readonly Combatant[], inAura: (source: Combatant, radiusFt: number) => boolean): Combatant {
  if (c.side !== 'pc' || c.defeated || hasCondition(c, 'Marshal Aura')) return c;
  const source = all.find((a) => isMarshal(a) && (a.id === c.id || inAura(a, MARSHAL_AURA_RADIUS_FT)));
  return source ? { ...c, conditions: [...c.conditions, { name: 'Marshal Aura' as const, sourceId: source.id }] } : c;
}

/** Sheet-level check used by recovery code outside combat. */
export function sheetHasFeat(pc: Pick<CharacterSheet, 'feats'>, name: string): boolean {
  return hasFeat(pc, name);
}
