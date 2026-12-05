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
  VisionType,
  WeaponAttack,
  WeaponGroup,
} from '../types/pf2e';
import { ALL_SKILLS } from './pf2eRules';
import { classifyImportedFeat, resolveSpellEntry } from './pf2eCompendium';
import { createAnimalCompanion, acquireNativeEidolon, createFamiliar } from './pf2eCompanions';
import { getClassProgressionProfile, getReviewedEarlyClericRanks, getClassWeaponRank, getWeaponSpecializationBonus, isFighterWeaponGroup, type WeaponProficiencyCategory } from './pf2eClassProgression';
import { auditClassFeatSlots, classFeatSlots, subclassFeatGrants, reviewedDoctrineShieldGrant } from './classFeatSlots';
import { classGrantsShieldBlock } from './rules/imports/actionGrants';
import { auditGeneralFeatSlots } from './generalFeatSlots';
import { observeBuilderLandSpeed, type NativeBuilderLandSpeedObservation } from './rules/integration/reviewedDerivedSpeed';
import { applyClassSpellRules } from './spellcasting';
import { lookupCompendiumFeat } from './pf2eRulesCompendium';
import { canonicalFeatName, featKind, type CharacterFilterContext } from './rulesFilter';
import { auditArchetypeSlots, type ArchetypePick } from './archetypeFeatSlots';
import { dedicationCantripSelections, projectDedicationCantrips, type DedicationCantripChoices, type DedicationTraditionChoices } from './dedicationSpellcasting';
import { projectDedicationGrants, dedicationArmorRanks, earlyArmorRanks, dedicationWeaponRank, type DedicationSkillChoices } from './dedicationGrants';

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
  /** Explicit native dedication replacement/choice skills, separate from base training. */
  dedicationSkillChoices?: DedicationSkillChoices;
  dedicationCantripChoices?: DedicationCantripChoices;
  dedicationTraditionChoices?: DedicationTraditionChoices;
  /** Explicit Fighter Weapon Mastery selection, independent of equipped weapon. */
  fighterWeaponGroup?: WeaponGroup;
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
    for (const k of draft.ancestryFreeBoosts.slice(0, 2)) mods[k] += 1;
  } else {
    for (const k of anc.fixedBoosts) mods[k] += 1;
    if (anc.flaw) mods[anc.flaw] -= 1;
    for (const k of draft.ancestryFreeBoosts.slice(0, anc.freeBoosts)) mods[k] += 1;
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

/** Historical baseline available from a native draft. Archetype-derived choices
 * are not inferred from names; unsupported prerequisites stay marked for review. */
export function auditDraftArchetypes(draft: CharacterBuilderDraft) {
  const cls = BUILDER_CLASSES.find(c=>c.name===draft.className) ?? BUILDER_CLASSES[0];
  const bg = BUILDER_BACKGROUNDS.find(b=>b.name===draft.backgroundName) ?? BUILDER_BACKGROUNDS[0];
  const anc = BUILDER_ANCESTRIES.find(a=>a.name===draft.ancestryName) ?? BUILDER_ANCESTRIES[0];
  const heritage = anc.heritages.find(h=>h.name===draft.heritageName) ?? anc.heritages[0];
  const slots = auditClassFeatSlots(draft);
  const contextAt = (level:number, accepted:readonly ArchetypePick[]=[]): CharacterFilterContext => {
    const owned = new Set([bg.bonusFeat,draft.subclassName,...subclassFeatGrants(cls.name,draft.subclassName),
      ...cls.autoFeats.filter(n=>n!=='Shield Block'&&(n!=='Bravery'||level>=3))].map(canonicalFeatName));
    if(classGrantsShieldBlock(cls.name,level)||reviewedDoctrineShieldGrant(draft.className,draft.subclassName,level)) owned.add('shield block');
    for(const [index,name] of draft.selectedFeats.entries()){
      const hit=lookupCompendiumFeat(name);
      if(!hit||featKind(hit)==='archetype'||hit.l>level)continue;
      if(featKind(hit)==='class' && (!slots.assigned.has(index)||slots.assigned.get(index)!.level>level||!hit.t.includes(cls.name.toLowerCase())))continue;
      owned.add(canonicalFeatName(name));
    }
    const trained = new Set([...cls.autoSkills,bg.trainedSkill,...draft.trainedSkills]);
    const skills: CharacterFilterContext['skills']={};
    for(const sk of trained)skills[sk]=level>=3&&cls.autoSkills.includes(sk)?4:2;
    const grants=projectDedicationGrants(accepted,skills,level,draft.dedicationSkillChoices,draft.dedicationTraditionChoices);
    for(const grant of [...grants.feats,...grants.actions])owned.add(canonicalFeatName(grant.name));
    const armor=level<=3?earlyArmorRanks(cls.name,draft.subclassName):undefined;
    const weaponRanks:CharacterFilterContext['weaponRanks']=Object.fromEntries((['simple','martial','advanced','unarmed'] as const).map(category=>[category,getClassWeaponRank(cls.name,level,category,'sword',undefined,draft.subclassName)]));
    if(grants.profiles.some(p=>p.profile.weapon==='martial'))weaponRanks.martial=Math.max(weaponRanks.martial??0,2) as ProficiencyRank;
    if(grants.profiles.some(p=>p.profile.weapon==='unarmed'))weaponRanks.unarmed=Math.max(weaponRanks.unarmed??0,2) as ProficiencyRank;
    return {level,className:cls.name,ancestry:anc.name,heritage:heritage.name,owned,skills:grants.skills,
      armorRanks:armor?dedicationArmorRanks(armor,grants):undefined,weaponRanks,
      lores:[{name:bg.loreName,rank:2}],attributes:computeDraftAttributes({...draft,level}),
      vision:heritage.visionOverride??anc.vision,hasFocusPool:!!cls.defaultFocusSpells?.length,
      hasSpellSlots:!!cls.castingType};
  };
  const audit=auditArchetypeSlots(draft,contextAt);
  const grants=projectDedicationGrants(audit.accepted,contextAt(draft.level).skills,draft.level,draft.dedicationSkillChoices,draft.dedicationTraditionChoices);
  return {...audit,grants,cantripSelections:dedicationCantripSelections(audit.accepted,draft.dedicationCantripChoices,draft.dedicationTraditionChoices)};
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
  onLandSpeed?: (observation: NativeBuilderLandSpeedObservation)=>void): CharacterSheet {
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

  const vision: VisionType = heritage.visionOverride ?? anc.vision;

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
  if (directShieldGrant) addFeat('Shield Block','Feature',1);
  if (doctrineShieldGrant) addFeat(doctrineShieldGrant.name,'Feature',doctrineShieldGrant.minLevel,'Subclass grant');
  for (const name of subclassFeatGrants(cls.name,draft.subclassName)) addFeat(name, 'Feature', 1, 'Subclass grant');
  addFeat(bg.bonusFeat, 'Skill', 1);
  const slotAudit = auditClassFeatSlots(draft);
  const generalAudit = auditGeneralFeatSlots(draft,feats.map(f=>f.name));
  const archetypeAudit = auditDraftArchetypes(draft);
  for(const choice of generalAudit.exact) addFeat(choice.source.name,'General',choice.slot.level,choice.slot.label);
  for (const [index,name] of draft.selectedFeats.entries()) {
    const hit = lookupCompendiumFeat(name);
    if (!hit) { addFeat(name, 'Class', lvl); continue; }
    const kind = featKind(hit);
    // Until the draft records actual per-slot choices, preserve the published
    // minimum level, never an invented level 1 or 2 for a higher-level feat.
    if (hit.l > lvl || kind === 'class' && !hit.t.includes(cls.name.toLowerCase()) && hit.t.some(t => BUILDER_CLASSES.some(c => c.name.toLowerCase() === t))) continue;
    const category: ImportedFeat['category'] = kind === 'class' ? 'Class' : kind === 'ancestry' ? 'Ancestry' : kind === 'skill' ? 'Skill' : kind === 'general' ? 'General' : kind === 'archetype' ? 'Archetype' : 'Feature';
    const assigned = kind==='general' ? generalAudit.assigned.get(index) : slotAudit.assigned.get(index);
    if(kind==='general'&&!assigned)continue;
    if(kind==='archetype'&&!archetypeAudit.accepted.some(p=>p.route==='class'&&p.index===index))continue;
    addFeat(name, category, assigned?.level ?? hit.l, assigned?.label);
  }
  // Free slots use the same validated acquisition history as ordinary archetype picks.
  for (const pick of archetypeAudit.accepted.filter(p=>p.route==='free')) {
    const name=lookupCompendiumFeat(pick.name)!.n;
    if(seen.has(canonicalFeatName(name)))continue;
    seen.add(canonicalFeatName(name));
    const feat=classifyImportedFeat(name,'Archetype',pick.level);
    feats.push({...feat,id:feat.id+'-fa'+pick.level,slot:pick.label,isFreeArchetype:true});
  }
  const dedicationGrants=archetypeAudit.grants;
  for(const grant of dedicationGrants.feats)addFeat(grant.name,'Feature',grant.level,grant.dedication+' grant');
  for(const grant of dedicationGrants.actions){
    const key=canonicalFeatName(grant.name);if(seen.has(key))continue;
    seen.add(key);
    feats.push({...classifyImportedFeat(grant.name,'Feature',grant.level),slot:grant.dedication+' grant',
      actions:1,combatActionKey:grant.name==='Rage'?'rage':'hunt_prey',ruleStatus:'automated',summary:grant.name==='Rage'?'Archetype Rage: temporary HP, +2 melee damage (+1 agile), –1 AC; no Quick-Tempered or instinct benefits.':'Designate an enemy as your hunted prey. No Hunter’s Edge granted by this dedication.'});
  }
  const hasToughness = feats.some((f) => f.name.toLowerCase() === 'toughness');
  const hasFleet = feats.some((f) => f.name.toLowerCase() === 'fleet');

  // HP
  const ancHp = anc.hp + (heritage.hpBonus ?? 0);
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
  const armorBaseline=lvl<=3&&dedicationGrants.profiles.some(p=>p.profile.armor)?earlyArmorRanks(cls.name,draft.subclassName):undefined;
  const armorProf = armorBaseline?dedicationArmorRanks(armorBaseline,dedicationGrants)[armor.category]:doctrineRanks?.armor[armor.category] ?? rankAt(cls.armorProfLvl1 as ProficiencyRank, prog.armorBumpLevels);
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
    const rankFor=(category:WeaponProficiencyCategory)=>getClassWeaponRank(cls.name,lvl,category,item.group,fighterWeaponGroup,draft.subclassName);
    const weaponProf=dedicationWeaponRank(item,rankFor(item.category),rankFor,dedicationGrants);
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
      damageDie: item.die,
      damageBonus: dmgAttr + weaponSpecBonus,
      damageType: item.damageType,
      propertyRunes: [],
      isRanged: item.isRanged,
      rangeIncrementFt: item.rangeIncrementFt,
      reachFt: item.reachFt,
      reload: item.reload,
      loaded: true,
      traits: item.traits,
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

  // Skills
  const trainedSet = new Set<SkillKey>([...cls.autoSkills, bg.trainedSkill, ...draft.trainedSkills]);
  const skills = {} as Record<SkillKey, { modifier: number; profRank: ProficiencyRank }>;
  for (const sk of ALL_SKILLS) {
    const isTrained = trainedSet.has(sk.key);
    const baseline:ProficiencyRank=isTrained?(lvl>=3&&cls.autoSkills.includes(sk.key)?4:2):0;
    const prof=Math.max(baseline,dedicationGrants.skills[sk.key]??0) as ProficiencyRank;
    skills[sk.key] = {
      profRank: prof,
      modifier: mods[sk.ability] + (prof > 0 ? lvl + prof : 0),
    };
  }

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

    const spells: SpellEntry[] = [
      ...draft.selectedCantrips.map((n) => resolveSpellEntry(n, 0, tradition, lvl)),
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
    });
  }

  spellcasters.push(...projectDedicationCantrips(archetypeAudit.accepted,draft.dedicationCantripChoices??{},lvl,mods,tradition&&cls.castingType?spellProf:2,draft.dedicationTraditionChoices));

  if (cls.defaultFocusSpells?.length) {
    for (const fs of cls.defaultFocusSpells) {
      focusSpells.push(resolveSpellEntry(fs, Math.ceil(lvl / 2), tradition ?? 'focus', lvl, true));
    }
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

  // Witch archetype grants a normal familiar, not the full class's enhanced familiar.
  if(spellcasters.some(sc=>sc.archetypeCantripPool?.dedication==='Witch Dedication')&&!companions.some(c=>c.kind==='familiar')){
    companions.push(createFamiliar(lvl,ac,'Familiar'));
  }

  // The dedication provides a familiar, or Enhanced Familiar when one is already owned.
  const familiarMaster=dedicationGrants.profiles.find(p=>p.name==='Familiar Master Dedication');
  if(familiarMaster){
    if(companions.some(c=>c.kind==='familiar')){
      const acquisition=archetypeAudit.accepted.find(p=>p.verified&&lookupCompendiumFeat(p.name)?.n===familiarMaster.name);
      if(acquisition)addFeat('Enhanced Familiar','Feature',acquisition.level,familiarMaster.name+' grant');
    }else companions.push(createFamiliar(lvl,ac,'Familiar'));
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
    ...weapons.map((w) => w.name),
    ...(armor && armor.name !== 'Unarmored' ? [armor.name] : []),
    ...(shield ? [shield.name] : []),
    'Wayfinder',
    "Adventurer's Pack",
    ...(featLower.has('battle medicine') ? ["Healer's Toolkit"] : []),
  ];

  const specials: string[] = [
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
    heritage: heritage.name,
    background: bg.name,
    className: cls.name,
    subclass: draft.subclassName,
    fighterWeaponGroup: lvl >= 5 ? fighterWeaponGroup : undefined,
    generalFeatSourceChoices: generalAudit.exact.map(({slot,source})=>({slotLabel:slot.label,documentId:source.documentId,revision:source.revision})),
    level: lvl,
    xp: 0,
    faction: draft.faction,
    vision,
    keyAbility: draft.keyAbility,
    attributes: mods,
    maxHp,
    currentHp: maxHp,
    tempHp: 0,
    ac,
    armorPotency: cls.name === 'Summoner' ? armorPotency : undefined,
    speedFt: anc.speedFt + (hasFleet ? 5 : 0),
    perception,
    classDC,
    saves,
    skills,
    lores: [{ name: bg.loreName, modifier: mods.int + lvl + 2, profRank: 2 }],
    weapons,
    shield,
    spellcasters,
    focusPointsMax: focusSpells.length > 0 ? 1 : 0,
    focusPointsCurrent: focusSpells.length > 0 ? 1 : 0,
    focusSpells,
    rituals: [],
    feats,
    specials,
    languages: ['Common', ...(anc.name !== 'Human' ? [anc.name] : [])],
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
