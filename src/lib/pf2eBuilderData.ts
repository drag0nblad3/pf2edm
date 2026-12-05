import {beastkinJaws} from './rules/integration/beastkinShape';
import {resolveVersatileChoices,elfAtavismHeritage,type VersatileChoices} from './versatileHeritageChoices';
import {versatileActorTraits} from '../data/characterBuilder/versatileHeritages';
import { archiveHeritageSize, archiveHeritageLandSpeed } from '../data/characterBuilder/ancestryArchive';
import { ancestrySourceFacts } from './characterSourceFacts';
import {mainClassPreparationAccess} from './rules/spellcasting/preparationAccess';
import { rogueRacketName } from './rules/integration/sneakAttack';
import { esotericLore, eligibleImplementWeapon } from './rules/integration/thaumaturge';
import {
  AttributeKey,
  CharacterSheet,
  ChampionBlessing,
  CompanionKind,
  CompanionProfile,
  ConsumableItem,
  ImportedFeat,
  PfsFaction,
  ProficiencyRank,
  RangerTerrain,
  SaveKey,
  ShieldProfile,
  SkillKey,
  SpellEntry,
  SpellcasterProfile,
  WeaponAttack,
  WeaponGroup,
} from '../types/pf2e';
import { witchPatron,witchBasicLesson,witchFocusCapacity,witchArmamentAttack,WITCH_ARMAMENTS,type WitchArmament } from './rules/integration/witchPatrons';
import { ALL_SKILLS } from './pf2eRules';
import { blessedShieldFromNativeBase, blessedArmamentFromNativeBase } from './rules/progression/champion';
import { ragingIntimidationGrantsGlare, elementalEvolutionOptions, swashbucklerStyle, swashbucklerStyleSkill } from './playerRules';
import { classifyImportedFeat, resolveSpellEntry } from './pf2eCompendium';
import { createAnimalCompanion, acquireNativeEidolon, createFamiliar, hasMatureCompanionFeat } from './pf2eCompanions';
import { getClassFistDie, getStandardSlotsForRankAtLevel, getClassProgressionProfile, getReviewedEarlyClericRanks, getClassWeaponRank, getWeaponSpecializationBonus, isFighterWeaponGroup, type WeaponProficiencyCategory } from './pf2eClassProgression';
import { auditClassFeatSlots, classFeatSlots, subclassFeatGrants, reviewedDoctrineShieldGrant, druidOrder, druidExploration, DRUID_ORDERS } from './classFeatSlots';
import { classGrantsShieldBlock } from './rules/imports/actionGrants';
import { auditGeneralFeatSlots, generalSkillFeatIdentity, isSkillSlotFeat } from './generalFeatSlots';
import {builderAdditionalLores,skillTrainingChoice} from './rules/exploration/skillTrainingFeats';
import { nativeBuilderSpeedBonus, observeBuilderLandSpeed, type NativeBuilderLandSpeedObservation } from './rules/integration/reviewedDerivedSpeed';
import { applyClassSpellRules, cantripExpansionBonus } from './spellcasting';
import { lookupEquipmentByName } from './equipmentCompendium';
import { sorcererBloodline, sorcererFreeChoices, sorcererGiftRepertoire, sorcererSignatureSpells } from './rules/spellcasting/sorcererAcquisition';
import { lookupCompendiumFeat, normalizeRulesName, listCompendiumSpells } from './pf2eRulesCompendium';
import { wizardThesisChoice, wizardThesisFeatGrant } from './rules/spellcasting/wizardTheses';
import type { WizardThesis } from '../types/pf2e';
import { WIZARD_INITIAL_CANTRIPS, recommendedWizardBook, wizardBookChoices, wizardInitialRankedBudget } from './rules/spellcasting/wizardSpellbook';
import { bardMuseSpell, bardRepertoireChoices, bardFocusGrants, bardSignatureSpells, resolveAdditionalMuse } from './rules/spellcasting/bardAcquisition';
import { canonicalFeatName, featKind, type CharacterFilterContext } from './rulesFilter';
import { auditArchetypeSlots, type ArchetypePick } from './archetypeFeatSlots';
import { ancestryFeatWeapons, nativeAncestryWeaponRank, ancestryTrainingPlan, ancestryFeatBonusGrants, resolveAncestrySkillChoices, mergeAncestryLores, resolveGeneralTraining, resolveGnomeObsession, ancestryFeatInnateCasters, versatileFeatLanguages, type AncestryMagicChoices } from './ancestryFeatEffects';
import { fixedHeritageFeats, fixedHeritageSkills, replaceableHeritageSkills, heritageAncestryHp, heritageNaturalWeapons, heritageInnateCaster, type HeritageMagicChoice } from './ancestryHeritageRules';
import { auditAncestryFeatSlots, ancestryLanguagePlan, resolveAncestryVision, validAncestryBoosts } from './ancestryFeatSlots';
import { defaultAncestrySize } from './rules/combat/gridGeometry';
import {validRangerTerrain} from './rules/integration/rangerTerrain';
import { classArmorCategories, dedicationExtra, familiarCategory, resolveDedications, type DedicationChoices, type DedicationResult } from './archetypeDedications';
import { findDedication, GRANTED_ABILITY_NOTES } from '../data/archetypes/dedications';
import { ORACLE_MYSTERIES, oracleMysteryName, oracleRepertoireChoices } from './oracleClass';
import { alchemistResearchField, defaultFormulaBook, formulaBookBudget, formulaFamily, ALCHEMIST_RESEARCH_FIELDS } from './alchemistClass';

import type { AncestryOption, BackgroundOption, ClassOption, WeaponCatalogItem, ArmorCatalogItem, ShieldCatalogItem } from '../data/characterBuilder/types';
export type { AncestryOption, BackgroundOption, ClassOption, WeaponCatalogItem, ArmorCatalogItem, ShieldCatalogItem } from '../data/characterBuilder/types';
import { BUILDER_ANCESTRIES } from '../data/characterBuilder/ancestries';
export { BUILDER_ANCESTRIES };
import { BUILDER_BACKGROUNDS } from '../data/characterBuilder/backgrounds';
export { BUILDER_BACKGROUNDS };
import { BUILDER_CLASSES, psychicMind, psychicSubconscious, PSYCHIC_SUBCONSCIOUS, type PsychicSubconscious } from '../data/characterBuilder/classes';
export { BUILDER_CLASSES };
import { WEAPON_CATALOG, ARMOR_CATALOG, SHIELD_CATALOG } from '../data/characterBuilder/equipment';
export { WEAPON_CATALOG, ARMOR_CATALOG, SHIELD_CATALOG };
import { SPELL_POOL_BY_TRADITION } from '../data/characterBuilder/spellPools';
import { MAGUS_HYBRID_STUDIES, SUMMONER_LINK_CANTRIP, isMonkStance, monkStanceAttack } from './earlyClassFeatures';
export { SPELL_POOL_BY_TRADITION };

