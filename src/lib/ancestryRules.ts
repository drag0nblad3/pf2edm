/** Source-backed ancestry identity rules shared by the builder and Pathbuilder.
 * Base senses and languages: Foundry PF2e packs/pf2e/ancestries (Player Core/2).
 * Heritage vision: packs/pf2e/heritages; no inference from incidental words in feat names.
 */
import type { AttributeKey, VisionType } from '../types/pf2e';

const normalize = (s: string) => s.trim().toLowerCase().replace(/[’‘]/g, "'").replace(/[-_]+/g, ' ').replace(/\s+/g, ' ');
const aliases: Record<string, string> = { gnoll: 'kholo', grippli: 'tripkee', 'half elf': 'aiuvarin', 'half orc': 'dromaar', 'aiuvarin (half elf)': 'aiuvarin', 'dromaar (half orc)': 'dromaar' };
export const ancestryKey = (name: string) => aliases[normalize(name)] ?? normalize(name);

const bases: Record<string, { vision: VisionType; languages: string[] }> = {
  human: {vision:'normal',languages:['Common']},
  elf: {vision:'low-light',languages:['Common','Elven']},
  dwarf: {vision:'darkvision',languages:['Common','Dwarven']},
  gnome: {vision:'low-light',languages:['Common','Fey','Gnomish']},
  goblin: {vision:'darkvision',languages:['Common','Goblin']},
  halfling: {vision:'normal',languages:['Common','Halfling']},
  leshy: {vision:'low-light',languages:['Common','Fey']},
  orc: {vision:'darkvision',languages:['Common','Orcish']},
  catfolk: {vision:'low-light',languages:['Common','Amurrun']},
  kobold: {vision:'darkvision',languages:['Common','Sakvroth']},
  hobgoblin: {vision:'darkvision',languages:['Common','Goblin']},
  kholo: {vision:'low-light',languages:['Common','Kholo']},
  lizardfolk: {vision:'normal',languages:['Common','Iruxi']},
  ratfolk: {vision:'low-light',languages:['Common','Ysoki']},
  tengu: {vision:'low-light',languages:['Common','Tengu']},
  tripkee: {vision:'low-light',languages:['Common','Tripkee']},
  fetchling: {vision:'darkvision',languages:['Common','Shadowtongue']},
  skeleton: {vision:'normal',languages:['Common','Necril']},
  kitsune: {vision:'low-light',languages:['Common']},
  android: {vision:'low-light',languages:['Common','Androffan']},
  azarketi: {vision:'low-light',languages:['Common','Alghollthu']},
};
const versatile = new Set(['aiuvarin','dromaar','ardande','beastkin','changeling','dhampir','dragonblood','duskwalker','fadrim','hungerseed','naari','nephilim','oread','reflection','suli','sylph','talos','undine','aasimar','tiefling','ganzi','aphorite','ifrit']);
const heritageUpgrade = new Set(['changeling','dhampir','duskwalker','nephilim']);
const darkHeritages = new Set(['cavern elf','umbral gnome','fungus leshy']);
const lowHeritages = new Set(['twilight halfling','aiuvarin','dromaar']);

export function ancestryFeatTraits(ancestry: string, heritage: string): Set<string> {
  const a = ancestryKey(ancestry);
  const h = ancestryKey(heritage);
  const result = new Set([a]);
  if (a === 'kholo') result.add('gnoll');
  if (a === 'tripkee') result.add('grippli');
  if (versatile.has(h)) result.add(h);
  if (h === 'aiuvarin' || a === 'aiuvarin') { result.add('elf'); result.add('aiuvarin'); result.add('half elf'); }
  if (h === 'dromaar' || a === 'dromaar') { result.add('orc'); result.add('dromaar'); result.add('half orc'); }
  return result;
}
export function matchesAncestryFeat(traits: string[], ancestry: string, heritage: string): boolean {
  const access = ancestryFeatTraits(ancestry, heritage);
  return traits.some(t => access.has(normalize(t)));
}

export function resolveAncestryVision(ancestry: string, heritage: string, features: string[] = [], fallback: VisionType = 'normal'): VisionType {
  const a = ancestryKey(ancestry);
  const h = ancestryKey(heritage);
  const base = bases[a]?.vision ?? fallback;
  const names = new Set(features.map(normalize));
  if (base === 'darkvision' || darkHeritages.has(h) || names.has('darkvision') || names.has('greater darkvision') || names.has('orc sight')) return 'darkvision';
  if (heritageUpgrade.has(h)) return base === 'low-light' ? 'darkvision' : 'low-light';
  if (base === 'low-light' || lowHeritages.has(h) || names.has('low light vision') || names.has('elven eyes')) return 'low-light';
  return base;
}

export function baseAncestryLanguages(ancestry: string): string[] {
  return [...(bases[ancestryKey(ancestry)]?.languages ?? ['Common'])];
}

const attributes = new Set<AttributeKey>(['str','dex','con','int','wis','cha']);
/** Invalid duplicate or fixed selections must not produce extra boosts. A flaw may be offset. */
export function validAncestryBoosts(picks: AttributeKey[], fixed: AttributeKey[], count: number): AttributeKey[] {
  return [...new Set(picks)].filter(k => attributes.has(k) && !fixed.includes(k)).slice(0, count);
}
