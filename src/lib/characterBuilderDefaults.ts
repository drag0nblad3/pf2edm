import {classSkillRankFloors} from './classSkillFloors';
import {directClassFeatureRecords} from './compendium/directClassFeatureGrants';
import {recommendedAnimist} from './animistApparitions';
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
import { isAdditionalClass } from '../data/characterBuilder/additionalClasses';
import { sourceClassRankFloor } from './sourceClassProgression';
import {defaultTaggedClassChoices} from './taggedClassChoices';
import {recommendedDirge} from './reducedPreparedCasting';
import { getClassFistDie, getStandardSlotsForRankAtLevel, getClassProgressionProfile, getReviewedEarlyClericRanks, getClassWeaponRank, getWeaponSpecializationBonus, isFighterWeaponGroup, type WeaponProficiencyCategory } from './pf2eClassProgression';
import { auditClassFeatSlots, classFeatSlots, subclassFeatGrants, reviewedDoctrineShieldGrant, druidOrder, druidExploration, DRUID_ORDERS } from './classFeatSlots';
import { classGrantsShieldBlock } from './rules/imports/actionGrants';
import { sorcererBloodline, sorcererFreeChoices, sorcererGiftRepertoire, sorcererSignatureSpells } from './rules/spellcasting/sorcererAcquisition';
import { lookupCompendiumFeat, normalizeRulesName, listCompendiumSpells } from './pf2eRulesCompendium';
import { WIZARD_INITIAL_CANTRIPS, recommendedWizardBook, wizardBookChoices, wizardInitialRankedBudget ,recommendedMagusInitialBook} from './rules/spellcasting/wizardSpellbook';
import {oracleMysteryName,ORACLE_MYSTERIES,oracleFreeChoiceLimit} from './oracleClass';
import { bardMuseSpell, bardRepertoireChoices, bardFocusGrants, bardSignatureSpells, resolveAdditionalMuse } from './rules/spellcasting/bardAcquisition';
import { canonicalFeatName, featKind, type CharacterFilterContext } from './rulesFilter';
import { auditArchetypeSlots, type ArchetypePick } from './archetypeFeatSlots';
import { classArmorCategories, dedicationExtra, familiarCategory, resolveDedications, type DedicationChoices, type DedicationResult } from './archetypeDedications';
import { findDedication, GRANTED_ABILITY_NOTES } from '../data/archetypes/dedications';
import { BUILDER_ANCESTRIES } from '../data/characterBuilder/ancestries';
import { BUILDER_BACKGROUNDS } from '../data/characterBuilder/backgrounds';
import { BUILDER_CLASSES, psychicMind, psychicSubconscious, PSYCHIC_SUBCONSCIOUS, type PsychicSubconscious } from '../data/characterBuilder/classes';
import { SPELL_POOL_BY_TRADITION } from '../data/characterBuilder/spellPools';

