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
import React, { useEffect, useMemo, useState } from 'react';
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
import { wizardThesisFeatGrant } from '../lib/rules/spellcasting/wizardTheses';
import {
  BUILDER_ANCESTRIES,
  BUILDER_BACKGROUNDS,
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
import type { DedicationResult } from '../lib/archetypeDedications';
import { elementalEvolutionOptions } from '../lib/playerRules';
import { CompendiumFeat, listCompendiumFeats, lookupCompendiumFeat } from '../lib/pf2eRulesCompendium';
import { canonicalFeatName, checkFeatEligibility, contextFromCharacter, featKind } from '../lib/rulesFilter';
import { openGateThresholds } from '../lib/campaigns/kineticistThresholdAdvancement';
import { draftGateImpulses } from '../lib/kineticGate';
import { auditClassFeatSlots, druidOrder, druidExploration, DRUID_ORDERS } from '../lib/classFeatSlots';
import { ancestryTrainingPlan, resolveAncestrySkillChoices, hasNativeAncestryFeat, ancestryMagicFeats, generalTrainingOptions, versatileFeatLanguages } from '../lib/ancestryFeatEffects';
import { fixedHeritageSkills, replaceableHeritageSkills, heritageMagicSpec, heritageCantripOptions, resolveHeritageMagic } from '../lib/ancestryHeritageRules';
import { auditAncestryFeatSlots, validAncestryBoosts, ancestryLanguagePlan, multilingualAllowance } from '../lib/ancestryFeatSlots';
import { auditGeneralFeatSlots, generalSkillFeatIdentity } from '../lib/generalFeatSlots';
import {assuranceSkill} from '../lib/rules/exploration/medicineFeats';
import {additionalLoreChoice,skillTrainingChoice,loreAssuranceChoice,loreIdentity,specialtyCraftingChoice,terrainStalkerChoice} from '../lib/rules/exploration/skillTrainingFeats';

const isArchetypeFeat = (f: CompendiumFeat) => f.t.includes('archetype');
const isDedicationFeat = (f: CompendiumFeat) => f.t.includes('archetype') && /dedication$/i.test(f.n);

import {buildReviewedPilotCharacter} from '../lib/rules/integration/reviewedPilotCharacter';
import type {ReviewedFeatAcquisition} from '../lib/rules/integration/persistedFeatSources';
import {championStartingWeaponAllowed} from '../lib/rules/progression/championDeity';
import {ownsSplinterFaith,splinterChoice,withSplinterFaith} from '../lib/rules/spellcasting/splinterFaith';
import {createdDomainFeats,domainFeatOptions} from '../lib/rules/spellcasting/domainFeats';
import {bindNativeClericDomain,clericDomainOptions,hasNativeDomainInitiate,clericDeityBenefits} from '../lib/rules/integration/clericDomains';
import {restrictedSpellSelectionOptions,restrictedSpellSelectionScope,resolveRestrictedSpellSelection,type RestrictedSpellSelectionToken} from '../lib/rules/integration/restrictedSpellSelection';
import type {RestrictedSpellSelection} from '../lib/rules/integration/reviewedRestrictedSpellAcquisition';

interface CharacterBuilderProps {
  startingLevel?: number;
  onCreate: (char: CharacterSheet, approvals?:readonly ReviewedFeatAcquisition[]) => void;
  onCreateRestricted?: (draft:CharacterBuilderDraft,pick:RestrictedSpellSelection)=>string|undefined;
  restrictedCreationPending?:boolean;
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

export type BuilderStep = 1 | 2 | 3 | 4 | 5;

const STEPS: Array<{ id: BuilderStep; label: string }> = [
  { id: 1, label: '1. Identity' },
  { id: 2, label: '2. Class & Stats' },
  { id: 3, label: '3. Skills & Feats' },
  { id: 4, label: '4. Gear & Spells' },
  { id: 5, label: '5. Review' },
];

function useCharacterBuilderController({ startingLevel = 1, onCreate, onCreateRestricted, restrictedCreationPending=false, onCancel, freeArchetype = false }: CharacterBuilderProps) {
  const [step, setStep] = useState<BuilderStep>(1);
  const [choices, setDraft] = useState<CharacterBuilderDraft>(() => createRecommendedDraft('Fighter', startingLevel));
  // The campaign's rule travels with the draft, so every audit and build sees it.
  const draft = useMemo<CharacterBuilderDraft>(() => ({ ...choices, freeArchetypeRule: freeArchetype }), [choices, freeArchetype]);
  const [restrictedSelection,setRestrictedSelection]=useState<RestrictedSpellSelectionToken>();
  const restrictedScope=restrictedSpellSelectionScope(draft);
  useEffect(()=>{setRestrictedSelection(undefined);setDraft(d=>d.clericDomain||d.clericSanctification?{...d,clericDomain:undefined,clericSanctification:undefined}:d);},[restrictedScope]);
  const [customFeatInput, setCustomFeatInput] = useState('');
  const [faInput, setFaInput] = useState('');
  const [faError, setFaError] = useState<string | null>(null);
  const [showFeatBrowser, setShowFeatBrowser] = useState(false);
  const [showFaBrowser, setShowFaBrowser] = useState(false);
  const [spellBrowserRank, setSpellBrowserRank] = useState<number | null>(null);

  const selectedAncestry = useMemo(
    () => BUILDER_ANCESTRIES.find((a) => a.name === draft.ancestryName) ?? BUILDER_ANCESTRIES[0],
    [draft.ancestryName]
  );
  const selectedBackground = useMemo(
    () => BUILDER_BACKGROUNDS.find((b) => b.name === draft.backgroundName) ?? BUILDER_BACKGROUNDS[0],
    [draft.backgroundName]
  );
  const selectedClass = useMemo(
    () => BUILDER_CLASSES.find((c) => c.name === draft.className) ?? BUILDER_CLASSES[0],
    [draft.className]
  );
  const tradition = useMemo(
    () => resolveClassTradition(selectedClass, draft.subclassName,draft.dragonBreathChoice),
    [selectedClass, draft.subclassName,draft.dragonBreathChoice]
  );
  const liveMods = useMemo(() => computeDraftAttributes(draft), [draft]);
  const [livePreview, dedicationPreview] = useMemo(() => {
    let dedications: DedicationResult | undefined;
    const sheet = buildCharacterSheetFromDraft(draft, undefined, (r) => { dedications = r; });
    return [sheet, dedications] as const;
  }, [draft]);
  const pcSpriteState = useBuilderPcSprite(livePreview);
  const [skipSpriteArt,setSkipSpriteArt]=useState(false);
  const restrictedPick=resolveRestrictedSpellSelection(draft,restrictedSelection);
  const chosenDeity=restrictedPick?.kind==='font'?restrictedPick.deityId:undefined;
  const deityBenefits=chosenDeity?clericDeityBenefits(chosenDeity):undefined;
  const domainDeity=chosenDeity&&hasNativeDomainInitiate(livePreview)?chosenDeity:undefined;
  // Splinter Faith replaces the deity's domains with four of the player's own.
  const splinter=chosenDeity&&ownsSplinterFaith(livePreview)?splinterChoice(draft.dedicationChoices?.['Splinter Faith']?.option):undefined;
  const believer=chosenDeity?withSplinterFaith(livePreview,chosenDeity,draft.dedicationChoices?.['Splinter Faith']?.option):livePreview;
  const domainOptions=domainDeity?clericDomainOptions(domainDeity,believer):[];
  // Feats that take one more domain, offered once the deity is known.
  const domainFeatPicks=(()=>{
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
    return listCompendiumFeats()
      .filter((f) => featKind(f) === 'skill' && !f.ra && f.l <= draft.level && checkFeatEligibility(f, builderCtx).status !== 'blocked')
      .map((f) => f.n)
      .sort();
  }, [dedicationPreview, builderCtx, draft.level]);
  const generalAudit = useMemo(() => auditGeneralFeatSlots({...draft,trainedSkills:Array.from(new Set([...builderLockedSkills(draft),...draft.trainedSkills])),trainedLores:[selectedBackground.loreName],intelligence:liveMods.int},livePreview.feats.filter(f=>f.category==='Feature'||f.category==='Skill'&&(!f.slot||f.slot==='Background grant')).map(f=>f.name)),[draft,livePreview,selectedBackground,liveMods]);
  const ancestryAudit = useMemo(() => auditAncestryFeatSlots(draft,[...generalAudit.assigned.keys()].some(i=>canonicalFeatName(draft.selectedFeats[i])==='ancestral paragon')),[draft,generalAudit]);
  const slotAudit = useMemo(() => auditClassFeatSlots({...draft,selectedFeats:draft.selectedFeats.map((name,i)=>lookupCompendiumFeat(name)?.c==='ancestry'&&!ancestryAudit.assigned.has(i)?'':name)}), [draft,ancestryAudit]);
  const languagePlan=ancestryLanguagePlan(draft.ancestryName,draft.heritageName,liveMods.int,draft.additionalLanguages,{access:draft.languageAccess,multilingual:multilingualAllowance(livePreview.feats,livePreview.skills.society.profRank,draft.level),granted:[...versatileFeatLanguages(livePreview.feats,draft.heritageName),...(druidOrder(draft.className,draft.subclassName)?['Wildsong']:[]),...(dedicationPreview?.languages??[])]});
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
  const patron=selectedClass.name==='Witch'?witchPatron(draft.subclassName):undefined;
  const basicLesson=witchBasicLesson(draft.witchLesson,draft.witchLessonSpell);
  const extraTrainedCount = draft.trainedSkills.filter((k) => !lockedSkills.has(k)).length;
  const maxSpellRank = Math.min(10, Math.ceil(draft.level / 2));

  const handleClassChange = (newClassName: string) => {
    const rec = createRecommendedDraft(newClassName, draft.level);
    setDraft((prev) => ({
      ...rec,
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
      ancestryFreeBoosts: prev.ancestryFreeBoosts,
      physicalDescription: prev.physicalDescription,
      backgroundSummary: prev.backgroundSummary,
      personalHooks: prev.personalHooks,
      companionSpriteChoices: prev.companionSpriteChoices,
    }));
  };

  const handleAncestryChange = (ancName: string) => {
    const anc = BUILDER_ANCESTRIES.find((a) => a.name === ancName) ?? BUILDER_ANCESTRIES[0];
    const validFree = ATTRS.map((a) => a.key).filter(
      (k) => draft.useAlternateAncestryBoosts || !anc.fixedBoosts.includes(k)
    );
    const needed = draft.useAlternateAncestryBoosts ? 2 : anc.freeBoosts;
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
      ancestryFreeBoosts: validFree.slice(0, needed),
    }));
  };

  const handleBackgroundChange = (bgName: string) => {
    const bg = BUILDER_BACKGROUNDS.find((b) => b.name === bgName) ?? BUILDER_BACKGROUNDS[0];
    const fixed = bg.boostOptions.includes(draft.keyAbility) ? draft.keyAbility : bg.boostOptions[0];
    const free = ATTRS.map((a) => a.key).find((k) => k !== fixed && k === draft.keyAbility) ??
      ATTRS.map((a) => a.key).find((k) => k !== fixed) ??
      'con';
    setDraft((prev) => ({
      ...prev,
      backgroundName: bg.name,
      backgroundFixedBoost: fixed,
      backgroundFreeBoost: free,
      trainedSkills: Array.from(new Set([...prev.trainedSkills, bg.trainedSkill])),
    }));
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
      if(skill&&(!draft.trainedSkills.includes(skill)&&!selectedClass.autoSkills.includes(skill)&&selectedBackground.trainedSkill!==skill)||lore&&lore!==loreIdentity(selectedBackground.loreName))return 'Assurance requires an independently trained skill or background Lore.';
      if(draft.selectedFeats.some(f=>generalSkillFeatIdentity(f)===generalSkillFeatIdentity(name)))return 'Assurance already selected for '+(skill??lore)+'.';
    }
    if(canonicalFeatName(name)==='additional lore'){
      const lore=additionalLoreChoice(name);
      if(!lore)return 'Enter Additional Lore (specific field) using the custom feat field.';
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
  const toggleFeat = (featName: string) => {
    const issue = !draft.selectedFeats.includes(featName) && selectionIssue(featName);
    if (issue) { setFeatError(issue); return; }
    setFeatError(null);
    setDraft((prev) => {
      const exists = prev.selectedFeats.includes(featName);
      const nextFeats = exists
        ? prev.selectedFeats.filter((f) => f !== featName)
        : [...prev.selectedFeats, featName];
      const shouldEnableComp =
        !exists &&
        (featName.toLowerCase().includes('animal companion') ||
          featName.toLowerCase().includes('cavalier') ||
          featName.toLowerCase().includes('familiar'));
      return {
        ...prev,
        selectedFeats: nextFeats,
        attachCompanion: shouldEnableComp ? true : prev.attachCompanion,
        companionKind:
          shouldEnableComp && featName.toLowerCase().includes('familiar')
            ? 'familiar'
            : shouldEnableComp
            ? 'animal_companion'
            : prev.companionKind,
        companionMature: featName.toLowerCase().includes('mature') ? true : prev.companionMature,
        companionMount: featName.toLowerCase().includes('cavalier') ? true : prev.companionMount,
      };
    });
  };

  const handleAddCustomFeat = (picked?: string) => {
    const clean = (picked ?? customFeatInput).trim();
    if (!clean) return;
    const issue = selectionIssue(clean);
    if (issue) { setFeatError(issue); return; }
    setFeatError(null);
    setDraft((prev) => ({
      ...prev,
      selectedFeats: Array.from(new Set([...prev.selectedFeats, clean])),
    }));
    setCustomFeatInput('');
  };

  const faSlots = freeArchetype ? Math.floor(Math.min(20, Math.max(1, draft.level)) / 2) : 0;
  const faFeats = (draft.freeArchetypeFeats ?? []).slice(0, faSlots);
  const archetypeAudit = useMemo(() => auditDraftArchetypes(draft), [draft]);
  const handleAddFreeArchetypeFeat = (picked?: string) => {
    const clean = (picked ?? faInput).trim();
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
    setFaInput('');
    setShowFaBrowser(false);
  };

  const handleRemoveFreeArchetypeFeat = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      freeArchetypeFeats: (prev.freeArchetypeFeats ?? []).filter((_, i) => i !== idx),
    }));
  };

  const handleFinish = () => {
    if(draft.className==='Champion'&&(!selectedChampionDeity(draft.className,draft.subclassName,draft.championDeity)||!championDevotionSpell(draft,draft.level))){setFeatError('Choose a legal Champion deity, sanctification, skill and devotion spell.');setStep(2);return;}
    if(draft.className==='Champion'&&draft.selectedFeats.some(f=>/^deity['’]s domain$/i.test(f.trim()))&&!championDomainOptions(draft).some(o=>o.domain===draft.championDomain)){setFeatError("Choose a domain for Deity's Domain.");setStep(2);return;}
    // New clerics only: saved and imported characters never pass through here.
    if(draft.className==='Cleric'&&onCreateRestricted&&!restrictedPick&&restrictedSpellSelectionOptions(draft).length){setFeatError('Choose a deity and Divine Font. Every cleric needs one.');setStep(4);return;}
    if(!validTaggedConstructionChoices(draft.className,draft.level,draft.taggedClassChoices??[])){setFeatError('Complete the mandatory class choices.');setStep(2);return;}
    if(!validDirgeDraft(draft,livePreview.feats)){setFeatError('Choose all distinct eligible spells for your dirge. Harm is granted separately.');setStep(4);return;}
    if(draft.startingGearFunding==='personal-15-gp'&&draft.level===1){const issue=startingGearFundingIssue(livePreview);if(issue){setFeatError(issue);setStep(5);return;}}
    const identityIssue = validateBuilderIdentityAndBoosts(draft);
    if (identityIssue) { setFeatError(identityIssue.message); setStep(identityIssue.step); return; }
    const innovationIssue=innovationConstructionIssue(livePreview);
    if(innovationIssue){setFeatError(innovationIssue);setStep(5);return;}
    const versatile=resolveVersatileChoices(draft.heritageName,livePreview.feats,draft.versatileChoices);
    if(versatile.issues.length){setFeatError(versatile.issues.join(' '));setStep(3);return;}
    if(draft.className==='Commander'&&livePreview.feats.some(f=>f.publishedFeatSourceId===TACTICAL_EXPANSION)&&expandedCommanderTacticNames(livePreview).length!==2){setFeatError('Choose two distinct eligible tactics for Tactical Expansion.');setStep(3);return;}
    if(draft.className==='Barbarian'&&draft.selectedFeats.some(f=>canonicalFeatName(f)==='elemental evolution')&&!elementalEvolutionOptions(draft.subclassName).includes(draft.elementalEvolutionDamage??'')){setFeatError('Select the additional damage type for Elemental Evolution.');setStep(3);return;}
    const pirate=pirateTrainingGrant(livePreview);
    if(pirate&&!projectPirateTrainingChoice(livePreview,pirate.feat.extra)){setFeatError('Choose a Pirate Combat Training feat.');setStep(3);return;}
    if(!languagePlan.complete){setFeatError('Choose additional starting languages.');setStep(1);return;}
    if(!ancestrySkills.complete){setFeatError('Choose all distinct ancestry-granted skills.');setStep(3);return;}
    if(obsessionActive&&!livePreview.feats.some(f=>f.slot==='Gnome Obsession grant')){setFeatError('Choose a new Lore subcategory for Gnome Obsession.');setStep(3);return;}
    if(generalTrainingActive&&!livePreview.feats.some(f=>f.slot==='General Training grant')){setFeatError('Choose an eligible General Training bonus feat.');setStep(3);return;}
    if(activeAncestryMagic.some(n=>!livePreview.spellcasters.some(sc=>sc.name===n+' (Innate)'))){setFeatError('Choose an eligible ancestry feat cantrip.');setStep(3);return;}
    const skillIssue = validateBuilderSkillChoices(draft,lockedSkills,maxExtraTrainedSkills);
    if(skillIssue){setFeatError(skillIssue);setStep(3);return;}
    if(!resolveHeritageMagic(draft.ancestryName,draft.heritageName,draft.heritageMagic).complete){setFeatError('Choose an eligible heritage innate cantrip.');setStep(1);return;}
    const validBoosts=validAncestryBoosts(draft.ancestryFreeBoosts,draft.useAlternateAncestryBoosts?[]:selectedAncestry.fixedBoosts,requiredAncestryFree);
    if(validBoosts.length!==requiredAncestryFree||validBoosts.length!==draft.ancestryFreeBoosts.length){setFeatError('Choose distinct eligible ancestry boosts.');setStep(2);return;}
    if(ancestryAudit.unmatched.length){setFeatError('No eligible ancestry feat slot for: '+ancestryAudit.unmatched.join(', '));setStep(3);return;}
    if(draft.className==='Wizard'&&(!draft.wizardThesis||draft.wizardThesis==='Experimental Spellshaping'&&!wizardThesisFeatGrant('Wizard',draft.wizardThesis,draft.wizardExperimentalFeat))){setFeatError('Choose an arcane thesis and its required feat.');setStep(2);return;}
    if(draft.className==='Wizard'&&slotAudit.unmatched.length){setFeatError('No eligible wizard class feat slot for: '+slotAudit.unmatched.join(', '));setStep(3);return;}
    if(draftGateImpulses(draft).some(g=>!g.impulse)){setFeatError('Choose both impulses your kinetic gate gives you.');setStep(2);return;}
    if(draft.className==='Kineticist'){const open=openGateThresholds(livePreview);if(open.length){setFeatError("Choose your Gate's Threshold for level "+open.join(', ')+'.');setStep(2);return;}}
    if(draft.className==='Kineticist'&&slotAudit.unmatched.length){setFeatError('No kineticist feat slot, or no gate to the right element, for: '+slotAudit.unmatched.join(', '));setStep(3);return;}
    if(rangerFavoredTerrainGranted(draft)&&!validRangerTerrain(draft.rangerFavoredTerrain)){setFeatError('Choose a favored terrain.');setStep(4);return;}
    if(selectedRangerWardenSpells(draft).length!==rangerWardenChoiceCount(draft)){setFeatError('Choose one distinct initial warden spell for each Initiate Warden feat.');setStep(4);return;}
    if(selectedRangerAdvancedWardenSpells(draft).length!==rangerAdvancedWardenChoiceCount(draft)){setFeatError('Choose one distinct advanced warden spell for each Advanced Warden feat.');setStep(4);return;}
    if(generalAudit.unmatched.length){setFeatError('No eligible general feat slot for: '+generalAudit.unmatched.join(', '));setStep(3);return;}
    if(generalAudit.skillUnmatched.length){setFeatError('No eligible skill or general feat slot for: '+generalAudit.skillUnmatched.join(', '));setStep(3);return;}
    for (const name of draft.selectedFeats) {
      const hit = lookupCompendiumFeat(name);
      if (!hit) continue;
      const owned = new Set(builderCtx.owned);
      for (const entry of owned) {
        if (canonicalFeatName(entry) === canonicalFeatName(name)) owned.delete(entry);
      }
      const eligibility = checkFeatEligibility(hit, { ...builderCtx, owned });
      if (eligibility.status === 'blocked') {
        setFeatError(`${name}: ${eligibility.reasons.join('; ')}`);
        return;
      }
    }
    setFeatError(null);
    if(restrictedCreationPending)return;
    if(!skipSpriteArt&&!pcSpriteState.bakedUrl){setFeatError('Character sprite is still loading or unavailable. Choose another sprite or use the default token before creating.');return;}
    const creationDraft={...draft,pcSprite:skipSpriteArt?undefined:pcSpriteState.selection,portraitUrl:skipSpriteArt?undefined:pcSpriteState.bakedUrl};
    if(restrictedSelection){
      const pick=resolveRestrictedSpellSelection(draft,restrictedSelection);
      if(!pick||!onCreateRestricted){setFeatError((draft.className==='Wizard'?'Your arcane school choice':'Your deity and Divine Font choice')+' was cleared by a class, subclass or level change. Choose it again.');setStep(4);return;}
      const issue=onCreateRestricted(creationDraft,pick);
      if(issue)setFeatError(issue);
      return;
    }
    if(draft.reviewedGeneralChoices?.length){
      const built=buildReviewedPilotCharacter(creationDraft);
      if(!built.ok){setFeatError('Reviewed general feat acquisition failed: '+built.reason);return;}
      onCreate({...built.sheet,portraitUrl:creationDraft.portraitUrl,pcSprite:creationDraft.pcSprite},built.approvals);
      return;
    }
    const baseSheet=buildCharacterSheetFromDraft(creationDraft);
    onCreate(baseSheet);
  };

  return { pcSpriteState, skipSpriteArt, setSkipSpriteArt, onCreateRestricted, restrictedCreationPending, onCancel, freeArchetype, SPELL_PICK_ROWS, QUICK_GENERAL_FEATS, isArchetypeFeat, isDedicationFeat, FACTIONS, ATTRS, STEPS, step, setStep, draft, setDraft, restrictedSelection, setRestrictedSelection, faError, setFaError, showFeatBrowser, setShowFeatBrowser, showFaBrowser, setShowFaBrowser, spellBrowserRank, setSpellBrowserRank, selectedAncestry, selectedBackground, selectedClass, tradition, liveMods, livePreview, dedicationPreview, chosenDeity, deityBenefits, domainDeity, domainOptions, splinter, domainFeatPicks, builderCtx, bonusSkillFeatOptions, generalAudit, ancestryAudit, slotAudit, languagePlan, heritageMagic, heritageTradition, heritageCantrips, activeAncestryMagic, generalTrainingActive, obsessionActive, trainingOptions, requiredAncestryFree, order, exploration, druidCompanionKind, companionKind, secondCompanion, bloodline, ancestrySkills, maxExtraTrainedSkills, lockedSkills, patron, basicLesson, extraTrainedCount, maxSpellRank, handleClassChange, handleAncestryChange, handleBackgroundChange, toggleInList, toggleSkill, featError, selectionIssue, toggleFeat, handleAddCustomFeat, faSlots, faFeats, archetypeAudit, handleAddFreeArchetypeFeat, handleRemoveFreeArchetypeFeat, handleFinish };
}

export type CharacterBuilderViewContext = ReturnType<typeof useCharacterBuilderController>;
import { CharacterBuilderIdentityStep } from './CharacterBuilderIdentityStep';
import { CharacterBuilderClassStep } from './CharacterBuilderClassStep';
import { CharacterBuilderSkillsStep } from './CharacterBuilderSkillsStep';
import { CharacterBuilderGearStep } from './CharacterBuilderGearStep';
import { CharacterBuilderReviewStep } from './CharacterBuilderReviewStep';
import { CharacterBuilderPreview } from './CharacterBuilderPreview';
import { useBuilderPcSprite } from './PcSpriteStudioPicker';

export const CharacterBuilder: React.FC<CharacterBuilderProps> = (props) => {
  const context = useCharacterBuilderController(props);
  const { restrictedCreationPending, onCancel, STEPS, step, setStep, featError, handleFinish } = context;
  return (
    <section className="rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/40 p-4 md:p-5 space-y-4">
      <CharacterBuilderClassDefaults context={context}/>
      {/* Stepper Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {STEPS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setStep(s.id)}
            className={`px-3 py-2 min-h-[40px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              step === s.id
                ? 'bg-[#D4A24C] text-[#11141B]'
                : 'bg-[#11141B] text-[#B4BAC6] hover:text-[#F3F4F6] border border-white/10'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
      <SupportLegend/>

      {/* Main Responsive Split: Step Form (8 cols) + Live Stat Preview (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-4">
          <CharacterBuilderIdentityStep context={context}/>

          <CharacterBuilderClassStep context={context}/>

          <CharacterBuilderSkillsStep context={context}/>

          <CharacterBuilderGearStep context={context}/>

          <CharacterBuilderReviewStep context={context}/>

          {/* Step Navigation Footer */}
          {step!==3&&featError&&<p role="alert" className="text-xs text-[#E26A66]">{featError}</p>}
          <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1) as BuilderStep)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-md bg-white/5 hover:bg-white/10 disabled:opacity-35 text-xs font-medium text-[#F3F4F6]"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back</span>
            </button>

            {step < 5 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(5, s + 1) as BuilderStep)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-sm font-semibold"
              >
                <span>Next Step</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                disabled={restrictedCreationPending}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-md bg-[#62C38E] hover:bg-[#74D49F] text-[#11141B] text-sm font-semibold"
              >
                <UserCheck className="w-4 h-4" />
                <span>Create Agent &amp; Add to Lodge</span>
              </button>
            )}
          </div>
        </div>

          <CharacterBuilderPreview context={context}/>
      </div>
    </section>
  );
};
