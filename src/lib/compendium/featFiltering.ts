import {PALATINE_DEDICATION} from '../palatineDetectiveSource';
import { waivesDedicationAttributes, type FreeArchetypeRule } from '../rules/core/campaignArchetypePolicy';
import {permanentPcSwimSpeed} from '../rules/combat/waterMovement';
import {adoptedFeatAccess} from '../generalAncestryAccess';
import type {ImportedFeat} from '../../types/pf2e';
import {additionalArchetypeFeats} from '../archetypeClassFeatSources';
import {deceptiveTacticsPermanentRank,deceptiveTacticsPrerequisiteSources} from '../rules/combat/classFeatPassives';
import {ADVANCED_CONSTRUCT_COMPANION,INCREDIBLE_CONSTRUCT_COMPANION,PARAGON_CONSTRUCT_COMPANION,selectedConstructChoice,acquiredConstructStage,type ConstructStage} from '../rules/integration/constructCompanion';
import { matchesAncestrySelection } from '../ancestryFeatSlots';
import type { AttributeKey, CharacterSheet, ProficiencyRank, SkillKey } from '../../types/pf2e';
import { type CompendiumFeat, listCompendiumFeats, lookupCompendiumFeat, normalizeRulesName } from '../pf2eRulesCompendium';
import { sorcererBloodline } from '../rules/spellcasting/sorcererAcquisition';
import { recordedFaith } from '../rules/imports/deityWeapons';
import { memoizeText } from '../textKeys';
import { CLASS_NAMES, actionCostKey, matchesSource, tokenizeSearch, searchScore, type ActionCostKey, type SourceFilter } from './searchVocabulary';
import { classSourceFacts, classProficiencyFloor, heritageSourceFacts } from '../characterSourceFacts';

const CLASS_SET = new Set<string>(CLASS_NAMES);

const SKILL_NAMES: Record<string, SkillKey> = {
  acrobatics: 'acrobatics',
  arcana: 'arcana',
  athletics: 'athletics',
  crafting: 'crafting',
  deception: 'deception',
  diplomacy: 'diplomacy',
  intimidation: 'intimidation',
  medicine: 'medicine',
  nature: 'nature',
  occultism: 'occultism',
  performance: 'performance',
  religion: 'religion',
  society: 'society',
  stealth: 'stealth',
  survival: 'survival',
  thievery: 'thievery',
};

const ATTRIBUTE_NAMES: Record<string, AttributeKey> = {
  strength: 'str',
  dexterity: 'dex',
  constitution: 'con',
  intelligence: 'int',
  wisdom: 'wis',
  charisma: 'cha',
};

const RANK_VALUES: Record<string, ProficiencyRank> = { trained: 2, expert: 4, master: 6, legendary: 8 };

// ---------------------------------------------------------------------------
// Character context for eligibility checks
// ---------------------------------------------------------------------------

export interface CharacterFilterContext {
  level: number;
  /** Source-backed progression from a settled/staged character, not display names. */
  constructProgression?:{innovation:boolean;stage:ConstructStage};
  className: string;
  deceptiveTacticsRank?:ProficiencyRank;
  ancestry: string;
  heritage: string;
  acquiredFeats?:readonly ImportedFeat[];
  /** Normalized names of feats, class features and specials the character has. */
  owned: Set<string>;
  skills: Partial<Record<SkillKey, ProficiencyRank>>;
  lores: Array<{ name: string; rank: ProficiencyRank }>;
  attributes: Partial<Record<AttributeKey, number>>;
  vision?: string;
  hasFocusPool: boolean;
  hasSpellSlots: boolean;
  hasSpellcasting?: boolean;
  hasFamiliar?: boolean;
  hasAnimalCompanion?: boolean;
  hasSwimSpeed?: boolean;
  hasPermanentClawOrTalon?: boolean;
  hasTailOrPrehensileTongue?: boolean;
  hasPermanentWings?: boolean;
  hasElementalSlotSpell?: boolean;
  hasSummonUndeadSlot?: boolean;
  knownSpells?: Set<string>;
  perceptionRank?: ProficiencyRank;
  armorRanks?: Partial<Record<'unarmored'|'light'|'medium'|'heavy',ProficiencyRank>>;
  weaponRanks?: Partial<Record<'simple'|'martial'|'advanced'|'unarmed',ProficiencyRank>>;
  size?: string;
  hasVersatileHeritage?: boolean;
  /** Names of the unarmed attacks the character always has. */
  unarmedAttacks?: readonly string[];
  /** Innate spells by the ancestry whose heritage or feat gave them, and their tradition. */
  innateMagic?: readonly { ancestry: string; tradition: string }[];
  castingTraditions?: ReadonlySet<string>;
  focusTraditions?: ReadonlySet<string>;
  /** The tradition of a sorcerer's own bloodline. */
  bloodlineTradition?: string;
  hasClassSpellcasting?: boolean;
  /** The deity the sheet records. Null when the character has none. */
  faith?: { sanctification: readonly string[] } | null;
}

const RECALL_SKILLS: readonly SkillKey[] = ['arcana', 'crafting', 'medicine', 'nature', 'occultism', 'religion', 'society'];

const WING_ANCESTRIES = new Set(['strix', 'dragonet']);
const WING_FEAT_IDS = new Set([
  'feats:ER19TNTiYbNvkhw8',
  'feats:1MqvE1FL2mZRCnzo',
  'feats:ryRpqixE7cN8svwB',
  'feats:ZOlwVqWa4hfv44xX',
  'feats:OWL6ZNVWMU0AFqvZ',
  'feats:8ZWMJYNgyH5zh1yH',
  'feats:vtCrMziYxNyj8kP7',
  'feats:FUOUyhHufNH4ri7H',
]);
const ELEMENTAL_TRAITS = new Set(['air', 'cold', 'earth', 'fire', 'plant', 'water']);