import type { CharacterBuilderDraft } from './characterBuilderDraft';
import { builderLockedSkills, resolveClassTradition, recommendedWitchBook, computeDraftAttributes } from './characterBuilderChoices';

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
    for(const sk of ALL_SKILLS)baseSkillRanks[sk.key]=(trained.has(sk.key)?(!isAdditionalClass(cls.name)&&level>=3&&cls.autoSkills.includes(sk.key)?4:2):0) as ProficiencyRank;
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
  const mystery=cls.name==='Oracle'?oracleMysteryName(cls.subclasses[0]):undefined;
  const oracleDefaults=(rank:number,preferred:readonly string[])=>{
    const excluded=new Set(Object.values(mystery?ORACLE_MYSTERIES[mystery].granted:{}).map(n=>normalizeRulesName(n!)));
    const pool=listCompendiumSpells(s=>!!s.sourceId&&s.r===rank&&!s.fo&&s.tr.includes('divine')&&(!s.ra||s.ra==='common'));
    const names=[...preferred.filter(n=>pool.some(s=>normalizeRulesName(s.n)===normalizeRulesName(n))),...pool.map(s=>s.n)];
    return [...new Map(names.filter(n=>!excluded.has(normalizeRulesName(n))).map(n=>[normalizeRulesName(n),n])).values()].slice(0,oracleFreeChoiceLimit(level,rank));
  };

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
    ...(isAdditionalClass(cls.name)?{taggedClassChoices:defaultTaggedClassChoices(cls.name,level)}:{}),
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
    selectedRank1Spells: witchBook?.selectedRank1Spells??(spellPool ? mystery ? oracleDefaults(1,spellPool.rank1) : bloodline ? sorcererFreeChoices(bloodline, 1, level, spellPool.rank1) : cls.name==='Bard'?bardRepertoireChoices(spellPool.rank1,level,1,bardMuseSpell(cls.subclasses[0])):spellPool.rank1.filter(n => !mind?.ranked.some(p => p === n)).slice(0, mind ? Math.min(level, 2) : isSummoner ? Math.min(3,level+1) : cls.isBoundedCaster ? 2 : 3) : []),
    selectedRank2Spells: witchBook?.selectedRank2Spells??(spellPool && level >= 3 ? mystery ? oracleDefaults(2,spellPool.rank2) : bloodline ? sorcererFreeChoices(bloodline, 2, level, spellPool.rank2) : spellPool.rank2.filter(n => !mind?.ranked.some(p => p === n)).slice(0, (mind||isSummoner) && level === 3 ? 1 : 2) : []),
    ...(cls.name === 'Wizard' && level<=3 ? recommendedWizardBook(level,cls.subclasses[0]) : {}),
    ...(cls.name==='Magus'&&level===1?recommendedMagusInitialBook():{}),
    selectedRank3Spells: spellPool && level >= 5 ? mystery ? oracleDefaults(3,spellPool.rank3) : bloodline ? sorcererFreeChoices(bloodline,3,level,spellPool.rank3) : spellPool.rank3.slice(0, 2) : [],
    ...(cls.name==='Necromancer'?recommendedDirge(level):cls.name==='Animist'?recommendedAnimist(level):{}),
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
  const trained=new Set<SkillKey>([...(isAdditionalClass(cls.name)?builderLockedSkills(draft):[...cls.autoSkills,bg.trainedSkill]),...draft.trainedSkills]);
  const rankAt=(start:ProficiencyRank,bumps:number[]):ProficiencyRank=>
    Math.min(8,start+2*bumps.filter(b=>b<=lvl).length) as ProficiencyRank;
  const skills={} as Record<SkillKey,ProficiencyRank>;
  for(const sk of ALL_SKILLS)skills[sk.key]=trained.has(sk.key)?(!isAdditionalClass(cls.name)&&lvl>=3&&cls.autoSkills.includes(sk.key)?4:2):0;
  const grants=isAdditionalClass(cls.name)?directClassFeatureRecords(cls.name,lvl,draft.taggedClassChoices).records:[];
  for(const [skill,rank] of Object.entries(classSkillRankFloors(cls.name,lvl,grants)) as [SkillKey,ProficiencyRank][])
    skills[skill]=Math.max(skills[skill],rank) as ProficiencyRank;
  const source=isAdditionalClass(cls.name)?sourceClassRankFloor(cls.name,lvl,draft.subclassName):undefined;
  const floor=(key:string,fallback:ProficiencyRank)=>(source?.[key]??fallback) as ProficiencyRank;
  return {perception:floor('perception',rankAt(cls.perceptionRank as ProficiencyRank,prog.perceptionBumpLevels)),
    saves:{fortitude:floor('fortitude',getReviewedEarlyClericRanks(draft.className,lvl,draft.subclassName)?.fortitude??rankAt(cls.saves.fortitude as ProficiencyRank,prog.fortBumpLevels)),
      reflex:floor('reflex',rankAt(cls.saves.reflex as ProficiencyRank,prog.refBumpLevels)),
      will:floor('will',rankAt(cls.saves.will as ProficiencyRank,prog.willBumpLevels))},skills};
}

