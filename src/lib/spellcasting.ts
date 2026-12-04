// Compatibility facade for spell preparation, heightening and cast options.
export { isPreparedCaster, isSpontaneousCaster, preparesFromFullList, slotRanks, freeSlots, rankedSpells, cantrips, ensurePreparedSlots, divineFontCount, applyClassSpellRules, advanceKnownDivineFont, cantripLimit, cantripExpansionBonus, findOrResolveSpell, heightenSpell } from './rules/spellcasting/preparation';
export { buildCastOptions, expendSlot, refreshSlots, slotSummary, hasSpentResources } from './rules/spellcasting/castOptions';
export type { CastKind, CastRankChoice, CastOption, CasterLike, SlotSummary } from './rules/spellcasting/castOptions';
