import {isRepeatableCreatedCasterGrant} from './archetypeClassFeatSources';
import {skillIncreaseRanks} from './builderSkillIncreases';
import {commanderExpansionOptions,TACTICAL_EXPANSION} from './commanderTactics';
import {detectMagicExplorationRank} from './rules/exploration/utilitySpellAccess';
import {reconcileArcaneSense} from './rules/spellcasting/arcaneSense';
import {grantPilgrimToken} from './rules/exploration/pilgrimToken';
import {weaponProficiencyChoice,cannyAcumenChoice,cannyRankFloor,type CannyStatistic} from './generalProficiencyFeats';
import {archetypeNaturalWeapons} from './archetypeNaturalWeapons';
import {linkInvestigatorMethodologyGrant} from './compendium/investigatorMethodologyGrants';
import {projectPirateTrainingChoice} from './pirateTraining';
import {shamanEnhancedFamiliar} from './animistPractices';
import {classFeatSkillGrantRecords} from './classFeatSkillGrants';
import {applyNativeChampionDeity,championStartingWeaponAllowed} from './rules/progression/championDeity';
import {linkNewAuthoredEquipment} from './compendium/authoredEquipmentIdentity';
import {selectArcaneBond} from './rules/spellcasting/wizardArcaneBond';
import {initialArmorInnovation,innovationArmorCatalog} from './rules/integration/inventorArmorInnovation';
import {initialWeaponInnovation,innovationWeaponTraits} from './rules/integration/inventorInnovation';
import {classSkillRankFloors} from './classSkillFloors';
import {classLores} from './animistApparitions';
import {authoredTorchStock} from './torchStock';
import {TORCH_SOURCE} from './rules/integration/illumination';
import {ADVENTURERS_KIT_NAME,consolidateStartingGear} from '../data/campaigns/adventurersKit';
import { withStartingGearWallet } from './startingGearBudget';
import {ownedMaximumHpBonus} from './rules/imports/ownedVitalityRuntime';
import {buildNativeSpellcasting} from './buildNativeSpellcasting';
import {buildNativeCompanions} from './buildNativeCompanions';
import {ownsClassFamiliarGrant} from './pf2eCompanions';
import {beastkinJaws} from './rules/integration/beastkinShape';
import {HOLD_MARK_EMBLEMS,ORC_WARMASK,WARMASK_SOURCES,iruxiClawUpgrade,ownedFixedAncestrySource,clanLoreGrant,resolveFreeHeartBackground,ancestralLinguisticsLanguage,consultTheStarsGrant,naturalMutagenDailyGrant} from './ancestryAcquisition';
import {matchesAncestryFeat} from './ancestryFeatSlots';
import {projectOwnedAncestrySize,projectOwnedAncestryBaseSpeed} from './ancestryMovement';
import {ancestryUnarmoredAc,ancestryInnateArmor,ownsFerrousoul} from './ancestryCombatPassives';
import { borrowedHeritage, resolveVersatileChoices } from './versatileHeritageChoices';
import {versatileActorTraits} from '../data/characterBuilder/versatileHeritages';
import { archiveHeritageSize, archiveHeritageLandSpeed } from '../data/characterBuilder/ancestryArchive';
import { ancestrySourceFacts } from './characterSourceFacts';
import { acquiredClassChoiceRanks,sourceClassRankFloor } from './sourceClassProgression';
import { isAdditionalClass } from '../data/characterBuilder/additionalClasses';
import { directClassFeatureRecords } from './compendium/directClassFeatureGrants';

import {ensureDailyResources} from './dailyResources';
import { reviewedClassArmorRanks,archetypeArmorRanks } from './reviewedArmorRanks';
import { rogueRacketName } from './rules/integration/sneakAttack';
import { esotericLore, eligibleImplementWeapon } from './rules/integration/thaumaturge';
import { CharacterSheet, ChampionBlessing, ConsumableItem, ImportedFeat, ProficiencyRank, SaveKey, ShieldProfile, SkillKey, WeaponAttack } from '../types/pf2e';
import { witchPatron, witchBasicLesson, witchArmamentAttack, WITCH_ARMAMENTS } from './rules/integration/witchPatrons';
import { ALL_SKILLS } from './pf2eRules';
import { projectBlessedShield, blessedArmamentFromNativeBase, championArmamentRunesFor } from './rules/progression/champion';
import { elementalEvolutionOptions, swashbucklerStyle } from './playerRules';
import { classifyImportedFeat } from './pf2eCompendium';
import { findClassFeatureEdge, linkAuthoredClassFeature } from './compendium/classFeatureIdentity';

import { getClassFistDie, getClassProgressionProfile, getReviewedEarlyClericRanks, getClassWeaponRank, getWeaponSpecializationBonus, isFighterWeaponGroup } from './pf2eClassProgression';
import { auditClassFeatSlots, subclassFeatGrants, reviewedDoctrineShieldGrant, druidOrder, druidExploration, DRUID_ORDERS } from './classFeatSlots';
import {ownedArchetypeGrant} from './rules/imports/archetypeGrants';
import { classGrantsShieldBlock } from './rules/imports/actionGrants';
import { auditGeneralFeatSlots, generalSkillFeatIdentity, ancestryGrantedFeatIdentity, isSkillSlotFeat } from './generalFeatSlots';
import {builderAdditionalLores,skillTrainingChoice} from './rules/exploration/skillTrainingFeats';
import { nativeBuilderSpeedBonus, observeBuilderLandSpeed, type NativeBuilderLandSpeedObservation } from './rules/integration/reviewedDerivedSpeed';
import { applyClassSpellRules, ensurePreparedSlots } from './spellcasting';
import { lookupEquipmentByName } from './equipmentCompendium';
import { offeredSkillKits, pickedSkillKits, withSkillKits } from './skillKits';
import { sorcererBloodline } from './rules/spellcasting/sorcererAcquisition';
import { lookupCompendiumFeat, normalizeRulesName } from './pf2eRulesCompendium';
import { withCreatedPalatineFeats } from './archetypeDomainInnateFollowups';
import { withCreatedArchetypeSpells } from './rules/spellcasting/createdArchetypeSpells';
import { withCreatedPsi } from './rules/spellcasting/archetypePsychic';
import { withCreatedBlessing } from './campaigns/championBlessingAdvancement';
import { withCreatedDevotion } from './archetypeLevelFourExistingGrants';
import { withCreatedCasterClassFeats } from './archetypeBasicClassFeats';
import { withCreatedArchetypeFocus } from './rules/spellcasting/archetypeChosenFocus';
import { withCreatedMakeshiftStaff } from './rules/spellcasting/makeshiftStaff';
import { wizardThesisChoice, wizardThesisFeatGrant } from './rules/spellcasting/wizardTheses';

