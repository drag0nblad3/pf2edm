import type { EquipmentRecord } from '../../equipmentCompendium';
import type { SkillKey, WeaponAttack } from '../../../types/pf2e';
import type { NumericModifier } from '../resolution/modifiers';

/** The creature types a crafter may choose for a bane rune (GM Core). */
export const BANE_TYPES=['aberration','animal','beast','celestial','construct','dragon','elemental','fey','fiend','fungus-and-plant','giant','monitor','ooze'] as const;
export type BaneType=typeof BANE_TYPES[number];
export type WeaponPropertyRuneKey =
  | `bane-${BaneType}`
  | 'bane-elemental-weakness'
  | 'keen'
  | 'quickstrike'
  | 'vitalizing-greater'
  | 'ghost-touch'
  | 'returning'
  | 'merciful'
  | 'fearsome'
  | 'fearsome-greater'
  | 'vitalizing'
  | 'wounding'
  | 'astral'
  | 'corrosive'
  | 'flaming'
  | 'frost'
  | 'shock'
  | 'thundering';

export type WeaponPropertyRuneUsage = 'weapon' | 'thrown' | 'melee-piercing-slashing';

export interface WeaponPropertyRuneSpec {
  key: WeaponPropertyRuneKey;
  sourceId: string;
  name: string;
  itemLevel: number;
  priceGp: number;
  transferCostGp: number;
  usage: WeaponPropertyRuneUsage;
  /** Shared family key for non-stacking tier upgrades (e.g. Fearsome -> Greater Fearsome). */
  family?: string;
  tier?: number;
  /** Extra damage rolled on every hit (doubled on critical hit). */
  damageFormula?: string;
  damageType?: string;
  /** The extra damage applies only to creatures with one of these traits. */
  targetTraits?: readonly string[];
  /** The extra damage takes the type of the target's greatest elemental weakness. */
  weaknessDamage?: true;
  /** A 19 on the die is a critical hit when the attack would hit. */
  criticalOn19?: true;
  /** Its wielder is quickened, only to Strike with this weapon. */
  quickened?: true;
  /** Grants Ghost Touch property (affects incorporeal creatures). */
  ghostTouch?: true;
  /** Forces nonlethal strikes and negates persistent weapon damage. */
  merciful?: true;
  /** Auto-returns weapon to hand after a thrown Strike. */
  returning?: true;
  /** Deals 3d6 acid object damage to target's raised shield on critical hit. */
  corrosiveShield?: true;
  /** On critical hit, arcs equal electricity damage to up to 2 other enemies within 10 ft. */
  shockArc?: true;
  /** Persistent damage added on hit (or only on critical hit). */
  persistent?: {
    formula: string;
    critFormula?: string;
    type: string;
    critOnly?: true;
    undeadOnly?: true;
  };
  /** Condition applied automatically on critical hit (no save). */
  /** Critical-hit conditions that last only while this rune's own persistent damage does. */
  critWhilePersistent?: readonly ('Enfeebled' | 'Stupefied')[];
  critCondition?: {
    name: 'Frightened' | 'Enfeebled' | 'Fascinated';
    value?: number;
    durationRounds?: number;
    untilEndOfAttackerNextTurn?: true;
    undeadOnly?: true;
    traits?: readonly string[];
  };
  /** Saving throw triggered on critical hit. */
  critSave?: {
    save: 'fortitude' | 'reflex' | 'will';
    dc: number;
    traits: readonly string[];
    failureCondition: {
      name: 'Slowed' | 'Deafened';
      value?: number;
      durationRounds?: number;
      critFailureDurationRounds?: number;
      untilEndOfAttackerNextTurn?: true;
    };
  };
}

const baneSpec=(type:string,name:string,traits:readonly string[],extra:Partial<WeaponPropertyRuneSpec>={}):WeaponPropertyRuneSpec=>({
  key:('bane-'+type) as WeaponPropertyRuneKey,sourceId:'equipment:hnbbqvzYDyhDiJnf',name:'Bane ('+name+')',itemLevel:4,priceGp:100,transferCostGp:10,usage:'weapon',damageFormula:'1d6',targetTraits:traits,...extra});
