import type { Combatant } from '../../../types/pf2e';

export const SIZES = ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan'] as const;
export function shrinkSizes(eidolon: Pick<Combatant, 'size'>): { key: string; label: string }[] {
  return SIZES.slice(1, Math.max(1, SIZES.indexOf(eidolon.size ?? 'Medium'))).map((s) => ({ key: s, label: s }));
}
