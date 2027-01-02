import type { AttributeKey, ProficiencyRank, SkillKey, WeaponGroup } from '../types/pf2e';
import type { WeaponProficiencyCategory } from './pf2eClassProgression';
import { ALL_SKILLS } from './pf2eRules';
import {listCompendiumSpells,lookupCompendiumSpell,normalizeRulesName} from './pf2eRulesCompendium';
import {isDniCompendiumSpell} from './compendium/contentDni';
import {
  findDedication,
  type DedicationDefinition,
  type DedicationOption,
  type SpellTradition,
} from '../data/archetypes/dedications';

/**
 * Applies archetype dedication grants (skills, armor and weapon training,
 * granted abilities, spellcasting, companions) to a native builder character.
 * A dedication counts whether it fills a class feat slot or a Free Archetype slot.
 */

/** Player decisions for one dedication, stored on the builder draft by dedication name. */
export interface DedicationChoice {
  option?: string;
  /** Skill picks, consumed in the order the dedication asks for them. */
  skills?: SkillKey[];
  tradition?: SpellTradition;
  ability?: AttributeKey;
  cantrips?: string[];
  /** Ranked spells learned with its Basic, Expert and Master Spellcasting feats, by rank. */
  spells?: Record<number, string[]>;
  signatures?: string[];
  /** Bonus skill feat (Rogue Dedication). */
  feat?: string;
}
export type DedicationChoices = Record<string, DedicationChoice>;

export interface DedicationSkillPick {
  label: string;
  options: SkillKey[];
  chosen: SkillKey;
  /** True when no choice was saved and the first legal skill was used. */
  defaulted: boolean;
}

export interface DedicationSpellcastingResult {
  dedication: string;
  className: string;
  tradition: SpellTradition;
  castingType: 'prepared' | 'spontaneous';
  ability: AttributeKey;
  cantripsKnown: number;
  cantripsPrepared?: number;
  cantrips: string[];
}

export interface AppliedDedication {
  def: DedicationDefinition;
  level: number;
  option?: DedicationOption;
  skillPicks: DedicationSkillPick[];
  classDC?: { attribute: AttributeKey; dc: number };
  /** Rogue Dedication: the chosen bonus skill feat, if valid. */
  bonusSkillFeat?: string;
  /** Psychic Dedication: what its casting is recognized by (rules/spellcasting/archetypePsychic.ts). */
  psi?: { ability: AttributeKey; cantrip: string };
  /** Why the dedication does nothing (e.g. your own class's dedication). */
  blocked?: string;
}

export interface DedicationResult {
  applied: AppliedDedication[];
  /** Final skill ranks after dedications (only raised, never lowered). */
  skillRanks: Record<SkillKey, ProficiencyRank>;
  lores: string[];
  /** Armor categories trained by dedications, with their rank. */
  armor: Partial<Record<'light' | 'medium' | 'heavy', ProficiencyRank>>;
  martialWeapons: boolean;
  unarmedTrained: boolean;
  fistD6: boolean;
  lethalUnarmed: boolean;
  familiarityGroups: Set<WeaponGroup>;
  twoHandedMeleeFamiliarity: boolean;
  grants: { name: string; dedication: string; level: number; category?: 'Skill' }[];
  focusSpells: { name: string; tradition: SpellTradition; ability: AttributeKey; dedication: string }[];
  spellcasting: DedicationSpellcastingResult[];
  companions: { kind: 'animal_companion' | 'mount' | 'familiar'; dedication: string }[];
  languages: string[];
}

export interface DedicationInput {
  className: string;
  level: number;
  /** Dedication feats in the order taken, with the level of the slot they fill. */
  feats: { name: string; level: number }[];
  baseSkillRanks: Record<SkillKey, ProficiencyRank>;
  attributes: Record<AttributeKey, number>;
  /** Class armor rank for the categories the class trains (after level bumps). */
  classArmorRank: ProficiencyRank;
  /** Feats and abilities already owned without dedications (lowercase). */
  owned: Set<string>;
  hasFamiliar: boolean;
  hasSlotSpellcasting: boolean;
  choices?: DedicationChoices;
  cantripPool: (tradition: SpellTradition) => string[];
  /** Validates a bonus skill feat choice; returns the canonical name or undefined. */
  validSkillFeat?: (name: string) => string | undefined;
}