const title=(type:string)=>type.split('-').map(w=>w==='and'?w:w[0].toUpperCase()+w.slice(1)).join(' ');
const baneSpecs=Object.fromEntries([...BANE_TYPES.map(t=>baneSpec(t,title(t),t.split('-and-'))),
  baneSpec('elemental-weakness','Elemental Weakness',['elemental'],{weaknessDamage:true})].map(s=>[s.key,s])) as Record<`bane-${BaneType}`|'bane-elemental-weakness',WeaponPropertyRuneSpec>;

export const WEAPON_PROPERTY_RUNE_SPECS: Record<WeaponPropertyRuneKey, WeaponPropertyRuneSpec> = {
  ...baneSpecs,
  keen: {
    key: 'keen',
    sourceId: 'equipment:hg3IogR8ue2IWwgS',
    name: 'Keen',
    itemLevel: 13,
    priceGp: 3000,
    transferCostGp: 300,
    usage: 'melee-piercing-slashing',
    criticalOn19: true,
  },
  quickstrike: {
    key: 'quickstrike',
    sourceId: 'equipment:KnZL0xPWDzQx9vWQ',
    name: 'Quickstrike',
    itemLevel: 16,
    priceGp: 10000,
    transferCostGp: 1000,
    usage: 'weapon',
    quickened: true,
  },
  'vitalizing-greater': {
    key: 'vitalizing-greater',
    sourceId: 'equipment:oVrVzML63VFvVfKk',
    name: 'Vitalizing (Greater)',
    itemLevel: 14,
    priceGp: 4300,
    transferCostGp: 430,
    usage: 'weapon',
    family: 'vitalizing',
    tier: 2,
    persistent: { formula: '2d6', critFormula: '4d6', type: 'vitality', undeadOnly: true },
    critWhilePersistent: ['Enfeebled', 'Stupefied'],
  },
  returning: {
    key: 'returning',
    sourceId: 'equipment:qlunQzfnzPQpMG6U',
    name: 'Returning',
    itemLevel: 3,
    priceGp: 55,
    transferCostGp: 5.5,
    usage: 'thrown',
    returning: true,
  },
  'ghost-touch': {
    key: 'ghost-touch',
    sourceId: 'equipment:JQdwHECogcTzdd8R',
    name: 'Ghost Touch',
    itemLevel: 4,
    priceGp: 75,
    transferCostGp: 7.5,
    usage: 'weapon',
    ghostTouch: true,
  },
  merciful: {
    key: 'merciful',
    sourceId: 'equipment:r28DjJEjF6jvCcfb',
    name: 'Merciful',
    itemLevel: 4,
    priceGp: 70,
    transferCostGp: 7,
    usage: 'weapon',
    merciful: true,
    critCondition: {
      name: 'Fascinated',
      durationRounds: 10,
      traits: ['mental'],
    },
  },
  fearsome: {
    key: 'fearsome',
    sourceId: 'equipment:P6v2AtJw7AUwaDzf',
    name: 'Fearsome',
    itemLevel: 5,
    priceGp: 160,
    transferCostGp: 16,
    usage: 'weapon',
    family: 'fearsome',
    tier: 1,
    critCondition: {
      name: 'Frightened',
      value: 1,
      traits: ['emotion', 'fear', 'mental'],
    },
  },
  'fearsome-greater': {
    key: 'fearsome-greater',
    sourceId: 'equipment:uz3JCjRvkE44jxMd',
    name: 'Fearsome (Greater)',
    itemLevel: 12,
    priceGp: 2000,
    transferCostGp: 200,
    usage: 'weapon',
    family: 'fearsome',
    tier: 2,
    critCondition: {
      name: 'Frightened',
      value: 2,
      traits: ['emotion', 'fear', 'mental'],
    },
  },
  vitalizing: {
    key: 'vitalizing',
    sourceId: 'equipment:LwQb7ryTC8FlOXgX',
    name: 'Vitalizing',
    itemLevel: 5,
    priceGp: 150,
    transferCostGp: 15,
    usage: 'weapon',
    family: 'vitalizing',
    tier: 1,
    persistent: {
      formula: '1d6',
      critFormula: '2d6',
      type: 'vitality',
      undeadOnly: true,
    },
    critCondition: {
      name: 'Enfeebled',
      value: 1,
      untilEndOfAttackerNextTurn: true,
      undeadOnly: true,
    },
  },
  wounding: {
    key: 'wounding',
    sourceId: 'equipment:fo6Yhq5mbQXsnZs0',
    name: 'Wounding',
    itemLevel: 7,
    priceGp: 340,
    transferCostGp: 34,
    usage: 'melee-piercing-slashing',
    persistent: {
      formula: '1d6',
      critFormula: '2d6',
      type: 'bleed',
    },
  },
  astral: {
    key: 'astral',
    sourceId: 'equipment:6llILJtsTPgtYXgx',
    name: 'Astral',
    itemLevel: 8,
    priceGp: 450,
    transferCostGp: 45,
    usage: 'weapon',
    damageFormula: '1d6',
    damageType: 'spirit',
    ghostTouch: true,
  },
  corrosive: {
    key: 'corrosive',
    sourceId: 'equipment:Wm0X7Pfd1bfocPSv',
    name: 'Corrosive',
    itemLevel: 8,
    priceGp: 500,
    transferCostGp: 50,
    usage: 'weapon',
    damageFormula: '1d6',
    damageType: 'acid',
    corrosiveShield: true,
  },
  flaming: {
    key: 'flaming',
    sourceId: 'equipment:XszNvxnymWYRaoTp',
    name: 'Flaming',
    itemLevel: 8,
    priceGp: 500,
    transferCostGp: 50,
    usage: 'weapon',
    damageFormula: '1d6',
    damageType: 'fire',
    persistent: {
      formula: '1d10',
      critFormula: '1d10',
      type: 'fire',
      critOnly: true,
    },
  },
  frost: {
    key: 'frost',
    sourceId: 'equipment:M5M1WJ5KzbYfRGsY',
    name: 'Frost',
    itemLevel: 8,
    priceGp: 500,
    transferCostGp: 50,
    usage: 'weapon',
    damageFormula: '1d6',
    damageType: 'cold',
    critSave: {
      save: 'fortitude',
      dc: 24,
      traits: ['cold', 'magical'],
      failureCondition: {
        name: 'Slowed',
        value: 1,
        untilEndOfAttackerNextTurn: true,
      },
    },
  },
  shock: {
    key: 'shock',
    sourceId: 'equipment:NVst7e69agGG9Qwd',
    name: 'Shock',
    itemLevel: 8,
    priceGp: 500,
    transferCostGp: 50,
    usage: 'weapon',
    damageFormula: '1d6',
    damageType: 'electricity',
    shockArc: true,
  },
  thundering: {
    key: 'thundering',
    sourceId: 'equipment:dTxbaa7HSiJbIuNN',
    name: 'Thundering',
    itemLevel: 8,
    priceGp: 500,
    transferCostGp: 50,
    usage: 'weapon',
    damageFormula: '1d6',
    damageType: 'sonic',
    critSave: {
      save: 'fortitude',
      dc: 24,
      traits: ['sonic', 'magical'],
      failureCondition: {
        name: 'Deafened',
        durationRounds: 10,
        critFailureDurationRounds: 600,
      },
    },
  },
};