export function contextFromCharacter(pc: CharacterSheet, extraOwned: string[] = []): CharacterFilterContext {
  const owned = new Set<string>();
  for (const f of pc.feats ?? []) owned.add(normalizeRulesName(f.name));
  for (const s of pc.specials ?? []) owned.add(normalizeRulesName(s));
  for (const s of extraOwned) owned.add(normalizeRulesName(s));
  if (pc.subclass) owned.add(normalizeRulesName(pc.subclass));
  if (pc.className?.trim().toLowerCase() === 'cleric') {
    owned.add('divine font');
    const font = pc.spellcasters?.find((s) => s.fontSpell)?.fontSpell;
    if (font === 'harm' || pc.sanctification === 'Unholy') owned.add('harmful font');
    else owned.add('healing font');
  }
  if (pc.className?.trim().toLowerCase() === 'thaumaturge') {
    owned.add('exploit vulnerability');
    owned.add('mortal weakness');
    owned.add('personal antithesis');
  }
  const skills: Partial<Record<SkillKey, ProficiencyRank>> = {};
  for (const [k, v] of Object.entries(pc.skills ?? {})) skills[k as SkillKey] = v.profRank;
  const knownSpells = new Set<string>();
  let hasElementalSlotSpell = false;
  let hasSummonUndeadSlot = false;
  for (const sc of pc.spellcasters ?? []) {
    const hasCasterSlots = sc.castingSource !== 'focus' && sc.castingSource !== 'innate' && Object.values(sc.slotsMax ?? {}).some((n) => n > 0);
    for (const sp of sc.spells ?? []) {
      const spNorm = normalizeRulesName(sp.name);
      knownSpells.add(spNorm);
      if (hasCasterSlots && !sp.isFocus && !sp.isInnate) {
        if ((sp.traits ?? []).some((t) => ELEMENTAL_TRAITS.has(t.toLowerCase()))) hasElementalSlotSpell = true;
        if (spNorm === 'summon undead' || spNorm === 'animate dead') hasSummonUndeadSlot = true;
      }
    }
  }
  for (const sp of pc.focusSpells ?? []) knownSpells.add(normalizeRulesName(sp.name));
  const floor = classProficiencyFloor(pc.className, pc.level, pc.subclass);
  const perceptionRank = (pc.sheetDetails?.proficiencies?.perception ?? floor?.perception) as ProficiencyRank | undefined;
  const armorRanks = pc.sheetDetails?.proficiencies?.armor ?? (floor ? {
    unarmored: floor.unarmored as ProficiencyRank,
    light: floor.light as ProficiencyRank,
    medium: floor.medium as ProficiencyRank,
    heavy: floor.heavy as ProficiencyRank,
  } : undefined);
  const weaponRanks = floor ? {
    simple: floor.simple as ProficiencyRank,
    martial: Math.max(
      floor.martial ?? 0,
      (pc.feats ?? []).some((f) => ['fighter dedication', 'weapon proficiency'].includes(canonicalFeatName(f.name))) ? 2 : 0,
    ) as ProficiencyRank,
    advanced: floor.advanced as ProficiencyRank,
    unarmed: floor.unarmed as ProficiencyRank,
  } : undefined;
  const hasPermanentClawOrTalon = (pc.weapons ?? []).some(
    (w) => w.weaponCategory === 'unarmed' && !w.requiresStance && !w.requiresBeastkinHybrid && /\b(?:claw|claws|talon|talons)\b/i.test(w.name),
  );
  const hasTailOrPrehensileTongue =
    /\b(?:vanara|tripkee|catfolk|kobold|lizardfolk|ratfolk|kitsune|nagaji|dragonet|tanuki)\b/i.test(pc.ancestry ?? '') ||
    /\b(?:tailed goblin|snaptongue|venomtail|shimmertongue)\b/i.test(pc.heritage ?? '') ||
    (pc.feats ?? []).some((f) => /\b(?:tail toxin|hard tail|whip tail|tail spin|strong tail|barb tail)\b/i.test(f.name));
  const hasPermanentWings =
    WING_ANCESTRIES.has((pc.ancestry ?? '').trim().toLowerCase()) ||
    /\bwinged\b/i.test(pc.heritage ?? '') ||
    (pc.feats ?? []).some((f) => f.level <= pc.level && !!f.publishedFeatSourceId && WING_FEAT_IDS.has(f.publishedFeatSourceId));
  const innateMagic = (pc.spellcasters ?? []).filter((sc) => sc.castingType === 'innate' && sc.name.endsWith(' (Innate)')).flatMap((sc) => {
    const from = sc.name.slice(0, -' (Innate)'.length).trim().toLowerCase(), ofFeat = (pc.feats ?? []).find((f) => f.category === 'Ancestry' && f.name.trim().toLowerCase() === from);
    const ancestries = ofFeat ? (ofFeat.traits ?? lookupCompendiumFeat(ofFeat.name)?.t ?? []) : from === pc.heritage?.trim().toLowerCase() ? [pc.ancestry] : [];
    return ancestries.map((a) => ({ ancestry: a.trim().toLowerCase(), tradition: sc.tradition }));
  });
  return {
    faith: recordedFaith(pc) ?? null,
    size: pc.size,
    hasVersatileHeritage: heritageSourceFacts(pc.ancestry ?? '', pc.heritage ?? '')?.ancestry === null,
    unarmedAttacks: (pc.weapons ?? []).filter((w) => w.weaponCategory === 'unarmed' && !w.requiresStance && !w.requiresBeastkinHybrid).map((w) => w.name.trim().toLowerCase()),
    innateMagic,
    castingTraditions: new Set((pc.spellcasters ?? []).map((sc) => sc.tradition)),
    bloodlineTradition: sorcererBloodline(pc.className, pc.subclass ?? '')?.tradition,
    hasClassSpellcasting: (pc.spellcasters ?? []).some((sc) => sc.castingSource === 'class' && !sc.archetypeDedicationSourceId),
    focusTraditions: new Set((pc.focusSpells ?? []).map((s) => s.tradition)),
    level: pc.level,
    constructProgression:{innovation:!!selectedConstructChoice(pc),stage:acquiredConstructStage(pc)},
    className: pc.className,
    deceptiveTacticsRank:deceptiveTacticsPermanentRank({...pc,side:'pc'}),
    ancestry: pc.ancestry,
    heritage: pc.heritage,
    acquiredFeats:pc.feats,
    owned,
    skills,
    lores: (pc.lores ?? []).map((l) => ({ name: l.name.toLowerCase(), rank: l.profRank })),
    attributes: pc.attributes ?? {},
    vision: pc.vision,
    hasFocusPool: (pc.focusPointsMax ?? 0) > 0,
    hasSpellSlots: (pc.spellcasters ?? []).some((sc) => Object.values(sc.slotsMax ?? {}).some((n) => n > 0)),
    hasSpellcasting: (pc.spellcasters ?? []).length > 0 || (pc.focusPointsMax ?? 0) > 0,
    hasFamiliar: (pc.companions ?? []).some((c) => c.kind === 'familiar'),
    hasAnimalCompanion: (pc.companions ?? []).some((c) => c.kind === 'animal_companion'),
    hasSwimSpeed: Boolean(permanentPcSwimSpeed({ side: 'pc', level: pc.level, feats: pc.feats, sourceCharacterId: pc.id, playerAncestry: pc.ancestry, playerHeritage: pc.heritage })),
    hasPermanentClawOrTalon,
    hasTailOrPrehensileTongue,
    hasPermanentWings,
    hasElementalSlotSpell,
    hasSummonUndeadSlot,
    knownSpells,
    ...(perceptionRank !== undefined ? { perceptionRank } : {}),
    ...(armorRanks ? { armorRanks } : {}),
    ...(weaponRanks ? { weaponRanks } : {}),
  };
}

