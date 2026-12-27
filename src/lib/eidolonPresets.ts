import type { AttributeKey, CompanionProfile, SkillKey } from '../types/pf2e';
import type { VisionType } from '../types/pf2e';

type Mods = Readonly<Record<AttributeKey, number>>;
export type EidolonPhysicalType = 'bludgeoning' | 'piercing' | 'slashing';
/** The shape of an unarmed attack sets its damage type. */
export interface EidolonAttackForm { name: string; type: EidolonPhysicalType }
/** The four printed stat lines for a primary unarmed attack; the first lets you pick its trait. */
export const EIDOLON_ATTACK_STYLES = {
  disarm: { label: '1d8, disarm', die: 8, traits: ['Disarm'] },
  nonlethal: { label: '1d8, nonlethal', die: 8, traits: ['Nonlethal'] },
  shove: { label: '1d8, shove', die: 8, traits: ['Shove'] },
  trip: { label: '1d8, trip', die: 8, traits: ['Trip'] },
  fatal: { label: '1d6, fatal d10', die: 6, traits: ['Fatal d10'] },
  sweeping: { label: '1d6, forceful and sweep', die: 6, traits: ['Forceful', 'Sweep'] },
  deadly: { label: '1d6, deadly d8 and finesse', die: 6, traits: ['Deadly d8', 'Finesse'] },
} as const;
export type EidolonAttackStyle = keyof typeof EIDOLON_ATTACK_STYLES;
export const ELEMENTAL_CORES = ['air', 'earth', 'fire', 'metal', 'water', 'wood'] as const;
export type ElementalCore = (typeof ELEMENTAL_CORES)[number];
/** What the player chose when making the eidolon. An absent choice reads as the preset's own. */
export interface EidolonBuild {
  key?: 'str' | 'dex';
  size?: 'Small' | 'Medium';
  primaryForm?: string;
  secondaryForm?: string;
  style?: EidolonAttackStyle;
  /** Elemental Core. */
  core?: ElementalCore;
  /** Demonic Strikes, and Elemental Core for metal: one attack gains a versatile trait. */
  versatile?: { attack: 'primary' | 'secondary'; type: EidolonPhysicalType };
  /** Fey Gift Spells: the two cantrips of the Magical Understudy feat it grants. */
  cantrips?: readonly string[];
}
export interface EidolonPresetDef {
  subtype: string;
  sourceId: string;
  /** The source eidolon feature grants these skills to its summoner. */
  summonerSkills: readonly [SkillKey, SkillKey];
  defaultName: string;
  tradition: 'arcane' | 'divine' | 'occult' | 'primal';
  /** Creature traits. A construct or undead eidolon is a living creature, so it does not list that trait. */
  traits: readonly string[];
  size: CompanionProfile['size'];
  /** The type also comes in Small. */
  small?: true;
  speedFt: number;
  /** Modifiers other than Strength and Dexterity, which follow from the key attribute. */
  mental: Readonly<Record<'con' | 'int' | 'wis' | 'cha', number>>;
  /** A type with its own printed Dexterity array. */
  dexArray?: Partial<Mods>;
  vision: VisionType;
  forms: readonly EidolonAttackForm[];
  primaryForm: string;
  secondaryForm: string;
  style: EidolonAttackStyle;
  specialAbilities: string[];
  color: string;
}
const CLAW: EidolonAttackForm = { name: 'Claw', type: 'slashing' }, HORN: EidolonAttackForm = { name: 'Horn', type: 'piercing' }, JAWS: EidolonAttackForm = { name: 'Jaws', type: 'piercing' };
const TAIL: EidolonAttackForm = { name: 'Tail', type: 'bludgeoning' }, WING: EidolonAttackForm = { name: 'Wing', type: 'bludgeoning' }, FIST: EidolonAttackForm = { name: 'Fist', type: 'bludgeoning' };
const TENTACLE: EidolonAttackForm = { name: 'Tentacle', type: 'bludgeoning' }, TENDRIL: EidolonAttackForm = { name: 'Tendril', type: 'bludgeoning' }, BRANCH: EidolonAttackForm = { name: 'Branch', type: 'bludgeoning' };
/** "Unarmed attacks shaped like a weapon." */
const WEAPON_SHAPES: readonly EidolonAttackForm[] = [{ name: 'Blade', type: 'slashing' }, { name: 'Spear', type: 'piercing' }, { name: 'Hammer', type: 'bludgeoning' }];
const own = (...abilities: string[]) => ['Shared HP Pool with Summoner', 'Act Together (1/rd)', ...abilities];

