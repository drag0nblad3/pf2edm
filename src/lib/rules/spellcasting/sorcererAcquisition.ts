import giftSchedules from '../../../data/compendium/sorcerer-gift-schedules.json';
import { withoutDniGrants } from '../../compendium/contentDni';
import type { SkillKey, SpellEntry } from '../../../types/pf2e';

type Tradition = 'arcane' | 'divine' | 'occult' | 'primal';
export interface SorcererBloodline {
  label: string;
  tradition: Tradition;
  skills: readonly SkillKey[];
  gifts: readonly [string, string, string];
  focus: string;
  /** Gained with Advanced Bloodline. */
  advanced: string;
}

// Player Core 2, bloodline entries: ranks 0–2, initial focus spell.
// This catalog grants acquisitions only; it does not imply that the focus
// spell or blood magic rider is mechanically automated.
const fixed = (label: string, tradition: Tradition, skills: readonly SkillKey[],
  gifts: SorcererBloodline['gifts'], focus: string, advanced: string): SorcererBloodline =>
  ({ label, tradition, skills, gifts, focus, advanced });

const dragons: readonly [Tradition, SkillKey, string][] = [
  ['arcane', 'arcana', 'Blazing Bolt'],
  ['divine', 'religion', ''], // Augury is DNI; no replacement gift.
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
    tradition, ['intimidation', skill], ['Shield', 'Fear', gift], 'Flurry of Claws', 'Dragon Breath')),
  fixed('Angelic (Divine)', 'divine', ['diplomacy', 'religion'],
    ['Light', 'Heal', 'Spiritual Armament'], 'Angelic Halo', 'Angelic Wings'),
  fixed('Aberrant (Occult)', 'occult', ['intimidation', 'occultism'],
    ['Daze', 'Phantom Pain', 'Stupefy'], 'Tentacular Limbs', 'Aberrant Whispers'),
  fixed('Imperial (Arcane)', 'arcane', ['arcana', 'society'],
    ['Detect Magic', 'Force Barrage', 'Dispel Magic'], 'Ancestral Memories', 'Extend Blood Magic'),
  fixed('Fey (Primal)', 'primal', ['deception', 'nature'],
    ['Figment', 'Charm', 'Laughing Fit'], 'Faerie Dust', 'Fey Disappearance'),
  fixed('Demonic (Divine)', 'divine', ['intimidation', 'religion'],
    ['Caustic Blast', 'Fear', 'Enlarge'], "Glutton's Jaws", 'Swamp of Sloth'),
  fixed('Diabolic (Divine)', 'divine', ['deception', 'religion'],
    ['Ignition', 'Charm', 'Floating Flame'], 'Diabolic Edict', 'Embrace the Pit'),
  fixed('Hag (Occult)', 'occult', ['deception', 'occultism'],
    ['Daze', 'Illusory Disguise', 'Stupefy'], 'Jealous Hex', 'Horrific Visage'),
  fixed('Undead (Divine)', 'divine', ['intimidation', 'religion'],
    ['Void Warp', 'Harm', 'See the Unseen'], "Undeath's Blessing", 'Drain Life'),
  fixed('Aesir (Divine)', 'divine', ['intimidation', 'religion'],
    ['Shield', 'Mystic Armor', 'Spiritual Armament'], 'Barbed Spear', 'Wings of the Valkyrie'),
  ...elements.map(([element, cantrip, first]) => fixed(
    `Elemental — ${element} (Primal)`, 'primal', ['intimidation', 'nature'],
    [cantrip, first, 'Resist Energy'], 'Elemental Toss', 'Elemental Motion')),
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

/** Full source schedule for the existing selectable bloodline variants. */
export function sorcererGiftName(bloodline:SorcererBloodline,rank:number):string|undefined{
 const gifts=(giftSchedules as Record<string,{sourceId:string;gifts:Record<number,string>}>)[bloodline.label]?.gifts;
 return gifts&&withoutDniGrants(gifts)[rank];
}

