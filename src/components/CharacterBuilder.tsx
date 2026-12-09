import { createClassDefaultDraft } from '../lib/classDefaultCharacters';
import {allowedExemplars,draconicResistanceOptions,resolveVersatileChoices,VERSATILE_ATTACKS,ELF_ATAVISM_OPTIONS} from '../lib/versatileHeritageChoices';
import {witchPatron,witchBasicLesson,WITCH_BASIC_LESSONS,WITCH_ARMAMENTS,type WitchArmament} from '../lib/rules/integration/witchPatrons';
import {recommendedWitchBook} from '../lib/pf2eBuilderData';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Sparkles,
  UserCheck,
  Wand2,
  X,
} from 'lucide-react';
import {
  AttributeKey,
  CharacterSheet,
  CompanionKind,
  PfsFaction,
  SkillKey,
} from '../types/pf2e';
import { PSYCHIC_SUBCONSCIOUS, psychicSubconscious, psychicMind, type PsychicSubconscious } from '../data/characterBuilder/classes';
import { cantripExpansionBonus } from '../lib/spellcasting';
import { WIZARD_THESES, EXPERIMENTAL_SPELLSHAPE_FEATS, wizardThesisFeatGrant } from '../lib/rules/spellcasting/wizardTheses';
import type {WizardThesis} from '../types/pf2e';
import { WIZARD_INITIAL_CANTRIPS, recommendedWizardBook, wizardInitialRankedBudget } from '../lib/rules/spellcasting/wizardSpellbook';
import { bardMuseSpell, bardRepertoireChoices, bardRankChoiceLimit } from '../lib/rules/spellcasting/bardAcquisition';
import { ALL_SKILLS, formatMod } from '../lib/pf2eRules';
import { FIGHTER_WEAPON_GROUPS, isFighterWeaponGroup, getClassWeaponRank } from '../lib/pf2eClassProgression';
import {
  ARMOR_CATALOG,
  BUILDER_ANCESTRIES,
  BUILDER_BACKGROUNDS,
  BUILDER_CLASSES,
  CharacterBuilderDraft,
  SHIELD_CATALOG,
  SPELL_POOL_BY_TRADITION,
  WEAPON_CATALOG,
  buildCharacterSheetFromDraft,
  computeDraftAttributes,
  createRecommendedDraft,
  resolveClassTradition,
  builderLockedSkills, builderFreeSkillBudget, rogueKeyAbilities, rogueSkillRanksThrough, ROGUE_MASTERMIND_SKILLS,
  INITIAL_WARDEN_SPELLS,
  rangerWardenChoiceCount,
  selectedRangerWardenSpells,
  rangerAnimalCompanionGranted,
  rangerFavoredTerrainGranted,
  auditDraftArchetypes,
} from '../lib/pf2eBuilderData';
import {RANGER_FAVORED_TERRAINS,validRangerTerrain} from '../lib/rules/integration/rangerTerrain';
import { ANIMAL_COMPANION_PRESETS, EIDOLON_PRESETS } from '../lib/pf2eCompanions';
import { sorcererBloodline, sorcererFreeChoices, sorcererGiftChoiceLimit } from '../lib/rules/spellcasting/sorcererAcquisition';
import { ORACLE_MYSTERIES, oracleFreeChoiceLimit, oracleGrantedSpells, oracleMysteryName, oracleRepertoireChoices } from '../lib/oracleClass';
import { alchemistResearchField, commonFormulas, defaultFormulaBook, formulaBookBudget, formulaFamily } from '../lib/alchemistClass';
import type { DedicationResult } from '../lib/archetypeDedications';
import { DedicationChoicesPanel } from './DedicationChoicesPanel';
import { elementalEvolutionOptions } from '../lib/playerRules';
import { CompendiumFeat, listCompendiumFeats, lookupCompendiumFeat, normalizeRulesName } from '../lib/pf2eRulesCompendium';
import { canonicalFeatName, checkFeatEligibility, contextFromCharacter, featKind } from '../lib/rulesFilter';
import { auditClassFeatSlots, druidOrder, druidExploration, DRUID_ORDERS } from '../lib/classFeatSlots';
import { ancestryTrainingPlan, resolveAncestrySkillChoices, hasNativeAncestryFeat, ancestryMagicFeats, ancestryFeatCantripOptions, generalTrainingOptions } from '../lib/ancestryFeatEffects';
import { fixedHeritageSkills, fixedHeritageFeats, replaceableHeritageSkills, heritageMagicSpec, heritageCantripOptions, resolveHeritageMagic } from '../lib/ancestryHeritageRules';
import { auditAncestryFeatSlots, validAncestryBoosts, ancestryLanguagePlan } from '../lib/ancestryFeatSlots';
import { auditGeneralFeatSlots, generalSkillFeatIdentity, REVIEWED_GENERAL_FEATS } from '../lib/generalFeatSlots';
import {assuranceSkill} from '../lib/rules/exploration/medicineFeats';
import {additionalLoreChoice,skillTrainingChoice,loreAssuranceChoice,loreIdentity} from '../lib/rules/exploration/skillTrainingFeats';
import { FeatBrowser, SpellBrowser } from './RulesBrowser';

