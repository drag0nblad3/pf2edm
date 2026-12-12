import type {ImportedFeat,RecordedFeatChoice,CharacterSheet,RecordedSpellChoice} from '../types/pf2e';

export const toRecordedFeat = (feat: ImportedFeat): RecordedFeatChoice => ({
  name: feat.name,
  category: feat.category,
  level: feat.level,
  ...(feat.slot ? { slot: feat.slot } : {}),
  ...(feat.extra ? { extra: feat.extra } : {}),
  ...(feat.isFreeArchetype ? { isFreeArchetype: true } : {}),
});

export function collectSheetSpells(sheet: CharacterSheet): RecordedSpellChoice[] {
  const out: RecordedSpellChoice[] = [];
  const seen = new Set<string>();
  for (const sc of sheet.spellcasters ?? []) {
    for (const sp of sc.spells) {
      const key = `${sp.rank}:${sp.name.toLowerCase()}:${sc.tradition}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ name: sp.name, rank: sp.rank, tradition: sc.tradition, ...(sp.isCantrip || sp.rank === 0 ? { isCantrip: true } : {}), source: sc.name });
    }
  }
  for (const fs of sheet.focusSpells ?? []) {
    const key = `focus:${fs.name.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name: fs.name, rank: fs.rank, tradition: 'focus', isFocus: true, source: 'Focus Spell' });
  }
  return out;
}