export const EIDOLON_PRESETS: EidolonPresetDef[] = [
  { subtype: 'Dragon Eidolon', sourceId: 'class-features:JttI3raKFGG4C8up', summonerSkills: ['arcana', 'intimidation'], defaultName: 'Aurex', tradition: 'arcane', traits: ['astral', 'dragon', 'eidolon'], size: 'Medium', speedFt: 25,
    mental: { con: 1, int: 1, wis: 0, cha: 1 }, vision: 'darkvision', forms: [CLAW, HORN, JAWS, TAIL, WING], primaryForm: 'Jaws', secondaryForm: 'Claw', style: 'trip', specialAbilities: own('Breath Weapon (Draconic Frenzy)'), color: '#C87B36' },
  { subtype: 'Beast Eidolon', sourceId: 'class-features:xeD5nNnQAlaowGwR', summonerSkills: ['intimidation', 'nature'], defaultName: 'Vael', tradition: 'primal', traits: ['beast', 'eidolon'], size: 'Medium', speedFt: 25,
    mental: { con: 3, int: -1, wis: 1, cha: 0 }, vision: 'low-light', forms: [CLAW, { name: 'Fangs', type: 'piercing' }, { name: 'Hoof', type: 'bludgeoning' }, HORN, JAWS], primaryForm: 'Fangs', secondaryForm: 'Claw', style: 'trip', specialAbilities: own('Beast’s Charge'), color: '#5C946B' },
  { subtype: 'Angel Eidolon', sourceId: 'class-features:hippAZGFRtFd26dd', summonerSkills: ['diplomacy', 'religion'], defaultName: 'Seraphiel', tradition: 'divine', traits: ['angel', 'celestial', 'eidolon', 'holy'], size: 'Medium', small: true, speedFt: 25,
    mental: { con: 1, int: -1, wis: 1, cha: 2 }, vision: 'darkvision', forms: [FIST, WING, ...WEAPON_SHAPES], primaryForm: 'Blade', secondaryForm: 'Wing', style: 'disarm', specialAbilities: own('Hallowed Strikes'), color: '#D4A24C' },
  { subtype: 'Devotion Phantom', sourceId: 'class-features:XEaO0VrYNaQepXow', summonerSkills: ['medicine', 'occultism'], defaultName: 'Vesper', tradition: 'occult', traits: ['eidolon', 'ethereal', 'phantom'], size: 'Medium', small: true, speedFt: 25,
    mental: { con: 3, int: 0, wis: 0, cha: 0 }, vision: 'darkvision', forms: [FIST, TENDRIL, ...WEAPON_SHAPES], primaryForm: 'Tendril', secondaryForm: 'Fist', style: 'trip', specialAbilities: own('Dutiful Retaliation'), color: '#7D68A8' },
  { subtype: 'Construct Eidolon', sourceId: 'class-features:rwPx9D4PjZhinmmH', summonerSkills: ['arcana', 'crafting'], defaultName: 'Aegis-IV', tradition: 'arcane', traits: ['astral', 'eidolon'], size: 'Medium', speedFt: 25,
    mental: { con: 3, int: 1, wis: 0, cha: -1 }, vision: 'darkvision', forms: [FIST], primaryForm: 'Fist', secondaryForm: 'Fist', style: 'shove', specialAbilities: own('Construct Heart'), color: '#6C849C' },
  { subtype: 'Aberrant Eidolon', sourceId: 'class-features:Y50TjLhgQmfLBupj', summonerSkills: ['athletics', 'occultism'], defaultName: 'Yssgul', tradition: 'occult', traits: ['aberration', 'eidolon'], size: 'Medium', small: true, speedFt: 25,
    mental: { con: 2, int: 1, wis: 1, cha: -1 }, vision: 'darkvision', forms: [CLAW, JAWS, TENTACLE], primaryForm: 'Tentacle', secondaryForm: 'Claw', style: 'trip', specialAbilities: own('Surprising Anatomy'), color: '#6E5A8F' },
  { subtype: 'Anger Phantom', sourceId: 'class-features:IwkAP2FBiU63aUgb', summonerSkills: ['intimidation', 'occultism'], defaultName: 'Wrath', tradition: 'occult', traits: ['eidolon', 'ethereal', 'phantom'], size: 'Medium', small: true, speedFt: 25,
    mental: { con: 3, int: 0, wis: -1, cha: 1 }, vision: 'darkvision', forms: [FIST, TENDRIL, ...WEAPON_SHAPES], primaryForm: 'Fist', secondaryForm: 'Tendril', style: 'shove', specialAbilities: own('Furious Strike'), color: '#A84848' },
  { subtype: 'Demon Eidolon', sourceId: 'class-features:f2JzGk76CPjA2mcV', summonerSkills: ['intimidation', 'religion'], defaultName: 'Vexaroth', tradition: 'divine', traits: ['demon', 'eidolon', 'fiend', 'unholy'], size: 'Medium', small: true, speedFt: 25,
    mental: { con: 3, int: 0, wis: -1, cha: 1 }, vision: 'darkvision', forms: [CLAW, HORN, JAWS, TAIL, TENTACLE, WING], primaryForm: 'Jaws', secondaryForm: 'Claw', style: 'trip', specialAbilities: own('Demonic Strikes'), color: '#8C2F39' },
  { subtype: 'Elemental Eidolon', sourceId: 'class-features:sZEQCWsq8MxAmEHp', summonerSkills: ['nature', 'survival'], defaultName: 'Kindle', tradition: 'primal', traits: ['eidolon', 'elemental'], size: 'Medium', speedFt: 25,
    mental: { con: 3, int: -1, wis: 1, cha: 0 }, dexArray: { str: 1, int: 0 }, vision: 'darkvision', forms: [BRANCH, FIST, { name: 'Spike', type: 'piercing' }, TENDRIL, { name: 'Wave', type: 'bludgeoning' }], primaryForm: 'Fist', secondaryForm: 'Tendril', style: 'shove', specialAbilities: own('Elemental Core'), color: '#D07A3A' },
  { subtype: 'Fey Eidolon', sourceId: 'class-features:J2Oi9MxW2e2gjrKC', summonerSkills: ['deception', 'nature'], defaultName: 'Thistle', tradition: 'primal', traits: ['eidolon', 'fey'], size: 'Medium', small: true, speedFt: 25,
    mental: { con: 0, int: 1, wis: -1, cha: 3 }, vision: 'low-light', forms: [FIST, WING, ...WEAPON_SHAPES], primaryForm: 'Blade', secondaryForm: 'Wing', style: 'deadly', specialAbilities: own('Fey Gift Spells'), color: '#6FAF7B' },
  { subtype: 'Ooze Eidolon', sourceId: 'class-features:Xd7ckEkWTQ5h2jrV', summonerSkills: ['arcana', 'athletics'], defaultName: 'Burble', tradition: 'arcane', traits: ['eidolon', 'ooze'], size: 'Medium', speedFt: 20,
    mental: { con: 3, int: -1, wis: 1, cha: 0 }, vision: 'normal', forms: [{ name: 'Pseudopod', type: 'bludgeoning' }], primaryForm: 'Pseudopod', secondaryForm: 'Pseudopod', style: 'shove', specialAbilities: own('Ooze Physiology'), color: '#7FA84F' },
  { subtype: 'Plant Eidolon', sourceId: 'class-features:lfwdsx5uJTNw6rF3', summonerSkills: ['nature', 'survival'], defaultName: 'Bramble', tradition: 'primal', traits: ['eidolon', 'plant'], size: 'Medium', speedFt: 25,
    mental: { con: 3, int: -1, wis: 1, cha: 0 }, vision: 'low-light', forms: [BRANCH, { name: 'Root', type: 'bludgeoning' }, { name: 'Vine', type: 'bludgeoning' }], primaryForm: 'Branch', secondaryForm: 'Vine', style: 'trip', specialAbilities: own('Tendril Strike'), color: '#4F8A4B' },
  { subtype: 'Psychopomp Eidolon', sourceId: 'class-features:v7DxQ3QRa1WyTLTd', summonerSkills: ['intimidation', 'religion'], defaultName: 'Nosoi', tradition: 'divine', traits: ['eidolon', 'monitor', 'psychopomp'], size: 'Medium', speedFt: 25,
    mental: { con: 3, int: 0, wis: 1, cha: -1 }, vision: 'darkvision', forms: [{ name: 'Beak', type: 'piercing' }, CLAW, FIST, JAWS, ...WEAPON_SHAPES], primaryForm: 'Beak', secondaryForm: 'Claw', style: 'fatal', specialAbilities: own('Spirit Touch'), color: '#8794A6' },
  { subtype: 'Undead Eidolon', sourceId: 'class-features:wDSb9LGZhTa0FZB5', summonerSkills: ['intimidation', 'religion'], defaultName: 'Mortis', tradition: 'divine', traits: ['eidolon'], size: 'Medium', small: true, speedFt: 25,
    mental: { con: 3, int: -1, wis: 1, cha: 0 }, vision: 'darkvision', forms: [CLAW, FIST, JAWS], primaryForm: 'Jaws', secondaryForm: 'Claw', style: 'trip', specialAbilities: own('Void Essence'), color: '#5E6B5A' },
  { subtype: 'Swarm Eidolon', sourceId: 'class-features:RyHp6642poxvehjy', summonerSkills: ['nature', 'survival'], defaultName: 'Murmur', tradition: 'primal', traits: ['animal', 'eidolon', 'swarm'], size: 'Medium', speedFt: 25,
    mental: { con: 3, int: 0, wis: 0, cha: 0 }, dexArray: { wis: 1, cha: -1 }, vision: 'low-light', forms: [{ name: 'Beak', type: 'piercing' }, CLAW, JAWS, { name: 'Talon', type: 'slashing' }], primaryForm: 'Jaws', secondaryForm: 'Claw', style: 'trip', specialAbilities: own('Swarm Form'), color: '#6B7A4F' },
];
/** Shared builder lookup; do not infer a tradition or skill from a partial name. */
export function nativeEidolonPreset(subtype: string): EidolonPresetDef | undefined {
  const key = subtype.trim().toLowerCase();
  return EIDOLON_PRESETS.find((p) => p.subtype.toLowerCase() === key || p.subtype.endsWith('Phantom') && key === p.subtype.toLowerCase() + ' eidolon');
}