// ---------------------------------------------------------------------------
// Feats
// ---------------------------------------------------------------------------

export type FeatKind = 'class' | 'ancestry' | 'skill' | 'general' | 'archetype' | 'bonus';

/** The archetype route is shown to a character who has the dedication for it. */
function additionalForOwner(f:CompendiumFeat,ctx?:CharacterFilterContext|null):CompendiumFeat{
 const row=f.sourceId?additionalArchetypeFeats[f.sourceId]:undefined;
 return row&&ctx?.owned.has(normalizeRulesName(row.dedication))?additionalArchetypeFeat(f,ctx.className):f;
}
/** The class whose own feat this is takes it as a class feat instead. */
const ownClass=(f:CompendiumFeat,className?:string)=>!!className&&f.t.includes(className.toLowerCase());
export function additionalArchetypeFeat(f:CompendiumFeat,className?:string):CompendiumFeat{
 const row=f.sourceId?additionalArchetypeFeats[f.sourceId]:undefined;
 return row&&f.n===row.name&&!ownClass(f,className)?{...f,l:row.level,t:['archetype'],pre:row.needs?row.dedication+'; '+row.needs:row.dedication}:f;
}
export function featKind(f: CompendiumFeat): FeatKind {
  if (f.t.includes('archetype')) return 'archetype';
  if (f.c === 'ancestry') return 'ancestry';
  if (f.c === 'skill') return 'skill';
  if (f.c === 'general') return 'general';
  if (f.c === 'bonus') return 'bonus';
  return 'class';
}

