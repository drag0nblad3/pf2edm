import { ownsIncredibleCompanion } from '../lib/pf2eCompanions';
import {isRepeatableCreatedCasterGrant} from '../lib/archetypeClassFeatSources';
import {createdCasterClassFeatChoices} from '../lib/archetypeBasicClassFeats';
import {TACTICAL_EXPANSION,expandedCommanderTacticNames} from '../lib/commanderTactics';
import type { FreeArchetypeRule } from '../lib/rules/core/campaignArchetypePolicy';
import {selectedChampionDeity,championDevotionSpell,championDomainOptions} from '../lib/rules/progression/championDeity';
import {SupportLegend} from './SupportMark';
import {pirateTrainingGrant,projectPirateTrainingChoice} from '../lib/pirateTraining';
import {validTaggedConstructionChoices} from '../lib/taggedClassChoices';
import {innovationConstructionIssue} from '../lib/rules/integration/inventorInnovation';
import {validDirgeDraft} from '../lib/reducedPreparedCasting';
import { startingGearFundingIssue } from '../lib/startingGearBudget';
import { CharacterBuilderClassDefaults } from './CharacterBuilderClassDefaults';
import {resolveVersatileChoices} from '../lib/versatileHeritageChoices';
import {witchPatron,witchBasicLesson} from '../lib/rules/integration/witchPatrons';
import { SPELL_PICK_ROWS, QUICK_GENERAL_FEATS, validateBuilderIdentityAndBoosts, validateBuilderSkillChoices } from '../lib/characterBuilderChoices';
import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { backgroundIssue, resolveBuilderBackground, type BackgroundChoices } from '../data/characterBuilder/backgrounds';
import { builderSteps, suggestedAncestryBoosts, suggestedBackgroundBoosts, type BuilderIssue, type BuilderStep, type FeatTab } from '../lib/characterBuilderSteps';
import {
  ChevronLeft,
  ChevronRight,
  UserCheck,
} from 'lucide-react';
import {
  AttributeKey,
  CharacterSheet,
  PfsFaction,
  SkillKey,
} from '../types/pf2e';
import { ownsMakeshiftStaff, validMakeshiftSpells } from '../lib/rules/spellcasting/makeshiftStaff';
import { wizardThesisFeatGrant } from '../lib/rules/spellcasting/wizardTheses';
import {
  BUILDER_ANCESTRIES,
  BUILDER_CLASSES,
  CharacterBuilderDraft,
  buildCharacterSheetFromDraft,
  computeDraftAttributes,
  createRecommendedDraft,
  resolveClassTradition,
  builderLockedSkills, builderFreeSkillBudget, rangerWardenChoiceCount,
  selectedRangerWardenSpells,rangerAdvancedWardenChoiceCount,selectedRangerAdvancedWardenSpells,
  rangerFavoredTerrainGranted,
  auditDraftArchetypes,
} from '../lib/pf2eBuilderData';
import {validRangerTerrain} from '../lib/rules/integration/rangerTerrain';
import { sorcererBloodline } from '../lib/rules/spellcasting/sorcererAcquisition';
import { builderSkillIncreases, skillIncreaseRanks } from '../lib/builderSkillIncreases';
import type { DedicationResult } from '../lib/archetypeDedications';
import { elementalEvolutionOptions } from '../lib/playerRules';
import { DmInterpretedChoiceContext } from "./DmInterpretedChoiceContext";
import { CompendiumFeat, listCompendiumFeats, lookupCompendiumFeat,withDmInterpretedChoices } from '../lib/pf2eRulesCompendium';
import { canonicalFeatName, checkFeatEligibility, contextFromCharacter, featKind } from '../lib/rulesFilter';
import { openGateThresholds } from '../lib/campaigns/kineticistThresholdAdvancement';
import { draftGateImpulses } from '../lib/kineticGate';
import { auditClassFeatSlots, druidOrder, druidExploration, DRUID_ORDERS } from '../lib/classFeatSlots';
import { ancestryTrainingPlan, resolveAncestrySkillChoices, hasNativeAncestryFeat, ancestryMagicFeats, generalTrainingOptions, versatileFeatLanguages } from '../lib/ancestryFeatEffects';
import { openPalatineCantrips } from '../lib/palatineDetective';
import { isPalatineDetective } from '../lib/palatineDetectiveSource';
import { fixedHeritageSkills, replaceableHeritageSkills, heritageMagicSpec, heritageCantripOptions, resolveHeritageMagic } from '../lib/ancestryHeritageRules';
import { auditAncestryFeatSlots, validAncestryBoosts, ancestryLanguagePlan, multilingualAllowance } from '../lib/ancestryFeatSlots';
import { auditGeneralFeatSlots, isSkillSlotFeat, generalSkillFeatIdentity, retakenGeneralFeat } from '../lib/generalFeatSlots';
import {assuranceSkill} from '../lib/rules/exploration/medicineFeats';
import {loreTooBroad} from '../lib/rules/exploration/loreSubjects';
import {additionalLoreChoice,skillTrainingChoice,loreAssuranceChoice,loreIdentity,specialtyCraftingChoice,terrainStalkerChoice} from '../lib/rules/exploration/skillTrainingFeats';

const isArchetypeFeat = (f: CompendiumFeat) => f.t.includes('archetype');

import {buildReviewedPilotCharacter} from '../lib/rules/integration/reviewedPilotCharacter';
import type {ReviewedFeatAcquisition} from '../lib/rules/integration/persistedFeatSources';
import {championStartingWeaponAllowed} from '../lib/rules/progression/championDeity';
import {ownsSplinterFaith,splinterChoice,withSplinterFaith} from '../lib/rules/spellcasting/splinterFaith';
import {createdDomainFeats,domainFeatOptions} from '../lib/rules/spellcasting/domainFeats';
import {bindNativeClericDomain,clericDomainOptions,hasNativeDomainInitiate,clericDeityBenefits} from '../lib/rules/integration/clericDomains';
import {restrictedSpellSelectionOptions,restrictedSpellSelectionScope,resolveRestrictedSpellSelection,type RestrictedSpellSelectionToken} from '../lib/rules/integration/restrictedSpellSelection';
import { isDedicationFeat } from '../lib/compendium/featFiltering';
import { openFormulaChoices } from '../lib/campaigns/formulas';
import { alchemistBookRoom } from '../lib/characterBuilderChoices';
import type { CharacterEdit } from '../lib/editCharacter';
import type {RestrictedSpellSelection} from '../lib/rules/integration/reviewedRestrictedSpellAcquisition';

interface CharacterBuilderProps {
  startingLevel?: number;
  onCreate: (char: CharacterSheet, approvals?:readonly ReviewedFeatAcquisition[]) => void;
  onCreateRestricted?: (draft:CharacterBuilderDraft,pick:RestrictedSpellSelection)=>string|undefined;
  restrictedCreationPending?:boolean;
  /** Reopen a level 1 character instead of making a new one. */
  editing?: CharacterEdit;
  onSaveEdit?: (draft: CharacterBuilderDraft, pick: RestrictedSpellSelection | undefined, keepArt: boolean) => string | undefined;
  onCancel: () => void;
  /** Campaign uses the Free Archetype variant rule. */
  freeArchetype?: FreeArchetypeRule;
}

