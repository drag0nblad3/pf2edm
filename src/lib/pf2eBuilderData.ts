import {
  AttributeKey,
  CharacterSheet,
  CompanionKind,
  CompanionProfile,
  ConsumableItem,
  ImportedFeat,
  PfsFaction,
  ProficiencyRank,
  SaveKey,
  ShieldProfile,
  SkillKey,
  SpellEntry,
  SpellcasterProfile,
  WeaponAttack,
  WeaponGroup,
} from '../types/pf2e';
import { ALL_SKILLS } from './pf2eRules';
import { ragingIntimidationGrantsGlare } from './playerRules';
import { classifyImportedFeat, resolveSpellEntry } from './pf2eCompendium';
import { createAnimalCompanion, acquireNativeEidolon, createFamiliar } from './pf2eCompanions';
import { getClassFistDie, getClassProgressionProfile, getReviewedEarlyClericRanks, getClassWeaponRank, getWeaponSpecializationBonus, isFighterWeaponGroup, type WeaponProficiencyCategory } from './pf2eClassProgression';
import { auditClassFeatSlots, classFeatSlots, subclassFeatGrants, reviewedDoctrineShieldGrant } from './classFeatSlots';
import { classGrantsShieldBlock } from './rules/imports/actionGrants';
import { auditGeneralFeatSlots } from './generalFeatSlots';
import { nativeBuilderSpeedBonus, observeBuilderLandSpeed, type NativeBuilderLandSpeedObservation } from './rules/integration/reviewedDerivedSpeed';
import { applyClassSpellRules, cantripExpansionBonus } from './spellcasting';
import { lookupCompendiumFeat } from './pf2eRulesCompendium';
import { canonicalFeatName, featKind } from './rulesFilter';
import { ancestryFeatWeapons, nativeAncestryWeaponRank, ancestryTrainingPlan, resolveAncestrySkillChoices, mergeAncestryLores, resolveGeneralTraining, resolveGnomeObsession, ancestryFeatInnateCasters, type AncestryMagicChoices } from './ancestryFeatEffects';
import { fixedHeritageFeats, fixedHeritageSkills, heritageAncestryHp, heritageNaturalWeapons, heritageInnateCaster, type HeritageMagicChoice } from './ancestryHeritageRules';
import { auditAncestryFeatSlots, ancestryLanguagePlan, resolveAncestryVision, validAncestryBoosts } from './ancestryFeatSlots';
import { defaultAncestrySize } from './rules/combat/gridGeometry';
import { classArmorCategories, dedicationExtra, familiarCategory, resolveDedications, type DedicationChoices, type DedicationResult } from './archetypeDedications';
import { findDedication, GRANTED_ABILITY_NOTES } from '../data/archetypes/dedications';

import type { AncestryOption, BackgroundOption, ClassOption, WeaponCatalogItem, ArmorCatalogItem, ShieldCatalogItem } from '../data/characterBuilder/types';
export type { AncestryOption, BackgroundOption, ClassOption, WeaponCatalogItem, ArmorCatalogItem, ShieldCatalogItem } from '../data/characterBuilder/types';
import { BUILDER_ANCESTRIES } from '../data/characterBuilder/ancestries';
export { BUILDER_ANCESTRIES };
import { BUILDER_BACKGROUNDS } from '../data/characterBuilder/backgrounds';
export { BUILDER_BACKGROUNDS };
import { BUILDER_CLASSES } from '../data/characterBuilder/classes';
export { BUILDER_CLASSES };
import { WEAPON_CATALOG, ARMOR_CATALOG, SHIELD_CATALOG } from '../data/characterBuilder/equipment';
export { WEAPON_CATALOG, ARMOR_CATALOG, SHIELD_CATALOG };
import { SPELL_POOL_BY_TRADITION } from '../data/characterBuilder/spellPools';
export { SPELL_POOL_BY_TRADITION };

export interface CharacterBuilderDraft {
  name: string;
  level: number;
  faction: PfsFaction;
  ancestryName: string;
  heritageName: string;
  heritageMagic?: HeritageMagicChoice;
  ancestryMagicChoices?: AncestryMagicChoices;
  generalTrainingChoice?: string;
  gnomeObsessionLore?: string;
  heritageSkillChoice?: SkillKey;
  naturalSkillChoices?: SkillKey[];
  additionalLanguages?: string[];
  useAlternateAncestryBoosts: boolean;
  ancestryFreeBoosts: AttributeKey[];
  backgroundName: string;
  backgroundFixedBoost: AttributeKey;
  backgroundFreeBoost: AttributeKey;
  className: string;
  subclassName: string;
  keyAbility: AttributeKey;
  freeBoostsLvl1: AttributeKey[];
  freeBoostsLvl5: AttributeKey[];
  /** Boosts at 10, 15 and 20; when unset the level 5 picks are reused. */
  freeBoostsLvl10?: AttributeKey[];
  freeBoostsLvl15?: AttributeKey[];
  freeBoostsLvl20?: AttributeKey[];
  trainedSkills: SkillKey[];
  selectedFeats: string[];
  /** Explicit archive source selections occupying an actual general-feat slot. */
  reviewedGeneralChoices?: {slotLabel:string;documentId:string}[];
  /** Feats taken with Free Archetype slots, in slot order (2nd, 4th, 6th ... level). */
  freeArchetypeFeats?: string[];
  /** Explicit Fighter Weapon Mastery selection, independent of equipped weapon. */
  fighterWeaponGroup?: WeaponGroup;
  /** Choices made for archetype dedications (option, skills, cantrips), keyed by dedication name. */
  dedicationChoices?: DedicationChoices;
  primaryWeaponId: string;
  secondaryWeaponId: string;
  armorId: string;
  shieldId: string;
  selectedCantrips: string[];
  selectedRank1Spells: string[];
  selectedRank2Spells: string[];
  selectedRank3Spells: string[];
  selectedRank4Spells?: string[];
  selectedRank5Spells?: string[];
  attachCompanion: boolean;
  companionKind: CompanionKind;
  companionSubtype: string;
  companionName: string;
  companionMature: boolean;
  companionMount: boolean;
  physicalDescription: string;
  backgroundSummary: string;
  personalHooks: string;
}