/** The archetype a feat belongs to: its own name for dedications, else the dedication its prerequisites name. */
export function featArchetype(f: CompendiumFeat): string | null {
  // A follow-up can name another archetype feat, rather than the dedication
  // itself (e.g. Advanced Shooting -> Basic Shooting). Traverse exact
  // prerequisite names, rejecting ambiguous or cyclic chains.
  const visit = (feat: CompendiumFeat, seen: ReadonlySet<string>): string | null => {
    if (!feat.t.includes('archetype')) return null;
    const key = feat.sourceId ?? normalizeRulesName(feat.n);
    if (seen.has(key)) return null;
    const own = /^(.*?) dedication$/i.exec(feat.n);
    if (own) return own[1];
    const explicit = /([a-z][\w' -]*?) Dedication/i.exec(feat.pre ?? '');
    if (explicit) return explicit[1].trim();
    const next = new Set([...seen, key]);
    const roots = new Set((feat.pre ?? '').split(/;|,|\band\b/i).flatMap(clause => {
      const match = lookupCompendiumFeat(clause.trim());
      if (!match || normalizeRulesName(match.n) !== normalizeRulesName(clause.trim())) return [];
      const root = visit(match, next);
      return root ? [root] : [];
    }));
    return roots.size === 1 ? [...roots][0] : null;
  };
  return visit(f, new Set());
}

/** Mechanical identity for the two renamed feats already supported by the engine. */
export const canonicalFeatName = memoizeText((name): string => {
  const normalized = normalizeRulesName(name);
  if (normalized === 'power attack') return 'vicious swing';
  if (normalized === 'attack of opportunity') return 'reactive strike';
  return normalizeRulesName(lookupCompendiumFeat(name)?.n ?? name);
});

export function isRepeatableFeat(f: CompendiumFeat): boolean {
  return /(?:can|may) (?:select|take|choose) this (?:ancestry )?feat (?:more than once|multiple times|again|any number of times|up to \w+ times|twice|a second time)/i.test(f.d);
}

export type EligibilityStatus = 'ok' | 'check' | 'blocked';

export interface FeatEligibility {
  status: EligibilityStatus;
  /** Unmet requirements (blocked) or requirements the app can't check (check). */
  reasons: string[];
  owned: boolean;
}

export function prereqClauseStatus(clause: string, ctx: CharacterFilterContext): { met: boolean | null; label: string } {
  const c = clause.trim();
  const lower = c.toLowerCase();

  // Anyone may keep a faith, unless they have sworn off deities.
  if (ctx.faith !== undefined) {
    const godless = ctx.owned.has('godless healing');
    if (lower === "can't have a patron deity" || lower === 'you follow the laws of mortality') return { met: !ctx.faith && !['cleric', 'champion'].includes(ctx.className.trim().toLowerCase()), label: c };
    if (/^follower of a specific religion(?: or philosophy)?$/.test(lower)) return { met: !godless, label: c };
    if (lower === 'you follow a deity') return { met: ctx.faith ? true : godless ? false : null, label: c };
    if (/^must worship a deity that lists .holy. or .unholy. in their sanctification$/.test(lower))
      return { met: ctx.faith ? ctx.faith.sanctification.some((s) => /holy/i.test(s)) : godless ? false : null, label: c };
  }
  if (lower === 'member of the pathfinder society') {
    return { met: ctx.owned.has('pathfinder agent dedication') ? true : null, label: c };
  }

  // "trained in Athletics", "expert in Arcana, Nature, Occultism, or Religion", "trained in Sailing Lore"
  const mixed=/^trained in (all martial weapons|martial weapons|simple weapons) and either (\w+) or (\w+)$/i.exec(c);
  if(mixed){const weapon=prereqClauseStatus('trained in '+mixed[1],ctx).met;const skill=prereqClauseStatus('trained in '+mixed[2]+' or '+mixed[3],ctx).met;return {met:weapon===false||skill===false?false:weapon===true&&skill===true?true:null,label:c};}
  if (lower === 'trained in a skill with the recall knowledge action') return { met: RECALL_SKILLS.some((k) => (ctx.skills[k] ?? 0) >= 2) || ctx.lores.some((l) => l.rank >= 2), label: c };
  if (/^trained in at least one skill to decipher writing$/i.test(c))
    return {...prereqClauseStatus('trained in Arcana, Occultism, Religion, or Society',ctx),label:c};
  if (lower === 'trained in at least one type of weapon in the bow or firearm groups') {
    return { met: ctx.weaponRanks ? (ctx.weaponRanks.martial ?? 0) >= 2 : null, label: c };
  }
  const rank = /^(trained|expert|master|legendary) in (.+)$/i.exec(c);
  if (rank) {
    const need = RANK_VALUES[rank[1].toLowerCase()];
    const hasAnd = /\band\b/i.test(rank[2]);
    const hasOr = /\bor\b/i.test(rank[2]);
    // Mixed conjunctions and bare comma lists are ambiguous; do not silently
    // treat them as alternatives and accept an unmet prerequisite.
    if (hasAnd && hasOr || !hasAnd && !hasOr && rank[2].includes(',')) return { met: null, label: c };
    const parts = rank[2]
      .split(/,\s*(?:or\s+|and\s+)?|\s+or\s+|\s+and\s+/i)
      .map((p) => p.trim().toLowerCase())
      .filter(Boolean);
    const results = parts.map((p): boolean | null => {
      const sk = SKILL_NAMES[p];
      if (sk) return (ctx.skills[sk] ?? 0) >= need;
      const armor=/^(light|medium|heavy) armor$/.exec(p);
      if(armor)return ctx.armorRanks ? (ctx.armorRanks[armor[1] as 'light'|'medium'|'heavy']??0)>=need : null;
      const weapon=/^(?:all )?(simple|martial|advanced) weapons$/.exec(p);
      if(weapon)return ctx.weaponRanks ? (ctx.weaponRanks[weapon[1] as 'simple'|'martial'|'advanced']??0)>=need : null;
      if(p==='unarmed attacks')return ctx.weaponRanks ? (ctx.weaponRanks.unarmed??0)>=need : null;
      if(p==='unarmored defense')return ctx.armorRanks ? (ctx.armorRanks.unarmored??0)>=need : null;
      if(p==='perception')return ctx.perceptionRank !== undefined ? ctx.perceptionRank >= need : null;
      if (p.endsWith(' lore')) {
        const name = p.replace(/ lore$/, '');
        return ctx.lores.some(l => l.name.replace(/ lore$/, '') === name && l.rank >= need);
      }
      if (p === 'lore' || p === 'a lore skill') return ctx.lores.some(l => l.rank >= need);
      if (p === 'at least one skill') return Object.values(ctx.skills).some(r => (r ?? 0) >= need);
      return null;
    });
    if (hasAnd) return { met: results.includes(false) ? false : results.every(r => r === true) ? true : null, label: c };
    return { met: results.includes(true) ? true : results.every(r => r === false) ? false : null, label: c };
  }

  const sharedAttr=/^(strength|dexterity|constitution|intelligence|wisdom|charisma) or (strength|dexterity|constitution|intelligence|wisdom|charisma) (\+?\d+)$/i.exec(c);
  if(sharedAttr)return {met:[sharedAttr[1],sharedAttr[2]].some(a=>prereqClauseStatus(a+' '+sharedAttr[3],ctx).met===true),label:c};
  // Multiple attribute prerequisites, without treating skill lists as attribute clauses.
  const attributeParts = c.split(/,\s*(?:and\s+)?|\s+and\s+/i);
  if (attributeParts.length > 1 && attributeParts.every(p=>/^(strength|dexterity|constitution|intelligence|wisdom|charisma) \+?\d+$/i.test(p))) {
    return {met:attributeParts.every(p=>prereqClauseStatus(p,ctx).met===true),label:c};
  }
  // "Charisma +2"
  const attr = /^(strength|dexterity|constitution|intelligence|wisdom|charisma) \+?(\d+)$/i.exec(c);
  if (attr) {
    const key = ATTRIBUTE_NAMES[attr[1].toLowerCase()];
    const value=Number(attr[2]);
    const need=!c.includes('+')&&value>=10?Math.floor((value-10)/2):value;
    return { met: (ctx.attributes[key] ?? 0) >= need, label: c };
  }

  const hpCap = /^class granting no more hit points per level than (\d+) \+ your constitution modifier$/i.exec(c);
  if (hpCap) {
    const hp = classSourceFacts(ctx.className)?.hp;
    return { met: hp !== undefined ? hp <= Number(hpCap[1]) : null, label: c };
  }
  if (lower.startsWith('student of perfection dedication, or ')&&ctx.owned.has('student of perfection dedication'))return {met:true,label:c};
  if (lower === 'focus pool' || lower === 'ability to cast focus spells') return { met: ctx.hasFocusPool, label: c };
  if (lower === 'ability to cast spells from spell slots') return { met: ctx.hasSpellSlots, label: c };
  if (lower === 'able to cast spells' || lower === "you're able to cast spells" || lower === 'ability to cast spells') return { met: ctx.hasSpellSlots || ctx.hasFocusPool || ctx.hasSpellcasting === true, label: c };
  if (lower === 'at least one spell with the air, cold, earth, fire, plant, or water trait') {
    return { met: ctx.hasElementalSlotSpell !== undefined ? ctx.hasElementalSlotSpell : null, label: c };
  }
  if (lower === 'able to cast animate dead with a spell slot') {
    return { met: ctx.hasSummonUndeadSlot !== undefined ? ctx.hasSummonUndeadSlot : null, label: c };
  }
  if (lower === 'familiar' || lower === 'a familiar' || lower === 'you have a familiar') return { met: ctx.hasFamiliar !== undefined ? ctx.hasFamiliar : null, label: c };
  if (lower === 'animal companion') return { met: ctx.hasAnimalCompanion !== undefined ? ctx.hasAnimalCompanion : null, label: c };
  if (lower === 'you have a swim speed') return { met: ctx.hasSwimSpeed !== undefined ? ctx.hasSwimSpeed : null, label: c };
  if (lower.startsWith('permanent unarmed claw or talon attack')) {
    return { met: ctx.hasPermanentClawOrTalon !== undefined ? ctx.hasPermanentClawOrTalon : null, label: c };
  }
  if (/^you have a long prehensile tongue or a tail\b/i.test(c)) {
    return { met: ctx.hasTailOrPrehensileTongue !== undefined ? ctx.hasTailOrPrehensileTongue : null, label: c };
  }
  if (/^you have permanent wings\b/i.test(c)) {
    return { met: ctx.hasPermanentWings !== undefined ? ctx.hasPermanentWings : null, label: c };
  }
  const castSpell = /^(?:ability to cast|you can cast) (?:the )?(.+?)(?: (?:cantrip|spell))?$/i.exec(c);
  if (castSpell && !/\bspells\b/i.test(castSpell[1])) {
    const target = normalizeRulesName(castSpell[1]);
    const aliases: Record<string, readonly string[]> = {
      'mage hand': ['telekinetic hand'],
      'dancing lights': ['light'],
      'animate dead': ['summon undead'],
    };
    return {
      met: ctx.knownSpells ? (ctx.knownSpells.has(target) || (aliases[target]?.some((a) => ctx.knownSpells!.has(a)) ?? false)) : null,
      label: c,
    };
  }
  if (lower === "you can't already use the rage action") return { met: ctx.className.trim().toLowerCase() !== 'barbarian' && !ctx.owned.has('rage'), label: c };
  if (lower === 'low-light vision') return { met: ctx.vision === 'low-light' || ctx.vision === 'darkvision', label: c };
  if (lower === 'darkvision') return { met: ctx.vision === 'darkvision', label: c };

  const isClass = (name: string) => ctx.className.trim().toLowerCase() === name;
  if (lower === 'bloodline spell') return { met: isClass('sorcerer'), label: c };
  const bloodline = /^bloodline that grants (arcane|divine|occult|primal) spells$/.exec(lower);
  if (bloodline) return { met: isClass('sorcerer') ? (ctx.bloodlineTradition ? ctx.bloodlineTradition === bloodline[1] : null) : false, label: c };
  const methodology = /^(.+) methodology$/.exec(lower);
  if (methodology) return { met: isClass('investigator') && (ctx.owned.has(methodology[1]) || ctx.owned.has(lower)), label: c };
  if (/^(?:you have a )?spellcasting class feature\.?$/.test(lower) && ctx.hasClassSpellcasting !== undefined) return { met: ctx.hasClassSpellcasting, label: c };
  // A class named on its own: "Guardian or Knight Vigilant Dedication".
  if (CLASS_SET.has(lower)) return { met: isClass(lower), label: c };

  const innate = /^at least one innate spell from an? ([\w-]+) heritage or ancestry feat( that shares a tradition with at least one of your focus spells)?$/i.exec(c);
  if (innate) {
    const own = ctx.innateMagic?.filter((m) => m.ancestry === innate[1].toLowerCase());
    return { met: own ? own.some((m) => !innate[2] || !!ctx.focusTraditions?.has(m.tradition)) : null, label: c };
  }
  const gained = /^at least one (?:(arcane|divine|occult|primal)(?: or (arcane|divine|occult|primal))? )?innate spell(?: gained from an? ([\w-]+) (?:heritage or (?:\3 )?)?ancestry feat)?$/i.exec(c);
  if (gained) {
    const of = [gained[1], gained[2]].filter(Boolean).map((t) => t.toLowerCase());
    return { met: ctx.innateMagic ? ctx.innateMagic.some((m) => (!gained[3] || m.ancestry === gained[3].toLowerCase()) && (!of.length || of.includes(m.tradition))) : null, label: c };
  }
  if (lower === 'breath of the dragon') return { met: ctx.owned.has('breath of the dragon (dragonblood)'), label: c };
  if (/^you have a versatile heritage\.?$/i.test(c)) return { met: ctx.hasVersatileHeritage ?? null, label: c };
  const sized = /^(tiny|small|medium|large) size$/i.exec(c);
  if (sized) return { met: ctx.size ? ctx.size.toLowerCase() === sized[1].toLowerCase() : null, label: c };
  // Every vishkanya has the Envenom action.
  if (lower === 'envenom') return { met: ctx.ancestry.trim().toLowerCase() === 'vishkanya', label: c };
  const attack = /^(\w+) unarmed attack$/i.exec(c);
  if (attack && ctx.unarmedAttacks) return { met: ctx.unarmedAttacks.some((n) => n.split(/[^a-z]+/).some((w) => w.replace(/s$/, '') === attack[1].toLowerCase().replace(/s$/, ''))), label: c };
  const armament = /^(.+) \((claws?|fangs?|tail)\)$/i.exec(c);
  if (armament && ctx.unarmedAttacks) return { met: prereqClauseStatus(armament[1], ctx).met === true && prereqClauseStatus(armament[2] + ' unarmed attack', ctx).met === true, label: c };
  const casts = /^the ability to cast an? (arcane|divine|occult|primal) or (arcane|divine|occult|primal) spell$/i.exec(c);
  if (casts) return { met: ctx.castingTraditions ? [casts[1], casts[2]].some((t) => ctx.castingTraditions!.has(t.toLowerCase())) : null, label: c };
  // A heritage named without the word: "windweb tripkee".
  if (ctx.heritage && (lower === ctx.heritage.trim().toLowerCase() || lower === ctx.heritage.trim().toLowerCase() + ' heritage')) return { met: true, label: c };
  // "Budding Speaker heritage or the ability to cast a divine or primal spell"
  const eitherCasts = /^(.+? heritage) or (the ability to cast .+)$/i.exec(c);
  if (eitherCasts) return { met: [prereqClauseStatus(eitherCasts[1], ctx).met, prereqClauseStatus(eitherCasts[2], ctx).met].includes(true) ? true : null, label: c };
  // A list of feats: "Arcane Dragonblood, Divine Dragonblood, ..., or Primal Dragonblood".
  if (/, or /i.test(c) && !/\s+and\s+/i.test(c)) {
    const met = c.split(/,\s*(?:or\s+)?/i).map((p) => prereqClauseStatus(p, ctx).met);
    return { met: met.includes(true) ? true : met.every((m) => m === false) ? false : null, label: c };
  }
  const skillFeat = /^(.+) (?:skill|general|class|ancestry) feat$/i.exec(c);
  if (skillFeat && lookupCompendiumFeat(skillFeat[1])) return { ...prereqClauseStatus(skillFeat[1], ctx), label: c };

  // Explicit alternatives, including different feat names. Preserve unknown
  // alternatives for GM verification instead of incorrectly blocking the feat.
  if (/\s+or\s+/i.test(c) && !/\s+and\s+/i.test(c)) {
    const alternatives = c.split(/\s+or\s+/i).map(p => prereqClauseStatus(p, ctx).met);
    return { met: alternatives.includes(true) ? true : alternatives.every(m => m === false) ? false : null, label: c };
  }

  // A feat or class feature by name
  const norm = normalizeRulesName(c);
  if (ctx.owned.has(norm)) return { met: true, label: c };
  for (const o of ctx.owned) if (o.startsWith(`${norm} (`) || o.startsWith(`${norm}:`)) return { met: true, label: c };
  const known = lookupCompendiumFeat(c);
  if (known && [...ctx.owned].some(o => canonicalFeatName(o) === canonicalFeatName(known.n))) return { met: true, label: c };
  if (/ dedication$/i.test(c) || known) return { met: false, label: c };
  const archRef = /^(.+) archetype$/i.exec(c);
  if (archRef) {
    const ded = lookupCompendiumFeat(archRef[1] + ' Dedication');
    if (ded) return { met: ctx.owned.has(normalizeRulesName(ded.n)), label: c };
  }

  // "leaf order", "dragonscaled kobold heritage", "deity with ..." etc.: we can only check a few by keyword
  if (/ heritage$/i.test(c)) {
    const h = lower.replace(/ heritage$/, '');
    return { met: ctx.heritage.toLowerCase().includes(h) ? true : null, label: c };
  }
  return { met: null, label: c };
}

/** Dedication lock: you can't take another dedication until you have two other feats from your latest archetype. */
function dedicationLock(ctx: CharacterFilterContext, archetypeFeats: CompendiumFeat[], exception?:string): string | null {
  const ownedDedications = [...ctx.owned].filter((n) => n.endsWith(' dedication'));
  for (const ded of ownedDedications) {
    if(ded===exception)continue;
    const arche = ded.replace(/ dedication$/, '');
    // Class archetype dedications for your own class don't count (they can't be taken anyway).
    const count = archetypeFeats.filter((f) => {
      if (!ctx.owned.has(normalizeRulesName(f.n)) || / dedication$/i.test(f.n) || (featArchetype(f) ?? '').toLowerCase() !== arche) return false;
      if (arche === 'spell trickster' && ctx.acquiredFeats?.some(
        (af) => canonicalFeatName(af.name) === canonicalFeatName(f.n) && af.slot === 'Granted by Spell Trickster Dedication',
      )) {
        return false;
      }
      return true;
    }).length;
    if (count < 2) return `Needs ${2-count} more ${titleCase(arche)} feat(s) before another dedication (${count}/2)`;
  }
  return null;
}

function titleCase(s: string) {
  return s.replace(/\b\w/g, (m) => m.toUpperCase());
}

const LOCK_CACHE = new WeakMap<CharacterFilterContext, string | null>();
let ARCHETYPE_FEATS_CACHE: CompendiumFeat[] | null = null;
function allArchetypeFeats() {
  if (!ARCHETYPE_FEATS_CACHE) ARCHETYPE_FEATS_CACHE = listCompendiumFeats(undefined,{dmInterpreted:false}).map(f=>additionalArchetypeFeat(f)).filter(f=>f.t.includes('archetype'));
  return ARCHETYPE_FEATS_CACHE;
}

const ATTRIBUTE_MINIMUM = /^(strength|dexterity|constitution|intelligence|wisdom|charisma) \+\d$/i;
export function checkFeatEligibility(
  f: CompendiumFeat,
  ctx: CharacterFilterContext,
  opts: { slotLevel?: number; ignoreDedicationLock?: boolean; freeArchetype?: FreeArchetypeRule } = {}
): FeatEligibility {
  const reasons: string[] = [];
  const unknown: string[] = [];
  const identity = canonicalFeatName(f.n);
  const owned = ctx.owned.has(normalizeRulesName(f.n)) || [...ctx.owned].some(o => canonicalFeatName(o) === identity);
  const maxLevel = opts.slotLevel ?? ctx.level;
  if (f.l > maxLevel) reasons.push(`Level ${f.l} (slot is ${maxLevel})`);
  if (owned && !isRepeatableFeat(f)) reasons.push('Already taken');

  const kind = featKind(f);
  const cls = ctx.className.toLowerCase();
  if (kind === 'class') {
    const classTraits = f.t.filter((t) => CLASS_SET.has(t));
    if (classTraits.length > 0 && !classTraits.includes(cls)) {
      reasons.push(`${titleCase(classTraits.join('/'))} feat`);
    }
  }
  const waivesAttributes = waivesDedicationAttributes(f.n, opts.freeArchetype ?? false);
  let special: string | null = null;
  if (kind === 'class' && !f.t.some((t) => CLASS_SET.has(t))) {
    special = `Special feat (${f.t.filter((t) => !['magical', 'attack'].includes(t)).join(', ') || 'no class'}) — GM approval`;
  }
  if (kind === 'ancestry') {
    const ok = matchesAncestrySelection(f,ctx.ancestry,ctx.heritage)||adoptedFeatAccess(ctx.acquiredFeats??[],ctx.level,f.sourceId,f.t);
    if (!ok) reasons.push(`${titleCase(f.t.filter((t) => !['lineage', 'uncommon', 'rare'].includes(t))[0] ?? 'other')} ancestry`);
  }
  if (kind === 'archetype' && /dedication$/i.test(f.n)) {
    const arche = (featArchetype(f) ?? '').toLowerCase();
    if (arche === cls) reasons.push(`You're already a ${titleCase(cls)}`);
    if (!opts.ignoreDedicationLock && !owned) {
      let lock = LOCK_CACHE.get(ctx);
      if (lock === undefined) {
        lock = dedicationLock(ctx, allArchetypeFeats());
        LOCK_CACHE.set(ctx, lock);
      }
      const exception=f.sourceId==='feats:7fU6e3HIT4NvwLYa'?'magaambyan attendant dedication':
        f.sourceId==='feats:Ze9vb0wlRmWWqnXC'?'student of perfection dedication':undefined;
      if(lock&&exception)lock=dedicationLock(ctx,allArchetypeFeats(),exception);
      if (lock) reasons.push(lock);
    }
    // Class archetype: only the character who took it at 1st level.
    if (f.sourceId === PALATINE_DEDICATION && !owned && !ctx.owned.has('palatine detective')) reasons.push('Needs the Palatine Detective class archetype, chosen at 1st level');
  } else if (kind === 'archetype' && !f.pre) {
    // Treasure Vault's artifact archetypes publish no prerequisite: the artifact
    // itself grants access, so an ordinary feat slot can't verify them.
    unknown.push('the artifact that grants this archetype');
  }

  let prerequisiteContext=kind==='skill'&&ctx.owned.has('versatile performance')?{...ctx,skills:{...ctx.skills,...Object.fromEntries((['deception','diplomacy','intimidation'] as const).map(sk=>[sk,Math.max(ctx.skills[sk]??0,ctx.skills.performance??0)]))} as CharacterFilterContext['skills']}:ctx;
  if(f.sourceId&&deceptiveTacticsPrerequisiteSources.has(f.sourceId)&&ctx.deceptiveTacticsRank!==undefined){
    prerequisiteContext={...prerequisiteContext,skills:{...prerequisiteContext.skills,deception:Math.max(prerequisiteContext.skills.deception??0,ctx.deceptiveTacticsRank) as ProficiencyRank}};
  }
  const constructRequirement=f.sourceId===ADVANCED_CONSTRUCT_COMPANION?{stage:0,label:'construct companion'}:f.sourceId===INCREDIBLE_CONSTRUCT_COMPANION?{stage:1,label:'Advanced Construct Companion'}:f.sourceId===PARAGON_CONSTRUCT_COMPANION?{stage:2,label:'Incredible Construct Companion'}:undefined;
  const constructProgression=ctx.constructProgression;
  // The pinned Paragon prerequisite uses a shortened label; bind the exact
  // feat chain instead of granting authority through an ambiguous name alias.
  if(constructRequirement&&constructProgression){
    if(!constructProgression.innovation||constructProgression.stage<constructRequirement.stage)reasons.push('Needs '+constructRequirement.label);
  }else if (f.pre) {
    for (const clause of f.pre.split(/;\s*/)) {
      if (!clause.trim()) continue;
      if (waivesAttributes && ATTRIBUTE_MINIMUM.test(clause.trim())) continue;
      const res = prereqClauseStatus(clause, prerequisiteContext);
      if (res.met === false) reasons.push(`Needs ${res.label}`);
      else if (res.met === null) unknown.push(res.label);
    }
  }

  if (reasons.length > 0) return { status: 'blocked', reasons, owned };
  if (special) unknown.unshift(special);
  if (unknown.length > 0)
    return { status: 'check', reasons: unknown.map((u) => (u.startsWith('Special') ? u : `Check: ${u}`)), owned };
  return { status: 'ok', reasons: [], owned };
}

export interface FeatQuery {
  text: string;
  /** Also search rules text, not only names and traits. */
  searchRules: boolean;
  kinds: FeatKind[];
  actions: ActionCostKey[];
  levelMin: number;
  levelMax: number;
  /** Feats must have every one of these traits. */
  traits: string[];
  rarities: Array<'common' | 'uncommon' | 'rare' | 'unique'>;
  /** Limit to one class's feats (by class trait) — or 'any'. */
  className: string | 'any';
  /** Limit to one archetype's feats (dedication + follow-ups) — or 'any'. */
  archetype: string | 'any';
  /** 'eligible' hides blocked feats, 'all' shows everything. */
  eligibility: 'eligible' | 'all';
  hideOwned: boolean;
  remasterOnly: boolean;
  source: SourceFilter;
  sort: 'relevance' | 'name' | 'level-desc' | 'level-asc';
}

export const DEFAULT_FEAT_QUERY: FeatQuery = {
  text: '',
  searchRules: false,
  kinds: [],
  actions: [],
  levelMin: 0,
  levelMax: 20,
  traits: [],
  rarities: [],
  className: 'any',
  archetype: 'any',
  eligibility: 'eligible',
  hideOwned: true,
  remasterOnly: false,
  source: 'all',
  sort: 'relevance',
};

export interface FeatResult {
  feat: CompendiumFeat;
  kind: FeatKind;
  eligibility: FeatEligibility | null;
  score: number;
}

export const isDedicationFeat = (f: CompendiumFeat) => f.t.includes('archetype') && /dedication$/i.test(f.n);
/** Lists that offer class feats keep dedications at the bottom, below every other choice. */
export const dedicationsLast = (a: CompendiumFeat, b: CompendiumFeat) => Number(isDedicationFeat(a)) - Number(isDedicationFeat(b));

export function filterFeats(
  query: FeatQuery,
  ctx: CharacterFilterContext | null,
  opts: { pool?: CompendiumFeat[]; slotLevel?: number; ignoreDedicationLock?: boolean; freeArchetype?: FreeArchetypeRule } = {}
): FeatResult[] {
  const tokens = tokenizeSearch(query.text);
  const pool = opts.pool ?? listCompendiumFeats();
  const out: FeatResult[] = [];
  for (const raw of pool) {
    const f=query.archetype!=='any'||query.kinds.includes('archetype')&&!query.kinds.includes('class')?additionalArchetypeFeat(raw):additionalForOwner(raw,ctx);
    if (f.l < query.levelMin || f.l > query.levelMax) continue;
    const kind = featKind(f);
    if (query.kinds.length && !query.kinds.includes(kind)) continue;
    if (query.actions.length && !query.actions.includes(actionCostKey(f.a))) continue;
    if (query.traits.length && !query.traits.every((t) => f.t.includes(t))) continue;
    if (query.rarities.length && !query.rarities.includes((f.ra ?? 'common') as FeatQuery['rarities'][number])) continue;
    if (query.remasterOnly && !f.rm) continue;
    if (!matchesSource(f.src, query.source)) continue;
    if (query.className !== 'any' && !f.t.includes(query.className.toLowerCase())) continue;
    if (query.archetype !== 'any' && (featArchetype(f) ?? '').toLowerCase() !== query.archetype.toLowerCase()) continue;
    const score = searchScore(tokens, f.n, query.searchRules ? f.d : undefined, `${f.t.join(' ')} ${f.pre ?? ''}`);
    if (score < 0) continue;
    const eligibility = ctx ? checkFeatEligibility(f, ctx, opts) : null;
    if (eligibility) {
      if (query.hideOwned && eligibility.owned && !isRepeatableFeat(f)) continue;
      if (query.eligibility === 'eligible' && eligibility.status === 'blocked') continue;
    }
    out.push({ feat: f, kind, eligibility, score });
  }
  const byName = (a: FeatResult, b: FeatResult) => a.feat.n.localeCompare(b.feat.n);
  out.sort((a, b) => {
    if (query.sort === 'name') return byName(a, b);
    if (query.sort === 'level-desc') return b.feat.l - a.feat.l || byName(a, b);
    if (query.sort === 'level-asc') return a.feat.l - b.feat.l || byName(a, b);
    // relevance: search score, then eligible-before-check, then higher level (more impactful), then name
    const elig = (r: FeatResult) => (r.eligibility?.status === 'ok' ? 0 : r.eligibility?.status === 'check' ? 1 : 2);
    return b.score - a.score || elig(a) - elig(b) || b.feat.l - a.feat.l || byName(a, b);
  });
  return out;
}

/** Archetype names that have a dedication in the compendium. */
export function listArchetypeNames(): string[] {
  return allArchetypeFeats()
    .filter((f) => /dedication$/i.test(f.n))
    .map((f) => f.n.replace(/ Dedication$/i, ''))
    .sort((a, b) => a.localeCompare(b));
}
