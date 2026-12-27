import type { Combatant } from '../../../types/pf2e';
import { isValidScopedEffect } from '../effects/sourceScopedEffects';
import type { NumericModifier } from '../resolution/modifiers';

export const TRANCE_OF_CELERITY_SOURCE = 'feats:KANcYBVhzcpSat9s';
export const ACCELERATING_TOUCH_SOURCE = 'feats:aiHbS8FGNYAQBF62';

/**
 * Leaf-only status Speed bonus reader for active L1-L4 scoped effects:
 * - Trance of Celerity (Oracle, feats:KANcYBVhzcpSat9s): +5/+10/+15/+20 ft based on Cursebound value (1/2/3/4).
 * - Accelerating Touch (Champion, feats:aiHbS8FGNYAQBF62): +10 ft status bonus after Lay on Hands.
 */
export function l4StatusSpeedModifiers(actor: Pick<Combatant, 'id' | 'defeated' | 'conditions' | 'sourceScopedEffects'>): NumericModifier[] {
  if (actor.defeated) return [];
  const effects = actor.sourceScopedEffects ?? [];
  const out: NumericModifier[] = [];
  if (effects.some((e) => e.ownerId === actor.id && e.targetId === actor.id && e.sourceId === TRANCE_OF_CELERITY_SOURCE && isValidScopedEffect(e))) {
    const cursebound = actor.conditions.find((c) => c.name === 'Cursebound')?.value ?? 1;
    const bonus = cursebound >= 4 ? 20 : cursebound >= 3 ? 15 : cursebound >= 2 ? 10 : 5;
    out.push({ source: TRANCE_OF_CELERITY_SOURCE, type: 'status', value: bonus });
  }
  if (effects.some((e) => e.ownerId === actor.id && e.targetId === actor.id && e.sourceId === ACCELERATING_TOUCH_SOURCE && isValidScopedEffect(e))) {
    out.push({ source: ACCELERATING_TOUCH_SOURCE, type: 'status', value: 10 });
  }
  return out;
}