export const LOOSE_WEAPON_PROPERTY_RUNES: Readonly<Record<string, WeaponPropertyRuneKey>> = Object.fromEntries(
  // A loose bane rune does not say which type it was crafted for.
  (Object.values(WEAPON_PROPERTY_RUNE_SPECS) as WeaponPropertyRuneSpec[]).filter((s) => !s.targetTraits).map((s) => [s.sourceId, s.key])
);

/** Normalize display names (e.g. "Greater Fearsome", "Fearsome (Greater)", "Ghost Touch") to canonical weapon property keys. */
export function normalizeWeaponPropertyRuneKey(name: string): WeaponPropertyRuneKey | undefined {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[()]/g, '')
    .replace(/\s+/g, '-');
  if (Object.prototype.hasOwnProperty.call(WEAPON_PROPERTY_RUNE_SPECS, cleaned)) {
    return cleaned as WeaponPropertyRuneKey;
  }
  const prefixed = /^(greater|major|true)-(.+)$/.exec(cleaned);
  if (prefixed) {
    const flipped = `${prefixed[2]}-${prefixed[1]}`;
    if (Object.prototype.hasOwnProperty.call(WEAPON_PROPERTY_RUNE_SPECS, flipped)) {
      return flipped as WeaponPropertyRuneKey;
    }
  }
  return undefined;
}