/** Number of freely selected spells, excluding the compulsory gift. */
export function sorcererGiftChoiceLimit(level: number, rank: number, extraCantrips = 0): number {
  if (rank === 0) return 4 + extraCantrips;
  if (rank < 1 || rank > Math.ceil(level / 2)) return 0;
  return level >= rank * 2 ? 3 : 2;
}

export function sorcererFreeChoices(
  bloodline: SorcererBloodline, rank: number, level: number,
  selected: readonly string[], extraCantrips = 0,
): string[] {
  const gift = key(sorcererGiftName(bloodline,rank)??'');
  const unique = new Map<string, string>();
  for (const name of selected) {
    const id = key(name);
    if (id && id !== gift && !unique.has(id)) unique.set(id, name);
  }
  return [...unique.values()].slice(0, sorcererGiftChoiceLimit(level, rank, extraCantrips));
}

export function sorcererGiftRepertoire(
  bloodline: SorcererBloodline, rank: number, level: number,
  selected: readonly string[], extraCantrips = 0,
): string[] {
  if (rank > Math.ceil(level / 2)) return [];
  const gift=sorcererGiftName(bloodline,rank);
  return [...(gift?[gift]:[]), ...sorcererFreeChoices(bloodline, rank, level, selected, extraCantrips)];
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

const elementalDamage: Record<string,string> = { air:'slashing', earth:'bludgeoning', fire:'fire', metal:'piercing', water:'bludgeoning', wood:'bludgeoning' };

/** Dragon Breath deals the damage of the tradition your dragon belongs to. */
const dragonDamage: Record<Tradition,string> = { arcane:'force', divine:'spirit', occult:'mental', primal:'fire' };
/** A bloodline focus spell whose damage type comes from the bloodline itself. */
export function resolveBloodlineSpell(spell: SpellEntry, className: string, subclass: string, level: number): SpellEntry {
  if (spell.publishedSpellSourceId !== 'spells:JcobNl4iE9HmMYtE' || !spell.isFocus || spell.isInnate) return resolveElementalToss(spell, className, subclass, level);
  const bloodline = sorcererBloodline(className, subclass);
  return bloodline?.advanced === spell.name ? { ...spell, damageType: dragonDamage[bloodline.tradition] } : { ...spell, manualOnly: true };
}

/** Elemental Toss is a one-action ranged spell attack. Resolve the damage
 * type from the permanent influence, not from spell name or user input.
 * Ambiguous old bloodlines remain manual, including legacy elemental casters.
 * The separate Blood Magic rider still requires manual adjudication. */
export function resolveElementalToss(spell: SpellEntry, className: string, subclass: string, level: number): SpellEntry {
  if (key(spell.name) !== 'elemental toss' || !spell.isFocus || spell.isInnate) return spell;
  const bloodline = sorcererBloodline(className, subclass);
  const element = bloodline?.label.match(/^Elemental — (\w+) \(Primal\)$/)?.[1]?.toLowerCase();
  const damageType = element ? elementalDamage[element] : undefined;
  if (!element || !damageType) return {...spell, manualOnly:true, ruleStatus:'resolved'};
  const rank = Math.max(1,Math.ceil(level/2));
  return {...spell, rank, actions:1, targetType:'singleEnemy', rangeFt:30,
    isSpellAttack:true, damageFormula:`${rank}d8`, damageType,
    traits:['attack','focus','manipulate','sorcerer',element],
    damageComponents:undefined, saveType:undefined, saveOutcomes:undefined, persistentDamage:undefined,
    compiledEffect:undefined, rankProfiles:undefined, castVariants:undefined, conditionApplied:undefined,
    manualOnly:false, ruleStatus:'automated',
    description:`Ranged spell attack, ${rank}d8 ${damageType} damage (double on critical hit). Blood Magic rider requires manual adjudication.`};
}