export interface CharacterBuilderDraft {
  name: string;
  level: number;
  faction: PfsFaction;
  ancestryName: string;
  heritageName: string;
  heritageMagic?: HeritageMagicChoice;
  versatileChoices?: VersatileChoices;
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
  /** Explicit Empiricism methodology training; Arcana is the recommended default. */
  investigatorMethodologySkill?: 'arcana'|'crafting'|'occultism'|'society';
  wizardThesis?: WizardThesis;
  wizardExperimentalFeat?: string;
  psychicSubconscious?: PsychicSubconscious;
  psychicSignatures?: Record<number,string>;
  keyAbility: AttributeKey;
  freeBoostsLvl1: AttributeKey[];
  freeBoostsLvl5: AttributeKey[];
  /** Boosts at 10, 15 and 20; when unset the level 5 picks are reused. */
  freeBoostsLvl10?: AttributeKey[];
  freeBoostsLvl15?: AttributeKey[];
  freeBoostsLvl20?: AttributeKey[];
  trainedSkills: SkillKey[];
  rogueMastermindSkill?: 'arcana'|'nature'|'occultism'|'religion';
  /** Index zero is the level 2 skill increase; blank means not selected. */
  rogueSkillIncreases?: (SkillKey|'')[];
  witchInitialHex?: 'Phase Familiar' | 'Patron’s Puppet';
  witchLesson?: string;
  witchArmament?: WitchArmament;
  witchLessonSpell?: string;
  witchWildingSpell?: 'Summon Animal'|'Summon Plant or Fungus';
  selectedFeats: string[];
  elementalEvolutionDamage?:string;
  /** Ranger level-three skill increase: train an untrained skill or become expert in a trained skill. */
  rangerLevelThreeSkill?: SkillKey;
  /** Distinct initial warden spells, one per allocated Initiate Warden feat. */
  rangerWardenSpells?: string[];
  rangerFavoredTerrain?: RangerTerrain;
  /** Explicit archive source selections occupying an actual general-feat slot. */
  reviewedGeneralChoices?: {slotLabel:string;documentId:string}[];
  /** Feats taken with Free Archetype slots, in slot order (2nd, 4th, 6th ... level). */
  freeArchetypeFeats?: string[];
  /** Explicit Fighter Weapon Mastery selection, independent of equipped weapon. */
  fighterWeaponGroup?: WeaponGroup;
  championBlessingChoice?: 'shield'|'armament'|'swiftness';
  championArmamentSlot?: 'primary'|'secondary';
  /** Voice of Nature grants one of these feats, outside class feat slots. */
  druidVoiceOfNature?: 'Animal Empathy' | 'Plant Empathy';
  druidExploredOrder?: string;
  /** Name of a second companion when Animal and Leaf orders are combined. */
  druidSecondCompanionName?: string;
  /** A chosen primary deity domain, bound only during approved Font creation. */
  clericDomain?: {deityId:string;domain:string};
  clericSanctification?: {deityId:string;choice:NonNullable<CharacterSheet['sanctification']>};
  /** Choices made for archetype dedications (option, skills, cantrips), keyed by dedication name. */
  dedicationChoices?: DedicationChoices;
  primaryWeaponId: string;
  secondaryWeaponId: string;
  armorId: string;
  shieldId: string;
  selectedCantrips: string[];
  selectedRank1Spells: string[];
  selectedRank2Spells: string[];
  sorcererSignatureChoices?: Record<number, string>;
  oracleSignatureChoices?: Record<number, string>;
  /** Lore mystery: the Lore skill it trains. */
  oracleLore?: string;
  /** Alchemist: formulas chosen for the formula book (beyond the research field's two). */
  alchemistFormulas?: string[];
  bardSignatureChoices?: Record<number,string>;
  /** One additional muse for the level-2 Multifarious Muse selection. */
  bardAdditionalMuse?:string;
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

/** Recommended oracle signature spells: the first known non-cantrip of each rank. */
function defaultOracleSignatures(spells:readonly SpellEntry[],level:number):Record<number,string>{
 const out:Record<number,string>={};
 for(let rank=1;rank<=Math.ceil(level/2);rank++){const s=spells.find(x=>x.rank===rank&&!x.isCantrip);if(s)out[rank]=s.name;}
 return out;
}
/** The alchemist's formula book: the research field's two formulas plus chosen ones, within budget.
 * Alchemist Dedication: Alchemical Crafting's 4 common formulas plus 4 more (feats:CJMkxlxHiHZQYDCz). */
export function alchemistFormulaBook(draft:Pick<CharacterBuilderDraft,'className'|'subclassName'|'level'|'alchemistFormulas'>,dedication=false):string[]{
 const field=draft.className==='Alchemist'?alchemistResearchField(draft.subclassName):undefined;
 if(!field){
  if(!dedication)return [];
  const fallback=defaultFormulaBook('Bomber',1);
  return [...new Set((draft.alchemistFormulas??[...fallback.field,...fallback.chosen]).map(formulaFamily))].slice(0,8);
 }
 const defaults=defaultFormulaBook(field,draft.level);
 const chosen=(draft.alchemistFormulas??defaults.chosen).map(formulaFamily).filter(f=>!defaults.field.includes(f));
 return [...new Set([...defaults.field,...chosen])].slice(0,defaults.field.length+formulaBookBudget(draft.level).chosen);
}

export const ROGUE_MASTERMIND_SKILLS=['arcana','nature','occultism','religion'] as const;
export function rogueKeyAbilities(subclass:string):AttributeKey[]{
 switch(rogueRacketName(subclass)){
  case 'ruffian':return ['dex','str'];
  case 'scoundrel':return ['dex','cha'];
  case 'mastermind':return ['dex','int'];
  default:return ['dex'];
 }
}
function builderKeyAbility(draft:CharacterBuilderDraft):AttributeKey{
 return draft.className==='Rogue'&&!rogueKeyAbilities(draft.subclassName).includes(draft.keyAbility)?'dex':draft.keyAbility;
}
function builderLockedSkillGrants(draft:CharacterBuilderDraft):SkillKey[]{
 const cls=BUILDER_CLASSES.find(c=>c.name===draft.className)??BUILDER_CLASSES[0];
 const bg=BUILDER_BACKGROUNDS.find(b=>b.name===draft.backgroundName)??BUILDER_BACKGROUNDS[0];
 let racketSkills:SkillKey[]=[];
 if(cls.name==='Rogue')switch(rogueRacketName(draft.subclassName)){
  case 'thief':racketSkills=['thievery'];break;
  case 'ruffian':racketSkills=['intimidation'];break;
  case 'scoundrel':racketSkills=['deception','diplomacy'];break;
  case 'mastermind':racketSkills=['society',draft.rogueMastermindSkill&&ROGUE_MASTERMIND_SKILLS.includes(draft.rogueMastermindSkill)?draft.rogueMastermindSkill:'arcana'];break;
 }
 const order=druidOrder(cls.name,draft.subclassName);
 const method=investigatorMethodologySkill(cls.name,draft.subclassName,draft.investigatorMethodologySkill);
 return [...cls.autoSkills,...(method?[method]:[]),...(order?[order.skill]:[]),...racketSkills,...swashbucklerStyleSkill(cls.name,draft.subclassName),...(sorcererBloodline(cls.name,draft.subclassName)?.skills ?? []),...(cls.name==='Witch'?[witchPatron(draft.subclassName)?.skill].filter((k):k is SkillKey=>!!k):[]),...(cls.name==='Oracle'&&oracleMysteryName(draft.subclassName)?[ORACLE_MYSTERIES[oracleMysteryName(draft.subclassName)!].skill]:[]),bg.trainedSkill];
}
export function builderLockedSkills(draft:CharacterBuilderDraft):Set<SkillKey>{
 return new Set(builderLockedSkillGrants(draft));
}
export function builderFreeSkillBudget(draft:CharacterBuilderDraft,int:number):number{
 const cls=BUILDER_CLASSES.find(c=>c.name===draft.className)??BUILDER_CLASSES[0];
 if(cls.name!=='Rogue'){
  const order=druidOrder(cls.name,draft.subclassName);
  const bg=BUILDER_BACKGROUNDS.find(b=>b.name===draft.backgroundName)??BUILDER_BACKGROUNDS[0];
  const duplicateOrderSkill=order&&(cls.autoSkills.includes(order.skill)||bg.trainedSkill===order.skill);
  return Math.max(1,cls.baseTrainedSkills+Math.max(0,int)+(duplicateOrderSkill?1:0)+(cls.name==='Investigator'?builderLockedSkillGrants(draft).length-builderLockedSkills(draft).size:0));
 }
 const grants=builderLockedSkillGrants(draft);
 return Math.max(0,7+int+grants.length-new Set(grants).size);
}
export function rogueSkillRanksThrough(draft:CharacterBuilderDraft,throughLevel:number,lockedOverride?:ReadonlySet<SkillKey>,budgetOverride?:number):Record<SkillKey,ProficiencyRank>{
 const ranks=Object.fromEntries(ALL_SKILLS.map(s=>[s.key,0])) as Record<SkillKey,ProficiencyRank>;
 if(draft.className!=='Rogue')return ranks;
 const locked=lockedOverride??builderLockedSkills(draft);
 const free=[...new Set(draft.trainedSkills)].filter(s=>!locked.has(s)&&ALL_SKILLS.some(k=>k.key===s)).slice(0,budgetOverride??builderFreeSkillBudget(draft,computeDraftAttributes(draft).int));
 for(const key of [...locked,...free])ranks[key]=2;
 for(let level=2;level<=Math.min(20,draft.level,throughLevel);level++){
  const key=draft.rogueSkillIncreases?.[level-2];
  const cap=level>=15?8:level>=7?6:4;
  if(key&&ALL_SKILLS.some(s=>s.key===key)&&ranks[key]<cap)ranks[key]=(ranks[key]+2) as ProficiencyRank;
 }
 return ranks;
}
/** The allocated Ranger class feat grants a young animal companion; the
 * optional companion form is not an independent source of class benefits. */
export function rangerAnimalCompanionGranted(draft:CharacterBuilderDraft):boolean{
 if(draft.className!=='Ranger')return false;
 const assigned=auditClassFeatSlots(draft).assigned;
 return draft.selectedFeats.some((name,i)=>assigned.has(i)&&/^animal companion(?: \(ranger\))?$/i.test(name.trim()));
}
export function rangerFavoredTerrainGranted(draft:CharacterBuilderDraft):boolean{
 if(draft.className!=='Ranger'||draft.level<2)return false;
 const assigned=auditClassFeatSlots(draft).assigned;
 return draft.selectedFeats.some((name,i)=>assigned.has(i)&&canonicalFeatName(name)==='favored terrain');
}
export const INITIAL_WARDEN_SPELLS = ['Gravity Weapon', 'Heal Companion', 'Magic Hide'] as const;
export function rangerWardenChoiceCount(draft: CharacterBuilderDraft): number {
  if (draft.className !== 'Ranger') return 0;
  const assigned = auditClassFeatSlots(draft).assigned;
  return Math.min(3, draft.selectedFeats.filter((name,index) => canonicalFeatName(name)==='initiate warden' && assigned.has(index)).length);
}
export function selectedRangerWardenSpells(draft: CharacterBuilderDraft): string[] {
  return [...new Set(draft.rangerWardenSpells ?? [])].filter(name => INITIAL_WARDEN_SPELLS.some(spell=>spell===name)).slice(0,rangerWardenChoiceCount(draft));
}

export function resolveClassTradition(
  cls: ClassOption,
  subclassName: string
): 'arcane' | 'divine' | 'occult' | 'primal' | undefined {
  const bloodline = sorcererBloodline(cls.name, subclassName);
  if (bloodline) return bloodline.tradition;
  const sub = subclassName.toLowerCase();
  if(cls.name==='Witch'){const patron=witchPatron(subclassName);if(patron)return patron.tradition;}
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

/** Native suggested familiar library. The patron's free spell is granted separately. */
export function recommendedWitchBook(subclass:string,level:number) {
 const patron=witchPatron(subclass);
 if(!patron)return undefined;
 const pool=SPELL_POOL_BY_TRADITION[patron.tradition];
 const pick=(rank:number,preferred:string[],count:number)=>{
  const eligible=listCompendiumSpells(s=>s.r===rank&&!s.fo&&s.tr.includes(patron.tradition)&&(!s.ra||s.ra==='common')&&
   !s.t.includes('hex')&&(rank!==1||s.n.toLowerCase()!==patron.spell.toLowerCase()));
  const names=new Map(eligible.map(s=>[s.n.toLowerCase(),s.n]));
  return [...new Set([...preferred.map(n=>names.get(n.toLowerCase())).filter((n):n is string=>!!n),...names.values()])].slice(0,count);
 };
 return {selectedCantrips:pick(0,pool.cantrips,10),selectedRank1Spells:pick(1,pool.rank1,5+(level>=2?2:0)),
  selectedRank2Spells:level>=3?pick(2,pool.rank2,2):[]};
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
  mods[builderKeyAbility(draft)] += 1;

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

export function investigatorMethodologySkill(className:string,subclassName:string,choice?:CharacterBuilderDraft['investigatorMethodologySkill']):SkillKey|undefined {
  if(className.toLowerCase()!=='investigator')return undefined;
  switch(subclassName.toLowerCase()){
    case 'empiricism': return choice&&(['arcana','crafting','occultism','society'] as string[]).includes(choice)?choice:'arcana';
    case 'forensic medicine':return 'medicine';
    case 'interrogation':return 'diplomacy';
    case 'alchemical sciences':return 'crafting';
    default:return undefined;
  }
}
/** Native archetype acquisition audit (class-slot and Free Archetype picks share
 * one history). Prerequisites are checked at each pick's slot level with the
 * dedication engine's grants from earlier accepted picks; nothing is inferred
 * from imported characters. Unknown prerequisites are flagged for review. */
export function auditDraftArchetypes(draft: CharacterBuilderDraft) {
  const cls = BUILDER_CLASSES.find(c=>c.name===draft.className) ?? BUILDER_CLASSES[0];
  const bg = BUILDER_BACKGROUNDS.find(b=>b.name===draft.backgroundName) ?? BUILDER_BACKGROUNDS[0];
  const anc = BUILDER_ANCESTRIES.find(a=>a.name===draft.ancestryName) ?? BUILDER_ANCESTRIES[0];
  const heritage = anc.heritages.find(h=>h.name===draft.heritageName) ?? anc.heritages[0];
  const prog = getClassProgressionProfile(cls.name);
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
    const trained = new Set([...builderLockedSkills(draft),...draft.trainedSkills]);
    const baseSkillRanks = {} as Record<SkillKey, ProficiencyRank>;
    for(const sk of ALL_SKILLS)baseSkillRanks[sk.key]=(trained.has(sk.key)?(level>=3&&cls.autoSkills.includes(sk.key)?4:2):0) as ProficiencyRank;
    const attributes=computeDraftAttributes({...draft,level});
    // Grants from dedications accepted earlier in slot order count toward later prerequisites.
    const dedications=resolveDedications({className:cls.name,level,
      feats:accepted.filter(p=>findDedication(p.name)).map(p=>({name:lookupCompendiumFeat(p.name)?.n??p.name,level:p.level})),
      baseSkillRanks,attributes,classArmorRank:Math.min(8,(cls.armorProfLvl1 as number)+2*prog.armorBumpLevels.filter(l=>l<=level).length) as ProficiencyRank,
      owned:new Set(owned),hasFamiliar:false,hasSlotSpellcasting:Boolean(cls.castingType),choices:draft.dedicationChoices,
      cantripPool:t=>SPELL_POOL_BY_TRADITION[t]?.cantrips??[]});
    for(const grant of dedications.grants)owned.add(canonicalFeatName(grant.name));
    const skills: CharacterFilterContext['skills']={};
    for(const sk of ALL_SKILLS)if(dedications.skillRanks[sk.key]>0)skills[sk.key]=dedications.skillRanks[sk.key];
    const weaponRanks:CharacterFilterContext['weaponRanks']=Object.fromEntries((['simple','martial','advanced','unarmed'] as const).map(category=>[category,getClassWeaponRank(cls.name,level,category,'sword',undefined,draft.subclassName)]));
    if(dedications.martialWeapons)weaponRanks.martial=Math.max(weaponRanks.martial??0,2) as ProficiencyRank;
    if(dedications.unarmedTrained)weaponRanks.unarmed=Math.max(weaponRanks.unarmed??0,2) as ProficiencyRank;
    return {level,className:cls.name,ancestry:anc.name,heritage:heritage.name,owned,skills,weaponRanks,
      lores:[{name:bg.loreName,rank:2 as ProficiencyRank},...dedications.lores.map(name=>({name,rank:2 as ProficiencyRank}))],attributes,
      vision:heritage.visionOverride??anc.vision,hasFocusPool:!!cls.defaultFocusSpells?.length||dedications.focusSpells.length>0,
      hasSpellSlots:!!cls.castingType};
  };
  return auditArchetypeSlots(draft,contextAt);
}

export function createRecommendedDraft(className = 'Fighter', level = 2): CharacterBuilderDraft {
  const cls = BUILDER_CLASSES.find((c) => c.name === className) ?? BUILDER_CLASSES[0];
  const key = cls.keyAbilities[0];
  const anc = BUILDER_ANCESTRIES[0]; // Human (2 free)
  const bg =
    BUILDER_BACKGROUNDS.find((b) => b.boostOptions.includes(key)) ?? BUILDER_BACKGROUNDS[0];
  const bgFixed = bg.boostOptions.includes(key) ? key : bg.boostOptions[0];
  // A class that casts with a different attribute (Magus: Int) boosts it first.
  const secondaryPriority: AttributeKey[] = Array.from(new Set([
    ...(cls.spellcastingAbility ? [cls.spellcastingAbility] : []),
    ...(['con', 'dex', 'wis', 'str', 'cha', 'int'] as AttributeKey[]),
  ])).filter((k) => k !== key && k !== bgFixed);
  const bgFree = secondaryPriority[0];
  const ancFree: AttributeKey[] = [key, secondaryPriority[0]];
  const lvl1Boosts: AttributeKey[] = [key, secondaryPriority[0], secondaryPriority[1], secondaryPriority[2]];
  const lvl5Boosts: AttributeKey[] = [key, secondaryPriority[0], secondaryPriority[1], secondaryPriority[2]];

  const trad = resolveClassTradition(cls, cls.subclasses[0]);
  const spellPool = trad ? SPELL_POOL_BY_TRADITION[trad] : null;
  const bloodline = sorcererBloodline(cls.name, cls.subclasses[0]);
  const isSummoner = cls.name === 'Summoner';
  const isWitch = cls.name === 'Witch';
  const initialPatron=isWitch?witchPatron(cls.subclasses[0]):undefined;
  const witchBook=initialPatron?recommendedWitchBook(initialPatron.name,level):undefined;
  const mind = cls.name === 'Psychic' ? psychicMind(cls.subclasses[0]) : undefined;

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
    ...(cls.name==='Wizard'?{wizardThesis:'Spell Substitution' as const}:{}),
    ...(mind ? {psychicSubconscious: 'Gathered Lore' as const} : {}),
    keyAbility: key,
    freeBoostsLvl1: lvl1Boosts,
    freeBoostsLvl5: lvl5Boosts,
    trainedSkills: Array.from(new Set([...cls.autoSkills, bg.trainedSkill])),
    ...(cls.name==='Rogue'?{rogueMastermindSkill:'arcana' as const,rogueSkillIncreases:['stealth','thievery'].slice(0,Math.max(0,level-1)) as SkillKey[]}:{}),
    ...(initialPatron?{witchInitialHex:'Patron’s Puppet' as const}:{}),
    selectedFeats: cls.recommendedFeats.filter(name => {
      const feat = lookupCompendiumFeat(name);
      return feat && featKind(feat) === 'class' && feat.l <= level && feat.t.includes(cls.name.toLowerCase()) && !feat.pre;
    }).filter(name => !subclassFeatGrants(cls.name, cls.subclasses[0]).some(g => canonicalFeatName(g) === canonicalFeatName(name)))
      .slice(0, Math.min(2, classFeatSlots({className:cls.name,subclassName:cls.subclasses[0],ancestryName:anc.name,level,selectedFeats:[]}).filter(s => s.restriction !== 'impulse').length)),
    fighterWeaponGroup: cls.name === 'Fighter' ? 'sword' : undefined,
    championBlessingChoice: cls.name === 'Champion' ? 'shield' : undefined,
    championArmamentSlot: cls.name === 'Champion' ? 'primary' : undefined,
    primaryWeaponId: cls.defaultWeaponId,
    secondaryWeaponId: cls.defaultSecondaryWeaponId ?? '',
    armorId: cls.defaultArmorId,
    shieldId: cls.defaultShieldId,
    selectedCantrips: witchBook?.selectedCantrips??(spellPool ? bloodline ? sorcererFreeChoices(bloodline, 0, level, spellPool.cantrips) : spellPool.cantrips.filter(n => !mind?.psi.some(p => p === n)).slice(0, mind ? 3 : 5) : []),
    selectedRank1Spells: witchBook?.selectedRank1Spells??(spellPool ? bloodline ? sorcererFreeChoices(bloodline, 1, level, spellPool.rank1) : cls.name==='Bard'?bardRepertoireChoices(spellPool.rank1,level,1,bardMuseSpell(cls.subclasses[0])):spellPool.rank1.filter(n => !mind?.ranked.some(p => p === n)).slice(0, mind ? Math.min(level, 2) : cls.isBoundedCaster ? 2 : 3) : []),
    selectedRank2Spells: witchBook?.selectedRank2Spells??(spellPool && level >= 3 ? bloodline ? sorcererFreeChoices(bloodline, 2, level, spellPool.rank2) : spellPool.rank2.filter(n => !mind?.ranked.some(p => p === n)).slice(0, mind && level === 3 ? 1 : 2) : []),
    ...(cls.name === 'Wizard' && level<=3 ? recommendedWizardBook(level,cls.subclasses[0]) : {}),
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

/** Pre-alteration native rank baseline for a fresh draft, used by the shadow
 * reviewed-derived path only. It follows the native class save progression
 * (including early Cleric doctrine ranks). buildCharacterSheetFromDraft layers
 * heritage and dedication rank features on top of this baseline; it is not a
 * reconstruction of imported or already modified sheet totals. */
export function freshBuilderRankBase(draft:CharacterBuilderDraft):{
  perception:ProficiencyRank;saves:Record<SaveKey,ProficiencyRank>;skills:Record<SkillKey,ProficiencyRank>
}{
  const lvl=Math.max(1,Math.min(20,draft.level));
  const prog=getClassProgressionProfile(draft.className);
  const cls=BUILDER_CLASSES.find(c=>c.name===draft.className)??BUILDER_CLASSES[0];
  const bg=BUILDER_BACKGROUNDS.find(b=>b.name===draft.backgroundName)??BUILDER_BACKGROUNDS[0];
  const trained=new Set<SkillKey>([...cls.autoSkills,bg.trainedSkill,...draft.trainedSkills]);
  const rankAt=(start:ProficiencyRank,bumps:number[]):ProficiencyRank=>
    Math.min(8,start+2*bumps.filter(b=>b<=lvl).length) as ProficiencyRank;
  const skills={} as Record<SkillKey,ProficiencyRank>;
  for(const sk of ALL_SKILLS)skills[sk.key]=trained.has(sk.key)?(lvl>=3&&cls.autoSkills.includes(sk.key)?4:2):0;
  return {perception:rankAt(cls.perceptionRank as ProficiencyRank,prog.perceptionBumpLevels),
    saves:{fortitude:getReviewedEarlyClericRanks(draft.className,lvl,draft.subclassName)?.fortitude??rankAt(cls.saves.fortitude as ProficiencyRank,prog.fortBumpLevels),
      reflex:rankAt(cls.saves.reflex as ProficiencyRank,prog.refBumpLevels),
      will:rankAt(cls.saves.will as ProficiencyRank,prog.willBumpLevels)},skills};
}

export function buildCharacterSheetFromDraft(draft: CharacterBuilderDraft,
  onLandSpeed?: (observation: NativeBuilderLandSpeedObservation)=>void,
  onDedications?: (result: DedicationResult)=>void): CharacterSheet {
  const subconscious = draft.className === 'Psychic' ? psychicSubconscious(draft.psychicSubconscious,draft.keyAbility) : undefined;
  if(subconscious) draft={...draft,keyAbility:PSYCHIC_SUBCONSCIOUS[subconscious].ability};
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
  const bloodline = sorcererBloodline(cls.name, draft.subclassName);
  const mystery = cls.name === 'Oracle' ? oracleMysteryName(draft.subclassName) : undefined;
  const researchField = cls.name === 'Alchemist' ? alchemistResearchField(draft.subclassName) : undefined;
  const order = druidOrder(cls.name,draft.subclassName);
  const wizardThesis=wizardThesisChoice(cls.name,draft.wizardThesis);
  const thesisGrant=wizardThesisFeatGrant(cls.name,wizardThesis,draft.wizardExperimentalFeat);


  // Feats
  const feats: ImportedFeat[] = [];
  const seen = new Set<string>();
  const addFeat = (name: string, category: ImportedFeat['category'], level: number, slot?: string) => {
    if (!name) return;
    // Assurance, Additional Lore and Skill Training are distinct per chosen skill.
    const canonical = generalSkillFeatIdentity(name);
    const key = cls.name==='Ranger' && canonical==='initiate warden' && slot ? `${canonical}:${slot}` : canonical;
    if (seen.has(key)) return;
    seen.add(key);
    const evolution=key==='elemental evolution'&&draft.className==='Barbarian'&&elementalEvolutionOptions(draft.subclassName).includes(draft.elementalEvolutionDamage??'')?draft.elementalEvolutionDamage:undefined;
    const classified=classifyImportedFeat(name, category, level);
    feats.push({...classified, ...(key!==canonical ? {id: `${classified.id}:${slot}`} : {}), ...(slot ? {slot} : {}), ...(evolution?{extra:evolution}:{})});
  };
  const directShieldGrant = classGrantsShieldBlock(cls.name,lvl);
  const doctrineShieldGrant = reviewedDoctrineShieldGrant(draft.className,draft.subclassName,lvl);
  for (const name of cls.autoFeats) {
    if (name === 'Shield Block') continue;
    const featureLevel = name === 'Bravery' ? 3 : 1;
    if (featureLevel <= lvl) addFeat(name, 'Feature', featureLevel);
  }
  if (cls.name==='Sorcerer') {
    addFeat('Sorcerous Potency','Feature',1);
    if (bloodline) {
      addFeat('Bloodline','Feature',1);
      addFeat('Bloodline Spells','Feature',1);
    }
    if (lvl >= 3) addFeat('Signature Spells','Feature',3);
  }
  if(subconscious){addFeat(subconscious,'Feature',1);addFeat(PSYCHIC_SUBCONSCIOUS[subconscious].action,'Feature',1);}
  if (lvl >= 3 && (cls.name === 'Psychic' || cls.name === 'Oracle')) addFeat('Signature Spells','Feature',3);
  if (cls.name === 'Alchemist') addFeat('Formula Book','Feature',1);
  if (cls.name==='Monk') addFeat('Powerful Fist','Feature',1);
  if (lvl>=3&&cls.name==='Monk') {
    addFeat('Incredible Movement','Feature',3);
    addFeat('Mystic Strikes','Feature',3);
  }
  if (lvl>=3&&cls.name==='Barbarian') addFeat('Furious Footfalls','Feature',3);
  if (cls.name==='Kineticist') { addFeat('Kinetic Aura','Feature',1); addFeat('Base Kinesis','Feature',1); }
  if (lvl>=3&&cls.name==='Kineticist') addFeat('Extract Element','Feature',3);
  if (lvl>=5&&cls.name==='Monk') addFeat('Expert Strikes','Feature',5);
  if (lvl>=3&&cls.name==='Rogue') addFeat('Deny Advantage','Feature',3);
  if (lvl>=3&&cls.name==='Investigator') {addFeat('Keen Recollection','Feature',3);addFeat('Skillful Lessons','Feature',3);}
  if (cls.name==='Swashbuckler') {
    for(const name of ['Panache','Precise Strike','Stylish Combatant',"Swashbuckler's Style"]) addFeat(name,'Feature',1);
    const styleFeat=swashbucklerStyle(draft.subclassName)?.feat;
    if(styleFeat) addFeat(styleFeat,styleFeat==='Dirty Trick'?'General':'Skill',1,'Subclass grant');
    if(lvl>=3) {
      for(const name of ['Fortitude Expertise','Opportune Riposte','Stylish Tricks','Vivacious Speed']) addFeat(name,'Feature',3);
    }
  }
  if(cls.name==='Champion'&&lvl>=3)addFeat('Blessing of the Devoted','Feature',3);
  if (lvl>=3&&cls.name==='Thaumaturge') addFeat('Lightning Reflexes','Feature',3);
  if (directShieldGrant) addFeat('Shield Block','Feature',1);
  if (doctrineShieldGrant) addFeat(doctrineShieldGrant.name,'Feature',doctrineShieldGrant.minLevel,'Subclass grant');
  for (const name of subclassFeatGrants(cls.name,draft.subclassName)) {
    const kind=lookupCompendiumFeat(name);
    addFeat(name,cls.name==='Investigator'&&kind&&featKind(kind)==='skill'?'Skill':'Feature',1,'Subclass grant');
  }
  if(thesisGrant)addFeat(thesisGrant,'Feature',1,'Thesis grant');
  if(order){
    addFeat(draft.druidVoiceOfNature==='Plant Empathy'?'Plant Empathy':'Animal Empathy','Feature',1,'Voice of Nature grant');
    addFeat('Voice of Nature','Feature',1);
    addFeat('Wildsong','Feature',1);
  }
  addFeat(bg.bonusFeat, 'Skill', 1);
  for(const name of fixedHeritageFeats(anc.name,heritage.name))addFeat(name,'Feature',1,'Heritage grant');
  const generalAudit = auditGeneralFeatSlots({...draft,trainedSkills:Array.from(new Set([...builderLockedSkills(draft),...draft.trainedSkills])),trainedLores:[bg.loreName],intelligence:mods.int},feats.map(f=>f.name));
  const archetypeAudit = auditDraftArchetypes(draft);
  const paragon = [...generalAudit.assigned.keys()].some(i=>canonicalFeatName(draft.selectedFeats[i])==='ancestral paragon');
  const ancestryAudit = auditAncestryFeatSlots(draft,paragon);
  // An invalid ancestry selection must not unlock a bonus class feat slot.
  const slotAudit = auditClassFeatSlots({...draft,selectedFeats:draft.selectedFeats.map((name,i)=>lookupCompendiumFeat(name)?.c==='ancestry'&&!ancestryAudit.assigned.has(i)?'':name)});
  const exploration=druidExploration(draft,slotAudit);
  if(exploration) addFeat(exploration.order.feat,'Feature',2,'Order Explorer grant');
  for(const choice of generalAudit.exact) addFeat(choice.source.name,'General',choice.slot.level,choice.slot.label);
  for (const [index,name] of draft.selectedFeats.entries()) {
    const hit = lookupCompendiumFeat(name);
    if (!hit) { addFeat(name, 'Class', lvl); continue; }
    const kind = featKind(hit);
    // Until the draft records actual per-slot choices, preserve the published
    // minimum level, never an invented level 1 or 2 for a higher-level feat.
    if (hit.l > lvl || kind === 'class' && !hit.t.includes(cls.name.toLowerCase()) && hit.t.some(t => BUILDER_CLASSES.some(c => c.name.toLowerCase() === t))) continue;
    const category: ImportedFeat['category'] = kind === 'class' ? 'Class' : kind === 'ancestry' ? 'Ancestry' : kind === 'skill' ? 'Skill' : kind === 'general' ? 'General' : kind === 'archetype' ? 'Archetype' : 'Feature';
    const skillSlotFeat=isSkillSlotFeat(hit);
    const assigned = kind==='general' ? generalAudit.assigned.get(index) : skillSlotFeat ? generalAudit.skillAssigned.get(index) : kind==='ancestry' ? ancestryAudit.assigned.get(index) : slotAudit.assigned.get(index);
    if((kind==='general'||kind==='ancestry'||skillSlotFeat)&&!assigned)continue;
    // Archetype feats in class slots must pass the shared acquisition audit (prerequisites, dedication lock, duplicates).
    if(kind==='archetype'&&!skillSlotFeat&&!archetypeAudit.accepted.some(p=>p.route==='class'&&p.index===index))continue;
    if(cls.name==='Wizard'&&kind==='class'&&!assigned)continue;
    if(cls.name==='Ranger'&&kind==='class'&&!assigned)continue;
    if(cls.name==='Bard'&&kind==='class'&&!assigned)continue;
    if(order&&lvl<=3&&kind==='class'){
      const key=canonicalFeatName(name);
      // Fixed order grants cannot be purchased independently of membership.
      if(Object.values(DRUID_ORDERS).some(o=>canonicalFeatName(o.feat)===key))continue;
      if(!assigned||key==='order explorer'&&exploration?.index!==index)continue;
      if(key==='enhanced familiar'&&order.companion!=='familiar')continue;
    }
    addFeat(name, category, assigned?.level ?? hit.l, assigned?.label);
  }
  if(cls.name==='Wizard'&&feats.some(f=>f.name==='Spellbook Prodigy'&&f.slot))
    addFeat('Magical Shorthand','Skill',1,'Spellbook Prodigy grant');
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
  const additionalMuse=cls.name==='Bard'?resolveAdditionalMuse(draft.subclassName,draft.bardAdditionalMuse,lvl,feats):undefined;
  if(additionalMuse){
    for(const name of subclassFeatGrants('Bard',additionalMuse))addFeat(name,'Feature',2,'Multifarious Muse grant');
  }
  // Free Archetype variant rule: slot N is gained at level 2N. Free picks use the
  // same validated acquisition history as archetype feats in class slots.
  for (const pick of archetypeAudit.accepted.filter(p=>p.route==='free')) {
    const name=lookupCompendiumFeat(pick.name)?.n??pick.name;
    const feat = classifyImportedFeat(name, 'Archetype', pick.level);
    feats.push({...feat,id:`${feat.id}-fa${pick.level}`,slot:pick.label,isFreeArchetype:true});
  }
  // Archetype dedications apply the same whether taken in a class feat or Free Archetype slot.
  const prog0Rank = (start: ProficiencyRank, bumps: number[]) => rankAt(start, bumps);
  const patron = cls.name==='Witch' ? witchPatron(draft.subclassName) : undefined;
  const basicLesson=patron&&lvl>=2&&feats.some(f=>f.category==='Class'&&f.slot&&canonicalFeatName(f.name)==='basic lesson')?witchBasicLesson(draft.witchLesson,draft.witchLessonSpell):undefined;
  const patronSpell=patron?.name==='Wilding Steward'&&draft.witchWildingSpell==='Summon Plant or Fungus'?draft.witchWildingSpell:patron?.spell;
  // Skills: fixed ancestry training precedes free choices; duplicate Lore
  // training contributes an extra free choice in the same native budget.
  // The witch patron skill is part of builderLockedSkills.
  const training=ancestryTrainingPlan(builderLockedSkills(draft),fixedHeritageSkills(anc.name,heritage.name),feats,replaceableHeritageSkills(anc.name,heritage.name));
  for(const grant of ancestryFeatBonusGrants(feats,training.fallbackFeats)){
    const key=canonicalFeatName(grant.name);
    if(seen.has(key))continue;
    seen.add(key);
    const classified=classifyImportedFeat(grant.name,grant.category,1,grant.extra);
    feats.push({...classified,slot:`${grant.sourceFeat} grant`});
  }
  const ancestrySkills=resolveAncestrySkillChoices(anc.name,heritage.name,training.locked,feats,draft);
  const baseTrained = new Set<SkillKey>([...ancestrySkills.locked,...draft.trainedSkills]);
  // Keep the exact chosen skill for later Skilled Human progression.
  const naturalSkillFeat=feats.find(f=>f.category==='Ancestry'&&canonicalFeatName(f.name)==='natural skill');
  if(naturalSkillFeat&&ancestrySkills.naturalChoices.length===2)naturalSkillFeat.extra=ancestrySkills.naturalChoices.join(', ');
  const rogueRanks=cls.name==='Rogue'?rogueSkillRanksThrough(draft,lvl,ancestrySkills.locked,builderFreeSkillBudget(draft,mods.int)+training.replacements):undefined;
  for(const feat of feats){const skill=skillTrainingChoice(feat.name,feat.extra);if(skill&&feat.category==='Skill'&&feat.slot&&!feat.isFreeArchetype)baseTrained.add(skill);}
  const baseSkillRanks = {} as Record<SkillKey, ProficiencyRank>;
  for (const sk of ALL_SKILLS) {
    const isTrained=baseTrained.has(sk.key);
    const heritageExpert=lvl>=5&&ancestrySkills.heritageChoice===sk.key;
    const rangerIncrease = cls.name==='Ranger' && lvl>=3 && (draft.rangerLevelThreeSkill ?? 'survival')===sk.key;
    baseSkillRanks[sk.key] = (rogueRanks ? Math.max(rogueRanks[sk.key],heritageExpert?4:0)
      : cls.name==='Ranger' ? Math.max(rangerIncrease ? (isTrained?4:2) : isTrained?2:0, isTrained&&heritageExpert?4:0)
      : isTrained ? (heritageExpert||lvl >= 3 && cls.name!=='Thaumaturge' && cls.autoSkills.includes(sk.key) ? 4 : 2) : 0) as ProficiencyRank;
  }
  const ownedBeforeDedications = new Set(feats.map((f) => f.name.toLowerCase()));
  const dedications = resolveDedications({
    className: cls.name,
    level: lvl,
    feats: feats.filter((f) => f.category === 'Archetype' && findDedication(f.name)).map((f) => ({ name: f.name, level: f.level })),
    baseSkillRanks,
    attributes: mods,
    classArmorRank: prog0Rank(cls.armorProfLvl1 as ProficiencyRank, prog.armorBumpLevels),
    owned: ownedBeforeDedications,
    hasFamiliar: cls.name==='Witch'||order?.companion==='familiar'||exploration?.order.companion==='familiar'||(draft.attachCompanion && draft.companionKind === 'familiar'),
    hasSlotSpellcasting: Boolean(cls.castingType),
    choices: draft.dedicationChoices,
    cantripPool: (t) => SPELL_POOL_BY_TRADITION[t]?.cantrips ?? [],
    validSkillFeat: (name) => {
      const hit = lookupCompendiumFeat(name);
      return hit && featKind(hit) === 'skill' && hit.l <= lvl ? hit.n : undefined;
    },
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
    const granted = classifyImportedFeat(grant.name, grant.category ?? 'Feature', grant.level);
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
  // At levels 1–3 the Ruffian alone has native medium-armor training.
  // A selected Armor Proficiency feat can grant the next category.
  const rogueArmorProf:ProficiencyRank|undefined=cls.name==='Rogue'&&lvl<=3?
    (armor.category==='unarmored'||armor.category==='light'||
     armor.category==='medium'&&(rogueRacketName(draft.subclassName)==='ruffian'||feats.some(f=>f.name.toLowerCase()==='armor proficiency'))||
     armor.category==='heavy'&&rogueRacketName(draft.subclassName)==='ruffian'&&feats.some(f=>f.name.toLowerCase()==='armor proficiency')?2:0):undefined;
  // Player Core Warpriest's Armor: trained in heavy armor at level 2.
  // Bulk relief and later armor expertise need the inventory/advancement path.
  const warpriestHeavy=cls.name==='Cleric'&&draft.subclassName==='Warpriest'&&lvl>=2&&
    feats.some(f=>canonicalFeatName(f.name)==="warpriest's armor"&&f.category==='Class'&&!!f.slot&&f.level>=2&&f.level<=lvl);
  const classArmorProf = armor.category==='heavy'&&warpriestHeavy?2:doctrineRanks?.armor[armor.category] ?? rogueArmorProf ?? rankAt(cls.armorProfLvl1 as ProficiencyRank, prog.armorBumpLevels);
  // Only armor the class (or doctrine) trains uses the class rank; otherwise a dedication's training, else untrained.
  const classTrainsArmor = armor.category === 'unarmored' || doctrineRanks !== undefined || cls.name === 'Cleric'
    || !classArmorCats || classArmorCats.includes(armor.category);
  const armorProf = rogueArmorProf!==undefined ? (Math.max(rogueArmorProf,dedications.armor[armor.category as 'light' | 'medium' | 'heavy'] ?? 0) as ProficiencyRank) : classTrainsArmor ? classArmorProf : (dedications.armor[armor.category as 'light' | 'medium' | 'heavy'] ?? 0);
  const ac = 10 + Math.min(mods.dex, armor.dexCap) + armor.acBonus + (armorProf > 0 ? lvl + armorProf : 0) + armorPotency;

  // Shield
  const shieldDef = SHIELD_CATALOG.find((s) => s.id === draft.shieldId);
  let shield: ShieldProfile | undefined =
    shieldDef && shieldDef.acBonus > 0
      ? {
          name: shieldDef.name,
          acBonus: shieldDef.acBonus,
          hardness: shieldDef.hardness,
          maxHp: shieldDef.maxHp,
          currentHp: shieldDef.maxHp,
        }
      : undefined;

  let championBlessing:ChampionBlessing|undefined;
  if(cls.name==='Champion'&&lvl>=3){
    if(draft.championBlessingChoice==='shield'){
      championBlessing={kind:'shield'};
      if(shield)shield=blessedShieldFromNativeBase(shield,lvl);
      addFeat('Blessed Shield','Feature',3,'Blessing of the Devoted');
    }else if(draft.championBlessingChoice==='swiftness'){
      championBlessing={kind:'swiftness'};
      addFeat('Blessed Swiftness','Feature',3,'Blessing of the Devoted');
    }
  }

  // Weapons with auto-scaling Potency & Striking Runes for higher levels
  const wpnPotency = lvl >= 10 ? 2 : lvl >= 2 ? 1 : 0;
  const wpnDice = lvl >= 4 ? 2 : 1;
  // Weapon specialization: +2 at expert, +3 master, +4 legendary (doubled at greater specialization).
  const isThief = cls.name === 'Rogue' && rogueRacketName(draft.subclassName)==='thief';

  const ironFists = feats.some(f=>canonicalFeatName(f.name)==='iron fists');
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
      ? Math.max(mods.dex,mods.str)
      : mods.str;
    return {
      id: `wpn-b-${item.id}`,
      name: `${wpnPotency > 0 ? `+${wpnPotency} ` : ''}${wpnDice > 1 ? 'Striking ' : ''}${item.name}`,
      group: item.group,
      weaponCategory: item.category,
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
      // Iron Fists (orc): fists lose nonlethal and gain shove.
      traits: item.id==='fist'&&ironFists?[...item.traits.filter(t=>t.toLowerCase()!=='nonlethal'),'Shove']:
        item.id==='fist'&&cls.name!=='Monk'&&!dedications.lethalUnarmed?[...item.traits,'Nonlethal']:item.traits,
    };
  };

  const weapons: WeaponAttack[] = [];
  const w1 = makeWeapon(draft.primaryWeaponId);
  if (w1) {
    const item=WEAPON_CATALOG.find(w=>w.id===draft.primaryWeaponId);
    const record=item&&lookupEquipmentByName(item.name);
    // The primary weapon is the free personal oversized weapon only when the
    // native catalog proves common access and the unadjusted price cap.
    const giant=cls.name==='Barbarian'&&draft.subclassName.toLowerCase()==='giant instinct'&&
      item&&!item.traits.some(t=>t.toLowerCase()==='unarmed')&&record?.type==='weapon'&&record.ra==='common'&&
      typeof record.priceGp==='number'&&record.priceGp<=9;
    weapons.push(giant?{...w1,titanMaulerOversized:true}:w1);
  }
  if (draft.secondaryWeaponId && draft.secondaryWeaponId !== draft.primaryWeaponId) {
    const w2 = makeWeapon(draft.secondaryWeaponId);
    if (w2) weapons.push(w2);
  }
  if (weapons.length === 0) {
    weapons.push(makeWeapon('dagger')!);
  }
  // Monk stance feats grant a stance-only unarmed attack built on the fist's statistics.
  if (cls.name === 'Monk') {
    const fist = makeWeapon('fist');
    for (const f of feats) if (fist && isMonkStance(f.name)) weapons.push(monkStanceAttack(f.name, fist, mods));
  }
  if(cls.name==='Champion'&&lvl>=3&&draft.championBlessingChoice==='armament'){
    const chosenId=draft.championArmamentSlot==='secondary'?draft.secondaryWeaponId:draft.primaryWeaponId;
    const idx=weapons.findIndex(w=>w.id==='wpn-b-'+chosenId);
    if(idx>=0){
      weapons[idx]=blessedArmamentFromNativeBase(weapons[idx]);
      championBlessing={kind:'armament',weaponId:weapons[idx].id,rune:'Ghost Touch'};
      addFeat('Blessed Armament','Feature',3,'Blessing of the Devoted');
    }
  }
  const naturalRank=getClassWeaponRank(cls.name,lvl,'unarmed','brawling',fighterWeaponGroup,draft.subclassName);
  weapons.push(...heritageNaturalWeapons(anc.name,heritage.name,lvl,mods,naturalRank,getWeaponSpecializationBonus(cls.name,lvl,naturalRank),isThief));

  const versatile=resolveVersatileChoices(heritage.name,feats,draft.versatileChoices);
  if(heritage.name==='Beastkin'&&versatile.choices.inherentAnimal)weapons.push(beastkinJaws(lvl,mods,naturalRank,getWeaponSpecializationBonus(cls.name,lvl,naturalRank),isThief));
  weapons.push(...ancestryFeatWeapons(feats,lvl,mods,naturalRank,getWeaponSpecializationBonus(cls.name,lvl,naturalRank),isThief,anc.name,heritage.name,versatile.choices));

  if(cls.name==='Witch'&&feats.some(f=>f.category==='Class'&&f.slot&&canonicalFeatName(f.name).replace(/[’']/g,'')==='witchs armaments')){
    const choice=draft.witchArmament&&WITCH_ARMAMENTS.includes(draft.witchArmament)?draft.witchArmament:'Eldritch Nails';
    const rank=getClassWeaponRank(cls.name,lvl,'unarmed','brawling',undefined,draft.subclassName);
    weapons.push(witchArmamentAttack(choice,lvl,mods,rank,getWeaponSpecializationBonus(cls.name,lvl,rank)));
  }


  // Skills
  const skills = {} as Record<SkillKey, { modifier: number; profRank: ProficiencyRank }>;
  for (const sk of ALL_SKILLS) {
    const prof: ProficiencyRank = dedications.skillRanks[sk.key] ?? 0;
    skills[sk.key] = {
      profRank: prof,
      modifier: mods[sk.ability] + (prof > 0 ? lvl + prof : 0),
    };
  }

  // Chirurgeon field benefit: Crafting rank and modifier stand in for Medicine.
  if (cls.name==='Alchemist'&&alchemistResearchField(draft.subclassName)==='Chirurgeon'&&skills.crafting.modifier>=skills.medicine.modifier)
    skills.medicine={...skills.crafting};

  // Raging Intimidation grants a skill feat outside the selectable skill
  // budget when the character actually meets its training prerequisite.
  if(ragingIntimidationGrantsGlare({className:cls.name,level:lvl,feats:feats.filter(f=>f.slot!==undefined),skillRanks:{intimidation:skills.intimidation.profRank}}))
    addFeat('Intimidating Glare','Feature',1,'Class feat grant: Raging Intimidation');

  // Spellcasting
  const tradition = resolveClassTradition(cls, draft.subclassName);
  const spellcasters: SpellcasterProfile[] = [];
  const focusSpells: SpellEntry[] = [];
  const spellProf: ProficiencyRank = rankAt(2, prog.spellBumpLevels);
  const spellAbility = cls.spellcastingAbility ?? draft.keyAbility;
  const spellMod = mods[spellAbility];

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
      // Oracle Spells per Day matches the sorcerer's table (3 at a new rank, then 4).
      const isSorcerer = cls.name === 'Sorcerer' || cls.name === 'Oracle';
      for (let r = 1; r <= maxRank; r++) {
        const fresh = r === maxRank && lvl % 2 === 1;
        slotsMax[r] = cls.name === 'Psychic' ? getStandardSlotsForRankAtLevel(lvl,r,prog) : isSorcerer ? (fresh ? 3 : 4) : fresh ? 2 : 3;
        slotsUsed[r] = 0;
      }
    }

    const mind=cls.name === 'Psychic' ? psychicMind(draft.subclassName) : undefined;
    const cantripMax=(cls.name === 'Psychic' ? 3 : 5)+cantripExpansionBonus({className:cls.name,level:lvl,feats:feats.filter(f=>f.slot!==undefined)});
    const wizard = cls.name==='Wizard';
    const lowWizard = wizard && lvl<=3;
    const museSpell=cls.name==='Bard'?bardMuseSpell(draft.subclassName):undefined;
    // Witches know up to 10 cantrips in the familiar but prepare cantripMax.
    const knownCantripNames=patron?[...new Map(draft.selectedCantrips.map(n=>[n.trim().toLowerCase(),n])).values()].slice(0,10):undefined;
    const mysteryGrant=(rank:number)=>mystery?ORACLE_MYSTERIES[mystery].granted[rank]:undefined;
    const oracleRank=(rank:number,selected:readonly string[],extra=0)=>[...(mysteryGrant(rank)?[mysteryGrant(rank)!]:[]),...oracleRepertoireChoices(mystery,rank,lvl,selected,extra)];
    const cantripNames=bloodline ? sorcererGiftRepertoire(bloodline, 0, lvl, draft.selectedCantrips, cantripMax - 5)
      : mystery ? oracleRank(0,draft.selectedCantrips,cantripMax-5)
      : wizard ? wizardBookChoices(draft.selectedCantrips,0,WIZARD_INITIAL_CANTRIPS)
      : knownCantripNames ? knownCantripNames.slice(0,cantripMax)
      : [...new Map(draft.selectedCantrips.map(n=>[n.trim().toLowerCase(),n])).values()].filter(n=>!mind?.psi.some(p=>p.toLowerCase()===n.trim().toLowerCase())).slice(0,cantripMax);
    // Psychic: the mind's granted spell is separate from the ordinary repertoire choices.
    const pickedRank=(names:string[],rank:number)=>{
      if(cls.name!=='Psychic')return names;
      const granted=mind?.ranked[rank-1];
      return [...new Map(names.map(n=>[n.trim().toLowerCase(),n])).values()]
        .filter(n=>n.trim().toLowerCase()!==granted?.toLowerCase()).slice(0,slotsMax[rank]??0);
    };
    const wizardRank2=lowWizard&&maxRank>=2?wizardBookChoices(draft.selectedRank2Spells,2,2):[];
    const firstRankNames = bloodline ? sorcererGiftRepertoire(bloodline, 1, lvl, draft.selectedRank1Spells)
      : mystery ? oracleRank(1,draft.selectedRank1Spells)
      : lowWizard ? wizardBookChoices(draft.selectedRank1Spells,1,wizardInitialRankedBudget(lvl,draft.subclassName)-wizardRank2.length)
      : cls.name==='Bard' ? bardRepertoireChoices(draft.selectedRank1Spells,lvl,1,museSpell)
      : patron ? [...new Map([...draft.selectedRank1Spells,...(patronSpell?[patronSpell]:[]),...(basicLesson?[basicLesson.spell]:[])].map(n=>[n.trim().toLowerCase(),n])).values()]
      : pickedRank(draft.selectedRank1Spells,1);
    const secondRankNames = bloodline ? sorcererGiftRepertoire(bloodline, 2, lvl, draft.selectedRank2Spells) : mystery ? oracleRank(2,draft.selectedRank2Spells) : lowWizard ? wizardRank2
      : cls.name==='Bard' ? bardRepertoireChoices(draft.selectedRank2Spells,lvl,2) : pickedRank(draft.selectedRank2Spells,2);
    const spells: SpellEntry[] = [
      ...(knownCantripNames??cantripNames).map((n) => resolveSpellEntry(n, 0, tradition, lvl)),
      ...firstRankNames.map((n) => resolveSpellEntry(n, 1, tradition, lvl)),
      ...(museSpell?[resolveSpellEntry(museSpell,1,tradition,lvl)]:[]),
      ...(maxRank >= 2 ? secondRankNames.map((n) => resolveSpellEntry(n, 2, tradition, lvl)) : []),
      ...(maxRank >= 3 ? pickedRank(draft.selectedRank3Spells,3).map((n) => resolveSpellEntry(n, 3, tradition, lvl)) : []),
      ...(maxRank >= 4 ? pickedRank(draft.selectedRank4Spells ?? [],4).map((n) => resolveSpellEntry(n, 4, tradition, lvl)) : []),
      ...(maxRank >= 5 ? pickedRank(draft.selectedRank5Spells ?? [],5).map((n) => resolveSpellEntry(n, 5, tradition, lvl)) : []),
    ];

    // Fail closed for psi cantrips rather than cast their ordinary versions.
    if(mind){
      for(const n of mind.psi) spells.push({...resolveSpellEntry(n,0,tradition,lvl),manualOnly:true});
      for(const [i,n] of mind.ranked.entries()){
        const rank=i+1;if(rank>maxRank)continue;
        const granted=resolveSpellEntry(n,rank,tradition,lvl);
        spells.push(draft.subclassName==='The Oscillating Wave'?{...granted,manualOnly:true}:granted);
      }
    }
    const signatureSpells:string[]=[];
    if(cls.name==='Psychic'&&lvl>=3){
      for(let rank=1;rank<=maxRank;rank++){
        const choices=spells.filter(s=>s.rank===rank&&!s.isCantrip&&!signatureSpells.some(n=>n.toLowerCase()===s.name.toLowerCase()));
        const requested=draft.psychicSignatures?.[rank];
        const chosen=requested?choices.find(s=>s.name.toLowerCase()===requested.toLowerCase()):undefined;
        // Default recommendation is displayed in the picker; stale choices
        // are replaced only by an actually owned spell of the same learned rank.
        if(chosen??choices[0])signatureSpells.push((chosen??choices[0]).name);
      }
    }
    spellcasters.push({
      ...(signatureSpells.length?{signatureSpells}:{}),
      name: `${cls.name} (${tradition[0].toUpperCase()}${tradition.slice(1)})`,
      tradition,
      castingType: cls.castingType,
      ...(cls.castingType==='prepared'?{preparationAccess:mainClassPreparationAccess(cls.name,tradition)}:{}),
      ability: spellAbility,
      attackBonus: spellMod + lvl + spellProf,
      spellDC: 10 + spellMod + lvl + spellProf,
      slotsMax,
      slotsUsed,
      spells,
      ...(bloodline && lvl >= 3 ? { signatureSpells: sorcererSignatureSpells(spells, lvl, draft.sorcererSignatureChoices) } : {}),
      ...(mystery && lvl >= 3 ? { signatureSpells: sorcererSignatureSpells(spells, lvl, draft.oracleSignatureChoices ?? defaultOracleSignatures(spells, lvl)) } : {}),
      ...(cls.name==='Bard'&&lvl>=3?{signatureSpells:bardSignatureSpells(spells,lvl,draft.bardSignatureChoices)}:{}),
      ...(cls.castingType==='prepared'?{preparedCantrips:cantripNames.slice(0,cantripMax)}:{}),
    });
  }

  if (bloodline) focusSpells.push(resolveSpellEntry(bloodline.focus, Math.ceil(lvl / 2), bloodline.tradition, lvl, true));
  // Revelation Spells: the mystery's initial revelation spell, a divine focus spell.
  if (mystery) focusSpells.push(resolveSpellEntry(ORACLE_MYSTERIES[mystery].revelation, Math.ceil(lvl / 2), 'divine', lvl, true));

  const innate=heritageInnateCaster(anc.name,heritage.name,draft.heritageMagic,lvl,mods.cha,tradition?spellProf:2);
  if(innate)spellcasters.push(innate);
  const atavism=elfAtavismHeritage(heritage.name,feats,versatile.choices);
  if(atavism){const inherited=heritageInnateCaster('Elf',atavism,undefined,lvl,mods.cha,tradition?spellProf:2);if(inherited)spellcasters.push(inherited);}
  spellcasters.push(...ancestryFeatInnateCasters(feats,anc.name,heritage.name,draft.ancestryMagicChoices,draft.heritageMagic,lvl,mods.cha,tradition?spellProf:2));

  // School selection, not a generic wizard default, grants the initial focus spell.
  const wizardSchoolSpells: Record<string, string> = {
    'School of Battle Magic': 'Force Bolt',
    'School of Ars Grammatica': 'Protective Wards',
    'School of Civic Wizardry': 'Earthworks',
    'School of Mentalism': 'Charming Push',
    'School of Protean Form': 'Scramble Body',
    'School of the Boundary': 'Fortify Summoning',
    'School of Unified Magical Theory': 'Hand of the Apprentice',
  };
  const schoolSpell = cls.name === 'Wizard' && Object.prototype.hasOwnProperty.call(wizardSchoolSpells, draft.subclassName)
    ? wizardSchoolSpells[draft.subclassName] : undefined;
  if(cls.name==='Bard') {
    for(const grant of bardFocusGrants(draft.subclassName,lvl,feats,additionalMuse))
      focusSpells.push(resolveSpellEntry(grant.name,grant.cantrip?0:1,'occult',lvl,true));
  }
  const classFocusSpells = [
    ...(cls.name === 'Wizard' ? (schoolSpell ? [schoolSpell] : []) : cls.name === 'Bard' ? [] : cls.defaultFocusSpells ?? []),
    // Conflux Spells: the hybrid study's conflux spell.
    ...(cls.name === 'Magus' && MAGUS_HYBRID_STUDIES[draft.subclassName] ? [MAGUS_HYBRID_STUDIES[draft.subclassName].conflux] : []),
  ];
  for (const fs of classFocusSpells) {
    focusSpells.push(resolveSpellEntry(fs, Math.ceil(lvl / 2), tradition ?? 'focus', lvl, true));
  }
  // Boost Eidolon is a link cantrip: a focus spell that costs no Focus Points.
  if (cls.name === 'Summoner') focusSpells.push(resolveSpellEntry(SUMMONER_LINK_CANTRIP, 0, tradition ?? 'focus', lvl, true));

  // Dedication spellcasting: cantrips only (Basic Spellcasting feats add slots later). Trained in spell attacks and DCs.
  for (const sc of dedications.spellcasting) {
    const mod = mods[sc.ability];
    const prepared = sc.castingType === 'prepared' ? sc.cantrips.slice(0, sc.cantripsPrepared ?? sc.cantrips.length) : undefined;
    spellcasters.push({
      name: `${sc.className} Dedication (${sc.tradition[0].toUpperCase()}${sc.tradition.slice(1)})`,
      tradition: sc.tradition,
      castingType: sc.castingType,
      ...(sc.castingType==='prepared'?{preparationAccess:'known' as const}:{}),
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

  if(order) for(const name of order.spells) {
    const spell=resolveSpellEntry(name,1,'focus',lvl,true);
    if(!focusSpells.some(f=>f.name.toLowerCase()===spell.name.toLowerCase())) focusSpells.push(spell);
  }

  // Untamed Form itself grants an order spell, unlike the other order feats.
  if(exploration?.order.feat==='Untamed Form'&&!focusSpells.some(f=>f.name.toLowerCase()==='untamed form')) focusSpells.push(resolveSpellEntry('Untamed Form',1,'focus',lvl,true));

  const wardenSpells = selectedRangerWardenSpells(draft);
  for (const name of wardenSpells) {
    if(!focusSpells.some(s=>s.name.toLowerCase()===name.toLowerCase()))focusSpells.push(resolveSpellEntry(name, 1, 'primal', lvl, true));
  }
  if (wardenSpells.length) {
    spellcasters.push({name:'Warden Spells (Primal)',tradition:'primal',castingType:'prepared',ability:'wis',attackBonus:mods.wis+lvl+2,spellDC:10+mods.wis+lvl+2,slotsMax:{},slotsUsed:{},spells:[],preparedCantrips:[]});
  }
  if(patron){
    focusSpells.push(resolveSpellEntry(patron.hex,0,patron.tradition,lvl,true));
    focusSpells.push(resolveSpellEntry(draft.witchInitialHex==='Phase Familiar'?'Phase Familiar':'Patron’s Puppet',Math.ceil(lvl/2),patron.tradition,lvl,true));
    if(basicLesson)focusSpells.push(resolveSpellEntry(basicLesson.hex,Math.ceil(lvl/2),patron.tradition,lvl,true));
    if(feats.some(f=>f.category==='Class'&&f.slot&&canonicalFeatName(f.name)==='cackle'))focusSpells.push(resolveSpellEntry('Cackle',Math.ceil(lvl/2),patron.tradition,lvl,true));
  }

  const focusPool = (order||cls.name==='Ranger'||cls.name==='Oracle') ? Math.min(3,focusSpells.length) : focusSpells.length > 0 ? 1 : 0;

  // Companion / Eidolon / Familiar
  const companions: CompanionProfile[] = [];
  // Companions become mature only through a Mature ... Companion feat (druid 4, ranger 6,
  // Mature Beastmaster Companion 4, ...), not automatically at a level.
  const matureCompanion = hasMatureCompanionFeat(feats, lvl);
  // The initial order grants a companion even when the generic optional toggle is off.
  // Do not turn an order grant into a different creature via stale draft fields.
  const companionKind=order?.companion ?? exploration?.order.companion ?? draft.companionKind;
  const attachCompanion=order && lvl<=3 ? Boolean(order.companion||exploration?.order.companion) : draft.attachCompanion || Boolean(order?.companion);
  const rangerCompanion=rangerAnimalCompanionGranted(draft);
  if(cls.name==='Witch'){
    const familiar=createFamiliar(lvl,ac,draft.companionName||'Pip');
    companions.push({...familiar,specialAbilities:[...(familiar.specialAbilities??[]),...(patron?[patron.familiarAbility]:[])]});
  }else if(rangerCompanion){
    companions.push(createAnimalCompanion(draft.companionSubtype,lvl,{
      name:draft.companionName,
      isMature:matureCompanion
    }));
  }else if(cls.name==='Alchemist'&&feats.some(f=>f.name==='Alchemical Familiar'&&f.slot)){
    // Alchemical Familiar (feats:loC0wIyIrsG43Zrd): a construct familiar that uses your Int.
    const familiar=createFamiliar(lvl,ac,draft.companionName||'Flask');
    companions.push({...familiar,subtype:'Alchemical',specialAbilities:[...(familiar.specialAbilities??[]),'Construct']});
  }else if(cls.name==='Wizard'&&feats.some(f=>f.name==='Familiar'&&f.slot)){
    companions.push(createFamiliar(lvl,ac,draft.companionName||'Pip'));
  }else if (attachCompanion&&cls.name!=='Wizard'&&!(cls.name==='Ranger'&&lvl<=3&&companionKind==='animal_companion')) {
    if (companionKind === 'eidolon') {
      // The class choice is authoritative; the companion form cannot select a second eidolon type.
      const eidolon=acquireNativeEidolon(draft.className,draft.subclassName,lvl,maxHp,companions,draft.companionName);
      if(eidolon) companions.push(eidolon);
    } else if (companionKind === 'familiar') {
      const familiar=createFamiliar(lvl, ac, draft.companionName || 'Pip');
      companions.push(order?.companion==='familiar'||exploration?.order.companion==='familiar'?{...familiar,subtype:'Leshy'}:familiar);
    } else {
      companions.push(
        createAnimalCompanion(draft.companionSubtype, lvl, {
          name: draft.companionName,
          isMature: matureCompanion,
          isMount: draft.companionMount,
        })
      );
    }
  }

  if(order?.companion&&exploration?.order.companion&&order.companion!==exploration.order.companion){
    const name=draft.druidSecondCompanionName?.trim();
    if(exploration.order.companion==='familiar') companions.push({...createFamiliar(lvl,ac,name||'Leshy'),subtype:'Leshy'});
    else companions.push(createAnimalCompanion(draft.companionSubtype,lvl,{name:name||'Companion',isMature:false,isMount:draft.companionMount}));
  }
  for (const c of dedications.companions) {
    if (c.kind === 'familiar') {
      if (!companions.some((x) => x.kind === 'familiar')) companions.push(createFamiliar(lvl, ac, draft.companionKind === 'familiar' && draft.companionName ? draft.companionName : 'Pip'));
    } else if (!companions.some((x) => x.kind === 'animal_companion')) {
      // Dedication companions start young; a Mature ... Companion archetype feat grows them.
      companions.push(createAnimalCompanion(draft.companionKind === 'animal_companion' ? draft.companionSubtype : 'Wolf', lvl, {
        name: draft.companionKind === 'animal_companion' && draft.companionName ? draft.companionName : undefined,
        isMature: matureCompanion,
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
  const classDC = 10 + lvl + classDCProf + mods[builderKeyAbility(draft)];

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
    ...weapons.filter(w=>!w.id.startsWith('ancestry-heritage-')&&!w.id.startsWith('ancestry-feat-')&&!w.id.startsWith('witch-armament-')).map((w) => w.name),
    ...(armor && armor.name !== 'Unarmored' ? [armor.name] : []),
    ...(shield ? [shield.name] : []),
    'Wayfinder',
    "Adventurer's Pack",
    // Alchemist: toolkit (Quick Alchemy requirement) and the free standard formula book.
    ...(cls.name === 'Alchemist' ? ["Alchemist's Toolkit", 'Formula Book'] : []),
    ...(featLower.has('battle medicine') ? ["Healer's Toolkit"] : []),
  ];

  const specials: string[] = [
    ...(ancestrySkills.heritageChoice ? ['Skilled Human: '+ancestrySkills.heritageChoice] : []),
    ...(draft.subclassName ? [draft.subclassName] : []),
    ...(exploration?[exploration.orderName]:[]),
    ...(wizardThesis?[wizardThesis]:[]),
    ...(additionalMuse?[additionalMuse]:[]),
    ...(subconscious?[subconscious,PSYCHIC_SUBCONSCIOUS[subconscious].action]:[]),
    ...(mystery?[ORACLE_MYSTERIES[mystery].curse.name]:[]),
    ...(cls.name === 'Rogue' ? [`Sneak Attack ${sneakAttackDice}d6`] : []),
    ...(cls.name === 'Ranger' && rangerEdge ? [`Hunter's Edge (${rangerEdge})`] : []),
    ...(cls.name === 'Champion' ? ["Champion's Reaction"] : []),
    ...(cls.name === 'Fighter' ? ['Reactive Strike', 'Bravery'] : []),
    ...(cls.name === 'Barbarian' ? ['Rage'] : []),
    ...(cls.name === 'Summoner' ? ['Act Together', 'Share Senses'] : []),
    // Dedication choices that combat reads from specials (style bravado, blast element).
    ...dedications.applied.flatMap((a) => a.blocked || !a.option ? []
      : a.def.className === 'Swashbuckler' ? [`Style: ${a.option.name}`]
      : a.def.className === 'Kineticist' ? [`Element: ${a.option.name}`]
      : a.def.className === 'Oracle' ? (() => { const m = oracleMysteryName(a.option.name); return m ? [`Mystery: ${m}`, ORACLE_MYSTERIES[m].curse.name] : []; })() : []),
  ];

  const sheet: CharacterSheet = applyClassSpellRules({
    id: `pc-b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    source: 'builder',
    lastUpdatedAt: new Date().toISOString(),
    name: cleanName,
    ancestry: anc.name,
    versatileChoices: versatile.choices,
    ancestryTraits: versatileActorTraits(anc.name,heritage.name,ancestrySourceFacts(anc.name)?.traits??[]),
    ancestryManualReview: [...(versatile.choices.elfAtavism==='manual'?['Elf Atavism: GM-adjudicated heritage']:[]),...(anc.manualReview??[]),...(heritage.manualReview?['Review heritage: '+heritage.name]:[])],
    size: archiveHeritageSize(anc.name,heritage.name)??defaultAncestrySize(anc.name),
    heritage: heritage.name,
    background: bg.name,
    className: cls.name,
    subclass: draft.subclassName,
    thaumaturgeImplementWeaponId:cls.name==='Thaumaturge'&&draft.subclassName==='Weapon Implement'&&w1&&eligibleImplementWeapon(w1)?w1.id:undefined,
    championBlessing,
    wizardThesis,
    fighterWeaponGroup: lvl >= 5 ? fighterWeaponGroup : undefined,
    generalFeatSourceChoices: generalAudit.exact.map(({slot,source})=>({slotLabel:slot.label,documentId:source.documentId,revision:source.revision})),
    level: lvl,
    xp: 0,
    faction: draft.faction,
    vision: atavism==='Cavern Elf'?'darkvision':resolveAncestryVision(anc.name,heritage.name,feats.map(f=>f.name),anc.vision),
    keyAbility: builderKeyAbility(draft),
    attributes: mods,
    maxHp,
    currentHp: maxHp,
    tempHp: 0,
    ac,
    armorPotency: cls.name === 'Summoner' ? armorPotency : undefined,
    speedFt: archiveHeritageLandSpeed(anc.name,heritage.name,anc.speedFt) + nativeBuilderSpeedBonus(feats),
    perception,
    classDC,
    saves,
    skills,
    lores: builderAdditionalLores(feats,[...mergeAncestryLores([bg.loreName, ...dedications.lores.filter((l) => l.toLowerCase() !== bg.loreName.toLowerCase() && !(cls.name==='Thaumaturge'&&l.toLowerCase()==='esoteric lore'))]
      .map((name) => ({ name, modifier: mods.int + lvl + 2, profRank: 2 as ProficiencyRank })),feats,lvl,mods.int), ...(cls.name==='Bard'&&(draft.subclassName==='Enigma Muse'||additionalMuse==='Enigma Muse')&&normalizeRulesName(bg.loreName)!=='bardic lore'?[{ name:'Bardic Lore', modifier: mods.int + lvl + 2, profRank: 2 as ProficiencyRank }]:[]), ...(cls.name==='Thaumaturge'?[esotericLore(lvl,mods.cha)]:[]),...(mystery==='Lore'?[{ name: (draft.oracleLore?.trim()||'Academia Lore').replace(/^(?!.*Lore$)(.*)$/,'$1 Lore'), modifier: mods.int + lvl + 2, profRank: 2 as ProficiencyRank }]:[])],lvl,mods.int),
    weapons,
    shield,
    spellcasters,
    focusPointsMax: cls.name === 'Psychic' ? 2 : patron?witchFocusCapacity(focusSpells):cls.name==='Bard'?Math.min(3,focusSpells.filter(s=>!s.isCantrip).length):focusPool,
    focusPointsCurrent: cls.name === 'Psychic' ? 2 : patron?witchFocusCapacity(focusSpells):cls.name==='Bard'?Math.min(3,focusSpells.filter(s=>!s.isCantrip).length):focusPool,
    focusSpells,
    rituals: [],
    feats,
    specials,
    ...(cls.name === 'Alchemist' || featLower.has('alchemist dedication') ? { formulaBook: alchemistFormulaBook(draft, cls.name !== 'Alchemist') } : {}),
    languages: [...new Set([...ancestryLanguagePlan(anc.name,heritage.name,mods.int,draft.additionalLanguages).languages,...versatileFeatLanguages(feats,heritage.name),...(order?['Wildsong']:[]),...dedications.languages])],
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
    rangerFavoredTerrain:rangerFavoredTerrainGranted(draft)&&validRangerTerrain(draft.rangerFavoredTerrain)?draft.rangerFavoredTerrain:undefined,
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
  onLandSpeed?.(observeBuilderLandSpeed(sheet.id,anc.name,archiveHeritageLandSpeed(anc.name,heritage.name,anc.speedFt),feats,sheet.speedFt));
  return sheet;
}