export function lookupWeaponPropertyRune(name: string): WeaponPropertyRuneSpec | undefined {
  const key = normalizeWeaponPropertyRuneKey(name);
  return key ? WEAPON_PROPERTY_RUNE_SPECS[key] : undefined;
}

export function weaponHasPropertyRune(
  weapon: Pick<WeaponAttack, 'propertyRunes'>,
  key: WeaponPropertyRuneKey
): boolean {
  return weapon.propertyRunes.some((r) => normalizeWeaponPropertyRuneKey(r.name) === key);
}

export function weaponAcceptsPropertyRune(
  weapon: Pick<WeaponAttack, 'isRanged' | 'damageType' | 'traits'>,
  spec: WeaponPropertyRuneSpec
): boolean {
  if (spec.usage === 'weapon') return true;
  if (spec.usage === 'thrown') {
    return weapon.traits.some((t) => /\bthrown\b/i.test(t));
  }
  if (spec.usage === 'melee-piercing-slashing') {
    if (weapon.isRanged) return false;
    const base = weapon.damageType.trim().toLowerCase();
    if (base === 'piercing' || base === 'slashing') return true;
    return weapon.traits.some((t) => /^versatile\s+(p|s|piercing|slashing)$/i.test(t.trim()));
  }
  return false;
}

export function handwrapsAcceptsPropertyRune(spec: WeaponPropertyRuneSpec): boolean {
  return spec.usage === 'weapon';
}

export function supportedHandwrapsPropertyRune(name: string): WeaponPropertyRuneSpec | undefined {
  const spec = lookupWeaponPropertyRune(name);
  return spec && handwrapsAcceptsPropertyRune(spec) ? spec : undefined;
}

/** Build a structured WeaponAttack propertyRune entry from a canonical spec. */
export function weaponPropertyRuneEntry(spec: WeaponPropertyRuneSpec): WeaponAttack['propertyRunes'][number] {
  return {
    name: spec.name,
    ...(spec.damageFormula ? { damageFormula: spec.damageFormula, damageType: spec.damageType } : {}),
    ...(spec.critCondition ? { onCritCondition: spec.critCondition.name } : {}),
  };
}

// ============================================================================
// ARMOR PROPERTY RUNES
// ============================================================================

export type EnergyResistantElement = 'acid' | 'cold' | 'electricity' | 'fire';
export const ENERGY_RESISTANT_ELEMENTS: readonly EnergyResistantElement[] = [
  'acid',
  'cold',
  'electricity',
  'fire',
];

export type ArmorPropertyRuneKey =
  | 'shadow'
  | 'shadow-greater'
  | 'shadow-major'
  | 'slick'
  | 'slick-greater'
  | 'slick-major'
  | 'quenching'
  | 'quenching-greater'
  | 'quenching-major'
  | 'quenching-true'
  | 'energy-resistant'
  | 'energy-resistant-greater';

export type ArmorPropertyRuneUsage = 'armor' | 'lm-nonmetal';