export function resolveClassTradition(
  cls: ClassOption,
  subclassName: string
): 'arcane' | 'divine' | 'occult' | 'primal' | undefined {
  const sub = subclassName.toLowerCase();
  if (sub.includes('divine')) return 'divine';
  if (sub.includes('primal')) return 'primal';
  if (sub.includes('occult')) return 'occult';
  if (sub.includes('arcane')) return 'arcane';
  if (cls.name === 'Summoner') {
    if (sub.includes('beast')) return 'primal';
    if (sub.includes('angel')) return 'divine';
    if (sub.includes('phantom')) return 'occult';
    return 'arcane';
  }
  return cls.tradition;
}

export function computeDraftAttributes(draft: CharacterBuilderDraft): Record<AttributeKey, number> {
  const mods: Record<AttributeKey, number> = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
  const anc = BUILDER_ANCESTRIES.find((a) => a.name === draft.ancestryName) ?? BUILDER_ANCESTRIES[0];

  // Step 1: Ancestry
  if (draft.useAlternateAncestryBoosts) {
    for (const k of validAncestryBoosts(draft.ancestryFreeBoosts,[],2)) mods[k] += 1;
  } else {
    for (const k of anc.fixedBoosts) mods[k] += 1;
    if (anc.flaw) mods[anc.flaw] -= 1;
    for (const k of validAncestryBoosts(draft.ancestryFreeBoosts,anc.fixedBoosts,anc.freeBoosts)) mods[k] += 1;
  }

  // Step 2: Background (2 unique boosts)
  mods[draft.backgroundFixedBoost] += 1;
  if (draft.backgroundFreeBoost !== draft.backgroundFixedBoost) {
    mods[draft.backgroundFreeBoost] += 1;
  }

  // Step 3: Class Key Ability
  mods[draft.keyAbility] += 1;

  // Step 4: 4 Free Level 1 Boosts (unique)
  for (const k of Array.from(new Set(draft.freeBoostsLvl1)).slice(0, 4)) {
    mods[k] = Math.min(4, mods[k] + 1);
  }

  // Step 5: Boosts at 5, 10, 15 and 20 (4 distinct each). A boost to an attribute already at +4 or more
  // is a partial boost: two partial boosts make +1 (Player Core).
  const partial: Record<AttributeKey, number> = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
  const tiers: Array<[number, AttributeKey[] | undefined]> = [
    [5, draft.freeBoostsLvl5],
    [10, draft.freeBoostsLvl10 ?? draft.freeBoostsLvl5],
    [15, draft.freeBoostsLvl15 ?? draft.freeBoostsLvl5],
    [20, draft.freeBoostsLvl20 ?? draft.freeBoostsLvl5],
  ];
  for (const [tierLevel, picks] of tiers) {
    if (draft.level < tierLevel) continue;
    for (const k of Array.from(new Set(picks ?? [])).slice(0, 4)) {
      if (mods[k] < 4) mods[k] += 1;
      else if (++partial[k] % 2 === 0) mods[k] += 1;
    }
  }

  return mods;
}

