import type { SkillKey, SpellEntry } from '../../../types/pf2e';

type Tradition = 'arcane' | 'divine' | 'occult' | 'primal';
export interface SorcererBloodline {
  label: string;
  tradition: Tradition;
  skills: readonly SkillKey[];
  gifts: readonly [string, string, string];
  focus: string;
}

// Player Core 2, bloodline entries: ranks 0–2, initial focus spell.
// This catalog grants acquisitions only; it does not imply that the focus
// spell or blood magic rider is mechanically automated.
const fixed = (label: string, tradition: Tradition, skills: readonly SkillKey[],
  gifts: SorcererBloodline['gifts'], focus: string): SorcererBloodline =>
  ({ label, tradition, skills, gifts, focus });

const dragons: readonly [Tradition, SkillKey, string][] = [
  ['arcane', 'arcana', 'Blazing Bolt'],
  ['divine', 'religion', 'Augury'],
  ['occult', 'occultism', 'Blood Vendetta'],
  ['primal', 'nature', 'Shatter'],
];
const elements = [
  ['Air', 'Gale Blast', 'Tailwind'],
  ['Earth', 'Scatter Scree', 'Pummeling Rubble'],
  ['Fire', 'Ignition', 'Breathe Fire'],
  ['Metal', 'Electric Arc', 'Thunderstrike'],
  ['Water', 'Frostbite', 'Hydraulic Push'],
  ['Wood', 'Tangle Vine', 'Cleanse Cuisine'],
] as const;

export const SORCERER_BLOODLINES: readonly SorcererBloodline[] = [
  ...dragons.map(([tradition, skill, gift]) => fixed(
    `Draconic (${tradition[0].toUpperCase()}${tradition.slice(1)})`,
    tradition, ['intimidation', skill], ['Shield', 'Fear', gift], 'Flurry of Claws')),
  fixed('Angelic (Divine)', 'divine', ['diplomacy', 'religion'],
    ['Light', 'Heal', 'Spiritual Armament'], 'Angelic Halo'),
  fixed('Aberrant (Occult)', 'occult', ['intimidation', 'occultism'],
    ['Daze', 'Phantom Pain', 'Stupefy'], 'Tentacular Limbs'),
  fixed('Imperial (Arcane)', 'arcane', ['arcana', 'society'],
    ['Detect Magic', 'Force Barrage', 'Dispel Magic'], 'Ancestral Memories'),
  fixed('Fey (Primal)', 'primal', ['deception', 'nature'],
    ['Figment', 'Charm', 'Laughing Fit'], 'Faerie Dust'),
  fixed('Demonic (Divine)', 'divine', ['intimidation', 'religion'],
    ['Caustic Blast', 'Fear', 'Enlarge'], "Glutton's Jaws"),
  fixed('Diabolic (Divine)', 'divine', ['deception', 'religion'],
    ['Ignition', 'Charm', 'Floating Flame'], 'Diabolic Edict'),
  fixed('Hag (Occult)', 'occult', ['deception', 'occultism'],
    ['Daze', 'Illusory Disguise', 'Stupefy'], 'Jealous Hex'),
  fixed('Undead (Divine)', 'divine', ['intimidation', 'religion'],
    ['Void Warp', 'Harm', 'See the Unseen'], "Undeath's Blessing"),
  ...elements.map(([element, cantrip, first]) => fixed(
    `Elemental — ${element} (Primal)`, 'primal', ['intimidation', 'nature'],
    [cantrip, first, 'Resist Energy'], 'Elemental Toss')),
];

const key = (name: string) => name.trim().toLowerCase();
export function sorcererBloodline(className: string, subclass: string): SorcererBloodline | undefined {
  if (key(className) !== 'sorcerer') return undefined;
  const exact = SORCERER_BLOODLINES.find(b => key(b.label) === key(subclass));
  if (exact) return exact;
  // Older iconic and import labels for unambiguous, fixed bloodlines.
  const simple = key(subclass).replace(/ bloodline$/, '');
  return SORCERER_BLOODLINES.find(b => !/^(Draconic|Elemental)/.test(b.label) &&
    key(b.label.split(' (')[0]) === simple);
}

/** Number of freely selected spells, excluding the compulsory gift. */
export function sorcererGiftChoiceLimit(level: number, rank: number, extraCantrips = 0): number {
  if (rank === 0) return 4 + extraCantrips;
  if (rank < 1 || rank > Math.ceil(level / 2)) return 0;
  return level >= rank * 2 ? 3 : 2;
}

export function sorcererFreeChoices(
  bloodline: SorcererBloodline, rank: 0 | 1 | 2, level: number,
  selected: readonly string[], extraCantrips = 0,
): string[] {
  const gift = key(bloodline.gifts[rank]);
  const unique = new Map<string, string>();
  for (const name of selected) {
    const id = key(name);
    if (id && id !== gift && !unique.has(id)) unique.set(id, name);
  }
  return [...unique.values()].slice(0, sorcererGiftChoiceLimit(level, rank, extraCantrips));
}

export function sorcererGiftRepertoire(
  bloodline: SorcererBloodline, rank: 0 | 1 | 2, level: number,
  selected: readonly string[], extraCantrips = 0,
): string[] {
  if (rank > Math.ceil(level / 2)) return [];
  return [bloodline.gifts[rank], ...sorcererFreeChoices(bloodline, rank, level, selected, extraCantrips)];
}

/** Explicit signature selection from the acquired repertoire, never arbitrary spells. */
export function sorcererSignatureSpells(spells: readonly SpellEntry[], level: number,
  choices?: Record<number, string>): string[] {
  if (level < 3 || !choices) return [];
  const selected = new Map<string, string>();
  for (let rank = 1; rank <= Math.ceil(level / 2); rank++) {
    const name = choices[rank];
    if (!name) continue;
    const match = spells.find(s => s.rank === rank && !s.isCantrip && !s.isFocus &&
      !s.isInnate && key(s.name) === key(name));
    if (match) selected.set(key(match.name), match.name);
  }
  return [...selected.values()];
}