export interface ArmorPropertyRuneSpec {
  key: ArmorPropertyRuneKey;
  sourceId: string;
  name: string;
  itemLevel: number;
  priceGp: number;
  transferCostGp: number;
  usage: ArmorPropertyRuneUsage;
  family: 'shadow' | 'slick' | 'quenching' | 'energy-resistant';
  tier: number;
  requiresElement?: true;
  stealthBonus?: number;
  escapeSqueezeBonus?: number;
  quenchingDC?: { ordinary: number; assisted: number; autoAssisted?: true };
  energyResistance?: number;
}

export const ARMOR_PROPERTY_RUNE_SPECS: Record<ArmorPropertyRuneKey, ArmorPropertyRuneSpec> = {
  shadow: {
    key: 'shadow',
    sourceId: 'equipment:kEy7Uc1VisizGgtf',
    name: 'Shadow',
    itemLevel: 5,
    priceGp: 55,
    transferCostGp: 5.5,
    usage: 'lm-nonmetal',
    family: 'shadow',
    tier: 1,
    stealthBonus: 1,
  },
  'shadow-greater': {
    key: 'shadow-greater',
    sourceId: 'equipment:bSm0Hki8N2L50OZw',
    name: 'Shadow (Greater)',
    itemLevel: 9,
    priceGp: 650,
    transferCostGp: 65,
    usage: 'lm-nonmetal',
    family: 'shadow',
    tier: 2,
    stealthBonus: 2,
  },
  'shadow-major': {
    key: 'shadow-major',
    sourceId: 'equipment:2FjdEflsVldnuebM',
    name: 'Shadow (Major)',
    itemLevel: 17,
    priceGp: 14000,
    transferCostGp: 1400,
    usage: 'lm-nonmetal',
    family: 'shadow',
    tier: 3,
    stealthBonus: 3,
  },
  slick: {
    key: 'slick',
    sourceId: 'equipment:uQOaRpfkUFVYD0Gx',
    name: 'Slick',
    itemLevel: 5,
    priceGp: 45,
    transferCostGp: 4.5,
    usage: 'armor',
    family: 'slick',
    tier: 1,
    escapeSqueezeBonus: 1,
  },
  'slick-greater': {
    key: 'slick-greater',
    sourceId: 'equipment:LiJMupjynmkM5Mld',
    name: 'Slick (Greater)',
    itemLevel: 8,
    priceGp: 450,
    transferCostGp: 45,
    usage: 'armor',
    family: 'slick',
    tier: 2,
    escapeSqueezeBonus: 2,
  },
  'slick-major': {
    key: 'slick-major',
    sourceId: 'equipment:9imz3VgBXCg13RfT',
    name: 'Slick (Major)',
    itemLevel: 16,
    priceGp: 9000,
    transferCostGp: 900,
    usage: 'armor',
    family: 'slick',
    tier: 3,
    escapeSqueezeBonus: 3,
  },
  quenching: {
    key: 'quenching',
    sourceId: 'equipment:tpkkAtlMIOL8TnW6',
    name: 'Quenching',
    itemLevel: 6,
    priceGp: 250,
    transferCostGp: 25,
    usage: 'armor',
    family: 'quenching',
    tier: 1,
    quenchingDC: { ordinary: 12, assisted: 7 },
  },
  'quenching-greater': {
    key: 'quenching-greater',
    sourceId: 'equipment:HhtZl2pr7xChKu2c',
    name: 'Quenching (Greater)',
    itemLevel: 10,
    priceGp: 1000,
    transferCostGp: 100,
    usage: 'armor',
    family: 'quenching',
    tier: 2,
    quenchingDC: { ordinary: 10, assisted: 5 },
  },
  'quenching-major': {
    key: 'quenching-major',
    sourceId: 'equipment:3rlu75EjB2SVAuOI',
    name: 'Quenching (Major)',
    itemLevel: 14,
    priceGp: 4500,
    transferCostGp: 450,
    usage: 'armor',
    family: 'quenching',
    tier: 3,
    quenchingDC: { ordinary: 8, assisted: 3 },
  },
  'quenching-true': {
    key: 'quenching-true',
    sourceId: 'equipment:hGZNrPMdxsabNFLx',
    name: 'Quenching (True)',
    itemLevel: 18,
    priceGp: 24000,
    transferCostGp: 2400,
    usage: 'armor',
    family: 'quenching',
    tier: 4,
    quenchingDC: { ordinary: 5, assisted: 1, autoAssisted: true },
  },
  'energy-resistant': {
    key: 'energy-resistant',
    sourceId: 'equipment:Lw3B9DpnyrpXD9Di',
    name: 'Energy-Resistant',
    itemLevel: 8,
    priceGp: 420,
    transferCostGp: 42,
    usage: 'armor',
    family: 'energy-resistant',
    tier: 1,
    requiresElement: true,
    energyResistance: 5,
  },
  'energy-resistant-greater': {
    key: 'energy-resistant-greater',
    sourceId: 'equipment:9CAWAKkZE7dr4FlJ',
    name: 'Energy-Resistant (Greater)',
    itemLevel: 12,
    priceGp: 1650,
    transferCostGp: 165,
    usage: 'armor',
    family: 'energy-resistant',
    tier: 2,
    requiresElement: true,
    energyResistance: 10,
  },
};

