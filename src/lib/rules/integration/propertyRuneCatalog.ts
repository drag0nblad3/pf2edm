import { lookupEquipment, type EquipmentRecord } from '../../equipmentCompendium';
import type { SkillKey, WeaponAttack } from '../../../types/pf2e';
import { itemEntries } from '../imports/compiledEntries';
import type { NumericModifier } from '../resolution/modifiers';

type CreatureType='aberration'|'animal'|'beast'|'celestial'|'construct'|'dragon'|'elemental'|'fey'|'fiend'|'fungus-and-plant'|'giant'|'monitor'|'ooze';
export type BaneType=CreatureType;
/** A rune's published name as a slug, such as "fearsome-greater". */
export type WeaponPropertyRuneKey=string;

export type WeaponPropertyRuneUsage = 'weapon' | 'thrown' | 'melee-piercing-slashing' | 'sanctified';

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
  /** Extra damage only against creatures with one of these traits, as well as
   * the damage above or, where `instead` is set, in its place. */
  traitDamage?: readonly { traits: readonly string[]; formula: string; type: string; instead?: true }[];
  /** Damage of these types from the weapon ignores the target's resistance to them. */
  ignoresResistance?: readonly string[];
  /** Strikes with the weapon gain this trait. */
  sanctification?: 'holy' | 'unholy';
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
  /** This many d6 of acid object damage to the target's raised shield on a critical hit. */
  corrosiveShield?: number;
  /** On critical hit, arcs equal electricity damage to up to 2 other enemies within 10 ft. */
  shockArc?: true;
  /** Persistent damage added on hit (or only on critical hit). */
  persistent?: {
    formula: string;
    critFormula?: string;
    type: string;
    critOnly?: true;
    /** Only against creatures with one of these traits. */
    onlyTraits?: readonly string[];
  };
  /** Critical-hit conditions that last only while this rune's own persistent damage does. */
  critWhilePersistent?: readonly ('Enfeebled' | 'Stupefied')[];
  /** Condition applied automatically on a critical hit (no save). */
  critCondition?: {
    name: 'Frightened' | 'Enfeebled' | 'Fascinated';
    value?: number;
    durationRounds?: number;
    untilEndOfAttackerNextTurn?: true;
    onlyTraits?: readonly string[];
    traits?: readonly string[];
  };
  /** Saving throw triggered on critical hit. */
  critSave?: {
    save: 'fortitude' | 'reflex' | 'will';
    dc: number;
    traits: readonly string[];
    failureCondition: {
      name: 'Slowed' | 'Deafened' | 'Blinded';
      value?: number;
      durationRounds?: number;
      critFailureDurationRounds?: number;
      /** For 1 round: until the start of the attacker's next turn. */
      oneRound?: true;
      untilEndOfAttackerNextTurn?: true;
    };
  };
}

export const ITEM_RUNE='item.rune';
/** What each compiled rune grants. Level, price and where it fits come from the
 * equipment catalog; the benefits only from its text. */
const compiled=itemEntries.flatMap(entry=>{
 const [action]=entry.actions,[effect]=action?.effects??[],source=lookupEquipment(entry.sourceId);
 if(effect?.type!==ITEM_RUNE)return [];
 if(!source?.priceGp||action.effects.length!==1)throw Error('Unsupported compiled rune: '+entry.sourceId);
 const key=source.n.toLowerCase().replace(/[()]/g,'').replace(/\s+/g,'-'),[,family,grade]=/^(.+?)(?:-(greater|major|true))?$/.exec(key)!;
 return [{grant:effect.data,usage:source.usage??'',traits:(action.traits.action??[]).map(t=>t.id),
  base:{key,sourceId:source.id,name:source.n,itemLevel:source.l,priceGp:source.priceGp,transferCostGp:source.priceGp/10,family,tier:['greater','major','true'].indexOf(grade)+2}}];
});
// Only grades of one rune replace each other; two bane runes for different
// creatures do not.
const graded=new Set(compiled.filter(r=>r.base.tier>1).map(r=>r.base.family));
const weaponUsage:Readonly<Record<string,WeaponPropertyRuneUsage>>={'etched-onto-a-weapon':'weapon','etched-onto-thrown-weapon':'thrown','etched-onto-piercing-or-slashing-melee-weapon':'melee-piercing-slashing',
 'etched-onto-weapon-wo-holy-rune':'sanctified','etched-onto-weapon-wo-unholy-rune':'sanctified'};