export function createRecommendedDraft(className = 'Fighter', level = 2): CharacterBuilderDraft {
  const cls = BUILDER_CLASSES.find((c) => c.name === className) ?? BUILDER_CLASSES[0];
  const key = cls.keyAbilities[0];
  const anc = BUILDER_ANCESTRIES[0]; // Human (2 free)
  const bg =
    BUILDER_BACKGROUNDS.find((b) => b.boostOptions.includes(key)) ?? BUILDER_BACKGROUNDS[0];
  const bgFixed = bg.boostOptions.includes(key) ? key : bg.boostOptions[0];
  const secondaryPriority: AttributeKey[] = (['con', 'dex', 'wis', 'str', 'cha', 'int'] as AttributeKey[]).filter(
    (k) => k !== key && k !== bgFixed
  );
  const bgFree = secondaryPriority[0];
  const ancFree: AttributeKey[] = [key, secondaryPriority[0]];
  const lvl1Boosts: AttributeKey[] = [key, secondaryPriority[0], secondaryPriority[1], secondaryPriority[2]];
  const lvl5Boosts: AttributeKey[] = [key, secondaryPriority[0], secondaryPriority[1], secondaryPriority[2]];

  const trad = resolveClassTradition(cls, cls.subclasses[0]);
  const spellPool = trad ? SPELL_POOL_BY_TRADITION[trad] : null;
  const isSummoner = cls.name === 'Summoner';
  const isWitch = cls.name === 'Witch';

  return {
    name: '',
    level,
    faction: 'Grand Archive',
    ancestryName: anc.name,
    heritageName: anc.heritages[0].name,
    useAlternateAncestryBoosts: false,
    ancestryFreeBoosts: ancFree,
    backgroundName: bg.name,
    backgroundFixedBoost: bgFixed,
    backgroundFreeBoost: bgFree,
    className: cls.name,
    subclassName: cls.subclasses[0],
    keyAbility: key,
    freeBoostsLvl1: lvl1Boosts,
    freeBoostsLvl5: lvl5Boosts,
    trainedSkills: Array.from(new Set([...cls.autoSkills, bg.trainedSkill])),
    selectedFeats: cls.recommendedFeats.filter(name => {
      const feat = lookupCompendiumFeat(name);
      return feat && featKind(feat) === 'class' && feat.l <= level && feat.t.includes(cls.name.toLowerCase()) && !feat.pre;
    }).filter(name => !subclassFeatGrants(cls.name, cls.subclasses[0]).some(g => canonicalFeatName(g) === canonicalFeatName(name)))
      .slice(0, Math.min(2, classFeatSlots({className:cls.name,subclassName:cls.subclasses[0],ancestryName:anc.name,level,selectedFeats:[]}).filter(s => s.restriction !== 'impulse').length)),
    fighterWeaponGroup: cls.name === 'Fighter' ? 'sword' : undefined,
    primaryWeaponId: cls.defaultWeaponId,
    secondaryWeaponId: cls.defaultSecondaryWeaponId ?? '',
    armorId: cls.defaultArmorId,
    shieldId: cls.defaultShieldId,
    selectedCantrips: spellPool ? spellPool.cantrips.slice(0, 5) : [],
    selectedRank1Spells: spellPool ? spellPool.rank1.slice(0, cls.isBoundedCaster ? 2 : 3) : [],
    selectedRank2Spells: spellPool && level >= 3 ? spellPool.rank2.slice(0, 2) : [],
    selectedRank3Spells: spellPool && level >= 5 ? spellPool.rank3.slice(0, 2) : [],
    attachCompanion: isSummoner || isWitch || cls.subclasses[0].includes('Animal Order'),
    companionKind: isSummoner ? 'eidolon' : isWitch ? 'familiar' : 'animal_companion',
    companionSubtype: isSummoner ? 'Dragon Eidolon' : 'Wolf',
    companionName: isSummoner ? 'Aurex' : isWitch ? 'Pip' : 'Fang',
    companionMature: level >= 4,
    companionMount: false,
    physicalDescription: '',
    backgroundSummary: '',
    personalHooks: '',
  };
}