export const LOOSE_ARMOR_PROPERTY_RUNES: Readonly<Record<string, ArmorPropertyRuneKey>> = Object.fromEntries(
  (Object.values(ARMOR_PROPERTY_RUNE_SPECS) as ArmorPropertyRuneSpec[]).map((s) => [s.sourceId, s.key])
);

export interface ParsedArmorPropertyRune {
  spec: ArmorPropertyRuneSpec;
  element?: EnergyResistantElement;
  token: string;
}

export function formatArmorPropertyRuneToken(
  key: ArmorPropertyRuneKey,
  element?: EnergyResistantElement
): string {
  return element ? `${key}:${element}` : key;
}

export function parseArmorPropertyRuneToken(raw: string): ParsedArmorPropertyRune | undefined {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return undefined;
  const colon = /^([a-z-]+):([a-z]+)$/.exec(trimmed);
  if (colon) {
    const base = colon[1] as ArmorPropertyRuneKey;
    const el = colon[2] as EnergyResistantElement;
    const spec = Object.prototype.hasOwnProperty.call(ARMOR_PROPERTY_RUNE_SPECS, base)
      ? ARMOR_PROPERTY_RUNE_SPECS[base]
      : undefined;
    if (!spec?.requiresElement || !ENERGY_RESISTANT_ELEMENTS.includes(el)) return undefined;
    return { spec, element: el, token: formatArmorPropertyRuneToken(spec.key, el) };
  }
  const cleaned = trimmed.replace(/[()]/g, '').replace(/\s+/g, '-');
  // Support display aliases like "acid-resistant" or "greater-fire-resistant"
  const alias = /^(greater-)?(acid|cold|electricity|fire)-resistant(-greater)?$/.exec(cleaned);
  if (alias) {
    const key: ArmorPropertyRuneKey =
      alias[1] || alias[3] ? 'energy-resistant-greater' : 'energy-resistant';
    const element = alias[2] as EnergyResistantElement;
    return {
      spec: ARMOR_PROPERTY_RUNE_SPECS[key],
      element,
      token: formatArmorPropertyRuneToken(key, element),
    };
  }
  let key: ArmorPropertyRuneKey | undefined;
  if (Object.prototype.hasOwnProperty.call(ARMOR_PROPERTY_RUNE_SPECS, cleaned)) {
    key = cleaned as ArmorPropertyRuneKey;
  } else {
    const prefixed = /^(greater|major|true)-(.+)$/.exec(cleaned);
    if (prefixed) {
      const flipped = `${prefixed[2]}-${prefixed[1]}`;
      if (Object.prototype.hasOwnProperty.call(ARMOR_PROPERTY_RUNE_SPECS, flipped)) {
        key = flipped as ArmorPropertyRuneKey;
      }
    }
  }
  if (!key) return undefined;
  const spec = ARMOR_PROPERTY_RUNE_SPECS[key];
  if (spec.requiresElement) return undefined;
  return { spec, token: spec.key };
}