/** Armor categories each class trains at 1st level (Foundry class items). Clerics gain theirs from doctrine. */
const CLASS_ARMOR: Record<string, Array<'light' | 'medium' | 'heavy'>> = {
  alchemist: ['light', 'medium'], animist: ['light', 'medium'], barbarian: ['light', 'medium'], bard: ['light'],
  champion: ['light', 'medium', 'heavy'], cleric: [], commander: ['light', 'medium', 'heavy'], druid: ['light', 'medium'],
  exemplar: ['light', 'medium'], fighter: ['light', 'medium', 'heavy'], guardian: ['light', 'medium', 'heavy'],
  gunslinger: ['light', 'medium'], inventor: ['light', 'medium'], investigator: ['light'], kineticist: ['light'],
  magus: ['light', 'medium'], monk: [], necromancer: ['light'], oracle: ['light'], psychic: [], ranger: ['light', 'medium'],
  rogue: ['light'], runesmith: ['light', 'medium'], sorcerer: [], summoner: [], swashbuckler: ['light'],
  thaumaturge: ['light', 'medium'], witch: [], wizard: [],
};

export function classArmorCategories(className: string): Array<'light' | 'medium' | 'heavy'> | undefined {
  return CLASS_ARMOR[className.trim().toLowerCase()];
}

/** Dedication feats among a character's feats, in slot-level order. */
export function dedicationFeatsOf(feats: { name: string; level: number }[]) {
  return feats
    .filter((f) => findDedication(f.name))
    .sort((a, b) => a.level - b.level);
}

const ALL_SKILL_KEYS = ALL_SKILLS.map((s) => s.key);
const bestAttribute = (attrs: Record<AttributeKey, number>, keys: AttributeKey[]) =>
  keys.reduce((best, k) => ((attrs[k] ?? 0) > (attrs[best] ?? 0) ? k : best), keys[0]);

const PSYCHIC_DEDICATION = 'OW3W2vMARiojda7e';
/** The cantrips a dedication lets you choose from: a psychic's are the standard ones of the conscious mind. */
export const dedicationPool = (def: DedicationDefinition, option: DedicationOption | undefined, tradition: SpellTradition): string[] =>
  def.foundryId === PSYCHIC_DEDICATION ? (option?.cantrips ?? []).filter((n) => !isDniCompendiumSpell(lookupCompendiumSpell(n) ?? { n })) : dedicationCantripChoices(tradition, def.foundryId === 'oyLkqhDGwGGj40ME');

/** Published Eldritch Archer cantrips require a spell attack roll and a
 * common source in the selected tradition. Use the same choices in the UI. */
export function dedicationCantripChoices(tradition:SpellTradition,attackOnly=false):string[]{
  return [...new Set(listCompendiumSpells(s=>!!s.sourceId&&s.r===0&&!s.fo&&(!attackOnly||!!s.atk)&&s.tr.includes(tradition)&&(!s.ra||s.ra==='common')).map(s=>s.n))];
}
export function dedicationAttackCantrips(tradition:SpellTradition):string[]{
  return dedicationCantripChoices(tradition,true);
}