export function buildCharacterSheetFromDraft(draft: CharacterBuilderDraft,
  onLandSpeed?: (observation: NativeBuilderLandSpeedObservation)=>void,
  onDedications?: (result: DedicationResult)=>void): CharacterSheet {
  const lvl = Math.max(1, Math.min(20, draft.level));
  const prog = getClassProgressionProfile(draft.className);
  // Proficiency rank at this level: the starting rank plus one step for each class-feature bump reached.
  const rankAt = (start: ProficiencyRank, bumps: number[]): ProficiencyRank =>
    Math.min(8, start + 2 * bumps.filter((b) => b <= lvl).length) as ProficiencyRank;
  const anc = BUILDER_ANCESTRIES.find((a) => a.name === draft.ancestryName) ?? BUILDER_ANCESTRIES[0];
  const heritage = anc.heritages.find((h) => h.name === draft.heritageName) ?? anc.heritages[0];
  const bg = BUILDER_BACKGROUNDS.find((b) => b.name === draft.backgroundName) ?? BUILDER_BACKGROUNDS[0];
  const cls = BUILDER_CLASSES.find((c) => c.name === draft.className) ?? BUILDER_CLASSES[0];
  const mods = computeDraftAttributes(draft);


  // Feats
  const feats: ImportedFeat[] = [];
  const seen = new Set<string>();
  const addFeat = (name: string, category: ImportedFeat['category'], level: number, slot?: string) => {
    if (!name) return;
    const key = canonicalFeatName(name);
    if (seen.has(key)) return;
    seen.add(key);
    feats.push({...classifyImportedFeat(name, category, level), ...(slot ? {slot} : {})});
  };
  const directShieldGrant = classGrantsShieldBlock(cls.name,lvl);
  const doctrineShieldGrant = reviewedDoctrineShieldGrant(draft.className,draft.subclassName,lvl);
  for (const name of cls.autoFeats) {
    if (name === 'Shield Block') continue;
    const featureLevel = name === 'Bravery' ? 3 : 1;
    if (featureLevel <= lvl) addFeat(name, 'Feature', featureLevel);
  }
  if (cls.name==='Sorcerer') addFeat('Sorcerous Potency','Feature',1);
  if (cls.name==='Monk') addFeat('Powerful Fist','Feature',1);
  if (lvl>=3&&cls.name==='Monk') {
    addFeat('Incredible Movement','Feature',3);
    addFeat('Mystic Strikes','Feature',3);
  }
  if (lvl>=3&&cls.name==='Barbarian') addFeat('Furious Footfalls','Feature',3);
  if (lvl>=3&&cls.name==='Rogue') addFeat('Deny Advantage','Feature',3);
  if (lvl>=3&&cls.name==='Investigator') addFeat('Keen Recollection','Feature',3);
  if (directShieldGrant) addFeat('Shield Block','Feature',1);
  if (doctrineShieldGrant) addFeat(doctrineShieldGrant.name,'Feature',doctrineShieldGrant.minLevel,'Subclass grant');
  for (const name of subclassFeatGrants(cls.name,draft.subclassName)) addFeat(name, 'Feature', 1, 'Subclass grant');
  addFeat(bg.bonusFeat, 'Skill', 1);
  for(const name of fixedHeritageFeats(anc.name,heritage.name))addFeat(name,'Feature',1,'Heritage grant');
  const generalAudit = auditGeneralFeatSlots(draft,feats.map(f=>f.name));
  const paragon = [...generalAudit.assigned.keys()].some(i=>canonicalFeatName(draft.selectedFeats[i])==='ancestral paragon');
  const ancestryAudit = auditAncestryFeatSlots(draft,paragon);
  // An invalid ancestry selection must not unlock a bonus class feat slot.
  const slotAudit = auditClassFeatSlots({...draft,selectedFeats:draft.selectedFeats.map((name,i)=>lookupCompendiumFeat(name)?.c==='ancestry'&&!ancestryAudit.assigned.has(i)?'':name)});
  for(const choice of generalAudit.exact) addFeat(choice.source.name,'General',choice.slot.level,choice.slot.label);
  for (const [index,name] of draft.selectedFeats.entries()) {
    const hit = lookupCompendiumFeat(name);
    if (!hit) { addFeat(name, 'Class', lvl); continue; }
    const kind = featKind(hit);
    // Until the draft records actual per-slot choices, preserve the published
    // minimum level, never an invented level 1 or 2 for a higher-level feat.
    if (hit.l > lvl || kind === 'class' && !hit.t.includes(cls.name.toLowerCase()) && hit.t.some(t => BUILDER_CLASSES.some(c => c.name.toLowerCase() === t))) continue;
    const category: ImportedFeat['category'] = kind === 'class' ? 'Class' : kind === 'ancestry' ? 'Ancestry' : kind === 'skill' ? 'Skill' : kind === 'general' ? 'General' : kind === 'archetype' ? 'Archetype' : 'Feature';
    const assigned = kind==='general' ? generalAudit.assigned.get(index) : kind==='ancestry' ? ancestryAudit.assigned.get(index) : slotAudit.assigned.get(index);
    if((kind==='general'||kind==='ancestry')&&!assigned)continue;
    addFeat(name, category, assigned?.level ?? hit.l, assigned?.label);
  }
  const trainingGrant=resolveGeneralTraining(feats,draft.generalTrainingChoice);
  if(trainingGrant)addFeat(trainingGrant.n,trainingGrant.c==='skill'?'Skill':'General',1,'General Training grant');
  const obsessionLore=resolveGnomeObsession(feats,draft.gnomeObsessionLore,[bg.loreName]);
  const obsessionFeat=feats.find(f=>f.category==='Ancestry'&&!!f.slot&&canonicalFeatName(f.name)==='gnome obsession');
  if(obsessionLore&&obsessionFeat){
    obsessionFeat.extra=obsessionLore;
    for(const name of ['Additional Lore','Assurance']){
      const grant=classifyImportedFeat(name,'Skill',1);
      feats.push({...grant,id:obsessionFeat.id+'-'+name.toLowerCase().replace(/ /g,'-'),extra:obsessionLore,slot:'Gnome Obsession grant'});
    }
  }
  // Free Archetype variant rule: slot N is gained at level 2N.
  (draft.freeArchetypeFeats ?? [])
    .slice(0, Math.floor(lvl / 2))
    .forEach((fn, idx) => {
      const slotLevel = (idx + 1) * 2;
      const feat = classifyImportedFeat(fn, 'Archetype', slotLevel);
      feat.id = `${feat.id}-fa${slotLevel}`;
      feat.slot = `Free Archetype ${slotLevel}`;
      feat.isFreeArchetype = true;
      feats.push(feat);
    });
  // Archetype dedications apply the same whether taken in a class feat or Free Archetype slot.
  const prog0Rank = (start: ProficiencyRank, bumps: number[]) => rankAt(start, bumps);
  // Skills: fixed ancestry training precedes free choices; duplicate Lore
  // training contributes an extra free choice in the same native budget.
  const training=ancestryTrainingPlan([...cls.autoSkills,bg.trainedSkill],fixedHeritageSkills(anc.name,heritage.name),feats);
  const ancestrySkills=resolveAncestrySkillChoices(anc.name,heritage.name,training.locked,feats,draft);
  const baseTrained = new Set<SkillKey>([...ancestrySkills.locked,...draft.trainedSkills]);
  // Keep the exact chosen skill for later Skilled Human progression.
  const naturalSkillFeat=feats.find(f=>f.category==='Ancestry'&&canonicalFeatName(f.name)==='natural skill');
  if(naturalSkillFeat&&ancestrySkills.naturalChoices.length===2)naturalSkillFeat.extra=ancestrySkills.naturalChoices.join(', ');
  const baseSkillRanks = {} as Record<SkillKey, ProficiencyRank>;
  for (const sk of ALL_SKILLS) baseSkillRanks[sk.key] = baseTrained.has(sk.key) ? (lvl >= 5&&ancestrySkills.heritageChoice===sk.key||lvl >= 3 && cls.autoSkills.includes(sk.key) ? 4 : 2) : 0;
  const ownedBeforeDedications = new Set(feats.map((f) => f.name.toLowerCase()));
  const dedications = resolveDedications({
    className: cls.name,
    level: lvl,
    feats: feats.filter((f) => f.category === 'Archetype' && findDedication(f.name)).map((f) => ({ name: f.name, level: f.level })),
    baseSkillRanks,
    attributes: mods,
    classArmorRank: prog0Rank(cls.armorProfLvl1 as ProficiencyRank, prog.armorBumpLevels),
    owned: ownedBeforeDedications,
    hasFamiliar: draft.attachCompanion && draft.companionKind === 'familiar',
    hasSlotSpellcasting: Boolean(cls.castingType),
    choices: draft.dedicationChoices,
    cantripPool: (t) => SPELL_POOL_BY_TRADITION[t]?.cantrips ?? [],
  });
  onDedications?.(dedications);
  for (const applied of dedications.applied) {
    const feat = feats.find((f) => f.category === 'Archetype' && canonicalFeatName(f.name) === canonicalFeatName(applied.def.name));
    if (!feat) continue;
    const reminders = applied.blocked ? [] : applied.def.manual ?? [];
    feat.summary = [applied.def.summary, ...reminders].join(' ');
    feat.extra = dedicationExtra(applied);
  }
  for (const grant of dedications.grants) {
    const key = canonicalFeatName(grant.name);
    if (seen.has(key)) continue;
    seen.add(key);
    const granted = classifyImportedFeat(grant.name, 'Feature', grant.level);
    const note = GRANTED_ABILITY_NOTES[grant.name];
    feats.push({
      ...granted,
      ...(granted.ruleStatus === 'custom' && note ? { actions: note.actions, summary: note.summary, ruleStatus: 'resolved' as const } : {}),
      slot: `Granted by ${grant.dedication}`,
    });
  }
  const hasToughness = feats.some((f) => f.name.toLowerCase() === 'toughness');

  // HP
  const ancHp = heritageAncestryHp(anc.name,heritage.name,anc.hp + (heritage.hpBonus ?? 0));
  const maxHp = Math.max(10, ancHp + (cls.hpPerLevel + mods.con) * lvl + (hasToughness ? lvl : 0));

  // Proficiencies scaled cleanly by level
  const fighterWeaponGroup = cls.name === 'Fighter' && isFighterWeaponGroup(draft.fighterWeaponGroup)
    ? draft.fighterWeaponGroup : undefined;
  const doctrineRanks = getReviewedEarlyClericRanks(draft.className,lvl,draft.subclassName);
  const percProf = rankAt(cls.perceptionRank as ProficiencyRank, prog.perceptionBumpLevels);
  const perception = mods.wis + lvl + percProf;

  const saves: Record<SaveKey, number> = {
    fortitude: mods.con + lvl + (doctrineRanks?.fortitude ?? rankAt(cls.saves.fortitude as ProficiencyRank, prog.fortBumpLevels)),
    reflex: mods.dex + lvl + rankAt(cls.saves.reflex as ProficiencyRank, prog.refBumpLevels),
    will: mods.wis + lvl + rankAt(cls.saves.will as ProficiencyRank, prog.willBumpLevels),
  };

  // Armor & AC
  const armor = ARMOR_CATALOG.find((a) => a.id === draft.armorId) ?? ARMOR_CATALOG[0];
  const armorPotency = lvl >= 5 ? 1 : 0;
  const classArmorCats = classArmorCategories(cls.name);
  const classArmorProf = doctrineRanks?.armor[armor.category] ?? rankAt(cls.armorProfLvl1 as ProficiencyRank, prog.armorBumpLevels);
  // Only armor the class (or doctrine) trains uses the class rank; otherwise a dedication's training, else untrained.
  const classTrainsArmor = armor.category === 'unarmored' || doctrineRanks !== undefined || cls.name === 'Cleric'
    || !classArmorCats || classArmorCats.includes(armor.category);
  const armorProf = classTrainsArmor ? classArmorProf : (dedications.armor[armor.category as 'light' | 'medium' | 'heavy'] ?? 0);
  const ac = 10 + Math.min(mods.dex, armor.dexCap) + armor.acBonus + (armorProf > 0 ? lvl + armorProf : 0) + armorPotency;

  // Shield
  const shieldDef = SHIELD_CATALOG.find((s) => s.id === draft.shieldId);
  const shield: ShieldProfile | undefined =
    shieldDef && shieldDef.acBonus > 0
      ? {
          name: shieldDef.name,
          acBonus: shieldDef.acBonus,
          hardness: shieldDef.hardness,
          maxHp: shieldDef.maxHp,
          currentHp: shieldDef.maxHp,
        }
      : undefined;

  // Weapons with auto-scaling Potency & Striking Runes for higher levels
  const wpnPotency = lvl >= 10 ? 2 : lvl >= 2 ? 1 : 0;
  const wpnDice = lvl >= 4 ? 2 : 1;
  // Weapon specialization: +2 at expert, +3 master, +4 legendary (doubled at greater specialization).
  const isThief = cls.name === 'Rogue' && draft.subclassName.toLowerCase().includes('thief');

  const makeWeapon = (wpnId: string): WeaponAttack | null => {
    const item = WEAPON_CATALOG.find((w) => w.id === wpnId);
    if (!item) return null;
    const profCategory = familiarCategory(dedications, item);
    const classWeaponProf = Math.max(getClassWeaponRank(cls.name, lvl, profCategory, item.group, fighterWeaponGroup, draft.subclassName),nativeAncestryWeaponRank(cls.name,lvl,item,feats,fighterWeaponGroup,draft.subclassName)) as ProficiencyRank;
    const weaponProf = (profCategory === 'martial' && dedications.martialWeapons ? Math.max(classWeaponProf, 2) : classWeaponProf) as ProficiencyRank;
    const weaponSpecBonus = getWeaponSpecializationBonus(cls.name, lvl, weaponProf);
    const isFinesse = item.traits.some((t) => t.toLowerCase().includes('finesse'));
    const atkAttr = item.isRanged ? mods.dex : isFinesse ? Math.max(mods.str, mods.dex) : mods.str;
    const isThrown = item.traits.some((t) => /^thrown/i.test(t));
    const isPropulsive = item.traits.some((t) => /^propulsive/i.test(t));
    // Ranged: thrown adds full Str; propulsive adds half Str if positive (full if negative).
    const dmgAttr = item.isRanged
      ? isThrown
        ? mods.str
        : isPropulsive
        ? mods.str > 0
          ? Math.floor(mods.str / 2)
          : mods.str
        : 0
      : isThief && isFinesse
      ? mods.dex
      : mods.str;
    return {
      id: `wpn-b-${item.id}`,
      name: `${wpnPotency > 0 ? `+${wpnPotency} ` : ''}${wpnDice > 1 ? 'Striking ' : ''}${item.name}`,
      group: item.group,
      attackBonus: atkAttr + (weaponProf > 0 ? lvl + weaponProf : 0) + wpnPotency,
      potency:wpnPotency,
      striking:wpnDice===2?1:0,
      damageSourceInventory:{materials:[],propertyRunesKnown:true},
      attackAttribute:item.isRanged||isFinesse&&mods.dex>mods.str?'dex':'str',
      handsRequired:item.traits.some(t=>t.toLowerCase()==='unarmed')?0:item.group==='bow'?1:item.hands,
      attackHands:item.traits.some(t=>t.toLowerCase()==='unarmed')?0:item.hands,
      damageDice: wpnDice,
      damageDie: item.id==='fist'?(dedications.fistD6?6:getClassFistDie(cls.name)):item.die,
      damageBonus: dmgAttr + weaponSpecBonus,
      damageType: item.damageType,
      propertyRunes: [],
      isRanged: item.isRanged,
      rangeIncrementFt: item.rangeIncrementFt,
      reachFt: item.reachFt,
      reload: item.reload,
      loaded: true,
      // A baseline non-Monk fist is nonlethal. The existing Monk attack
      // represents a lethal Powerful Fist strike without a penalty; the
      // explicit attack-mode selector is a separate implementation.
      traits: item.id==='fist'&&cls.name!=='Monk'&&!dedications.lethalUnarmed?[...item.traits,'Nonlethal']:item.traits,
    };
  };

  const weapons: WeaponAttack[] = [];
  const w1 = makeWeapon(draft.primaryWeaponId);
  if (w1) weapons.push(w1);
  if (draft.secondaryWeaponId && draft.secondaryWeaponId !== draft.primaryWeaponId) {
    const w2 = makeWeapon(draft.secondaryWeaponId);
    if (w2) weapons.push(w2);
  }
  if (weapons.length === 0) {
    weapons.push(makeWeapon('dagger')!);
  }
  const naturalRank=getClassWeaponRank(cls.name,lvl,'unarmed','brawling',fighterWeaponGroup,draft.subclassName);
  weapons.push(...heritageNaturalWeapons(anc.name,heritage.name,lvl,mods,naturalRank,getWeaponSpecializationBonus(cls.name,lvl,naturalRank),isThief));

  weapons.push(...ancestryFeatWeapons(feats,lvl,mods,naturalRank,getWeaponSpecializationBonus(cls.name,lvl,naturalRank),isThief));

  // Skills
  const skills = {} as Record<SkillKey, { modifier: number; profRank: ProficiencyRank }>;
  for (const sk of ALL_SKILLS) {
    const prof: ProficiencyRank = dedications.skillRanks[sk.key] ?? 0;
    skills[sk.key] = {
      profRank: prof,
      modifier: mods[sk.ability] + (prof > 0 ? lvl + prof : 0),
    };
  }

  // Raging Intimidation grants a skill feat outside the selectable skill
  // budget when the character actually meets its training prerequisite.
  if(ragingIntimidationGrantsGlare({className:cls.name,level:lvl,feats:feats.filter(f=>f.slot!==undefined),skillRanks:{intimidation:skills.intimidation.profRank}}))
    addFeat('Intimidating Glare','Feature',1,'Class feat grant: Raging Intimidation');

  // Spellcasting
  const tradition = resolveClassTradition(cls, draft.subclassName);
  const spellcasters: SpellcasterProfile[] = [];
  const focusSpells: SpellEntry[] = [];
  const spellProf: ProficiencyRank = rankAt(2, prog.spellBumpLevels);
  const spellMod = mods[draft.keyAbility];

  if (tradition && cls.castingType) {
    const maxRank = Math.min(10, Math.ceil(lvl / 2));
    const slotsMax: Record<number, number> = {};
    const slotsUsed: Record<number, number> = {};
    if (cls.isBoundedCaster) {
      slotsMax[maxRank] = lvl >= 2 ? 2 : 1;
      slotsUsed[maxRank] = 0;
      if (maxRank > 1) {
        slotsMax[maxRank - 1] = 2;
        slotsUsed[maxRank - 1] = 0;
      }
    } else {
      // Sorcerers get 3 slots at a new rank, then 4; other full casters get 2, then 3.
      const isSorcerer = cls.name === 'Sorcerer';
      for (let r = 1; r <= maxRank; r++) {
        const fresh = r === maxRank && lvl % 2 === 1;
        slotsMax[r] = isSorcerer ? (fresh ? 3 : 4) : fresh ? 2 : 3;
        slotsUsed[r] = 0;
      }
    }

    const cantripMax=5+cantripExpansionBonus({className:cls.name,level:lvl,feats:feats.filter(f=>f.slot!==undefined)});
    const cantripNames=[...new Map(draft.selectedCantrips.map(n=>[n.trim().toLowerCase(),n])).values()].slice(0,cantripMax);
    const spells: SpellEntry[] = [
      ...cantripNames.map((n) => resolveSpellEntry(n, 0, tradition, lvl)),
      ...draft.selectedRank1Spells.map((n) => resolveSpellEntry(n, 1, tradition, lvl)),
      ...(maxRank >= 2 ? draft.selectedRank2Spells.map((n) => resolveSpellEntry(n, 2, tradition, lvl)) : []),
      ...(maxRank >= 3 ? draft.selectedRank3Spells.map((n) => resolveSpellEntry(n, 3, tradition, lvl)) : []),
      ...(maxRank >= 4 ? (draft.selectedRank4Spells ?? []).map((n) => resolveSpellEntry(n, 4, tradition, lvl)) : []),
      ...(maxRank >= 5 ? (draft.selectedRank5Spells ?? []).map((n) => resolveSpellEntry(n, 5, tradition, lvl)) : []),
    ];

    spellcasters.push({
      name: `${cls.name} (${tradition[0].toUpperCase()}${tradition.slice(1)})`,
      tradition,
      castingType: cls.castingType,
      ability: draft.keyAbility,
      attackBonus: spellMod + lvl + spellProf,
      spellDC: 10 + spellMod + lvl + spellProf,
      slotsMax,
      slotsUsed,
      spells,
      ...(cls.castingType==='prepared'?{preparedCantrips:cantripNames}:{}),
    });
  }

  const innate=heritageInnateCaster(anc.name,heritage.name,draft.heritageMagic,lvl,mods.cha,tradition?spellProf:2);
  if(innate)spellcasters.push(innate);
  spellcasters.push(...ancestryFeatInnateCasters(feats,anc.name,heritage.name,draft.ancestryMagicChoices,draft.heritageMagic,lvl,mods.cha,tradition?spellProf:2));

  if (cls.defaultFocusSpells?.length) {
    for (const fs of cls.defaultFocusSpells) {
      focusSpells.push(resolveSpellEntry(fs, Math.ceil(lvl / 2), tradition ?? 'focus', lvl, true));
    }
  }

  // Dedication spellcasting: cantrips only (Basic Spellcasting feats add slots later). Trained in spell attacks and DCs.
  for (const sc of dedications.spellcasting) {
    const mod = mods[sc.ability];
    const prepared = sc.castingType === 'prepared' ? sc.cantrips.slice(0, sc.cantripsPrepared ?? sc.cantrips.length) : undefined;
    spellcasters.push({
      name: `${sc.className} Dedication (${sc.tradition[0].toUpperCase()}${sc.tradition.slice(1)})`,
      tradition: sc.tradition,
      castingType: sc.castingType,
      ability: sc.ability,
      attackBonus: mod + lvl + 2,
      spellDC: 10 + mod + lvl + 2,
      slotsMax: {},
      slotsUsed: {},
      spells: sc.cantrips.map((n) => resolveSpellEntry(n, 0, sc.tradition, lvl)),
      ...(prepared ? { preparedCantrips: prepared } : {}),
    });
  }
  for (const fs of dedications.focusSpells) {
    if (focusSpells.some((f) => f.name.toLowerCase() === fs.name.toLowerCase())) continue;
    focusSpells.push(resolveSpellEntry(fs.name, Math.ceil(lvl / 2), fs.tradition, lvl, true));
  }

  // Companion / Eidolon / Familiar
  const companions: CompanionProfile[] = [];
  if (draft.attachCompanion) {
    if (draft.companionKind === 'eidolon') {
      // The class choice is authoritative; the companion form cannot select a second eidolon type.
      const eidolon=acquireNativeEidolon(draft.className,draft.subclassName,lvl,maxHp,companions,draft.companionName);
      if(eidolon) companions.push(eidolon);
    } else if (draft.companionKind === 'familiar') {
      companions.push(createFamiliar(lvl, ac, draft.companionName || 'Pip'));
    } else {
      companions.push(
        createAnimalCompanion(draft.companionSubtype, lvl, {
          name: draft.companionName,
          isMature: draft.companionMature,
          isMount: draft.companionMount,
        })
      );
    }
  }
  for (const c of dedications.companions) {
    if (c.kind === 'familiar') {
      if (!companions.some((x) => x.kind === 'familiar')) companions.push(createFamiliar(lvl, ac, draft.companionKind === 'familiar' && draft.companionName ? draft.companionName : 'Pip'));
    } else if (!companions.some((x) => x.kind === 'animal_companion')) {
      // Dedication companions start young; Mature Animal Companion is a follow-up feat.
      companions.push(createAnimalCompanion(draft.companionKind === 'animal_companion' ? draft.companionSubtype : 'Wolf', lvl, {
        name: draft.companionKind === 'animal_companion' && draft.companionName ? draft.companionName : undefined,
        isMature: false,
        isMount: c.kind === 'mount',
      }));
    }
  }

  const consumables: ConsumableItem[] = [
    {
      id: `cons-heal-${Date.now()}`,
      name: lvl >= 3 ? 'Lesser Healing Potion' : 'Minor Healing Potion',
      quantity: 2,
      usedThisSession: 0,
      category: 'potion',
      healFormula: lvl >= 3 ? '2d8+5' : '1d8',
    },
  ];

  const cleanName = draft.name.trim() || `${anc.name} ${cls.name}`;
  const featLower = new Set(feats.map((f) => f.name.toLowerCase()));
  const classDCProf = lvl >= 9 ? 4 : 2;
  const classDC = 10 + lvl + classDCProf + mods[draft.keyAbility];

  const rangerEdge: CharacterSheet['rangerEdge'] =
    cls.name === 'Ranger'
      ? draft.subclassName.toLowerCase().includes('flurry')
        ? 'flurry'
        : draft.subclassName.toLowerCase().includes('outwit')
        ? 'outwit'
        : 'precision'
      : undefined;

  const sneakAttackDice =
    cls.name === 'Rogue' ? (lvl >= 5 ? 2 : 1) : 0;

  const equipment: string[] = [
    ...weapons.filter(w=>!w.id.startsWith('ancestry-heritage-')&&!w.id.startsWith('ancestry-feat-')).map((w) => w.name),
    ...(armor && armor.name !== 'Unarmored' ? [armor.name] : []),
    ...(shield ? [shield.name] : []),
    'Wayfinder',
    "Adventurer's Pack",
    ...(featLower.has('battle medicine') ? ["Healer's Toolkit"] : []),
  ];

  const specials: string[] = [
    ...(ancestrySkills.heritageChoice ? ['Skilled Human: '+ancestrySkills.heritageChoice] : []),
    ...(draft.subclassName ? [draft.subclassName] : []),
    ...(cls.name === 'Rogue' ? [`Sneak Attack ${sneakAttackDice}d6`] : []),
    ...(cls.name === 'Ranger' && rangerEdge ? [`Hunter's Edge (${rangerEdge})`] : []),
    ...(cls.name === 'Champion' ? ["Champion's Reaction"] : []),
    ...(cls.name === 'Fighter' ? ['Reactive Strike', 'Bravery'] : []),
    ...(cls.name === 'Barbarian' ? ['Rage'] : []),
    ...(cls.name === 'Summoner' ? ['Act Together', 'Share Senses'] : []),
  ];

  const sheet: CharacterSheet = applyClassSpellRules({
    id: `pc-b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    source: 'builder',
    lastUpdatedAt: new Date().toISOString(),
    name: cleanName,
    ancestry: anc.name,
    size: defaultAncestrySize(anc.name),
    heritage: heritage.name,
    background: bg.name,
    className: cls.name,
    subclass: draft.subclassName,
    fighterWeaponGroup: lvl >= 5 ? fighterWeaponGroup : undefined,
    generalFeatSourceChoices: generalAudit.exact.map(({slot,source})=>({slotLabel:slot.label,documentId:source.documentId,revision:source.revision})),
    level: lvl,
    xp: 0,
    faction: draft.faction,
    vision: resolveAncestryVision(anc.name,heritage.name,feats.map(f=>f.name),anc.vision),
    keyAbility: draft.keyAbility,
    attributes: mods,
    maxHp,
    currentHp: maxHp,
    tempHp: 0,
    ac,
    armorPotency: cls.name === 'Summoner' ? armorPotency : undefined,
    speedFt: anc.speedFt + nativeBuilderSpeedBonus(feats),
    perception,
    classDC,
    saves,
    skills,
    lores: mergeAncestryLores([bg.loreName, ...dedications.lores.filter((l) => l.toLowerCase() !== bg.loreName.toLowerCase())]
      .map((name) => ({ name, modifier: mods.int + lvl + 2, profRank: 2 as ProficiencyRank })),feats,lvl,mods.int),
    weapons,
    shield,
    spellcasters,
    focusPointsMax: focusSpells.length > 0 ? 1 : 0,
    focusPointsCurrent: focusSpells.length > 0 ? 1 : 0,
    focusSpells,
    rituals: [],
    feats,
    specials,
    languages: [...new Set([...ancestryLanguagePlan(anc.name,heritage.name,mods.int,draft.additionalLanguages).languages,...dedications.languages])],
    equipment,
    consumables,
    companions,
    hasReactiveStrike: cls.name === 'Fighter' || featLower.has('reactive strike') || featLower.has('attack of opportunity'),
    hasShieldBlock: directShieldGrant || featLower.has('shield block'),
    hasNimbleDodge: featLower.has('nimble dodge'),
    hasChampionsReaction: cls.name === 'Champion',
    hasBattleMedicine: featLower.has('battle medicine'),
    hasGangUp: featLower.has('gang up'),
    hasCatFall: featLower.has('cat fall'),
    hasBravery: cls.name === 'Fighter' && lvl >= 3,
    sneakAttackDice,
    rangerEdge,
    explorationActivity: cls.name === 'Rogue' ? 'Avoid Notice' : cls.name === 'Wizard' ? 'Detect Magic' : 'Scout',
    heroPoints: 1,
    physicalDescription:
      draft.physicalDescription.trim() ||
      `A ${anc.name.toLowerCase()} ${cls.name.toLowerCase()} bearing a polished bronze Pathfinder Wayfinder.`,
    backgroundSummary:
      draft.backgroundSummary.trim() ||
      `${bg.summary} Recently inducted into the ${draft.faction} faction in Absalom.`,
    personalHooks: draft.personalHooks.trim(),
    portraitColor: cls.portraitColor,
    sessionsPlayed: [],
  });
  onLandSpeed?.(observeBuilderLandSpeed(sheet.id,anc.name,anc.speedFt,feats,sheet.speedFt));
  return sheet;
}
