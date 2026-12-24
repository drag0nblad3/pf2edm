import type { Combatant } from '../../../types/pf2e';
import { isDniFeat } from '../../compendium/contentDni';
import { exclusiveScopedEffect } from '../effects/sourceScopedEffects';
import { creatureDistanceFt, occupiedSquareKeys } from '../combat/gridGeometry';

/** Leaf-only aura readers for L1–L4 class feat save bonuses so statistics.ts
 * never imports action/debit modules (avoiding ESM circular initialization). */
const SPELL_PROTECTION_ARRAY_ID = 'feats:3CPKbiweBRzXAJA9';
const UNDYING_CONVICTION_ID = 'feats:xSYkYRKlSyLzPrH1';
const UNDYING_CONVICTION_CLASSES = ['cleric', 'oracle', 'wizard'] as const;

function ownsLeafFeat(actor: Partial<Combatant>, id: string, name: string, level: number, classes: readonly string[]): boolean {
  if (actor.side !== 'pc' || actor.masterCombatantId || isDniFeat(name, id)) return false;
  if (!classes.includes(actor.className?.trim().toLowerCase() ?? '')) return false;
  if (typeof actor.level !== 'number' || !Number.isSafeInteger(actor.level) || actor.level < level) return false;
  return !!actor.feats?.some(
    (f) =>
      f.category === 'Class' &&
      f.level >= level &&
      f.level <= actor.level! &&
      f.name.trim().toLowerCase() === name.toLowerCase() &&
      (!f.publishedFeatSourceId || f.publishedFeatSourceId === id),
  );
}

/** +1 status bonus to saves vs magic while inside an active Spell Protection Array. */
export function spellProtectionArraySaveBonus(
  target: Combatant,
  allCombatants: readonly Combatant[] | undefined,
  magical: boolean,
): number {
  if (!magical || !allCombatants) return 0;
  return allCombatants.some((c) => {
    const mark = exclusiveScopedEffect(c.sourceScopedEffects ?? [], c.id, SPELL_PROTECTION_ARRAY_ID);
    if (!mark) return false;
    // A 5-foot burst: the four squares around the recorded corner.
    const [x, y] = mark.option.split(',').map(Number);
    return occupiedSquareKeys(target).some((k) => {
      const [sx, sy] = k.split(',').map(Number);
      return (sx === x || sx === x - 1) && (sy === y || sy === y - 1);
    });
  })
    ? 1
    : 0;
}

/** +2 status bonus to Will/vitality saves for undead allies within 30 ft of an Undying Conviction owner. */
export function undyingConvictionSaveBonus(
  target: Combatant,
  allCombatants: readonly Combatant[] | undefined,
  save: 'fortitude' | 'reflex' | 'will',
  traits: readonly string[] | undefined,
): number {
  if (!allCombatants) return 0;
  const isUndead = (target.traits ?? []).some((t) => t.trim().toLowerCase() === 'undead');
  if (!isUndead) return 0;
  const isVitality = traits?.some((t) => t.trim().toLowerCase() === 'vitality' || t.trim().toLowerCase() === 'positive') ?? false;
  if (save !== 'will' && !isVitality) return 0;
  return allCombatants.some(
    (c) =>
      !c.defeated &&
      c.side === target.side &&
      ownsLeafFeat(c, UNDYING_CONVICTION_ID, 'Undying Conviction', 4, UNDYING_CONVICTION_CLASSES) &&
      creatureDistanceFt(c, target) <= 30,
  )
    ? 2
    : 0;
}