const SPELL_PICK_ROWS = [
  { rank: 0, field: 'selectedCantrips', pool: 'cantrips', max: 5 },
  { rank: 1, field: 'selectedRank1Spells', pool: 'rank1', max: 4 },
  { rank: 2, field: 'selectedRank2Spells', pool: 'rank2', max: 3 },
  { rank: 3, field: 'selectedRank3Spells', pool: 'rank3', max: 3 },
  { rank: 4, field: 'selectedRank4Spells', pool: null, max: 3 },
  { rank: 5, field: 'selectedRank5Spells', pool: null, max: 3 },
] as const;

const QUICK_GENERAL_FEATS = ['Battle Medicine', 'Toughness', 'Fleet', 'Cat Fall', 'Intimidating Glare', 'Beastmaster Dedication'];

const isArchetypeFeat = (f: CompendiumFeat) => f.t.includes('archetype');
const isDedicationFeat = (f: CompendiumFeat) => f.t.includes('archetype') && /dedication$/i.test(f.n);

import {buildReviewedPilotCharacter} from '../lib/rules/integration/reviewedPilotCharacter';
import type {ReviewedFeatAcquisition} from '../lib/rules/integration/persistedFeatSources';
import {RestrictedSpellSelectionPanel} from './RestrictedSpellSelectionPanel';
import {clericDomainOptions,hasNativeDomainInitiate,clericDeityBenefits} from '../lib/rules/integration/clericDomains';
import {restrictedSpellSelectionScope,resolveRestrictedSpellSelection,type RestrictedSpellSelectionToken} from '../lib/rules/integration/restrictedSpellSelection';
import type {RestrictedSpellSelection} from '../lib/rules/integration/reviewedRestrictedSpellAcquisition';