export function resolveDedications(input: DedicationInput): DedicationResult {
  const ranks = { ...input.baseSkillRanks };
  const result: DedicationResult = {
    applied: [], skillRanks: ranks, lores: [], armor: {}, martialWeapons: false, unarmedTrained: false,
    fistD6: false, lethalUnarmed: false, familiarityGroups: new Set(), twoHandedMeleeFamiliarity: false,
    grants: [], focusSpells: [], spellcasting: [], companions: [], languages: [],
  };
  const owned = new Set(input.owned);
  const lvl = input.level;
  const classKey = input.className.trim().toLowerCase();
  const classArmor = new Set(CLASS_ARMOR[classKey] ?? []);

  for (const feat of dedicationFeatsOf(input.feats)) {
    const def = findDedication(feat.name)!;
    const choice = input.choices?.[def.name] ?? {};
    const applied: AppliedDedication = { def, level: feat.level, skillPicks: [] };
    result.applied.push(applied);
    if (def.className && def.className.toLowerCase() === classKey) {
      applied.blocked = `You can't take the ${def.className} Dedication as a ${def.className}.`;
      continue;
    }
    const priorOption=def.name==='Sorcerer Dedication'&&choice.option==='Draconic'&&choice.tradition
      ? 'Draconic ('+choice.tradition[0].toUpperCase()+choice.tradition.slice(1)+')':choice.option;
    const option = def.option ? def.option.choices.find((o) => o.name === priorOption) ?? def.option.choices[0] : undefined;
    applied.option = option;

    // Skills -------------------------------------------------------------
    const picks = choice.skills ?? [];
    const pick = (label: string, options: SkillKey[]): SkillKey | undefined => {
      if (!options.length) return undefined;
      const saved = picks[applied.skillPicks.length];
      const chosen = saved && options.includes(saved) ? saved : options[0];
      applied.skillPicks.push({ label, options, chosen, defaulted: chosen !== saved });
      return chosen;
    };
    const untrained = (keys: SkillKey[] = ALL_SKILL_KEYS) => keys.filter((k) => !ranks[k]);
    const train = (k: SkillKey | undefined) => { if (k && !ranks[k]) ranks[k] = 2; };
    const trainOrFallback = (k: SkillKey) => {
      if (!ranks[k]) ranks[k] = 2;
      else train(pick(`Already trained in ${title(k)}: any skill`, untrained()));
    };
    for (const g of def.skills ?? []) {
      switch (g.kind) {
        case 'train': trainOrFallback(g.skill); break;
        case 'trainAny': train(pick(g.label ?? 'Any skill', untrained())); break;
        case 'trainChoice': train(pick(g.label, untrained())); break;
        case 'trainOneOf': {
          const open = untrained(g.options);
          if (open.length === 1) train(open[0]);
          else if (open.length > 1) train(pick(g.options.map(title).join(' or '), open));
          else train(pick(`Already trained in ${g.options.map(title).join(' and ')}: any skill`, untrained()));
          break;
        }
        case 'trainOption': {
          const own = option?.skills ?? [];
          if (g.orSkill) {
            const opts = [g.orSkill, ...own].filter((k, i, a) => a.indexOf(k) === i);
            const open = untrained(opts);
            if (open.length === 1) train(open[0]);
            else if (open.length > 1) train(pick(opts.map(title).join(' or '), open));
            else train(pick('Already trained in both: any skill', untrained()));
          } else if (!own.length) {
            train(pick(`${option?.name ?? def.option?.label ?? 'Option'} skill`, untrained()));
          } else {
            for (const k of own) trainOrFallback(k);
          }
          break;
        }
        case 'expert': {
          const r: ProficiencyRank = g.legendaryAt && lvl >= g.legendaryAt ? 8 : g.masterAt && lvl >= g.masterAt ? 6 : 4;
          ranks[g.skill] = Math.max(ranks[g.skill] ?? 0, r) as ProficiencyRank;
          break;
        }
        case 'trainOrExpert':
          ranks[g.skill] = Math.max(ranks[g.skill] ?? 0, ranks[g.skill] ? 4 : 2) as ProficiencyRank;
          break;
        case 'trainOrExpertAny':
        case 'trainOrExpertOneOf': {
          const any=g.kind==='trainOrExpertAny';
          const options=any?ALL_SKILL_KEYS:g.preferUntrained&&untrained(g.options).length?untrained(g.options):g.options;
          const k = pick(any?'Skill training or expertise':options.map(title).join(' or '), options);
          if (k) ranks[k] = Math.max(ranks[k] ?? 0, ranks[k] ? 4 : 2) as ProficiencyRank;
          break;
        }
      }
    }
    for (const lore of def.lores ?? []) if (!result.lores.includes(lore)) result.lores.push(lore);
    for (const lang of def.languages ?? []) if (!result.languages.includes(lang)) result.languages.push(lang);

    // Defenses and weapons ---------------------------------------------
    if (def.armor === 'light' && !classArmor.has('light')) result.armor.light = Math.max(result.armor.light ?? 0, 2) as ProficiencyRank;
    if (def.armor === 'sentinel' && def.foundryId!=='8foxmfC6FFT3oYpV') {
      const has = (c: 'light' | 'medium') => classArmor.has(c) || (result.armor[c] ?? 0) > 0;
      // Expertise follows class armor proficiency; unarmored-only classes reach expert at 13th.
      const scaled: ProficiencyRank = classArmor.size
        ? (Math.max(2, input.classArmorRank) as ProficiencyRank)
        : lvl >= 13 ? (Math.max(2, Math.min(4, input.classArmorRank)) as ProficiencyRank) : 2;
      const cats: Array<'light' | 'medium' | 'heavy'> = has('light') && has('medium') ? ['heavy'] : ['light', 'medium'];
      for (const c of cats) if (!classArmor.has(c)) result.armor[c] = Math.max(result.armor[c] ?? 0, scaled) as ProficiencyRank;
    }
    if (def.martialWeapons) result.martialWeapons = true;
    if (def.unarmedTrained) result.unarmedTrained = true;
    if (def.fistD6) result.fistD6 = true;
    if (def.lethalUnarmed) result.lethalUnarmed = true;
    for (const g of def.familiarity?.groups ?? []) result.familiarityGroups.add(g);
    if (def.familiarity?.twoHandedMelee) result.twoHandedMeleeFamiliarity = true;

    // Granted abilities --------------------------------------------------
    const replaced = new Set<string>();
    for (const alt of def.grantsIfOwned ?? []) {
      const have = owned.has(alt.owned.toLowerCase()) || (alt.owned === 'Familiar' && input.hasFamiliar);
      if (!have) continue;
      result.grants.push({ name: alt.grant, dedication: def.name, level: feat.level });
      owned.add(alt.grant.toLowerCase());
      if (alt.instead) replaced.add(alt.owned);
    }
    for (const name of def.grants ?? []) {
      if (owned.has(name.toLowerCase())) continue;
      result.grants.push({ name, dedication: def.name, level: feat.level });
      owned.add(name.toLowerCase());
    }
    if (def.bonusSkillFeat && choice.feat) {
      const bonus = input.validSkillFeat ? input.validSkillFeat(choice.feat) : choice.feat;
      if (bonus && !owned.has(bonus.toLowerCase())) {
        applied.bonusSkillFeat = bonus;
        result.grants.push({ name: bonus, dedication: def.name, level: feat.level, category: 'Skill' });
        owned.add(bonus.toLowerCase());
      }
    }
    if (def.foundryId==='Ze9vb0wlRmWWqnXC' && option && !input.owned.has('qi spells'))
      result.focusSpells.push({name:option.name,tradition:'occult',ability:'wis',dedication:def.name});
    if (def.focusSpells) for (const name of def.focusSpells.names)
      result.focusSpells.push({ name, tradition: def.focusSpells.tradition, ability: def.focusSpells.ability, dedication: def.name });
    if (def.companion && !(def.companion === 'familiar' && replaced.has('Familiar'))) {
      result.companions.push({ kind: def.companion, dedication: def.name });
    }

    if (def.classDC) {
      const attribute = choice.ability && def.classDC.includes(choice.ability) ? choice.ability : bestAttribute(input.attributes, def.classDC);
      applied.classDC = { attribute, dc: 10 + lvl + 2 + (input.attributes[attribute] ?? 0) };
    }

    // Spellcasting -------------------------------------------------------
    const sc = def.spellcasting;
    if (sc && !(sc.onlyWithoutSlots && input.hasSlotSpellcasting)) {
      const chosenTradition = (['arcane','divine','occult','primal'] as const).find(t=>t===choice.tradition&&(!sc.traditionAbilities||sc.traditionAbilities[t]));
      const tradition: SpellTradition =
        sc.tradition === 'option' ? option?.tradition ?? chosenTradition ?? 'arcane'
        : sc.tradition === 'choice' ? chosenTradition ?? 'arcane'
        : sc.tradition;
      const abilities = Array.isArray(sc.ability) ? sc.ability : [sc.ability];
      const ability = sc.traditionAbilities?.[tradition] ?? (choice.ability && abilities.includes(choice.ability) ? choice.ability : bestAttribute(input.attributes, abilities));
      const attackOnly=def.foundryId==='oyLkqhDGwGGj40ME';
      const psi = def.foundryId===PSYCHIC_DEDICATION;
      const catalog = psi ? dedicationPool(def,option,tradition) : dedicationCantripChoices(tradition,attackOnly);
      // Preserve recommended defaults without restricting legal player picks.
      const legal = new Map(catalog.map(n=>[normalizeRulesName(n),n]));
      const preferred = psi ? [] : input.cantripPool(tradition).flatMap(n=>{
        const exact=legal.get(normalizeRulesName(n));return exact?[exact]:[];
      });
      const pool = [...new Set([...preferred,...catalog])];
      // Resolve saved selections against the same eligible pool as the UI.
      // Stale cross-tradition choices and duplicate aliases cannot grant spells.
      const eligible = new Map(pool.map(n=>[normalizeRulesName(n),n]));
      const picked = [...new Set((choice.cantrips ?? []).flatMap(n=>{
        const exact=typeof n==='string'?eligible.get(normalizeRulesName(n)):undefined;
        return exact?[exact]:[];
      }))].slice(0, sc.cantripsKnown);
      const cantrips = [...picked, ...[...eligible.values()].filter(n=>!picked.includes(n))].slice(0,sc.cantripsKnown);
      if (psi && cantrips[0]) applied.psi = { ability, cantrip: cantrips[0] };
      result.spellcasting.push({
        dedication: def.name, className: def.className ?? def.name.replace(/ Dedication$/, ''), tradition,
        castingType: sc.castingType, ability, cantripsKnown: sc.cantripsKnown, cantripsPrepared: sc.cantripsPrepared, cantrips,
      });
    }
  }
  return result;
}

