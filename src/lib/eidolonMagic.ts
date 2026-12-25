import type { SpellcasterProfile } from '../types/pf2e';
import { heritageCantripOptions } from './ancestryHeritageRules';
import { isDniCompendiumSpell } from './compendium/contentDni';
import type { EidolonPresetDef } from './eidolonPresets';
import { resolveSpellEntry } from './pf2eCompendium';
import { listCompendiumSpells } from './pf2eRulesCompendium';
import { feyGiftSpell } from './rules/spellcasting/dragonArcana';

/** Cantrips an eidolon may learn from Magical Understudy: its own tradition, and the fey gift for a fey. */
export function eidolonCantripOptions(preset: EidolonPresetDef): string[] {
  const own = heritageCantripOptions(preset.tradition).filter((s) => !isDniCompendiumSpell(s));
  const gift = preset.subtype === 'Fey Eidolon' ? listCompendiumSpells((s) => s.r === 0 && (!s.ra || s.ra === 'common') && feyGiftSpell(s)) : [];
  return [...new Set([...own, ...gift].map((s) => s.n))].sort((a, b) => a.localeCompare(b));
}
/** The eidolon's innate cantrips. It casts with its summoner's spell attack modifier and DC, as its printed abilities do. */
export function eidolonSpellcaster(preset: EidolonPresetDef, chosen: readonly string[], summoner: SpellcasterProfile | undefined, level: number): SpellcasterProfile | undefined {
  const options = eidolonCantripOptions(preset), names = [...new Set(chosen)].filter((n) => options.includes(n)).slice(0, 2);
  if (!names.length || !summoner) return undefined;
  const { ability, proficiencyRank, attackBonus, spellDC } = summoner;
  const listed = new Set(heritageCantripOptions(preset.tradition).map((s) => s.n));
  const spells = names.map((n) => resolveSpellEntry(n, 0, listed.has(n) ? preset.tradition : 'arcane', level, false, true));
  return { name: 'Magical Understudy (Innate)', tradition: preset.tradition, castingSource: 'innate', castingType: 'innate', ability, proficiencyRank, attackBonus, spellDC, slotsMax: {}, slotsUsed: {}, spells };
}