const FACTIONS: PfsFaction[] = [
  "Envoy's Alliance",
  'Grand Archive',
  'Horizon Hunters',
  'Radiant Oath',
  'Verdant Wheel',
  'Vigilant Seal',
];

const ATTRS: Array<{ key: AttributeKey; label: string }> = [
  { key: 'str', label: 'STR' },
  { key: 'dex', label: 'DEX' },
  { key: 'con', label: 'CON' },
  { key: 'int', label: 'INT' },
  { key: 'wis', label: 'WIS' },
  { key: 'cha', label: 'CHA' },
];

function useCharacterBuilderController({ startingLevel = 1, onCreate, onCreateRestricted, restrictedCreationPending=false, editing, onSaveEdit, onCancel, freeArchetype = false }: CharacterBuilderProps) {
  const interpreted=useContext(DmInterpretedChoiceContext);
  const [step, setStep] = useState<BuilderStep>('ancestry');
  const [featTab, setFeatTab] = useState<FeatTab>('ancestry');
  const [featPrompt, setFeatPrompt] = useState<string>();
  const [choices, setDraft] = useState<CharacterBuilderDraft>(() => editing?.draft ?? { ...createRecommendedDraft('Fighter', startingLevel), skillIncreases: {} });
  // The campaign's rule travels with the draft, so every audit and build sees it.
  const draft = useMemo<CharacterBuilderDraft>(() => ({ ...choices, freeArchetypeRule: freeArchetype }), [choices, freeArchetype]);
  const [restrictedSelection,setRestrictedSelection]=useState<RestrictedSpellSelectionToken | undefined>(editing?.restricted);
  const restrictedScope=restrictedSpellSelectionScope(draft);
  const confirmedScope=useRef(restrictedScope);
  useEffect(()=>{if(confirmedScope.current===restrictedScope)return;confirmedScope.current=restrictedScope;setRestrictedSelection(undefined);setDraft(d=>d.clericDomain||d.clericSanctification?{...d,clericDomain:undefined,clericSanctification:undefined}:d);},[restrictedScope]);
  const [faError, setFaError] = useState<string | null>(null);
  const [spellBrowserRank, setSpellBrowserRank] = useState<number | null>(null);

  const selectedAncestry = useMemo(
    () => BUILDER_ANCESTRIES.find((a) => a.name === draft.ancestryName) ?? BUILDER_ANCESTRIES[0],
    [draft.ancestryName]
  );
  const selectedBackground = useMemo(
    () => resolveBuilderBackground(draft),
    [draft.backgroundName, draft.backgroundLore, draft.backgroundAdditionalLore, draft.backgroundTraining, draft.backgroundFeatOption, draft.backgroundDeityId]
  );
  const selectedClass = useMemo(
    () => BUILDER_CLASSES.find((c) => c.name === draft.className) ?? BUILDER_CLASSES[0],
    [draft.className]
  );
  const tradition = useMemo(
    () => resolveClassTradition(selectedClass, draft.subclassName,draft.dragonBreathChoice),
    [selectedClass, draft.subclassName,draft.dragonBreathChoice]
  );
  const STEPS = useMemo(() => builderSteps(!!tradition && !!selectedClass.castingType), [tradition, selectedClass]);
  const liveMods = useMemo(() => computeDraftAttributes(draft), [draft]);
  const [livePreview, dedicationPreview] = useMemo(() => {
    let dedications: DedicationResult | undefined;
    const sheet = withDmInterpretedChoices(interpreted,()=>buildCharacterSheetFromDraft(draft, undefined, (r) => { dedications = r; }));
    return [sheet, dedications] as const;
  }, [draft,interpreted]);
  const pcSpriteState = useBuilderPcSprite(livePreview, !!editing?.draft.pcSprite);
  const openedSprite = useRef(pcSpriteState.selection);
  const [skipSpriteArt,setSkipSpriteArt]=useState(false);
  const [proficientOnly,setProficientOnly]=useState(true);
  const restrictedPick=resolveRestrictedSpellSelection(draft,restrictedSelection);
  const chosenDeity=restrictedPick?.kind==='font'?restrictedPick.deityId:undefined;
  const deityBenefits=chosenDeity?clericDeityBenefits(chosenDeity):undefined;
  const domainDeity=chosenDeity&&hasNativeDomainInitiate(livePreview)?chosenDeity:undefined;
  // Splinter Faith replaces the deity's domains with four of the player's own.
  const splinter=chosenDeity&&ownsSplinterFaith(livePreview)?splinterChoice(draft.dedicationChoices?.['Splinter Faith']?.option):undefined;
  const believer=chosenDeity?withSplinterFaith(livePreview,chosenDeity,draft.dedicationChoices?.['Splinter Faith']?.option):livePreview;
  const domainOptions=domainDeity?clericDomainOptions(domainDeity,believer):[];
  // Feats that take one more domain, offered once the deity or mystery is known.
  const domainFeatPicks=(()=>{
    if(livePreview.className==='Oracle'){
      return createdDomainFeats(livePreview).map(({feat,record})=>({name:record.name,options:domainFeatOptions(livePreview,feat).map(o=>o.label)}));
    }
    if(!chosenDeity||!deityBenefits)return [];
    const faithful={...believer,specials:[...livePreview.specials,'Deity: '+deityBenefits.name],sanctification:draft.clericSanctification?.choice};
    const sheet=bindNativeClericDomain(faithful,chosenDeity,draft.clericDomain)??faithful;
    return createdDomainFeats(sheet).map(({feat,record})=>({name:record.name,options:domainFeatOptions(sheet,feat).map(o=>o.label)}));
  })();
  useEffect(()=>{setDraft(d=>{
    if(d.clericDeityId===chosenDeity)return d;
    const next={...d,clericDeityId:chosenDeity};
    // Drop weapons only the previous deity opened.
    const keep=(id:string)=>championStartingWeaponAllowed(next,id);
    return {...next,primaryWeaponId:keep(d.primaryWeaponId)?d.primaryWeaponId:'dagger',
      secondaryWeaponId:d.secondaryWeaponId&&!keep(d.secondaryWeaponId)?'':d.secondaryWeaponId,
      additionalWeaponIds:d.additionalWeaponIds?.filter(keep)};
  });},[chosenDeity]);
  const builderCtx = useMemo(() => contextFromCharacter(livePreview), [livePreview]);
  // Rogue Dedication's bonus skill feat: common skill feats you qualify for.
  const bonusSkillFeatOptions = useMemo(() => {
    if (!dedicationPreview?.applied.some((a) => a.def.bonusSkillFeat)) return [];
    return listCompendiumFeats(undefined,{dmInterpreted:interpreted})
      .filter((f) => featKind(f) === 'skill' && !f.ra && f.l <= draft.level && checkFeatEligibility(f, builderCtx).status !== 'blocked')
      .map((f) => f.n)
      .sort();
  }, [dedicationPreview, builderCtx, draft.level,interpreted]);
  const auditGeneral = (selectedFeats:string[]) => auditGeneralFeatSlots({...draft,selectedFeats,trainedSkills:Array.from(new Set([...builderLockedSkills(draft),...draft.trainedSkills])),trainedLores:selectedBackground.loreName?[selectedBackground.loreName]:[],intelligence:liveMods.int},livePreview.feats.filter(f=>f.category==='Feature'||f.slot==='Background grant'||f.category==='Skill'&&!f.slot).map(f=>f.name));
  const generalAudit = useMemo(() => auditGeneral(draft.selectedFeats),[draft,livePreview,selectedBackground,liveMods]);
  const hasParagon = [...generalAudit.assigned.keys()].some(i=>canonicalFeatName(draft.selectedFeats[i])==='ancestral paragon');
  const ancestryAudit = useMemo(() => auditAncestryFeatSlots(draft,hasParagon),[draft,hasParagon]);
  const slotAudit = useMemo(() => auditClassFeatSlots({...draft,selectedFeats:draft.selectedFeats.map((name,i)=>lookupCompendiumFeat(name)?.c==='ancestry'&&!ancestryAudit.assigned.has(i)?'':name)}), [draft,ancestryAudit]);
  const languagePlan=ancestryLanguagePlan(draft.ancestryName,draft.heritageName,liveMods.int,draft.additionalLanguages,{access:draft.languageAccess,multilingual:multilingualAllowance(livePreview.feats,livePreview.skills.society.profRank,draft.level,draft.heritageName),granted:[...versatileFeatLanguages(livePreview.feats,draft.heritageName),...(druidOrder(draft.className,draft.subclassName)?['Wildsong']:[]),...(dedicationPreview?.languages??[])]});
  const heritageMagic=heritageMagicSpec(draft.ancestryName,draft.heritageName);
  const heritageTradition=heritageMagic?.traditions.length===1?heritageMagic.traditions[0]:draft.heritageMagic?.tradition;
  const heritageCantrips=useMemo(()=>heritageTradition?heritageCantripOptions(heritageTradition,heritageMagic):[],[heritageTradition,heritageMagic]);
  const activeAncestryMagic=ancestryMagicFeats.filter(n=>hasNativeAncestryFeat(livePreview.feats,n));
  const generalTrainingActive=hasNativeAncestryFeat(livePreview.feats,'General Training');
  const obsessionActive=hasNativeAncestryFeat(livePreview.feats,'Gnome Obsession');
  const trainingOptions=generalTrainingActive?generalTrainingOptions(livePreview.feats.filter(f=>f.slot!=='General Training grant').map(f=>f.name)):[];

  const requiredAncestryFree = draft.useAlternateAncestryBoosts ? 2 : selectedAncestry.freeBoosts;
  const order=druidOrder(draft.className,draft.subclassName);
  const exploration=druidExploration(draft,slotAudit);
  const druidCompanionKind=order?.companion??exploration?.order.companion;
  const companionKind=druidCompanionKind??draft.companionKind;
  const secondCompanion=order?.companion&&exploration?.order.companion&&order.companion!==exploration.order.companion;
  const bloodline = sorcererBloodline(selectedClass.name, draft.subclassName);
  const training=useMemo(()=>ancestryTrainingPlan(builderLockedSkills(draft),fixedHeritageSkills(draft.ancestryName,draft.heritageName),livePreview.feats,replaceableHeritageSkills(draft.ancestryName,draft.heritageName)),[draft,livePreview.feats]);
  const ancestrySkills=resolveAncestrySkillChoices(draft.ancestryName,draft.heritageName,training.locked,livePreview.feats,draft);
  const maxExtraTrainedSkills = builderFreeSkillBudget(draft,liveMods.int)+training.replacements;
  const lockedSkills=ancestrySkills.locked;
  const startingSkills=new Set<SkillKey>([...lockedSkills,...draft.trainedSkills,...draft.selectedFeats.flatMap(n=>skillTrainingChoice(n)??[])]);
  const heritageExpertSkill=ancestrySkills.skilled?draft.heritageSkillChoice:undefined;
  const skillIncreaseSlots=draft.className==='Rogue'?[]:builderSkillIncreases(draft.className,draft.subclassName,draft.level);
  const skillIncreasesUsed=draft.className==='Rogue'?Math.min(draft.level-1,(draft.rogueSkillIncreases??[]).filter(Boolean).length)
    :skillIncreaseRanks(draft,startingSkills,heritageExpertSkill).used.size;
  const skillIncreaseTotal=draft.className==='Rogue'?Math.min(20,draft.level)-1:skillIncreaseSlots.length;
  const patron=selectedClass.name==='Witch'?witchPatron(draft.subclassName):undefined;
  const basicLesson=witchBasicLesson(draft.witchLesson,draft.witchLessonSpell);
  const extraTrainedCount = draft.trainedSkills.filter((k) => !lockedSkills.has(k)).length;
  const maxSpellRank = Math.min(10, Math.ceil(draft.level / 2));

  const handleClassChange = (newClassName: string) => {
    const rec = createRecommendedDraft(newClassName, draft.level);
    const recSkills = resolveBuilderBackground(rec).trainedSkills;
    const background = suggestedBackgroundBoosts(selectedBackground.boostOptions, rec.keyAbility);
    // Ancestry and background were chosen a step earlier, so they stay; only the suggestions built on the class change.
    setDraft((prev) => ({
      ...rec,
      skillIncreases: {},
      backgroundName: prev.backgroundName,
      backgroundLore: prev.backgroundLore,
      backgroundAdditionalLore: prev.backgroundAdditionalLore,
      backgroundTraining: prev.backgroundTraining,
      backgroundFeatOption: prev.backgroundFeatOption,
      backgroundDeityId: prev.backgroundDeityId,
      backgroundThirdBoost: undefined,
      backgroundFixedBoost: background.fixed,
      backgroundFreeBoost: background.free,
      trainedSkills: Array.from(new Set([...rec.trainedSkills.filter((k) => !recSkills.includes(k)), ...selectedBackground.trainedSkills])),
      name: prev.name,
      level: prev.level,
      faction: prev.faction,
      ancestryName: prev.ancestryName,
      heritageName: prev.heritageName,
      heritageMagic: prev.heritageMagic,
      versatileChoices: prev.versatileChoices,
      ancestryFeatAnswers: prev.ancestryFeatAnswers,
      ancestryMagicChoices: prev.ancestryMagicChoices,
      generalTrainingChoice: prev.generalTrainingChoice,
      gnomeObsessionLore: prev.gnomeObsessionLore,
      heritageSkillChoice: prev.heritageSkillChoice,
      naturalSkillChoices: prev.naturalSkillChoices,
      ancestrySkillChoices: prev.ancestrySkillChoices,
      additionalLanguages: prev.additionalLanguages,
      languageAccess:prev.languageAccess,
      useAlternateAncestryBoosts: prev.useAlternateAncestryBoosts,
      ancestryFreeBoosts: suggestedAncestryBoosts(prev.useAlternateAncestryBoosts ? [] : selectedAncestry.fixedBoosts, requiredAncestryFree, rec.keyAbility),
      physicalDescription: prev.physicalDescription,
      backgroundSummary: prev.backgroundSummary,
      personalHooks: prev.personalHooks,
      companionSpriteChoices: prev.companionSpriteChoices,
    }));
  };

  const handleAncestryChange = (ancName: string) => {
    const anc = BUILDER_ANCESTRIES.find((a) => a.name === ancName) ?? BUILDER_ANCESTRIES[0];
    setDraft((prev) => ({
      ...prev,
      ancestryName: anc.name,
      heritageName: anc.heritages[0].name,
      heritageMagic: undefined,
      versatileChoices: undefined,
      ancestryFeatAnswers: undefined,
      ancestryMagicChoices: undefined,
      generalTrainingChoice: undefined,
      gnomeObsessionLore: undefined,
      heritageSkillChoice: undefined,
      naturalSkillChoices: undefined,
      ancestrySkillChoices: undefined,
      additionalLanguages: undefined,
      ancestryFreeBoosts: suggestedAncestryBoosts(prev.useAlternateAncestryBoosts ? [] : anc.fixedBoosts, prev.useAlternateAncestryBoosts ? 2 : anc.freeBoosts, prev.keyAbility),
    }));
  };

  const handleBackgroundChange = (bgName: string) => {
    updateBackground({ backgroundName: bgName, backgroundLore: undefined, backgroundAdditionalLore: undefined, backgroundTraining: undefined, backgroundFeatOption: undefined, backgroundDeityId: undefined, backgroundThirdBoost: undefined });
  };
  /** The background, or one of its choices. Its boosts and skills follow. */
  const updateBackground = (change: Partial<BackgroundChoices> & { backgroundThirdBoost?: undefined }) => {
    setDraft((prev) => {
      const before = resolveBuilderBackground(prev), next = { ...prev, ...change }, bg = resolveBuilderBackground(next);
      const boosts = change.backgroundName === undefined && bg.boostOptions.includes(prev.backgroundFixedBoost) ? undefined : suggestedBackgroundBoosts(bg.boostOptions, prev.keyAbility);
      return {
        ...next,
        ...(boosts ? { backgroundFixedBoost: boosts.fixed, backgroundFreeBoost: boosts.free } : {}),
        // The old background's skills were grants, not free picks.
        trainedSkills: Array.from(new Set([...prev.trainedSkills.filter((k) => !before.trainedSkills.includes(k)), ...bg.trainedSkills])),
      };
    });
  };

  const toggleInList = <T,>(list: T[], item: T, max: number): T[] => {
    if (list.includes(item)) return list.filter((x) => x !== item);
    if (list.length >= max) return [...list.slice(1), item];
    return [...list, item];
  };

  const toggleSkill = (key: SkillKey) => {
    if (lockedSkills.has(key)) return;
    setDraft((prev) => {
      if (prev.trainedSkills.includes(key)) {
        return { ...prev, trainedSkills: prev.trainedSkills.filter((k) => k !== key) };
      }
      if (extraTrainedCount >= maxExtraTrainedSkills) return prev;
      return { ...prev, trainedSkills: [...prev.trainedSkills, key] };
    });
  };

  const [featError, setFeatError] = useState<string | null>(null);
  const selectionIssue = (name: string) => {
    const hit = lookupCompendiumFeat(name);
    if (!hit) return null; // homebrew and unknown choices remain explicit manual choices
    if (isArchetypeFeat(hit) && !hit.t.includes('skill')) {
      const audit = auditDraftArchetypes({ ...draft, selectedFeats: [...draft.selectedFeats, name] });
      const issue = audit.blocked.find((p) => p.route === 'class' && p.index === draft.selectedFeats.length);
      if (issue) return issue.reasons.join('; ');
    }
    if(order&&draft.level<=3){
      if(Object.values(DRUID_ORDERS).some(o=>canonicalFeatName(o.feat)===canonicalFeatName(name)))return 'Granted only through order membership';
      if(canonicalFeatName(name)==='enhanced familiar'&&order.companion!=='familiar')return 'Requires a familiar';
    }
    if(canonicalFeatName(name)==='assurance'){
      const skill=assuranceSkill(name);
      const lore=loreAssuranceChoice(name);
      if(!skill&&!lore)return 'Choose a trained skill in the Assurance selector.';
      if(skill&&(!draft.trainedSkills.includes(skill)&&!selectedClass.autoSkills.includes(skill)&&!selectedBackground.trainedSkills.includes(skill))||lore&&lore!==loreIdentity(selectedBackground.loreName))return 'Assurance requires an independently trained skill or background Lore.';
      if(draft.selectedFeats.some(f=>generalSkillFeatIdentity(f)===generalSkillFeatIdentity(name)))return 'Assurance already selected for '+(skill??lore)+'.';
    }
    if(canonicalFeatName(name)==='additional lore'){
      const lore=additionalLoreChoice(name);
      if(!lore)return 'Choose a subject for Additional Lore.';
      const broad=loreTooBroad(lore);
      if(broad)return broad;
      if(lore===loreIdentity(selectedBackground.loreName)||draft.selectedFeats.some(f=>additionalLoreChoice(f)===lore))return 'Choose a new Lore field.';
    }
    if(canonicalFeatName(name)==='terrain stalker'){
      const terrain=terrainStalkerChoice(name);
      if(!terrain)return 'Choose rubble, snow, or underbrush in the Terrain Stalker selector.';
      if((builderCtx.skills.stealth??0)<2)return 'Terrain Stalker requires trained Stealth.';
      if(draft.selectedFeats.some(f=>terrainStalkerChoice(f)===terrain))return 'That terrain is already selected.';
    }
    if(canonicalFeatName(name)==='specialty crafting'){
      const specialty=specialtyCraftingChoice(name);
      if(!specialty)return 'Choose a specialty in the Specialty Crafting selector.';
      if((builderCtx.skills.crafting??0)<2)return 'Specialty Crafting requires trained Crafting.';
      if(draft.selectedFeats.some(f=>canonicalFeatName(f)==='specialty crafting'))return 'Specialty Crafting already selected.';
    }
    if(canonicalFeatName(name)==='skill training'){
      const skill=skillTrainingChoice(name);
      if(!skill)return 'Choose an untrained skill in the Skill Training selector.';
      if(liveMods.int<1||(builderCtx.skills[skill]??0)>0)return 'Skill Training requires Intelligence +1 and an untrained skill.';
      if(draft.selectedFeats.some(f=>skillTrainingChoice(f)===skill))return 'Skill already selected.';
    }
    const eligibility = checkFeatEligibility(hit, builderCtx);
    return eligibility.status === 'blocked' ? eligibility.reasons.join('; ') : null;
  };
  /** Each feat type's slots, what fills them, and picks that no slot fits. */
  const featSlots = useMemo(() => {
    const feats = draft.selectedFeats.map((name, index) => {
      const feat = lookupCompendiumFeat(name);
      return { name, index, feat, kind: feat ? featKind(feat) : ('class' as const) };
    });
    const build = (slots: readonly { label: string; level: number }[], assigned: ReadonlyMap<number, { label: string }>, unmatched: typeof feats) => {
      const rows = slots.map(({ label, level }) => {
        const index = [...assigned].find(([, slot]) => slot.label === label)?.[0];
        return { label, level, index, name: index === undefined ? undefined : draft.selectedFeats[index] };
      });
      return { slots, rows, unmatched, used: rows.filter((r) => r.name !== undefined).length };
    };
    const general = build(generalAudit.slots, generalAudit.assigned, feats.filter((f) => f.kind === 'general' && !generalAudit.assigned.has(f.index)));
    const rows = general.rows.map((row) => ({ ...row, name: row.name ?? generalAudit.exact.find((e) => e.slot.label === row.label)?.source.name }));
    const skill = generalAudit.skillAssigned;
    // A skill feat taken in a general slot is listed with the skill feats too, under that slot's name.
    const skillInGeneral = generalAudit.slots.filter((slot) => [...skill.values()].includes(slot));
    return {
      ancestry: build(ancestryAudit.slots, ancestryAudit.assigned, feats.filter((f) => f.kind === 'ancestry' && !ancestryAudit.assigned.has(f.index))),
      class: build(slotAudit.slots, slotAudit.assigned, feats.filter((f) => (f.kind === 'class' || f.kind === 'bonus') && !slotAudit.assigned.has(f.index))),
      skill: build([...generalAudit.skillSlots, ...skillInGeneral], skill, feats.filter((f) => (f.kind === 'skill' || (f.feat && isSkillSlotFeat(f.feat))) && !skill.has(f.index))),
      general: { ...general, rows, used: rows.filter((r) => r.name !== undefined).length },
    };
  }, [draft, generalAudit, ancestryAudit, slotAudit]);
  const classArchetypeFeats = draft.selectedFeats.flatMap((name, index) => {
    const feat = lookupCompendiumFeat(name);
    return feat && isArchetypeFeat(feat) ? [{ name, index, label: slotAudit.assigned.get(index)?.label ?? generalAudit.skillAssigned.get(index)?.label }] : [];
  });
  const recommendedFeats = useMemo(() => {
    const byTab: Record<Exclude<FeatTab, 'archetype'>, string[]> = { ancestry: [], class: [], skill: [], general: [] };
    for (const name of new Set([...selectedClass.recommendedFeats, ...QUICK_GENERAL_FEATS])) {
      const feat = lookupCompendiumFeat(name), kind = feat && featKind(feat);
      if (feat && kind && kind !== 'archetype' && kind !== 'bonus' && feat.l <= draft.level && !draft.selectedFeats.includes(name) && !builderCtx.owned.has(name) && !selectionIssue(name)) byTab[kind].push(name);
    }
    return byTab;
  }, [draft, selectedClass, builderCtx]);
  /** The type whose slots a feat uses; archetype feats use class or skill slots. */
  const slotKind = (name: string): Exclude<FeatTab, 'archetype'> => {
    const feat = lookupCompendiumFeat(name);
    const kind = feat ? featKind(feat) : 'class';
    if (feat && isSkillSlotFeat(feat)) return 'skill';
    return kind === 'ancestry' || kind === 'general' ? kind : 'class';
  };
  const unmatchedCount = (kind: Exclude<FeatTab, 'archetype'>, selectedFeats: string[]) => {
    if (kind === 'ancestry') return auditAncestryFeatSlots({ ...draft, selectedFeats }, hasParagon).unmatched.length;
    if (kind === 'class') return auditClassFeatSlots({ ...draft, selectedFeats }).unmatched.length;
    const audit = auditGeneral(selectedFeats);
    return audit.unmatched.length + audit.skillUnmatched.length;
  };
  /** Take a feat, or replace the only pick when its type has a single, filled slot. Returns whether it was taken. */
  const pickFeat = (picked: string): boolean => {
    const name = picked.trim();
    const option = name ? optionFeat(name, livePreview) : undefined;
    if (!name || !option&&draft.selectedFeats.includes(name)&&!retakenGeneralFeat(name)&&!isRepeatableCreatedCasterGrant(lookupCompendiumFeat(name))) return false;
    if (option) { setFeatError(null); setFeatPrompt(option); return false; }
    const issue = selectionIssue(name);
    if (issue) { setFeatError(issue); return false; }
    const kind = slotKind(name), slots = featSlots[kind];
    let feats = [...draft.selectedFeats, name];
    if (unmatchedCount(kind, feats) > unmatchedCount(kind, draft.selectedFeats)) {
      const only = slots.slots.length === 1 ? slots.rows[0].index : undefined;
      const swapped = only === undefined ? undefined : draft.selectedFeats.map((f, i) => (i === only ? name : f));
      if (swapped && unmatchedCount(kind, swapped) <= unmatchedCount(kind, draft.selectedFeats)) feats = swapped;
      else {
        setFeatError(slots.slots.length === 0 ? `You have no ${kind} feat slot yet.`
          : slots.used >= slots.slots.length ? `All ${slots.slots.length} ${kind} feat slots are used. Remove a feat first.`
          : `${name} does not fit an open ${kind} feat slot.`);
        return false;
      }
    }
    setFeatError(null);
    const lower = name.toLowerCase();
    const familiar = lower.includes('familiar'), cavalier = lower.includes('cavalier');
    const partner = familiar || cavalier || lower.includes('animal companion');
    setDraft((prev) => ({
      ...prev,
      selectedFeats: feats,
      attachCompanion: partner || prev.attachCompanion,
      companionKind: partner ? (familiar ? 'familiar' : 'animal_companion') : prev.companionKind,
      companionMature: lower.includes('mature') || prev.companionMature,
      companionMount: cavalier || prev.companionMount,
    }));
    return true;
  };
  const removeFeat = (index: number) => {
    setFeatError(null);
    setDraft((prev) => ({ ...prev, selectedFeats: prev.selectedFeats.filter((_, i) => i !== index) }));
  };

  const faSlots = freeArchetype ? Math.floor(Math.min(20, Math.max(1, draft.level)) / 2) : 0;
  const faFeats = (draft.freeArchetypeFeats ?? []).slice(0, faSlots);
  const archetypeAudit = useMemo(() => auditDraftArchetypes(draft), [draft]);
  const handleAddFreeArchetypeFeat = (picked: string) => {
    const clean = picked.trim();
    if (!clean) return;
    const hit = lookupCompendiumFeat(clean);
    const name = hit?.n ?? clean;
    const nextSlotLevel = (faFeats.length + 1) * 2;
    if (faFeats.length >= faSlots) {
      setFaError(`All ${faSlots} free archetype slots are used at level ${draft.level}.`);
      return;
    }
    if (hit && hit.l > nextSlotLevel) {
      setFaError(`${name} is a level ${hit.l} feat; this slot is level ${nextSlotLevel}.`);
      return;
    }
    // Same acquisition audit as archetype feats in class slots: prerequisites, dedication lock, duplicates.
    const issue = auditDraftArchetypes({ ...draft, freeArchetypeFeats: [...faFeats, name] }).blocked.find((p) => p.route === 'free' && p.index === faFeats.length);
    if (issue) {
      setFaError(issue.reasons.join('; '));
      return;
    }
    setFaError(null);
    setDraft((prev) => ({ ...prev, freeArchetypeFeats: [...faFeats, name] }));
  };

  const handleRemoveFreeArchetypeFeat = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      freeArchetypeFeats: (prev.freeArchetypeFeats ?? []).filter((_, i) => i !== idx),
    }));
  };

  const issues = ((): BuilderIssue[] => {
    const found: BuilderIssue[] = [];
    const need = (missing: unknown, step: BuilderStep, message: string, tab?: FeatTab) => { if (missing && !found.some((i) => i.message === message)) found.push({ step, message, tab }); };
    const champion = draft.className === 'Champion';
    const identity = validateBuilderIdentityAndBoosts(draft);
    if (identity) found.push(identity);
    const background = backgroundIssue(draft);
    if (background) need(true, 'ancestry', background);
    need(!resolveHeritageMagic(draft.ancestryName, draft.heritageName, draft.heritageMagic).complete, 'ancestry', 'Choose an eligible heritage innate cantrip.');
    need(champion && (!selectedChampionDeity(draft.className, draft.subclassName, draft.championDeity) || !championDevotionSpell(draft, draft.level)), 'class', 'Choose a legal Champion deity, sanctification, skill and devotion spell.');
    need(!validTaggedConstructionChoices(draft.className, draft.level, draft.taggedClassChoices ?? []) && identity?.step !== 'class', 'class', 'Complete the mandatory class choices.');
    need(draft.className === 'Wizard' && (!draft.wizardThesis || draft.wizardThesis === 'Experimental Spellshaping' && !wizardThesisFeatGrant('Wizard', draft.wizardThesis, draft.wizardExperimentalFeat)), 'class', 'Choose an arcane thesis and its required feat.');
    need(openPalatineCantrips(draft.className, draft.subclassName, draft.palatineCantrips).length, 'class', 'Choose a divine and an occult cantrip for Palatine Detective.');
    if (isPalatineDetective(draft.className, draft.subclassName) && draft.level >= 2) {
      need(![...slotAudit.assigned.values()].some((slot) => slot.restriction === 'palatine'), 'feats', 'Take Palatine Detective Dedication as your 2nd-level class feat.', 'archetype');
      need(slotAudit.unmatched.length, 'feats', 'No investigator class feat slot for: ' + slotAudit.unmatched.join(', '), 'class');
    }
    need(ownsIncredibleCompanion(livePreview.feats, draft.level) && !draft.companionAdvancement, 'details', 'Choose whether your animal companion becomes nimble or savage.');
    // New clerics only: saved and imported characters never pass through here.
    need(draft.className === 'Cleric' && onCreateRestricted && !restrictedPick && restrictedSpellSelectionOptions(draft).length, 'class', 'Choose a deity and Divine Font. Every cleric needs one.');
    const innovation = innovationConstructionIssue(livePreview);
    if (innovation) need(true, /primary weapon/.test(innovation) ? 'gear' : 'class', innovation);
    const boosts = validAncestryBoosts(draft.ancestryFreeBoosts, draft.useAlternateAncestryBoosts ? [] : selectedAncestry.fixedBoosts, requiredAncestryFree);
    need(boosts.length !== requiredAncestryFree || boosts.length !== draft.ancestryFreeBoosts.length, 'attributes', 'Choose distinct eligible ancestry boosts.');
    const skills = validateBuilderSkillChoices(draft, lockedSkills, maxExtraTrainedSkills);
    if (skills) need(true, 'skills', skills);
    const heritageSkill = ancestrySkills.skilled && !draft.heritageSkillChoice && ancestrySkills.heritageOptions.length > 0;
    need(heritageSkill, 'skills', `Choose the trained skill from ${draft.heritageName}.`);
    need(!languagePlan.complete, 'skills', 'Choose additional starting languages.');
    need(!heritageSkill && !ancestrySkills.complete, 'feats', 'Choose all distinct ancestry-granted skills.', 'ancestry');
    for (const message of resolveVersatileChoices(draft.heritageName, livePreview.feats, draft.versatileChoices).issues)
      need(true, /exemplar|inherent animal/.test(message) ? 'ancestry' : 'feats', message, 'ancestry');
    need(obsessionActive && !livePreview.feats.some((f) => f.slot === 'Gnome Obsession grant'), 'feats', 'Choose a new Lore subcategory for Gnome Obsession.', 'ancestry');
    const broadLore = (...names: (string | false | undefined)[]) => names.map((l) => l ? loreTooBroad(l) : undefined).find(Boolean);
    const broadBackground = broadLore(selectedBackground.loreChoice && draft.backgroundLore, /^additional lore/i.test(selectedBackground.bonusFeat) && draft.backgroundAdditionalLore);
    need(broadBackground, 'ancestry', broadBackground ?? '');
    const broadFeat = broadLore(obsessionActive && draft.gnomeObsessionLore, ...(draft.versatileChoices?.dreamingHeirloomLores ?? []));
    need(broadFeat, 'feats', broadFeat ?? '', 'ancestry');
    const broadMystery = broadLore(draft.className === 'Oracle' && draft.oracleLore);
    need(broadMystery, 'class', broadMystery ?? '');
    need(generalTrainingActive && !livePreview.feats.some((f) => f.slot === 'General Training grant'), 'feats', 'Choose an eligible General Training bonus feat.', 'ancestry');
    need(activeAncestryMagic.some((n) => !livePreview.spellcasters.some((sc) => sc.name === n + ' (Innate)')), 'feats', 'Choose an eligible ancestry feat cantrip.', 'ancestry');
    need(ancestryAudit.unmatched.length, 'feats', 'No eligible ancestry feat slot for: ' + ancestryAudit.unmatched.join(', '), 'ancestry');
    need(champion && draft.selectedFeats.some((f) => /^deity['’]s domain$/i.test(f.trim())) && !championDomainOptions(draft).some((o) => o.domain === draft.championDomain), 'feats', "Choose a domain for Deity's Domain.", 'class');
    need(draft.className === 'Commander' && livePreview.feats.some((f) => f.publishedFeatSourceId === TACTICAL_EXPANSION) && expandedCommanderTacticNames(livePreview).length !== 2 * livePreview.feats.filter(f=>f.publishedFeatSourceId===TACTICAL_EXPANSION).length, 'feats', 'Choose two distinct eligible tactics for Tactical Expansion.', 'class');
    need(draft.className === 'Barbarian' && draft.selectedFeats.some((f) => canonicalFeatName(f) === 'elemental evolution') && !elementalEvolutionOptions(draft.subclassName).includes(draft.elementalEvolutionDamage ?? ''), 'feats', 'Select the additional damage type for Elemental Evolution.', 'class');
    need(draft.className === 'Wizard' && slotAudit.unmatched.length, 'feats', 'No eligible wizard class feat slot for: ' + slotAudit.unmatched.join(', '), 'class');
    need(draftGateImpulses(draft).some((g) => !g.impulse), 'class', 'Choose both impulses your kinetic gate gives you.');
    const openGates = draft.className === 'Kineticist' ? openGateThresholds(livePreview) : [];
    need(openGates.length, 'class', `Choose your Gate's Threshold for level ${openGates.join(', ')}.`);
    need(draft.className === 'Kineticist' && slotAudit.unmatched.length, 'feats', 'No kineticist feat slot, or no gate to the right element, for: ' + slotAudit.unmatched.join(', '), 'class');
    need(rangerFavoredTerrainGranted(draft) && !validRangerTerrain(draft.rangerFavoredTerrain), 'feats', 'Choose a favored terrain.', 'class');
    need(selectedRangerWardenSpells(draft).length !== rangerWardenChoiceCount(draft), 'feats', 'Choose one distinct initial warden spell for each Initiate Warden feat.', 'class');
    need(selectedRangerAdvancedWardenSpells(draft).length !== rangerAdvancedWardenChoiceCount(draft), 'feats', 'Choose one distinct advanced warden spell for each Advanced Warden feat.', 'class');
    need(livePreview.feats.some((f) => f.name === 'Esoteric Spellcasting' && !f.extra), 'feats', 'Choose the spell for Esoteric Spellcasting.', 'archetype');
    for (const {record} of createdCasterClassFeatChoices(livePreview))
      need(!record.extra, 'feats', 'Choose a class feat for '+record.name+' ('+record.slot+').', 'archetype');
    const pirate = pirateTrainingGrant(livePreview);
    need(pirate && !projectPirateTrainingChoice(livePreview, pirate.feat.extra), 'feats', 'Choose a Pirate Combat Training feat.', 'archetype');
    need(generalAudit.unmatched.length, 'feats', 'No eligible general feat slot for: ' + generalAudit.unmatched.join(', '), 'general');
    need(generalAudit.skillUnmatched.length, 'feats', 'No eligible skill or general feat slot for: ' + generalAudit.skillUnmatched.join(', '), 'skill');
    for (const name of draft.selectedFeats) {
      const hit = lookupCompendiumFeat(name);
      if (!hit) continue;
      const owned = new Set([...builderCtx.owned].filter((entry) => canonicalFeatName(entry) !== canonicalFeatName(name)));
      const eligibility = checkFeatEligibility(hit, { ...builderCtx, owned });
      const kind = featKind(hit);
      need(eligibility.status === 'blocked', 'feats', `${name}: ${eligibility.reasons.join('; ')}`, kind === 'bonus' ? 'class' : kind);
    }
    if (draft.startingGearFunding === 'personal-15-gp' && draft.level === 1) {
      const funding = startingGearFundingIssue(livePreview);
      if (funding) need(true, 'gear', funding);
    }
    need(ownsMakeshiftStaff(livePreview) && !validMakeshiftSpells(livePreview, draft.makeshiftStaff), 'spells', 'Choose the cantrip and 1st-rank spell in your makeshift staff.');
    need(!validDirgeDraft(draft, livePreview.feats), 'spells', 'Choose all distinct eligible spells for your dirge. Harm is granted separately.');
    const order = STEPS.map((s) => s.id);
    return found.sort((a, b) => order.indexOf(a.step) - order.indexOf(b.step));
  })();
  /** Slots left empty. Creation allows it, so these are reminders. */
  const openPicks: BuilderIssue[] = [
    ...(['ancestry', 'class', 'skill', 'general'] as const).map((tab) => ({ tab, left: featSlots[tab].slots.length - featSlots[tab].used, name: `${tab} feat` })),
    { tab: 'archetype' as const, left: faSlots - faFeats.length, name: 'Free Archetype feat' },
  ].filter((o) => o.left > 0).map((o) => ({ step: 'feats', tab: o.tab, message: `${o.left} ${o.name}${o.left === 1 ? '' : 's'} to choose` }));
  const increasesLeft = skillIncreaseTotal - skillIncreasesUsed;
  const formulasLeft = openFormulaChoices(livePreview) + alchemistBookRoom(draft, livePreview);
  if (formulasLeft > 0) openPicks.push({ step: 'gear', message: `${formulasLeft} formula${formulasLeft === 1 ? '' : 's'} to choose` });
  if (increasesLeft > 0) openPicks.unshift({ step: 'skills', message: `${increasesLeft} skill increase${increasesLeft === 1 ? '' : 's'} to choose` });

  if (selectedBackground.bonusFeat === 'Additional Lore') openPicks.unshift({ step: 'ancestry', message: 'A subject for Additional Lore from your background' });

  const goTo = (next: BuilderStep, tab?: FeatTab) => {
    setFeatError(null);
    setFeatPrompt(undefined);
    if (tab) setFeatTab(tab);
    setStep(next);
  };
  // A class without spells has no Spells step to stay on.
  useEffect(() => { if (!STEPS.some((s) => s.id === step)) setStep('review'); }, [STEPS, step]);

  const handleFinish = () => {
    if (issues.length) { goTo(issues[0].step, issues[0].tab); return; }
    setFeatError(null);
    if(restrictedCreationPending)return;
    const keepArt=!!editing&&!skipSpriteArt&&JSON.stringify(openedSprite.current)===JSON.stringify(pcSpriteState.selection);
    if(!keepArt&&!skipSpriteArt&&!pcSpriteState.bakedUrl){setFeatError('Character sprite is still loading or unavailable. Choose another sprite or use the default token before creating.');return;}
    const creationDraft={...draft,pcSprite:skipSpriteArt?undefined:pcSpriteState.selection,portraitUrl:skipSpriteArt?undefined:pcSpriteState.bakedUrl};
    if(editing&&onSaveEdit){
      const issue=onSaveEdit(creationDraft,resolveRestrictedSpellSelection(draft,restrictedSelection),keepArt);
      if(issue)setFeatError(issue);
      return;
    }
    if(restrictedSelection){
      const pick=resolveRestrictedSpellSelection(draft,restrictedSelection);
      if(!pick||!onCreateRestricted){setStep('class');setFeatError((draft.className==='Wizard'?'Your arcane school choice':'Your deity and Divine Font choice')+' was cleared by a class, subclass or level change. Choose it again.');return;}
      const issue=onCreateRestricted(creationDraft,pick);
      if(issue)setFeatError(issue);
      return;
    }
    if(draft.reviewedGeneralChoices?.length){
      const built=withDmInterpretedChoices(interpreted,()=>buildReviewedPilotCharacter(creationDraft));
      if(!built.ok){setFeatError('Reviewed general feat acquisition failed: '+built.reason);return;}
      onCreate({...built.sheet,portraitUrl:creationDraft.portraitUrl,pcSprite:creationDraft.pcSprite},built.approvals);
      return;
    }
    const baseSheet=withDmInterpretedChoices(interpreted,()=>buildCharacterSheetFromDraft(creationDraft));
    onCreate(baseSheet);
  };

  return { editing, pcSpriteState, skipSpriteArt, setSkipSpriteArt, proficientOnly, setProficientOnly, onCreateRestricted, restrictedCreationPending, onCancel, freeArchetype, SPELL_PICK_ROWS, isArchetypeFeat, isDedicationFeat, FACTIONS, ATTRS, STEPS, step, draft, setDraft, restrictedSelection, setRestrictedSelection, faError, featTab, featPrompt, setFeatPrompt, featSlots, classArchetypeFeats, recommendedFeats, issues, openPicks, goTo, spellBrowserRank, setSpellBrowserRank, selectedAncestry, selectedBackground, selectedClass, tradition, liveMods, livePreview, dedicationPreview, chosenDeity, deityBenefits, domainDeity, domainOptions, splinter, domainFeatPicks, builderCtx, bonusSkillFeatOptions, generalAudit, ancestryAudit, slotAudit, languagePlan, heritageMagic, heritageTradition, heritageCantrips, activeAncestryMagic, generalTrainingActive, obsessionActive, trainingOptions, requiredAncestryFree, order, exploration, druidCompanionKind, companionKind, secondCompanion, bloodline, ancestrySkills, maxExtraTrainedSkills, lockedSkills, patron, basicLesson, extraTrainedCount, maxSpellRank, handleClassChange, handleAncestryChange, handleBackgroundChange, updateBackground, toggleInList, toggleSkill, startingSkills, heritageExpertSkill, skillIncreaseSlots, featError, pickFeat, removeFeat, faSlots, faFeats, archetypeAudit, handleAddFreeArchetypeFeat, handleRemoveFreeArchetypeFeat, handleFinish };
}

export type CharacterBuilderViewContext = ReturnType<typeof useCharacterBuilderController>;
import { CharacterBuilderStepper } from './CharacterBuilderStepper';
import { CharacterBuilderIdentityStep } from './CharacterBuilderIdentityStep';
import { CharacterBuilderClassStep } from './CharacterBuilderClassStep';
import { CharacterBuilderAttributesStep } from './CharacterBuilderAttributesStep';
import { CharacterBuilderSkillsStep } from './CharacterBuilderSkillsStep';
import { CharacterBuilderFeatsStep } from './CharacterBuilderFeatsStep';
import { CharacterBuilderGearStep } from './CharacterBuilderGearStep';
import { CharacterBuilderSpellsStep } from './CharacterBuilderSpellsStep';
import { CharacterBuilderDetailsStep } from './CharacterBuilderDetailsStep';
import { CharacterBuilderReviewStep } from './CharacterBuilderReviewStep';
import { CharacterBuilderPreview } from './CharacterBuilderPreview';
import { optionFeat } from './FeatOptionField';
import { useBuilderPcSprite } from './PcSpriteStudioPicker';

const STEP_VIEWS: Record<BuilderStep, React.FC<{ context: CharacterBuilderViewContext }>> = {
  ancestry: CharacterBuilderIdentityStep,
  class: CharacterBuilderClassStep,
  attributes: CharacterBuilderAttributesStep,
  skills: CharacterBuilderSkillsStep,
  feats: CharacterBuilderFeatsStep,
  gear: CharacterBuilderGearStep,
  spells: CharacterBuilderSpellsStep,
  details: CharacterBuilderDetailsStep,
  review: CharacterBuilderReviewStep,
};

export const CharacterBuilder: React.FC<CharacterBuilderProps> = (props) => {
  const context = useCharacterBuilderController(props);
  const { restrictedCreationPending, STEPS, step, goTo, issues, featError, handleFinish, editing } = context;
  const position = STEPS.findIndex((s) => s.id === step);
  const next = STEPS[position + 1], StepView = STEP_VIEWS[step];
  const here = step === 'review' ? [] : issues.filter((i) => i.step === step);
  const top = useRef<HTMLDivElement>(null), shown = useRef(step);
  // A new step starts at its top, not wherever the last one was scrolled to.
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    top.current?.scrollIntoView({ block: 'start' });
  }, [step]);
  return (
    <section className="rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/40 p-4 md:p-5 space-y-4">
      <CharacterBuilderClassDefaults context={context}/>
      <div ref={top} className="scroll-mt-16 space-y-2">
        <CharacterBuilderStepper context={context}/>
        <SupportLegend/>
      </div>

      {/* Step form (8 cols) + live stat preview (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-4">
          <h3 className="font-display text-lg font-bold text-[#F3F4F6]">{STEPS[position]?.label}</h3>
          <StepView context={context}/>

          {here.length > 0 && <ul aria-label="Still needed on this step" className="space-y-1 rounded-md border border-[#F0A46C]/50 bg-[#F0A46C]/10 p-3 text-sm text-[#F3F4F6]">
            {here.map((i) => <li key={i.message}>{i.message}</li>)}
          </ul>}
          {step !== 'feats' && featError && <p role="alert" className="text-sm text-[#E26A66]">{featError}</p>}
          <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={position <= 0}
              onClick={() => goTo(STEPS[position - 1].id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-md bg-white/5 hover:bg-white/10 disabled:opacity-35 text-sm font-medium text-[#F3F4F6]"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back</span>
            </button>

            {next ? (
              <button
                type="button"
                onClick={() => goTo(next.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-sm font-semibold"
              >
                <span>Next: {next.label}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                disabled={restrictedCreationPending}
                className="inline-flex items-center gap-2 px-3 sm:px-5 py-2.5 min-h-[44px] whitespace-nowrap rounded-md bg-[#62C38E] hover:bg-[#74D49F] text-[#11141B] text-sm font-semibold"
              >
                <UserCheck className="w-4 h-4" />
                <span>{editing ? 'Save Changes' : <>Create Agent &amp; Add to Lodge</>}</span>
              </button>
            )}
          </div>
        </div>

        <CharacterBuilderPreview context={context}/>
      </div>
    </section>
  );
};