interface CharacterBuilderProps {
  startingLevel?: number;
  onCreate: (char: CharacterSheet, approvals?:readonly ReviewedFeatAcquisition[]) => void;
  onCreateRestricted?: (draft:CharacterBuilderDraft,pick:RestrictedSpellSelection)=>string|undefined;
  restrictedCreationPending?:boolean;
  onCancel: () => void;
  /** Campaign uses the Free Archetype variant rule. */
  freeArchetype?: boolean;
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
  const [draft, setDraft] = useState<CharacterBuilderDraft>(() => createRecommendedDraft('Fighter', startingLevel));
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
    () => resolveClassTradition(selectedClass, draft.subclassName),
    [selectedClass, draft.subclassName]
  );
  const liveMods = useMemo(() => computeDraftAttributes(draft), [draft]);
  const [livePreview, dedicationPreview] = useMemo(() => {
    let dedications: DedicationResult | undefined;
    const sheet = buildCharacterSheetFromDraft(draft, undefined, (r) => { dedications = r; });
    return [sheet, dedications] as const;
  }, [draft]);
  const restrictedPick=resolveRestrictedSpellSelection(draft,restrictedSelection);
  const chosenDeity=restrictedPick?.kind==='font'?restrictedPick.deityId:undefined;
  const deityBenefits=chosenDeity?clericDeityBenefits(chosenDeity):undefined;
  const domainDeity=chosenDeity&&hasNativeDomainInitiate(livePreview)?chosenDeity:undefined;
  const domainOptions=domainDeity?clericDomainOptions(domainDeity):[];
  const builderCtx = useMemo(() => contextFromCharacter(livePreview), [livePreview]);
  // Rogue Dedication's bonus skill feat: common, remastered skill feats you qualify for.
  const bonusSkillFeatOptions = useMemo(() => {
    if (!dedicationPreview?.applied.some((a) => a.def.bonusSkillFeat)) return [];
    return listCompendiumFeats()
      .filter((f) => featKind(f) === 'skill' && !f.ra && f.rm === 1 && f.l <= draft.level && checkFeatEligibility(f, builderCtx).status !== 'blocked')
      .map((f) => f.n)
      .sort();
  }, [dedicationPreview, builderCtx, draft.level]);
  const generalAudit = useMemo(() => auditGeneralFeatSlots({...draft,trainedSkills:Array.from(new Set([...builderLockedSkills(draft),...draft.trainedSkills])),trainedLores:[selectedBackground.loreName],intelligence:liveMods.int},livePreview.feats.filter(f=>f.category==='Feature'||f.category==='Skill'&&!f.slot).map(f=>f.name)),[draft,livePreview,selectedBackground,liveMods]);
  const ancestryAudit = useMemo(() => auditAncestryFeatSlots(draft,[...generalAudit.assigned.keys()].some(i=>canonicalFeatName(draft.selectedFeats[i])==='ancestral paragon')),[draft,generalAudit]);
  const slotAudit = useMemo(() => auditClassFeatSlots({...draft,selectedFeats:draft.selectedFeats.map((name,i)=>lookupCompendiumFeat(name)?.c==='ancestry'&&!ancestryAudit.assigned.has(i)?'':name)}), [draft,ancestryAudit]);
  const languagePlan=ancestryLanguagePlan(draft.ancestryName,draft.heritageName,liveMods.int,draft.additionalLanguages);
  const heritageMagic=heritageMagicSpec(draft.ancestryName,draft.heritageName);
  const heritageTradition=heritageMagic?.traditions.length===1?heritageMagic.traditions[0]:draft.heritageMagic?.tradition;
  const heritageCantrips=useMemo(()=>heritageTradition?heritageCantripOptions(heritageTradition):[],[heritageTradition]);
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
      ancestryMagicChoices: prev.ancestryMagicChoices,
      generalTrainingChoice: prev.generalTrainingChoice,
      gnomeObsessionLore: prev.gnomeObsessionLore,
      heritageSkillChoice: prev.heritageSkillChoice,
      naturalSkillChoices: prev.naturalSkillChoices,
      additionalLanguages: prev.additionalLanguages,
      useAlternateAncestryBoosts: prev.useAlternateAncestryBoosts,
      ancestryFreeBoosts: prev.ancestryFreeBoosts,
      physicalDescription: prev.physicalDescription,
      backgroundSummary: prev.backgroundSummary,
      personalHooks: prev.personalHooks,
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
      ancestryMagicChoices: undefined,
      generalTrainingChoice: undefined,
      gnomeObsessionLore: undefined,
      heritageSkillChoice: undefined,
      naturalSkillChoices: undefined,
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
    const versatile=resolveVersatileChoices(draft.heritageName,livePreview.feats,draft.versatileChoices);
    if(versatile.issues.length){setFeatError(versatile.issues.join(' '));setStep(3);return;}
    if(draft.className==='Barbarian'&&draft.selectedFeats.some(f=>canonicalFeatName(f)==='elemental evolution')&&!elementalEvolutionOptions(draft.subclassName).includes(draft.elementalEvolutionDamage??'')){setFeatError('Select the additional damage type for Elemental Evolution.');setStep(3);return;}
    if(!languagePlan.complete){setFeatError('Choose additional starting languages.');setStep(1);return;}
    if(!ancestrySkills.complete){setFeatError('Choose all distinct ancestry-granted skills.');setStep(3);return;}
    if(obsessionActive&&!livePreview.feats.some(f=>f.slot==='Gnome Obsession grant')){setFeatError('Choose a new Lore subcategory for Gnome Obsession.');setStep(3);return;}
    if(generalTrainingActive&&!livePreview.feats.some(f=>f.slot==='General Training grant')){setFeatError('Choose an eligible General Training bonus feat.');setStep(3);return;}
    if(activeAncestryMagic.some(n=>!livePreview.spellcasters.some(sc=>sc.name===n+' (Innate)'))){setFeatError('Choose an eligible ancestry feat cantrip.');setStep(3);return;}
    if(extraTrainedCount>maxExtraTrainedSkills){setFeatError('Remove excess free skill training choices.');setStep(3);return;}
    if(!resolveHeritageMagic(draft.ancestryName,draft.heritageName,draft.heritageMagic).complete){setFeatError('Choose an eligible heritage innate cantrip.');setStep(1);return;}
    const validBoosts=validAncestryBoosts(draft.ancestryFreeBoosts,draft.useAlternateAncestryBoosts?[]:selectedAncestry.fixedBoosts,requiredAncestryFree);
    if(validBoosts.length!==requiredAncestryFree||validBoosts.length!==draft.ancestryFreeBoosts.length){setFeatError('Choose distinct eligible ancestry boosts.');setStep(2);return;}
    if(ancestryAudit.unmatched.length){setFeatError('No eligible ancestry feat slot for: '+ancestryAudit.unmatched.join(', '));setStep(3);return;}
    if(draft.className==='Wizard'&&(!draft.wizardThesis||draft.wizardThesis==='Experimental Spellshaping'&&!wizardThesisFeatGrant('Wizard',draft.wizardThesis,draft.wizardExperimentalFeat))){setFeatError('Choose an arcane thesis and its required feat.');setStep(2);return;}
    if(draft.className==='Wizard'&&slotAudit.unmatched.length){setFeatError('No eligible wizard class feat slot for: '+slotAudit.unmatched.join(', '));setStep(3);return;}
    if(rangerFavoredTerrainGranted(draft)&&!validRangerTerrain(draft.rangerFavoredTerrain)){setFeatError('Choose a favored terrain.');setStep(4);return;}
    if(selectedRangerWardenSpells(draft).length!==rangerWardenChoiceCount(draft)){setFeatError('Choose one distinct initial warden spell for each Initiate Warden feat.');setStep(4);return;}
    if(generalAudit.unmatched.length){setFeatError('No eligible general feat slot for: '+generalAudit.unmatched.join(', '));setStep(3);return;}
    if(generalAudit.skillUnmatched.length){setFeatError('No eligible skill or general feat slot for: '+generalAudit.skillUnmatched.join(', '));setStep(3);return;}
    // Recheck selections after level, skill, ancestry or prerequisite changes.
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
    if(restrictedSelection){
      const pick=resolveRestrictedSpellSelection(draft,restrictedSelection);
      if(!pick||!onCreateRestricted){setFeatError('Restricted selection is stale or unavailable. Confirm it again.');setStep(4);return;}
      const issue=onCreateRestricted(draft,pick);
      if(issue)setFeatError(issue);
      return;
    }
    if(draft.reviewedGeneralChoices?.length){
      const built=buildReviewedPilotCharacter(draft);
      if(!built.ok){setFeatError('Reviewed general feat acquisition failed: '+built.reason);return;}
      onCreate(built.sheet,built.approvals);
      return;
    }
    onCreate(buildCharacterSheetFromDraft(draft));
  };

  return { onCreateRestricted, restrictedCreationPending, onCancel, freeArchetype, SPELL_PICK_ROWS, QUICK_GENERAL_FEATS, isArchetypeFeat, isDedicationFeat, FACTIONS, ATTRS, STEPS, step, setStep, draft, setDraft, restrictedSelection, setRestrictedSelection, faError, setFaError, showFeatBrowser, setShowFeatBrowser, showFaBrowser, setShowFaBrowser, spellBrowserRank, setSpellBrowserRank, selectedAncestry, selectedBackground, selectedClass, tradition, liveMods, livePreview, dedicationPreview, chosenDeity, deityBenefits, domainDeity, domainOptions, builderCtx, bonusSkillFeatOptions, generalAudit, ancestryAudit, slotAudit, languagePlan, heritageMagic, heritageTradition, heritageCantrips, activeAncestryMagic, generalTrainingActive, obsessionActive, trainingOptions, requiredAncestryFree, order, exploration, druidCompanionKind, companionKind, secondCompanion, bloodline, ancestrySkills, maxExtraTrainedSkills, lockedSkills, patron, basicLesson, extraTrainedCount, maxSpellRank, handleClassChange, handleAncestryChange, handleBackgroundChange, toggleInList, toggleSkill, featError, selectionIssue, toggleFeat, handleAddCustomFeat, faSlots, faFeats, archetypeAudit, handleAddFreeArchetypeFeat, handleRemoveFreeArchetypeFeat, handleFinish };
}