const armorUsage:Readonly<Record<string,ArmorPropertyRuneUsage>>={'etched-onto-armor':'armor','etched-onto-lm-nonmetal-armor':'lm-nonmetal'};
// Facts with a live owner. One that is missing here is a build error, never a
// silently dropped benefit.
const weaponFacts=new Set(['damageFormula','damageType','traitDamage','ignoresResistance','sanctification','targetChoices','criticalOn19','quickened','ghostTouch','merciful','returning','corrosiveShield','shockArc','persistent','critWhilePersistent','critCondition','critSave']);
const title=(type:string)=>type.split('-').map(w=>w==='and'?w:w[0].toUpperCase()+w.slice(1)).join(' ');
const weaponSpecs=compiled.filter(r=>Object.hasOwn(weaponUsage,r.usage)).flatMap(({base,grant,usage,traits}):WeaponPropertyRuneSpec[]=>{
 if(Object.keys(grant).some(k=>!weaponFacts.has(k)))throw Error('Unsupported compiled rune: '+base.sourceId);
 const {targetChoices,...facts}=grant as Partial<WeaponPropertyRuneSpec>&{targetChoices?:readonly (readonly string[])[]};
 // A critical save is an effect of the rune, with the rune's own traits.
 const {family,tier,...rune}=base,spec:WeaponPropertyRuneSpec={...rune,...(graded.has(family)?{family,tier}:{}),usage:weaponUsage[usage],...facts,...(facts.critSave?{critSave:{...facts.critSave,traits}}:{})};
 if(!targetChoices)return [spec];
 // One rune per creature type its crafter can choose, and the form an oil
 // gives that follows the target's elemental weakness instead.
 return [...targetChoices.map(targetTraits=>({...spec,key:base.key+'-'+targetTraits.join('-and-'),name:`${base.name} (${title(targetTraits.join('-and-'))})`,targetTraits})),
  {...spec,key:base.key+'-elemental-weakness',name:base.name+' (Elemental Weakness)',targetTraits:['elemental'],weaknessDamage:true}];
});
export const WEAPON_PROPERTY_RUNE_SPECS:Readonly<Record<WeaponPropertyRuneKey,WeaponPropertyRuneSpec>>=Object.fromEntries(weaponSpecs.map(s=>[s.key,s]));
/** The creature types a crafter may choose for a bane rune. */
export const BANE_TYPES=weaponSpecs.filter(s=>s.targetTraits&&!s.weaknessDamage).map(s=>s.targetTraits!.join('-and-') as BaneType);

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

/** Whether any of the weapon's runes grants this, whatever the rune is called. */
export const weaponRuneGrants=(weapon:Pick<WeaponAttack,'propertyRunes'>,grant:'merciful'|'returning'|'ghostTouch'|'corrosiveShield'):boolean=>
 weapon.propertyRunes.some(r=>lookupWeaponPropertyRune(r.name)?.[grant]);

