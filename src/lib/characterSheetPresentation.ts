import type { CharacterSheet, SpellcasterProfile } from '../types/pf2e';

export const SHEET_ATTRIBUTES = [
  ['str', 'Strength'], ['dex', 'Dexterity'], ['con', 'Constitution'],
  ['int', 'Intelligence'], ['wis', 'Wisdom'], ['cha', 'Charisma'],
] as const;

/** Read-only presentation: no reconstruction from classes, defaults or the compendium. */
export function recordedPreparation(sc: SpellcasterProfile) {
  return {
    cantrips: sc.preparedCantrips,
    ranks: Object.entries(sc.slotsMax ?? {})
      .map(([rank, capacity]) => ({ rank: Number(rank), capacity }))
      .filter(row => Number.isInteger(row.rank) && row.rank > 0 && row.capacity > 0)
      .sort((a, b) => a.rank - b.rank)
      .map(row => ({ ...row, slots: sc.preparedSlots?.[row.rank] })),
  };
}

export function recordedSlotUsage(sc: SpellcasterProfile, rank: number) {
  return { capacity: sc.slotsMax?.[rank], used: sc.slotsUsed?.[rank] };
}

/** Strike entries can include unarmed attacks; never infer they are owned items. */
export function recordedInventory(pc: CharacterSheet) {
  return {
    equipment: pc.equipment ?? [],
    consumables: pc.consumables ?? [],
    shield: pc.shield,
    formulaBook: pc.formulaBook,
  };
}