const metalArmorGroups = new Set(['chain', 'plate', 'composite']);

export function armorAcceptsPropertyRune(
  armor: Pick<EquipmentRecord, 'type' | 'category' | 'group' | 't'> | undefined,
  spec: ArmorPropertyRuneSpec
): boolean {
  if (!armor || armor.type !== 'armor') return false;
  if (spec.usage === 'armor') {
    return ['unarmored', 'light', 'medium', 'heavy'].includes(armor.category ?? '');
  }
  // etched-onto-lm-nonmetal-armor: light or medium nonmetal armor only
  if (armor.category !== 'light' && armor.category !== 'medium') return false;
  if (armor.group && metalArmorGroups.has(armor.group)) return false;
  if (armor.t.some((t) => t.trim().toLowerCase() === 'metal')) return false;
  return true;
}

/** Skill item bonuses granted by worn armor property runes (Shadow, Slick). */
export function armorPropertySkillCandidates(
  propertyRunes: readonly string[] | undefined,
  skill: SkillKey | 'lore',
  actionScope?: string
): NumericModifier[] {
  if (!propertyRunes?.length) return [];
  const mods: NumericModifier[] = [];
  const scope = actionScope?.trim().toLowerCase().replace(/^basic:/, '');
  for (const raw of propertyRunes) {
    const parsed = parseArmorPropertyRuneToken(raw);
    if (!parsed) continue;
    if (parsed.spec.stealthBonus && skill === 'stealth') {
      mods.push({
        source: `armor-rune:${parsed.spec.key}`,
        type: 'item',
        value: parsed.spec.stealthBonus,
      });
    }
    if (
      parsed.spec.escapeSqueezeBonus &&
      skill === 'acrobatics' &&
      (scope === 'escape' || scope === 'squeeze')
    ) {
      mods.push({
        source: `armor-rune:${parsed.spec.key}`,
        type: 'item',
        value: parsed.spec.escapeSqueezeBonus,
      });
    }
  }
  return mods;
}

/** Energy resistances granted by worn armor Energy-Resistant property runes. */
export function armorPropertyResistances(
  propertyRunes: readonly string[] | undefined
): Array<{ type: EnergyResistantElement; value: number }> {
  if (!propertyRunes?.length) return [];
  const out: Array<{ type: EnergyResistantElement; value: number }> = [];
  for (const raw of propertyRunes) {
    const parsed = parseArmorPropertyRuneToken(raw);
    if (parsed?.spec.energyResistance && parsed.element) {
      out.push({ type: parsed.element, value: parsed.spec.energyResistance });
    }
  }
  return out;
}

/** Persistent acid/fire recovery DC reduction from worn Quenching armor runes. */
export function armorPropertyPersistentRecovery(
  propertyRunes: readonly string[] | undefined,
  damageType: string,
  assisted = false
): { dc: number; automatic?: true } | undefined {
  if (!propertyRunes?.length) return undefined;
  const type = damageType.trim().toLowerCase();
  if (type !== 'acid' && type !== 'fire') return undefined;
  let best: { dc: number; automatic?: true } | undefined;
  for (const raw of propertyRunes) {
    const parsed = parseArmorPropertyRuneToken(raw);
    const q = parsed?.spec.quenchingDC;
    if (!q) continue;
    const candidate = assisted
      ? { dc: q.assisted, ...(q.autoAssisted ? { automatic: true as const } : {}) }
      : { dc: q.ordinary };
    if (!best || (candidate.automatic && !best.automatic) || candidate.dc < best.dc) {
      best = candidate;
    }
  }
  return best;
}