import { resolveAdditionalMuse } from './rules/spellcasting/bardAcquisition';
import { withCreatedMercy } from './mercyOptions';
import { additionalArchetypeFeat, canonicalFeatName, featKind } from './rulesFilter';
import {higherAncestryBonusRecords} from './higherAncestryBonusGrants';
import { ancestryFeatWeapons, ancestryTrainingPlan, ancestryFeatBonusGrants, resolveAncestrySkillChoices, mergeAncestryLores, ownedFixedAncestryLore, resolveGeneralTraining, resolveGnomeObsession, versatileFeatLanguages } from './ancestryFeatEffects';
import {heritageStartingFeats,wardenBenefit,chosenHeritageFeat,chosenHeritageLandSpeed,chosenHeritageTraits,heritageSkillChoice} from './heritageChoices';
import { fixedHeritageFeats, fixedHeritageSkills, replaceableHeritageSkills, heritageAncestryHp, heritageNaturalWeapons } from './ancestryHeritageRules';
import { auditAncestryFeatSlots, ancestryLanguagePlan, multilingualAllowance, resolveAncestryVision, projectOwnedAncestryVision } from './ancestryFeatSlots';
import { defaultAncestrySize } from './rules/combat/gridGeometry';
import {validRangerTerrain} from './rules/integration/rangerTerrain';
import { withFormulaChoices } from './campaigns/formulas';
import { builderWeaponRank } from './builderGearProficiency';
import { classArmorCategories, dedicationExtra, resolveDedications, type DedicationResult } from './archetypeDedications';
import { findDedication, GRANTED_ABILITY_NOTES } from '../data/archetypes/dedications';
import { ORACLE_MYSTERIES, oracleMysteryName } from './oracleClass';
import { withCreatedDomainFeats } from './rules/spellcasting/domainFeats';
import { alchemistResearchField,hasAlchemicalSciences } from './alchemistClass';
import { BUILDER_ANCESTRIES } from '../data/characterBuilder/ancestries';
import { BUILDER_BACKGROUNDS, resolveBuilderBackground } from '../data/characterBuilder/backgrounds';
import { backgroundAbility, backgroundVision } from '../data/characterBuilder/backgroundAbilities';
import { BUILDER_CLASSES, psychicSubconscious, PSYCHIC_SUBCONSCIOUS } from '../data/characterBuilder/classes';
import { PAIRED_WEAPON, WEAPON_CATALOG, ARMOR_CATALOG, SHIELD_CATALOG } from '../data/characterBuilder/equipment';
import { SPELL_POOL_BY_TRADITION } from '../data/characterBuilder/spellPools';
import { withCreatedThresholds } from './campaigns/kineticistThresholdAdvancement';
import { kineticGateSummary } from './kineticGate';
import { stanceAttacks } from './earlyClassFeatures';

import type { CharacterBuilderDraft } from './characterBuilderDraft';
import { alchemistFormulaBook, builderKeyAbility, builderLockedSkills, builderFreeSkillBudget, rogueSkillRanksThrough, rangerFavoredTerrainGranted, computeDraftAttributes } from './characterBuilderChoices';
import { auditDraftArchetypes } from './characterBuilderDefaults';
import { buildCreationRecordFromDraft, buildInitialLevelHistoryFromDraft } from './characterBuildRecord';
import { mundaneWeaponProfile } from './inventoryWeapon';
import { ensureCharacterInventory } from './inventoryState';
import {initialCommanderBanner} from './rules/integration/commanderBanner';
import { resolveDruidVoiceOfNature } from './druidVoiceOfNature';

export type { AncestryOption, BackgroundOption, ClassOption, WeaponCatalogItem, ArmorCatalogItem, ShieldCatalogItem } from '../data/characterBuilder/types';
export type { CharacterBuilderDraft } from './characterBuilderDraft';
export { alchemistFormulaBook, ROGUE_MASTERMIND_SKILLS, rogueKeyAbilities, builderLockedSkills, builderFreeSkillBudget, rogueSkillRanksThrough, rangerAnimalCompanionGranted, commanderAnimalCompanionGranted, classAnimalCompanionGranted, championFaithfulSteedGranted, rangerFavoredTerrainGranted, INITIAL_WARDEN_SPELLS, ADVANCED_WARDEN_SPELLS, rangerWardenChoiceCount, selectedRangerWardenSpells, rangerAdvancedWardenChoiceCount, selectedRangerAdvancedWardenSpells, resolveClassTradition, recommendedWitchBook, computeDraftAttributes, investigatorMethodologySkill } from './characterBuilderChoices';
export { auditDraftArchetypes, createRecommendedDraft, freshBuilderRankBase } from './characterBuilderDefaults';
export { BUILDER_ANCESTRIES } from '../data/characterBuilder/ancestries';
export { BUILDER_BACKGROUNDS } from '../data/characterBuilder/backgrounds';
export { BUILDER_CLASSES } from '../data/characterBuilder/classes';
export { WEAPON_CATALOG, ARMOR_CATALOG, SHIELD_CATALOG } from '../data/characterBuilder/equipment';
export { SPELL_POOL_BY_TRADITION } from '../data/characterBuilder/spellPools';