type Keyed = Pick<CompanionProfile, 'subtype'> & Partial<Pick<CompanionProfile, 'eidolonBuild'>>;
const presetOf = (comp: Keyed) => EIDOLON_PRESETS.find((p) => p.subtype.toLowerCase() === comp.subtype.toLowerCase());
export function eidolonModifiers(preset: EidolonPresetDef, build?: EidolonBuild): Mods {
  return build?.key === 'dex' ? { str: 2, dex: 4, ...preset.mental, ...preset.dexArray } : { str: 4, dex: 2, ...preset.mental };
}
/** Fortitude and Will start at expert, Reflex at trained. Later raises are the shared class features. */
export function eidolonProficiency(level: number) {
  return { fortitude: level >= 11 ? 6 : 4, reflex: level >= 9 ? 4 : 2, will: level >= 15 ? 6 : 4, defense: level >= 19 ? 6 : level >= 11 ? 4 : 2,
    attack: level >= 13 ? 6 : level >= 5 ? 4 : 2, perception: level >= 3 ? 4 : 2 };
}
/** What each number is before anything its summoner wears. */
export function eidolonBaseStatistics(comp: Keyed, level: number) {
  const preset = presetOf(comp);
  if (!preset) return;
  const mods = eidolonModifiers(preset, comp.eidolonBuild), rank = eidolonProficiency(level), potency = level >= 10 ? 2 : level >= 2 ? 1 : 0;
  return {
    preset, mods, rank, potency,
    // Strength: +2 item bonus, Dexterity cap +3. Dexterity: +1 item bonus, cap +4.
    ac: 10 + (comp.eidolonBuild?.key === 'dex' ? 1 : 2) + mods.dex + level + rank.defense + potency,
    saves: { fortitude: mods.con + level + rank.fortitude, reflex: mods.dex + level + rank.reflex, will: mods.wis + level + rank.will },
    perception: mods.wis + level + rank.perception,
    attack: (finesse: boolean) => (finesse ? Math.max(mods.str, mods.dex) : mods.str) + level + rank.attack,
  };
}
const finesse = (traits: readonly string[]) => traits.some((t) => t.toLowerCase() === 'finesse');
/** The two starting attacks. The secondary one is always 1d6, agile and finesse. */
export function eidolonAttacks(preset: EidolonPresetDef, build: EidolonBuild | undefined) {
  const form = (name: string | undefined, fallback: string) => preset.forms.find((f) => f.name === name) ?? preset.forms.find((f) => f.name === fallback)!;
  const style = EIDOLON_ATTACK_STYLES[build?.style ?? preset.style] ?? EIDOLON_ATTACK_STYLES[preset.style];
  const versatile = (slot: 'primary' | 'secondary', type: EidolonPhysicalType) => {
    const v = build?.versatile;
    if (preset.subtype !== 'Demon Eidolon' && !(preset.subtype === 'Elemental Eidolon' && build?.core === 'metal')) return [];
    return v && v.attack === slot && v.type !== type ? ['Versatile ' + v.type[0].toUpperCase()] : [];
  };
  const core = preset.subtype === 'Elemental Eidolon' ? [title(build?.core ?? 'fire')] : [];
  const first = form(build?.primaryForm, preset.primaryForm), second = form(build?.secondaryForm, preset.secondaryForm);
  return [
    { name: first.name, die: style.die as number, damageType: first.type as string, traits: ['Unarmed', ...style.traits, ...versatile('primary', first.type), ...core] },
    { name: second.name === first.name ? 'Quick ' + second.name : second.name, die: 6, damageType: second.type as string, traits: ['Unarmed', 'Agile', 'Finesse', ...versatile('secondary', second.type), ...core] },
  ];
}
const title = (s: string) => s[0].toUpperCase() + s.slice(1);
export const eidolonAttackBonus = (stats: NonNullable<ReturnType<typeof eidolonBaseStatistics>>, traits: readonly string[]) => stats.attack(finesse(traits));
/** Keep only the choices this type offers, so a changed type never carries an old one along. */
export function validEidolonBuild(preset: EidolonPresetDef, build: EidolonBuild | undefined): EidolonBuild {
  const formName = (n?: string) => preset.forms.some((f) => f.name === n), types = ['bludgeoning', 'piercing', 'slashing'];
  const versatile = preset.subtype === 'Demon Eidolon' || preset.subtype === 'Elemental Eidolon' && build?.core === 'metal';
  return {
    ...(build?.key === 'dex' || build?.key === 'str' ? { key: build.key } : {}),
    ...(preset.small && build?.size === 'Small' ? { size: 'Small' as const } : {}),
    ...(formName(build?.primaryForm) ? { primaryForm: build!.primaryForm } : {}),
    ...(formName(build?.secondaryForm) ? { secondaryForm: build!.secondaryForm } : {}),
    ...(build?.style && Object.hasOwn(EIDOLON_ATTACK_STYLES, build.style) ? { style: build.style } : {}),
    ...(preset.subtype === 'Elemental Eidolon' && ELEMENTAL_CORES.some((c) => c === build?.core) ? { core: build!.core } : {}),
    ...(versatile && build?.versatile && ['primary', 'secondary'].includes(build.versatile.attack) && types.includes(build.versatile.type) ? { versatile: { ...build.versatile } } : {}),
    ...(preset.subtype === 'Fey Eidolon' && build?.cantrips?.length ? { cantrips: [...new Set(build.cantrips)].slice(0, 2) } : {}),
  };
}