export function weaponAcceptsPropertyRune(
  weapon: Pick<WeaponAttack, 'isRanged' | 'damageType' | 'traits'> & Partial<Pick<WeaponAttack, 'propertyRunes'>>,
  spec: WeaponPropertyRuneSpec
): boolean {
  if (spec.usage === 'weapon') return true;
  if (spec.usage === 'thrown') {
    return weapon.traits.some((t) => /\bthrown\b/i.test(t));
  }
  if (spec.usage === 'sanctified') {
    // A holy weapon cannot be unholy too. Foundry's two usage ids read the
    // other way around, but its labels say this.
    return !(weapon.propertyRunes ?? []).some((r) => {
      const other = lookupWeaponPropertyRune(r.name)?.sanctification;
      return !!other && other !== spec.sanctification;
    });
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
  return spec.usage === 'weapon' || spec.usage === 'sanctified';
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

export type ArmorPropertyRuneKey=string;

export type ArmorPropertyRuneUsage = 'armor' | 'lm-nonmetal';

export interface ArmorPropertyRuneSpec {
  key: ArmorPropertyRuneKey;
  sourceId: string;
  name: string;
  itemLevel: number;
  priceGp: number;
  transferCostGp: number;
  usage: ArmorPropertyRuneUsage;
  family: string;
  tier: number;
  requiresElement?: true;
  /** Item bonus to one skill, or only to these uses of it. */
  skillBonus?: { skill: SkillKey; value: number; actions?: readonly string[] };
  /** Flat check DCs to end these types of persistent damage. */
  persistentRecovery?: { types: readonly string[]; ordinary: number; assisted: number; autoAssisted?: true };
  energyResistance?: number;
}

export const ARMOR_PROPERTY_RUNE_SPECS:Readonly<Record<ArmorPropertyRuneKey,ArmorPropertyRuneSpec>>=Object.fromEntries(compiled.filter(r=>!Object.hasOwn(weaponUsage,r.usage)).map(({base,grant,usage})=>{
 const {skillBonus,persistentRecovery,energyResistance,...rest}=grant as Pick<ArmorPropertyRuneSpec,'skillBonus'|'persistentRecovery'>&{energyResistance?:{value:number;choices:readonly string[]}};
 if(!Object.hasOwn(armorUsage,usage)||Object.keys(rest).length||energyResistance&&energyResistance.choices.join()!==ENERGY_RESISTANT_ELEMENTS.join())throw Error('Unsupported compiled rune: '+base.sourceId);
 return [base.key,{...base,usage:armorUsage[usage],...(skillBonus?{skillBonus}:{}),...(persistentRecovery?{persistentRecovery}:{}),...(energyResistance?{requiresElement:true as const,energyResistance:energyResistance.value}:{})}];
}));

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

export const armorIsMetal = (armor: Pick<EquipmentRecord, 'group' | 't'> | undefined): boolean =>
  !!armor && (!!armor.group && metalArmorGroups.has(armor.group) || armor.t.some((t) => t.trim().toLowerCase() === 'metal'));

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
  return !armorIsMetal(armor);
}

/** Skill item bonuses granted by worn armor property runes. */
export function armorPropertySkillCandidates(
  propertyRunes: readonly string[] | undefined,
  skill: SkillKey | 'lore',
  actionScope?: string
): NumericModifier[] {
  const scope = actionScope?.trim().toLowerCase().replace(/^basic:/, '').replace(/^make-impression(?:-noble)?$/, 'make-an-impression');
  return (propertyRunes ?? []).flatMap((raw) => {
    const spec = parseArmorPropertyRuneToken(raw)?.spec, bonus = spec?.skillBonus;
    if (!spec || !bonus || bonus.skill !== skill || bonus.actions && !(scope && bonus.actions.includes(scope))) return [];
    return [{ source: `armor-rune:${spec.key}`, type: 'item' as const, value: bonus.value }];
  });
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

/** Lower recovery DC for some persistent damage, from worn armor runes. */
export function armorPropertyPersistentRecovery(
  propertyRunes: readonly string[] | undefined,
  damageType: string,
  assisted = false
): { dc: number; automatic?: true } | undefined {
  if (!propertyRunes?.length) return undefined;
  const type = damageType.trim().toLowerCase();
  let best: { dc: number; automatic?: true } | undefined;
  for (const raw of propertyRunes) {
    const parsed = parseArmorPropertyRuneToken(raw);
    const q = parsed?.spec.persistentRecovery;
    if (!q?.types.includes(type)) continue;
    const candidate = assisted
      ? { dc: q.assisted, ...(q.autoAssisted ? { automatic: true as const } : {}) }
      : { dc: q.ordinary };
    if (!best || (candidate.automatic && !best.automatic) || candidate.dc < best.dc) {
      best = candidate;
    }
  }
  return best;
}