export function buildCharacterSheetFromDraft(draft: CharacterBuilderDraft,
  onLandSpeed?: (observation: NativeBuilderLandSpeedObservation)=>void,
  onDedications?: (result: DedicationResult)=>void,
  identity?:{id:string;createdAt:string}): CharacterSheet {
  const subconscious = draft.className === 'Psychic' ? psychicSubconscious(draft.psychicSubconscious,draft.keyAbility) : undefined;
  if(subconscious) draft={...draft,keyAbility:PSYCHIC_SUBCONSCIOUS[subconscious].ability};
  const lvl = Math.max(1, Math.min(20, draft.level));
  const prog = getClassProgressionProfile(draft.className, draft.subclassName);
  // Proficiency rank at this level: the starting rank plus one step for each class-feature bump reached.
  const rankAt = (start: ProficiencyRank, bumps: number[]): ProficiencyRank =>
    Math.min(8, start + 2 * bumps.filter((b) => b <= lvl).length) as ProficiencyRank;
  const anc = BUILDER_ANCESTRIES.find((a) => a.name === draft.ancestryName) ?? BUILDER_ANCESTRIES[0];
  const heritage = anc.heritages.find((h) => h.name === draft.heritageName) ?? anc.heritages[0];
  const bg = resolveBuilderBackground(draft);
  const cls = BUILDER_CLASSES.find((c) => c.name === draft.className) ?? BUILDER_CLASSES[0];
  const additionalRanks=isAdditionalClass(cls.name)?sourceClassRankFloor(cls.name,lvl,draft.subclassName):undefined;
  const sourceRank=(selector:string,fallback:ProficiencyRank):ProficiencyRank=>(additionalRanks?.[selector]??fallback) as ProficiencyRank;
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
    const key = slot&&(cls.name==='Ranger'&&['initiate warden','advanced warden'].includes(canonical)||cls.name==='Commander'&&canonical==='tactical expansion'||canonical==='armor proficiency'||category==='Archetype'&&isRepeatableCreatedCasterGrant(lookupCompendiumFeat(name))) ? `${canonical}:${slot}` : canonical;
    if (seen.has(key)) return;
    seen.add(key);
    const evolution=key==='elemental evolution'&&draft.className==='Barbarian'&&elementalEvolutionOptions(draft.subclassName).includes(draft.elementalEvolutionDamage??'')?draft.elementalEvolutionDamage:undefined;
    const canny=cannyAcumenChoice(name),weapon=weaponProficiencyChoice(name);
    const display=canny?classifyImportedFeat('Canny Acumen',category,level,canny):weapon?classifyImportedFeat('Weapon Proficiency',category,level,weapon):classifyImportedFeat(name, category, level);
    const edge=category==='Feature'&&!slot?findClassFeatureEdge(cls.name,name):undefined;
    const linked=edge?.level===level?linkAuthoredClassFeature(cls.name,display):display;
    const classified=cls.name==='Investigator'&&slot==='Subclass grant'?linkInvestigatorMethodologyGrant(draft.subclassName,linked):linked;
    feats.push({...classified, ...(key!==canonical ? {id: `${classified.id}:${slot}`} : {}), ...(slot ? {slot} : {}), ...(evolution?{extra:evolution}:{})});
  };
  const additionalFeatures=isAdditionalClass(cls.name)?directClassFeatureRecords(cls.name,lvl,draft.taggedClassChoices):undefined;
  if(additionalFeatures){
    feats.push(...additionalFeatures.records);
    feats.push(...shamanEnhancedFamiliar(cls.name,lvl,feats));
    for(const f of additionalFeatures.records)seen.add(generalSkillFeatIdentity(f.name));
  }
  // Preserve the distinct mandatory parent and action-child source identities.
  if(cls.name==='Kineticist'&&lvl>=3){
    const extract=directClassFeatureRecords(cls.name,lvl,draft.taggedClassChoices).records.filter(f=>
      f.publishedFeatSourceId==='class-features:jyCEC3eC4B6YaGoy'||f.publishedFeatSourceId==='actions:low5ORd87QeA9Oug');
    if(extract.length===2){feats.push(...extract);seen.add(generalSkillFeatIdentity('Extract Element'));}
  }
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
  if (cls.name === 'Alchemist') {
    addFeat('Formula Book','Feature',1);
    if (lvl >= 5) {
      const stamp = (name: string, level: number, sourceId: string) => {
        addFeat(name, 'Feature', level);
        const rec = feats.find(f => f.name === name && f.category === 'Feature' && f.level === level);
        if (rec) { rec.publishedFeatSourceId = sourceId; rec.actions = 'passive'; }
      };
      stamp('Field Discovery', 5, 'class-features:IxxPEahbqXwIXum7');
      if (researchField === 'Bomber') stamp('Field Discovery (Bomber)', 5, 'class-features:8QAFgy9U8PxEa7Dw');
      else if (researchField === 'Chirurgeon') stamp('Field Discovery (Chirurgeon)', 5, 'class-features:qC0Iz6SlG2i9gv6g');
      stamp('Powerful Alchemy', 5, 'class-features:7JK2a1D3VeWDcObo');
    }
    if (lvl >= 7) {
      const stamp = (name: string, level: number, sourceId: string) => {
        addFeat(name, 'Feature', level);
        const rec = feats.find(f => f.name === name && f.category === 'Feature' && f.level === level);
        if (rec) { rec.publishedFeatSourceId = sourceId; rec.actions = 'passive'; }
      };
      stamp('Will Expertise', 7, 'class-features:NhcF2CbXA8R1UCg4');
      stamp('Alchemical Weapon Expertise', 7, 'class-features:4ocPy4O0OCLY0XCM');
    }
  }
  if (cls.name==='Monk') addFeat('Powerful Fist','Feature',1);
  if (lvl>=3&&cls.name==='Monk') {
    addFeat('Incredible Movement','Feature',3);
    addFeat('Mystic Strikes','Feature',3);
  }
  if (lvl>=3&&cls.name==='Barbarian') addFeat('Furious Footfalls','Feature',3);
  if (cls.name==='Kineticist') {
    addFeat('Kinetic Gate','Feature',1);
    const gate=feats.find(f=>f.name==='Kinetic Gate');
    if(gate)Object.assign(gate,{extra:draft.subclassName,summary:kineticGateSummary(draft.subclassName),ruleStatus:'resolved'});
    addFeat('Kinetic Aura','Feature',1); addFeat('Base Kinesis','Feature',1);
  }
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
    // The Monk's first-level selector spends its sole class feat, not a class feature grant.
    addFeat(name,cls.name==='Monk'?'Class':cls.name==='Investigator'&&kind&&featKind(kind)==='skill'?'Skill':'Feature',1,'Subclass grant');
  }
  if(thesisGrant)addFeat(thesisGrant,'Feature',1,'Thesis grant');
  if(order){
    const voice=resolveDruidVoiceOfNature(draft.druidVoiceOfNature,draft.selectedFeats);
    if(voice)addFeat(voice,'Feature',1,'Voice of Nature grant');
    addFeat('Voice of Nature','Feature',1);
    addFeat('Wildsong','Feature',1);
  }
  if(bg.bonusFeat)addFeat(bg.bonusFeat, 'Skill', 1, 'Background grant');
  if(bg.generalFeat)addFeat(bg.generalFeat, 'General', 1, 'Background grant');
  const bgAbility=backgroundAbility(bg.name);
  if(bgAbility)feats.push(bgAbility);
  for(const name of fixedHeritageFeats(anc.name,heritage.name))addFeat(name,'Feature',1,'Heritage grant');
  for(const gift of heritageStartingFeats(anc.name,heritage.name,cls.name))addFeat(gift.name,gift.category,1,'Heritage grant');
  const heritageFeat=chosenHeritageFeat(anc.name,heritage.name,draft.versatileChoices?.heritage);
  if(heritageFeat)addFeat(heritageFeat.name,heritageFeat.category,1,'Heritage grant');
  const generalAudit = auditGeneralFeatSlots({...draft,trainedSkills:Array.from(new Set([...builderLockedSkills(draft),...draft.trainedSkills])),trainedLores:[...(bg.loreName?[bg.loreName]:[]),...(draft.trainedLores??[])],intelligence:mods.int},feats.map(f=>f.name));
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
    const kind = featKind(additionalArchetypeFeat(hit,cls.name));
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
    if(cls.name==='Ranger'&&kind==='class'&&(!assigned||canonicalFeatName(name)==='advanced warden'&&!draft.selectedFeats.some((n,i)=>canonicalFeatName(n)==='initiate warden'&&slotAudit.assigned.has(i))))continue;
    if(cls.name==='Bard'&&kind==='class'&&!assigned)continue;
    if(order&&lvl<=3&&kind==='class'){
      const key=canonicalFeatName(name);
      // Fixed order grants cannot be purchased independently of membership.
      if(Object.values(DRUID_ORDERS).some(o=>canonicalFeatName(o.feat)===key))continue;
      if(!assigned||key==='order explorer'&&exploration?.index!==index)continue;
      if(key==='enhanced familiar'&&order.companion!=='familiar')continue;
    }
    if(cls.name==='Commander'&&hit.sourceId===TACTICAL_EXPANSION&&!assigned)continue;
    addFeat(name, category, assigned?.level ?? hit.l, assigned?.label);
  }
  if(cls.name==='Commander'){
    const pairs=draft.commanderExpansionChoices??[draft.commanderExpansionChoice??''];
    feats.filter(f=>f.publishedFeatSourceId===TACTICAL_EXPANSION&&f.slot).sort((a,b)=>a.level-b.level).forEach((f,i)=>{
      if(commanderExpansionOptions({source:'builder',className:'Commander',level:f.level,feats}).includes(pairs[i]))f.extra=pairs[i];
    });
  }
  const trainingGrant=resolveGeneralTraining(feats,draft.generalTrainingChoice);
  if(trainingGrant)addFeat(trainingGrant.n,trainingGrant.c==='skill'?'Skill':'General',1,'General Training grant');
  const obsessionLore=resolveGnomeObsession(feats,draft.gnomeObsessionLore,bg.loreName?[bg.loreName]:[]);
  const obsessionFeat=feats.find(f=>f.category==='Ancestry'&&!!f.slot&&canonicalFeatName(f.name)==='gnome obsession');
  if(obsessionLore&&obsessionFeat){
    obsessionFeat.extra=obsessionLore;
    for(const name of ['Additional Lore','Assurance']){
      const grant=classifyImportedFeat(name,'Skill',1);
      feats.push({...grant,id:obsessionFeat.id+'-'+name.toLowerCase().replace(/ /g,'-'),extra:obsessionLore,slot:'Gnome Obsession grant'});
    }
  }
  // Fixed Additional Lore children are granted by the acquired ancestry
  // feat, not purchased from a skill/general slot.
  for(const row of ownedFixedAncestryLore(feats,lvl)){
    if(!row.additional)continue;
    const grant=classifyImportedFeat('Additional Lore','Skill',row.root.level,row.name);
    feats.push({...grant,id:row.root.id+'-additional-lore',extra:row.name,slot:row.feat+' grant'});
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
  // A bonus skill feat is a child of the accepted follow-up, not a purchased slot.
  const pirateFeats=projectPirateTrainingChoice({level:lvl,feats},draft.dedicationChoices?.['Pirate Combat Training']?.feat);
  if(pirateFeats)feats.splice(0,feats.length,...pirateFeats);
  // Archetype dedications apply the same whether taken in a class feat or Free Archetype slot.
  const prog0Rank = (start: ProficiencyRank, bumps: number[]) => rankAt(start, bumps);
  const patron = cls.name==='Witch' ? witchPatron(draft.subclassName) : undefined;
  const basicLesson=patron&&lvl>=2&&feats.some(f=>f.category==='Class'&&f.slot&&canonicalFeatName(f.name)==='basic lesson')?witchBasicLesson(draft.witchLesson,draft.witchLessonSpell):undefined;
  const patronSpell=patron?.name==='Wilding Steward'&&draft.witchWildingSpell==='Summon Plant or Fungus'?draft.witchWildingSpell:patron?.spell;
  // Skills: fixed ancestry training precedes free choices; duplicate Lore
  // training contributes an extra free choice in the same native budget.
  // The witch patron skill is part of builderLockedSkills.
  const learned=resolveVersatileChoices(heritage.name,feats,draft.versatileChoices).choices.culturalFeat;
  const adaptable=learned&&feats.find(f=>f.publishedFeatSourceId==='feats:Z56DtGBd3AcZOCeG'&&f.slot);
  if(learned&&adaptable&&!feats.some(f=>canonicalFeatName(f.name)===canonicalFeatName(learned.feat))){
    feats.push({...classifyImportedFeat('Adopted Ancestry','General',adaptable.level,learned.ancestry),slot:'Cultural Adaptability grant'},{...classifyImportedFeat(learned.feat,'Ancestry',adaptable.level),slot:'Cultural Adaptability grant'});
  }
  const secondHeritage=borrowedHeritage(heritage.name,feats,draft.versatileChoices);
  if(secondHeritage?.ancestry==='Goblin')for(const name of fixedHeritageFeats(secondHeritage.ancestry,secondHeritage.heritage))addFeat(name,'Feature',5,'Heritage grant');
  const training=ancestryTrainingPlan(builderLockedSkills(draft),fixedHeritageSkills(anc.name,heritage.name),feats,replaceableHeritageSkills(anc.name,heritage.name));
  for(const grant of ancestryFeatBonusGrants(feats,training.fallbackFeats)){
    const key=ancestryGrantedFeatIdentity(grant.name,grant.extra);
    if(seen.has(key)||feats.some(f=>ancestryGrantedFeatIdentity(f.name,f.extra)===key))continue;
    seen.add(key);
    const acquisitionLevel=feats.find(f=>f.category==='Ancestry'&&f.slot&&f.name===grant.sourceFeat)?.level??1;
    const classified=classifyImportedFeat(grant.name,grant.category,acquisitionLevel,grant.extra);
    feats.push({...classified,...(grant.extra?{id:`${classified.id}:${key}`}:{ }),slot:`${grant.sourceFeat} grant`});
  }
  for(const child of higherAncestryBonusRecords(feats,lvl,heritage.name)){
    feats.push(child);
    seen.add(generalSkillFeatIdentity(child.name));
  }
  const ancestrySkills=resolveAncestrySkillChoices(anc.name,heritage.name,training.locked,feats,draft);
  for(const grant of ancestrySkills.chosen){
    const root=feats.find(f=>f.category==='Ancestry'&&!!f.slot&&f.publishedFeatSourceId===grant.sourceId);
    if(root&&grant.choice)root.extra=grant.choice;
  }
  for(const grant of ancestrySkills.chosenBonusFeats){
    const key=ancestryGrantedFeatIdentity(grant.name,grant.extra);
    if(seen.has(key)||feats.some(f=>ancestryGrantedFeatIdentity(f.name,f.extra)===key))continue;
    seen.add(key);
    const acquisitionLevel=feats.find(f=>f.category==='Ancestry'&&f.slot&&f.name===grant.sourceFeat)?.level??1;
    const classified=classifyImportedFeat(grant.name,grant.category,acquisitionLevel,grant.extra);
    feats.push({...classified,...(grant.extra?{id:`${classified.id}:${key}`}:{}),slot:`${grant.sourceFeat} grant`});
  }
  const baseTrained = new Set<SkillKey>([...ancestrySkills.locked,...draft.trainedSkills]);
  const holdMarkKey=draft.versatileChoices?.holdMark;
  if(holdMarkKey&&HOLD_MARK_EMBLEMS[holdMarkKey]&&matchesAncestryFeat(['orc'],anc.name,heritage.name)&&ownedFixedAncestrySource(feats,lvl,{feat:'Hold Mark',sourceId:'feats:aQNsD2t0Tb4vToA4'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
    baseTrained.add(HOLD_MARK_EMBLEMS[holdMarkKey].skill);
  }
  const warmask=draft.versatileChoices?.warmask;
  if(warmask&&Object.hasOwn(WARMASK_SOURCES,warmask)&&matchesAncestryFeat(['orc'],anc.name,heritage.name)&&ownedFixedAncestrySource(feats,lvl,ORC_WARMASK,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'))baseTrained.add(WARMASK_SOURCES[warmask].skill);
  const clanGrant=matchesAncestryFeat(['dwarf'],anc.name,heritage.name)?clanLoreGrant(feats,lvl,draft.versatileChoices?.clanLore):undefined;
  if(clanGrant)for(const sk of clanGrant.skills)baseTrained.add(sk);
  const freeHeartGrant=matchesAncestryFeat(['elf'],anc.name,heritage.name)?resolveFreeHeartBackground(feats,lvl,draft.versatileChoices?.freeHeartBackground):undefined;
  if(freeHeartGrant){
    baseTrained.add(freeHeartGrant.trainedSkill);
    const fhFeatName=freeHeartGrant.bonusFeat.replace(/\s*\([^)]*\)\s*$/,'').trim();
    const fhExtra=/\(([^)]+)\)/.exec(freeHeartGrant.bonusFeat)?.[1];
    const fhKey=ancestryGrantedFeatIdentity(fhFeatName,fhExtra);
    if(!seen.has(fhKey)&&!feats.some(f=>ancestryGrantedFeatIdentity(f.name,f.extra)===fhKey)){
      seen.add(fhKey);
      const classified=classifyImportedFeat(fhFeatName,'Skill',1,fhExtra);
      feats.push({...classified,...(fhExtra?{id:`${classified.id}:${fhKey}`}:{}),slot:'Free Heart grant'});
    }
  }
  const starSkill=matchesAncestryFeat(['lizardfolk'],anc.name,heritage.name)?consultTheStarsGrant(feats,lvl,draft.versatileChoices?.consultTheStarsSkill):undefined;
  if(starSkill)baseTrained.add(starSkill);
  // Keep the exact chosen skill for later Skilled Human progression.
  const naturalSkillFeat=feats.find(f=>f.category==='Ancestry'&&canonicalFeatName(f.name)==='natural skill');
  if(naturalSkillFeat&&ancestrySkills.naturalChoices.length===2)naturalSkillFeat.extra=ancestrySkills.naturalChoices.join(', ');
  const rogueRanks=cls.name==='Rogue'?rogueSkillRanksThrough(draft,lvl,ancestrySkills.locked,builderFreeSkillBudget(draft,mods.int)+training.replacements):undefined;
  for(const feat of feats){const skill=skillTrainingChoice(feat.name,feat.extra);if(skill&&feat.category==='Skill'&&feat.slot&&!feat.isFreeArchetype)baseTrained.add(skill);}
  const heritageExpertSkill=heritageSkillChoice(anc.name,heritage.name)?.expertAt5?ancestrySkills.heritageChoice:undefined;
  const chosenRanks=cls.name!=='Rogue'&&draft.skillIncreases?skillIncreaseRanks(draft,baseTrained,heritageExpertSkill).ranks:undefined;
  const baseSkillRanks = {} as Record<SkillKey, ProficiencyRank>;
  for (const sk of ALL_SKILLS) {
    const isTrained=baseTrained.has(sk.key);
    const heritageExpert=lvl>=5&&heritageSkillChoice(anc.name,heritage.name)?.expertAt5&&ancestrySkills.heritageChoice===sk.key;
    const rangerIncrease = cls.name==='Ranger' && lvl>=3 && (draft.rangerLevelThreeSkill ?? 'survival')===sk.key;
    baseSkillRanks[sk.key] = (chosenRanks ? chosenRanks[sk.key] : rogueRanks ? Math.max(rogueRanks[sk.key],heritageExpert?4:0)
      : cls.name==='Ranger' ? Math.max(rangerIncrease ? (isTrained?4:2) : isTrained?2:0, isTrained&&heritageExpert?4:0)
      : isTrained ? (heritageExpert||lvl >= 3 && !isAdditionalClass(cls.name) && cls.name!=='Thaumaturge' && cls.name!=='Summoner' && cls.autoSkills.includes(sk.key) ? 4 : 2) : 0) as ProficiencyRank;
  }
  for(const [skill,rank] of Object.entries(classSkillRankFloors(cls.name,lvl,feats)) as [SkillKey,ProficiencyRank][])
    baseSkillRanks[skill]=Math.max(baseSkillRanks[skill],rank) as ProficiencyRank;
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
  const owner={side:'pc',level:lvl,feats};
  const follow=(key:Parameters<typeof ownedArchetypeGrant>[1])=>ownedArchetypeGrant(owner,key);
  for(const [key,kind] of [['maskFamiliar','familiar'],['emissaryFamiliar','familiar'],['spiritCompanion','animal_companion']] as const){
    const source=follow(key);
    if(!source)continue;
    if(key==='emissaryFamiliar'&&(cls.name==='Witch'||ownsClassFamiliarGrant(cls.name,lvl,feats)||cls.name==='Alchemist'&&feats.some(f=>f.name==='Alchemical Familiar'&&f.slot)||order?.companion==='familiar'||exploration?.order.companion==='familiar'||draft.attachCompanion&&draft.companionKind==='familiar'||dedications.companions.some(c=>c.kind==='familiar')))
      dedications.grants.push({name:'Enhanced Familiar',level:source.feat.level,dedication:source.feat.name});
    else dedications.companions.push({kind,dedication:source.feat.name});
  }
  for(const [key,name] of [['soothingPulse','Administer Ambient Magic'],['perfectWeaponry','Monastic Weaponry']] as const){
    const source=follow(key);
    if(source)dedications.grants.push({name,level:source.feat.level,dedication:source.feat.name});
  }
  if(follow('blessedSacrifice'))dedications.focusSpells.push({name:"Protector's Sacrifice",tradition:'divine',ability:'cha',dedication:'Blessed One Dedication'});
  if(follow('perfectStrike'))dedications.focusSpells.push({name:'Perfect Strike',tradition:'occult',ability:'wis',dedication:'Student of Perfection Dedication'});
  const upgradedLores=new Set(dedications.applied.flatMap(a=>!a.blocked&&a.def.upgradeKnownLore?a.def.lores??[]:[])
    .filter(name=>[bg.loreName,...(draft.trainedLores??[])].some(l=>l.toLowerCase()===name.toLowerCase())));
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
      ...(grant.name==='Administer Ambient Magic'&&follow('soothingPulse')?{actions:1 as const,combatActionKey:'administer_ambient_magic' as const,ruleStatus:'automated' as const}:{}),
      ...(grant.name==='Spit Ambient Magic'&&follow('ostilli')?{actions:1 as const,summary:'Tactics · 30 ft · basic Reflex against higher class or spell DC · once per round',ruleStatus:'automated' as const}:{}),
      ...(grant.name==='Repel Ambient Magic'&&follow('ostilli')?{actions:1 as const,combatActionKey:'repel_ambient_magic' as const,ruleStatus:'automated' as const}:{}),
      slot: `Granted by ${grant.dedication}`,
    });
  }

  // HP
  const ancHp = heritageAncestryHp(anc.name,heritage.name,anc.hp + (heritage.hpBonus ?? 0),{feats,versatileChoices:draft.versatileChoices});
  const maxHp = Math.max(10, ancHp + (cls.hpPerLevel + mods.con) * lvl + ownedMaximumHpBonus({id:'builder:hp',className:cls.name,level:lvl,feats}));

  // Proficiencies scaled cleanly by level
  const fighterWeaponGroup = cls.name === 'Fighter' && isFighterWeaponGroup(draft.fighterWeaponGroup)
    ? draft.fighterWeaponGroup : undefined;
  const doctrineRanks = getReviewedEarlyClericRanks(draft.className,lvl,draft.subclassName);
  const warden=wardenBenefit(anc.name,heritage.name,draft.versatileChoices?.heritage);
  const defensiveRank=(key:CannyStatistic,base:ProficiencyRank)=>Math.max(sourceRank(key,base),key==='fortitude'&&warden==='fortitude'?4:0,cannyRankFloor(feats,lvl,key)) as ProficiencyRank;
  const percProf = defensiveRank('perception',rankAt(cls.perceptionRank as ProficiencyRank, prog.perceptionBumpLevels));
  const perception = mods.wis + lvl + percProf;

  const saves: Record<SaveKey, number> = {
    fortitude: mods.con + lvl + defensiveRank('fortitude',doctrineRanks?.fortitude ?? rankAt(cls.saves.fortitude as ProficiencyRank, prog.fortBumpLevels)),
    reflex: mods.dex + lvl + defensiveRank('reflex',rankAt(cls.saves.reflex as ProficiencyRank, prog.refBumpLevels)),
    will: mods.wis + lvl + defensiveRank('will',rankAt(cls.saves.will as ProficiencyRank, prog.willBumpLevels)),
  };

  // Armor & AC
  const innovationArmor=innovationArmorCatalog({id:'builder:armor',className:cls.name,level:lvl,feats});
  const innateAncestryArmor=ancestryInnateArmor({ancestry:anc.name,heritage:heritage.name,level:lvl,feats});
  const selectedArmor=ARMOR_CATALOG.find((a) => a.id === draft.armorId) ?? ARMOR_CATALOG[0];
  const armor = innovationArmor ?? innateAncestryArmor ?? selectedArmor;
  const armorPotency = 0;
  const classArmorCats = classArmorCategories(cls.name);
  const reviewedArmor=reviewedClassArmorRanks(cls.name,draft.subclassName,lvl,feats);
  const archetypeRanks=archetypeArmorRanks(cls.name,draft.subclassName,lvl,feats);
  const armorRankFor = (category: typeof armor.category): ProficiencyRank => {
    const dedicationRank=Math.max(dedications.armor[category as 'light'|'medium'|'heavy']??0,archetypeRanks?.[category]??0,category==='medium'&&warden==='armor'?2:0) as ProficiencyRank;
    if(additionalRanks)return Math.max(sourceRank(category,0),dedicationRank,reviewedArmor?.[category]??0,acquiredClassChoiceRanks(cls.name,lvl,feats)[category]??0) as ProficiencyRank;
    if(reviewedArmor)return Math.max(reviewedArmor[category],dedicationRank) as ProficiencyRank;
    const classTrainsArmor=category==='unarmored'||!classArmorCats||classArmorCats.includes(category);
    return classTrainsArmor?rankAt(cls.armorProfLvl1 as ProficiencyRank,prog.armorBumpLevels):dedicationRank;
  };
  const armorRanks = { unarmored: armorRankFor('unarmored'), light: armorRankFor('light'), medium: armorRankFor('medium'), heavy: armorRankFor('heavy') };
  const armorProf = armorRanks[armor.category];
  const scales=armor.category==='unarmored'&&follow('scales');
  const ancestryScales=armor.category==='unarmored'&&!scales?ancestryUnarmoredAc({ancestry:anc.name,heritage:heritage.name,level:lvl,feats}):undefined;
  const effectiveDexCap=scales?3:ancestryScales?Math.min(armor.dexCap,ancestryScales.dexCap):armor.dexCap;
  const effectiveArmorItem=scales?2:ancestryScales?Math.max(armor.acBonus,ancestryScales.itemBonus):armor.acBonus;
  const ac = 10 + Math.min(mods.dex, effectiveDexCap) + effectiveArmorItem + (armorProf > 0 ? lvl + armorProf : 0) + armorPotency;

  // Shield
  const shieldDef = SHIELD_CATALOG.find((s) => s.id === draft.shieldId);
  let shield: ShieldProfile | undefined =
    shieldDef && shieldDef.acBonus > 0
      ? {
          name: shieldDef.name,
          ...(shieldDef.sourceId?{equipmentSourceId:shieldDef.sourceId}:{}),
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
      if(shield)shield=projectBlessedShield(shield,lvl);
      addFeat('Blessed Shield','Feature',3,'Blessing of the Devoted');
    }else if(draft.championBlessingChoice==='swiftness'){
      championBlessing={kind:'swiftness'};
      addFeat('Blessed Swiftness','Feature',3,'Blessing of the Devoted');
      // The class-feature child is not an ordinary feat compendium entry.
      // Stamp the same exact choice source as the advancement transaction.
      const swiftGrant=feats.find(f=>f.name==='Blessed Swiftness'&&f.category==='Feature'&&f.level===3);
      if(swiftGrant){swiftGrant.publishedFeatSourceId='class-features:Z6E1O8X7CFcyczB1';swiftGrant.actions='passive';}
    }
  }

  // New equipment has no purchased fundamental runes.
  // Weapon specialization: +2 at expert, +3 master, +4 legendary (doubled at greater specialization).
  const isThief = cls.name === 'Rogue' && rogueRacketName(draft.subclassName)==='thief';

  // Iron Fists: the native fist loses nonlethal and gains shove.
  // Ferrousoul: the native fist becomes 1d6, loses nonlethal, and gains modular.
  const ironFists = feats.some(f=>canonicalFeatName(f.name)==='iron fists');
  const ferrousoul = ownsFerrousoul({ancestry:anc.name,heritage:heritage.name,level:lvl,feats});
  const martialArtist=!!ownedArchetypeGrant({side:'pc',level:lvl,feats},'martialArtist');
  // Martial Artist waives the lethal-choice penalty at Strike resolution,
  // not by changing the natural trait. Keep legacy Monk projection separate.
  const otherFistUpgrade=dedications.applied.some(a=>!a.blocked&&a.def.fistD6&&a.def.foundryId!=='zn7arorE3VJLNYsb');
  const otherLethalUnarmed=dedications.applied.some(a=>!a.blocked&&a.def.lethalUnarmed&&a.def.foundryId!=='zn7arorE3VJLNYsb'&&a.def.foundryId!=='lxfVXvlOK8id3MqA');
  const makeWeapon = (wpnId: string): WeaponAttack | null => {
    const item = WEAPON_CATALOG.find((w) => w.id === wpnId);
    if (!item||!championStartingWeaponAllowed(draft,item.id)) return null;
    const weaponProf = builderWeaponRank(item, { className: cls.name, level: lvl, subclassName: draft.subclassName, fighterWeaponGroup, feats, versatileChoices: draft.versatileChoices, dedications });
    const fistTraits=item.id==='fist'&&(ironFists||ferrousoul)?[...new Set([...item.traits.filter(t=>t.toLowerCase()!=='nonlethal'),...(ironFists?['Shove']:[]),...(ferrousoul?['Modular']:[])])]:undefined;
    return mundaneWeaponProfile(item,'wpn-b-'+item.id,cls.name,lvl,mods,weaponProf,isThief,{fistDie:item.id==='fist'?(martialArtist||otherFistUpgrade||ferrousoul?Math.max(6,getClassFistDie(cls.name)):getClassFistDie(cls.name)):undefined,traits:fistTraits,lethalUnarmed:otherLethalUnarmed});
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
    const innovationBase=cls.name==='Inventor'&&item&&record?.type==='weapon'&&record.l===0&&record.category===item.category&&record.group===item.group?{...w1,equipmentSourceId:record.id,sourceItemLevel:record.l}:w1;
    weapons.push(giant?{...innovationBase,titanMaulerOversized:true}:innovationBase);
  }
  if (draft.secondaryWeaponId) {
    // The same choice twice is a pair of that weapon, one for each hand.
    const w2 = makeWeapon(draft.secondaryWeaponId),pair=draft.secondaryWeaponId === draft.primaryWeaponId;
    if (w2&&!(pair&&w2.weaponCategory==='unarmed')) weapons.push(pair?{...w2,id:w2.id+PAIRED_WEAPON}:w2);
  }
  for(const id of new Set(draft.additionalWeaponIds??[])){
    if(id===draft.primaryWeaponId||id===draft.secondaryWeaponId)continue;
    const weapon=makeWeapon(id);if(weapon)weapons.push(weapon);
  }
  if (weapons.length === 0) {
    weapons.push(makeWeapon('dagger')!);
  }
  // Monk stance feats grant a stance-only unarmed attack built on the fist's statistics.
  const stanceFist = makeWeapon('fist');
  if (stanceFist) weapons.push(...stanceAttacks(cls.name, feats, stanceFist, mods));
  if(cls.name==='Champion'&&lvl>=3&&draft.championBlessingChoice==='armament'){
    const chosenId=draft.championArmamentSlot==='secondary'?draft.secondaryWeaponId:draft.primaryWeaponId;
    const idx=weapons.findIndex(w=>w.id==='wpn-b-'+chosenId);
    if(idx>=0){
      const rune=draft.championArmamentRune&&championArmamentRunesFor(weapons[idx]).includes(draft.championArmamentRune)?draft.championArmamentRune:'Ghost Touch';
      weapons[idx]=blessedArmamentFromNativeBase(weapons[idx],rune);
      championBlessing={kind:'armament',weaponId:weapons[idx].id,rune,grantTracked:true};
      addFeat('Blessed Armament','Feature',3,'Blessing of the Devoted');
    }
  }
  const naturalRank=getClassWeaponRank(cls.name,lvl,'unarmed','brawling',fighterWeaponGroup,draft.subclassName);
  const fist=makeWeapon('fist');
  if(fist&&follow('spiritWarrior')){
    const existing=weapons.find(w=>w.id===fist.id);
    const attack=existing??fist;
    attack.traits=[...new Set([...attack.traits,'Parry'])];
    if(!existing)weapons.push(attack);
  }
  weapons.push(...archetypeNaturalWeapons(feats,cls.name,lvl,mods,fighterWeaponGroup,draft.subclassName,isThief));
  weapons.push(...heritageNaturalWeapons(anc.name,heritage.name,lvl,mods,naturalRank,getWeaponSpecializationBonus(cls.name,lvl,naturalRank),isThief,feats,draft.versatileChoices?.heritage));
  if(secondHeritage?.ancestry==='Goblin')weapons.push(...heritageNaturalWeapons(secondHeritage.ancestry,secondHeritage.heritage,lvl,mods,naturalRank,getWeaponSpecializationBonus(cls.name,lvl,naturalRank),isThief,feats));

  const versatile=resolveVersatileChoices(heritage.name,feats,draft.versatileChoices);
  if(iruxiClawUpgrade(feats,lvl,anc.name.toLowerCase(),versatile.choices.iruxiArmaments)){
    const claw=weapons.find(w=>w.id==='ancestry-heritage-NfkxFWUeG6g41e8w');
    if(claw){claw.damageDie=6;claw.traits=[...new Set([...claw.traits,'versatile p'])];}
  }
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

  feats.push(...classFeatSkillGrantRecords(cls.name,lvl,feats,skills));

  const {spellcasters,focusSpells,focusPool,atavism}=buildNativeSpellcasting({draft,cls,anc,heritage,lvl,prog,rankAt,mods,feats,patron,basicLesson,patronSpell,mystery,bloodline,versatile,additionalMuse,dedications,order,exploration});

  const companions=buildNativeCompanions({draft,cls,lvl,feats,order,exploration,ac,patron,maxHp,dedications});

  const naturalMutagen=matchesAncestryFeat(['yaoguai'],anc.name,heritage.name)?naturalMutagenDailyGrant(feats,lvl,versatile.choices.naturalMutagen):undefined;
  const consumables: ConsumableItem[] = [
    {
      id: `cons-heal-${Date.now()}`,
      name: lvl >= 3 ? 'Lesser Healing Potion' : 'Minor Healing Potion',
      quantity: 2,
      usedThisSession: 0,
      category: 'potion',
      healFormula: lvl >= 3 ? '2d8+5' : '1d8',
    },
    ...(naturalMutagen?[naturalMutagen]:[]),
  ];

  const cleanName = draft.name.trim() || `${anc.name} ${cls.name}`;
  const featLower = new Set(feats.map((f) => f.name.toLowerCase()));
  const classDCProf = sourceRank('classDC',rankAt(prog.startProf.classDc,prog.classDcBumpLevels));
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
    'Backpack', ADVENTURERS_KIT_NAME, 'Torch (×5)',
    // Alchemist: toolkit (Quick Alchemy requirement) and the free standard formula book.
    ...(cls.name === 'Alchemist'||hasAlchemicalSciences({className:cls.name,subclass:draft.subclassName,level:lvl}) ? ["Alchemist's Toolkit", 'Formula Book'] : []),
    ...(featLower.has('battle medicine')&&draft.skillKits?.healing!==false ? ["Healer's Toolkit"] : []),
  ];

  const specials: string[] = [
    ...(ancestrySkills.heritageChoice ? [heritage.name+': '+ancestrySkills.heritageChoice] : []),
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

  let sheet: CharacterSheet = applyClassSpellRules({
    id: identity?.id ?? `pc-b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    source: 'builder',
    lastUpdatedAt: identity?.createdAt??new Date().toISOString(),
    name: cleanName,
    ancestry: anc.name,
    versatileChoices: versatile.choices,
    ancestryTraits: [...versatileActorTraits(anc.name,heritage.name,ancestrySourceFacts(anc.name)?.traits??[]),...chosenHeritageTraits(anc.name,heritage.name,versatile.choices.heritage)],
    ancestryManualReview: [...(versatile.choices.elfAtavism==='manual'?['Elf Atavism: GM-adjudicated heritage']:[]),...(anc.manualReview??[]),...(heritage.manualReview?['Review heritage: '+heritage.name]:[])],
    size: projectOwnedAncestrySize(anc.name,feats,lvl,archiveHeritageSize(anc.name,heritage.name)??defaultAncestrySize(anc.name)),
    heritage: heritage.name,
    background: bg.name,
    className: cls.name,
    subclass: cls.name==='Gunslinger'?(additionalFeatures?.records.find(f=>f.category==='Feature'&&f.actions==='passive'&&f.publishedFeatSourceId?.startsWith('class-features:')&&f.name.startsWith('Way of the '))?.name??''):draft.subclassName,
    ...(cls.name==='Animist'?{animistApparitions:draft.animistApparitions}:{}),
    thaumaturgeImplementWeaponId:cls.name==='Thaumaturge'&&draft.subclassName==='Weapon Implement'&&w1&&eligibleImplementWeapon(w1)?w1.id:undefined,
    championBlessing,
    wizardThesis,
    fighterWeaponGroup: lvl >= 5 ? fighterWeaponGroup : undefined,
    generalFeatSourceChoices: generalAudit.exact.map(({slot,source})=>({slotLabel:slot.label,documentId:source.documentId,revision:source.revision})),
    level: lvl,
    xp: 0,
    faction: draft.faction,
    vision: projectOwnedAncestryVision(anc.name,heritage.name,feats,lvl,backgroundVision(feats,atavism==='Cavern Elf'?'darkvision':resolveAncestryVision(anc.name,heritage.name,feats.map(f=>f.name),anc.vision)),versatile.choices),
    keyAbility: builderKeyAbility(draft),
    attributes: mods,
    maxHp,
    currentHp: maxHp,
    tempHp: 0,
    ac,
    armorPotency,
    armorResilient: 0,
    speedFt: projectOwnedAncestryBaseSpeed(anc.name,feats,lvl,chosenHeritageLandSpeed(anc.name,heritage.name,versatile.choices.heritage,archiveHeritageLandSpeed(anc.name,heritage.name,anc.speedFt)),heritage.name) + nativeBuilderSpeedBonus(feats),
    perception,
    classDC,
    saves,
    sheetDetails: { proficiencies: {
      perception: percProf, classDC: classDCProf,
      saves: { fortitude: defensiveRank('fortitude',doctrineRanks?.fortitude ?? rankAt(cls.saves.fortitude as ProficiencyRank, prog.fortBumpLevels)), reflex: defensiveRank('reflex',rankAt(cls.saves.reflex as ProficiencyRank, prog.refBumpLevels)), will: defensiveRank('will',rankAt(cls.saves.will as ProficiencyRank, prog.willBumpLevels)) },
      armor: armorRanks,
    } },
    skills,
    lores: builderAdditionalLores(feats,[...mergeAncestryLores([...new Set([...(bg.loreName?[bg.loreName]:[]),...(draft.trainedLores??[]).filter(n=>/^.{1,70} Lore$/i.test(n.trim()))]), ...dedications.lores.filter((l) => l.toLowerCase() !== bg.loreName.toLowerCase() && !(cls.name==='Thaumaturge'&&l.toLowerCase()==='esoteric lore'))]
      .map(name=>{const profRank=upgradedLores.has(name)?4 as const:2 as const;return {name,modifier:mods.int+lvl+profRank,profRank};}),feats,lvl,mods.int,heritage.name,versatile.choices.dongunLores,versatile.choices.clanLore,versatile.choices.freeHeartBackground), ...(cls.name==='Bard'&&(draft.subclassName==='Enigma Muse'||additionalMuse==='Enigma Muse')&&normalizeRulesName(bg.loreName)!=='bardic lore'?[{ name:'Bardic Lore', modifier: mods.int + lvl + 2, profRank: 2 as ProficiencyRank }]:[]), ...(cls.name==='Thaumaturge'?[esotericLore(lvl,mods.cha)]:[]),...(mystery==='Lore'?[{ name: (draft.oracleLore?.trim()||'Academia Lore').replace(/^(?!.*Lore$)(.*)$/,'$1 Lore'), modifier: mods.int + lvl + 2, profRank: 2 as ProficiencyRank }]:[])],lvl,mods.int,cls.name),
    weapons,
    shield,
    // A newly created class caster owns an explicit preparation ledger from day one.
    // This is not a migration or a refresh of an existing campaign character.
    spellcasters: spellcasters.map(sc=>sc.castingSource==='class'&&sc.castingType==='prepared'?ensurePreparedSlots(sc):sc),
    focusPointsMax: focusPool,
    focusPointsCurrent: focusPool,
    focusSpells,
    rituals: [],
    feats,
    specials,
    ...(cls.name === 'Alchemist' || featLower.has('alchemist dedication') ? { formulaBook: alchemistFormulaBook(draft, cls.name !== 'Alchemist') } : hasAlchemicalSciences({className:cls.name,subclass:draft.subclassName,level:lvl}) ? {formulaBook:[]} : {}),
    languages: ancestryLanguagePlan(anc.name,heritage.name,mods.int,draft.additionalLanguages,{access:draft.languageAccess,multilingual:multilingualAllowance(feats,skills.society.profRank,lvl,heritage.name),granted:[...versatileFeatLanguages(feats,heritage.name),...(matchesAncestryFeat(['elf'],anc.name,heritage.name)&&ancestralLinguisticsLanguage(feats,lvl,versatile.choices.ancestralLinguisticsLanguage)?[ancestralLinguisticsLanguage(feats,lvl,versatile.choices.ancestralLinguisticsLanguage)!]:[]),...(order?['Wildsong']:[]),...dedications.languages]}).languages,
    equipment: draft.startingKit?consolidateStartingGear(draft.startingKit.equipment):equipment,
    consumables: draft.startingKit?[...draft.startingKit.consumables.map(i=>({...i})),...(naturalMutagen?[naturalMutagen]:[])]:consumables,
    ...(innovationArmor?{equipmentSourceIds:{[innovationArmor.name]:innovationArmor.id}}:innateAncestryArmor?.sourceId?{equipmentSourceIds:{[innateAncestryArmor.name]:innateAncestryArmor.sourceId}}:selectedArmor.sourceId?{equipmentSourceIds:{[selectedArmor.name]:selectedArmor.sourceId}}:{}),
    companions,
    hasReactiveStrike: cls.name === 'Fighter' || featLower.has('reactive strike') || featLower.has('attack of opportunity'),
    hasShieldBlock: directShieldGrant || featLower.has('shield block'),
    hasNimbleDodge: featLower.has('nimble dodge'),
    hasChampionsReaction: cls.name === 'Champion' || (lvl >= 6 && featLower.has("champion's reaction") && featLower.has('champion dedication')),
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
    ...(draft.pcSprite?{pcSprite:draft.pcSprite}:{}),
    ...(draft.portraitUrl?{portraitUrl:draft.portraitUrl}:{}),
    sessionsPlayed: [],
  });
  sheet=applyNativeChampionDeity(sheet,draft.championDeity);
  sheet=withCreatedArchetypeFocus(sheet);
  sheet=withCreatedCasterClassFeats(sheet,draft.dedicationChoices);
  sheet=withCreatedArchetypeSpells(sheet,draft.dedicationChoices);
  sheet=withCreatedDevotion(sheet,draft.dedicationChoices?.['Devout Magic']?.option);
  sheet=withCreatedPsi(sheet,draft.dedicationChoices?.['Psi Development']?.option);
  sheet=withCreatedMercy(sheet,draft.dedicationChoices?.Mercy?.option);
  sheet=withCreatedBlessing(sheet,draft.dedicationChoices?.['Devout Blessing']?.option);
  if(cls.name==='Oracle')sheet=withCreatedDomainFeats(sheet,draft.dedicationChoices);
  sheet=withCreatedPalatineFeats(sheet,draft.dedicationChoices?.['Esoteric Spellcasting']?.option);
  if(draft.startingKit)sheet=linkNewAuthoredEquipment(sheet);
  else sheet=authoredTorchStock({...sheet,equipmentSourceIds:{...sheet.equipmentSourceIds,Torch:TORCH_SOURCE}});
  sheet=withCreatedMakeshiftStaff(sheet,draft.makeshiftStaff);
  if(draft.bondedItemName)sheet={...sheet,daily:selectArcaneBond(sheet,sheet.daily??{},draft.bondedItemName)};
  onLandSpeed?.(observeBuilderLandSpeed(sheet.id,anc.name,chosenHeritageLandSpeed(anc.name,heritage.name,versatile.choices.heritage,archiveHeritageLandSpeed(anc.name,heritage.name,anc.speedFt)),feats,sheet.speedFt));
  Object.assign(sheet,classLores(sheet,[]));
  sheet=withCreatedThresholds(sheet,draft.kineticistThresholds,level=>buildCharacterSheetFromDraft({...draft,level}));
  sheet=withFormulaChoices(sheet,draft.grantedFormulas);
  sheet=withSkillKits(sheet,pickedSkillKits(offeredSkillKits(sheet),draft.skillKits,draft.startingGearFunding==='personal-15-gp'));
  const creationRecord = buildCreationRecordFromDraft(draft, sheet);
  const levelHistory = buildInitialLevelHistoryFromDraft(draft, sheet);
  const inventory = [...ensureCharacterInventory(sheet),...initialCommanderBanner(sheet)];
  const initial=initialArmorInnovation({...sheet,creationRecord,levelHistory,inventory});
  const weaponInnovation=initialWeaponInnovation(initial,'wpn-b-'+draft.primaryWeaponId);
  const bound=weaponInnovation?{...initial,weaponInnovation}:initial;
  const built={...bound,weapons:bound.weapons.map(w=>innovationWeaponTraits(bound,w)),...(cls.name==='Commander'?{daily:ensureDailyResources(bound)}:{})};
  const final=reconcileArcaneSense(grantPilgrimToken(draft.startingGearFunding==='personal-15-gp'?withStartingGearWallet(built):built));
  return final.explorationActivity==='Detect Magic'&&!detectMagicExplorationRank(final)?{...final,explorationActivity:'Scout'}:final;
}