/** Weapon proficiency category after dedication familiarity (martial→simple, advanced→martial). */
export function familiarCategory(
  res: Pick<DedicationResult, 'familiarityGroups' | 'twoHandedMeleeFamiliarity'>,
  item: { category: WeaponProficiencyCategory; group: WeaponGroup; hands: number; isRanged: boolean; traits: string[] }
): WeaponProficiencyCategory {
  const familiar = res.familiarityGroups.has(item.group)
    || (res.twoHandedMeleeFamiliarity && !item.isRanged && (item.hands === 2 || item.traits.some((t) => /^two-hand/i.test(t))));
  if (!familiar) return item.category;
  return item.category === 'martial' ? 'simple' : item.category === 'advanced' ? 'martial' : item.category;
}

/** One-line description of the choices and class DC applied for a dedication, for the feat's "extra" field. */
export function dedicationExtra(a: AppliedDedication): string | undefined {
  if (a.blocked) return a.blocked;
  const parts: string[] = [];
  if (a.option && a.def.option) parts.push(`${a.def.option.label}: ${a.option.name}`);
  if (a.psi) parts.push(`Ability: ${a.psi.ability}`, `Psi cantrip: ${a.psi.cantrip}`);
  if (a.skillPicks.length) parts.push(`Skills: ${a.skillPicks.map((p) => title(p.chosen)).join(', ')}`);
  if (a.bonusSkillFeat) parts.push(`Skill feat: ${a.bonusSkillFeat}`);
  if (a.classDC) parts.push(`${a.def.className} class DC ${a.classDC.dc}`);
  return parts.length ? parts.join(' · ') : undefined;
}

function title(k: string) {
  return k.charAt(0).toUpperCase() + k.slice(1);
}