export type CharacterBuilderViewContext = ReturnType<typeof useCharacterBuilderController>;
import { CharacterBuilderIdentityStep } from './CharacterBuilderIdentityStep';
import { CharacterBuilderClassStep } from './CharacterBuilderClassStep';
import { CharacterBuilderSkillsStep } from './CharacterBuilderSkillsStep';
import { CharacterBuilderGearStep } from './CharacterBuilderGearStep';
import { CharacterBuilderReviewStep } from './CharacterBuilderReviewStep';
import { CharacterBuilderPreview } from './CharacterBuilderPreview';

export const CharacterBuilder: React.FC<CharacterBuilderProps> = (props) => {
  const context = useCharacterBuilderController(props);
  const { restrictedCreationPending, onCancel, STEPS, step, setStep, featError, handleFinish } = context;
  return (
    <section className="rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/40 p-4 md:p-5 space-y-4">
      {/* Builder Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <h2 className="font-display text-lg md:text-xl font-bold text-[#F3F4F6]">
            PF2e Remastered Character Builder
          </h2>
          <p className="text-xs text-[#9CA3AF] mt-0.5">
            Build a rules-legal Pathfinder Society agent directly in the Lodge—no Pathbuilder export required.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-md bg-white/5 hover:bg-white/10 text-xs text-[#B4BAC6] whitespace-nowrap shrink-0"
        >
          <X className="w-3.5 h-3.5" />
          <span>Close Builder</span>
        </button>
      </div>

      <div className="rounded-lg border border-white/10 p-3 space-y-2">
        <label className="block text-xs font-semibold text-[#F3F4F6]">Use class defaults</label>
        <div className="flex flex-wrap gap-2">
          <select aria-label="Default character class" value={context.draft.className}
            onChange={e=>context.handleClassChange(e.target.value)}
            className="rounded-md bg-[#11141B] px-3 py-2 text-sm">
            {BUILDER_CLASSES.map(c=><option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
          <button type="button" onClick={()=>{
            const defaults=createClassDefaultDraft(context.draft.className, context.draft.level);
            context.setDraft({...defaults,name:context.draft.name,faction:context.draft.faction});
            context.setStep(5);
          }} className="rounded-md bg-[#D4A24C] text-[#11141B] px-3 py-2 text-xs font-semibold">Use class defaults</button>
        </div>
        <p className="text-xs text-[#9CA3AF]">Fill recommended choices, then review and confirm. You can edit any selection before creating the character.</p>
      </div>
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
