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

type BuilderStep = 1 | 2 | 3 | 4 | 5;

const STEPS: Array<{ id: BuilderStep; label: string }> = [
  { id: 1, label: '1. Identity' },
  { id: 2, label: '2. Class & Stats' },
  { id: 3, label: '3. Skills & Feats' },
  { id: 4, label: '4. Gear & Spells' },
  { id: 5, label: '5. Review' },
];

export const CharacterBuilder: React.FC<CharacterBuilderProps> = ({ onCreate, onCreateRestricted, restrictedCreationPending=false, onCancel, freeArchetype = false }) => {
  const [step, setStep] = useState<BuilderStep>(1);
  const [draft, setDraft] = useState<CharacterBuilderDraft>(() => createRecommendedDraft('Fighter', 2));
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
          {/* STEP 1: Identity, Ancestry, Background & Story */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Character Name</label>
                  <input
                    type="text"
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    placeholder={`e.g. Kaelen of Absalom (${draft.ancestryName} ${draft.className})`}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#D4A24C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Starting Level (1–20)</label>
                  <select
                    value={draft.level}
                    onChange={(e) => setDraft({ ...draft, level: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6] tabular-nums"
                  >
                    {Array.from({ length: 20 }, (_, i) => i + 1).map((lvl) => (
                      <option key={lvl} value={lvl}>
                        Level {lvl}{lvl <= 4 ? ' (Session 1 Legal)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Ancestry</label>
                  <select
                    value={draft.ancestryName}
                    onChange={(e) => handleAncestryChange(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    {BUILDER_ANCESTRIES.map((a) => (
                      <option key={a.name} value={a.name}>
                        {a.name} ({a.hp} HP · {a.speedFt} ft{a.rarity&&a.rarity!=='common'?` · ${a.rarity}`:''})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Heritage</label>
                  <select
                    value={draft.heritageName}
                    onChange={(e) => setDraft({ ...draft, heritageName: e.target.value, heritageMagic: undefined, versatileChoices:undefined, heritageSkillChoice: undefined })}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    {selectedAncestry.heritages.map((h) => (
                      <option key={h.name} value={h.name}>
                        {h.name}{h.manualReview?' · Review rules':''}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-[#9CA3AF] mt-1">
                    {selectedAncestry.heritages.find((h) => h.name === draft.heritageName)?.note}
                  </p>
                  {!!selectedAncestry.manualReview?.length&&<p className="text-xs text-[#E5B85C] mt-2">Ancestry features require mechanical review: {selectedAncestry.manualReview.join('; ')}. Some may already be partially automated.</p>}
                  {selectedAncestry.rarity&&selectedAncestry.rarity!=='common'&&<p className="text-xs text-[#E5B85C]">Confirm access with your GM.</p>}
                  {heritageMagic&&!heritageMagic.fixed&&<div className="space-y-2 mt-2">
                    {heritageMagic.traditions.length>1&&<label className="block text-xs text-[#B4BAC6]">Innate tradition
                      <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.heritageMagic?.tradition??''} onChange={e=>{
                        const chosen=heritageMagic.traditions.find(t=>t===e.target.value);
                        setDraft(prev=>({...prev,heritageMagic:{tradition:chosen}}));
                      }}><option value="">Choose tradition</option>{heritageMagic.traditions.map(t=><option key={t} value={t}>{t}</option>)}</select>
                    </label>}
                    <label className="block text-xs text-[#B4BAC6]">Innate cantrip
                      <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" disabled={!heritageTradition} value={draft.heritageMagic?.cantrip??''} onChange={e=>setDraft(prev=>({...prev,heritageMagic:{tradition:heritageTradition,cantrip:e.target.value}}))}>
                        <option value="">Choose cantrip</option>{heritageCantrips.map(s=><option key={s.n} value={s.n}>{s.n}</option>)}
                      </select>
                    </label>
                  </div>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Pathfinder Faction</label>
                  <select
                    value={draft.faction}
                    onChange={(e) => setDraft({ ...draft, faction: e.target.value as PfsFaction })}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    {FACTIONS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Background</label>
                <select
                  value={draft.backgroundName}
                  onChange={(e) => handleBackgroundChange(e.target.value)}
                  className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                >
                  {BUILDER_BACKGROUNDS.map((b) => (
                    <option key={b.name} value={b.name}>
                      {b.name} — {b.trainedSkill.toUpperCase()} &amp; {b.bonusFeat}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#9CA3AF] mt-1">
                  {selectedBackground.summary} Grants Trained in {selectedBackground.trainedSkill}, {selectedBackground.loreName}, and {selectedBackground.bonusFeat}.
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#E5B85C]">Languages — {languagePlan.selected.length}/{Math.min(languagePlan.maximum,languagePlan.options.length)} extra choices</p>
                <p className="text-[11px] text-[#9CA3AF]">Starting: {languagePlan.base.join(', ')}. Choices follow the current Intelligence modifier and available ancestry language list.</p>
                <div className="flex flex-wrap gap-1">{languagePlan.options.map(n=>{
                  const active=languagePlan.selected.includes(n);
                  return <button type="button" key={n} disabled={!active&&languagePlan.selected.length>=languagePlan.maximum}
                    onClick={()=>setDraft(prev=>({...prev,additionalLanguages:active?languagePlan.selected.filter(l=>l!==n):[...languagePlan.selected,n]}))}
                    className={`px-2 py-2 border rounded text-xs ${active?'bg-[#62C38E]/15 border-[#62C38E]/40':'bg-[#11141B] border-white/10'}`}>{n}</button>;
                })}</div>
              </div>

              {/* Story Identity Fields (woven into campaign dialogues & recaps) */}
              {draft.className==='Ranger' && draft.level>=3 && <label className="block text-xs text-[#B4BAC6]">Level 3 skill increase
                <select value={draft.rangerLevelThreeSkill??'survival'} onChange={e=>setDraft(prev=>({...prev,rangerLevelThreeSkill:e.target.value as SkillKey}))} className="block w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15 text-[#F3F4F6]">
                  {ALL_SKILLS.map(sk=><option key={sk.key} value={sk.key}>{sk.label} — {lockedSkills.has(sk.key)||draft.trainedSkills.includes(sk.key)?'Expert':'Trained'}</option>)}
                </select>
              </label>}
              <div className="pt-2 border-t border-white/10 space-y-2.5">
                <div className="text-xs font-semibold text-[#E5B85C]">
                  Appearance &amp; Story Identity (Woven into Chronicle Scenes)
                </div>
                <input
                  type="text"
                  value={draft.physicalDescription}
                  onChange={(e) => setDraft({ ...draft, physicalDescription: e.target.value })}
                  placeholder="Physical description: armor, cloak, scars, Wayfinder, demeanor..."
                  className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#D4A24C]"
                />
                <textarea
                  rows={2}
                  value={draft.backgroundSummary}
                  onChange={(e) => setDraft({ ...draft, backgroundSummary: e.target.value })}
                  placeholder="Short background: where on Golarion they hail from and why they joined the Society..."
                  className="w-full px-3 py-2 rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#D4A24C]"
                />
                <input
                  type="text"
                  value={draft.personalHooks}
                  onChange={(e) => setDraft({ ...draft, personalHooks: e.target.value })}
                  placeholder="Optional personal hooks: rivals, missing mentors, faction secrets..."
                  className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#D4A24C]"
                />
              </div>
            </div>
          )}

          {/* STEP 2: Class, Subclass & PF2e Remastered Attribute Boosts */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Class</label>
                  <select
                    value={draft.className}
                    onChange={(e) => handleClassChange(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    {BUILDER_CLASSES.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name} ({c.hpPerLevel} HP/lvl)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">
                    {selectedClass.subclassLabel ?? 'Subclass / Order / Racket / Eidolon'}
                  </label>
                  <select
                    value={draft.subclassName}
                    onChange={(e) => {
                      const sub = e.target.value;
                      const nextTrad = resolveClassTradition(selectedClass, sub);
                      const pool = nextTrad ? SPELL_POOL_BY_TRADITION[nextTrad] : null;
                      const nextBloodline = sorcererBloodline(selectedClass.name, sub);
                      const witchBook=selectedClass.name==='Witch'?recommendedWitchBook(sub,draft.level):undefined;
                      setDraft((prev) => ({
                        ...prev,
                        subclassName: sub,
                        druidExploredOrder: sub===prev.druidExploredOrder?undefined:prev.druidExploredOrder,
                        keyAbility:selectedClass.name==='Rogue'&&!rogueKeyAbilities(sub).includes(prev.keyAbility)?'dex':prev.keyAbility,
                        companionSubtype: selectedClass.name === 'Summoner' ? sub : prev.companionSubtype,
                        attachCompanion: selectedClass.name==='Druid' ? Boolean(druidOrder(selectedClass.name,sub)?.companion) : prev.attachCompanion,
                        companionKind: druidOrder(selectedClass.name,sub)?.companion ?? prev.companionKind,
                        selectedCantrips: pool ? nextBloodline ? sorcererFreeChoices(nextBloodline, 0, prev.level, pool.cantrips) : pool.cantrips.filter(n=>selectedClass.name!=='Psychic'||!psychicMind(sub)?.psi.some(p=>p===n)).slice(0, selectedClass.name==='Psychic'?3:5) : prev.selectedCantrips,
                        psychicSignatures:undefined,
                        selectedRank1Spells: pool ? nextBloodline ? sorcererFreeChoices(nextBloodline, 1, prev.level, pool.rank1) : selectedClass.name==='Bard'?bardRepertoireChoices(pool.rank1,prev.level,1,bardMuseSpell(sub)):pool.rank1.filter(n=>selectedClass.name!=='Psychic'||psychicMind(sub)?.ranked[0]!==n).slice(0, selectedClass.name==='Psychic'?Math.min(prev.level,2):selectedClass.isBoundedCaster ? 2 : 3) : prev.selectedRank1Spells,
                        ...(pool && nextBloodline ? { selectedRank2Spells: sorcererFreeChoices(nextBloodline, 2, prev.level, pool.rank2), sorcererSignatureChoices: {} } : {}),
                        ...(selectedClass.name==='Wizard'&&prev.level<=3?recommendedWizardBook(prev.level,sub):{}),
                        bardSignatureChoices: selectedClass.name==='Bard'?{}:prev.bardSignatureChoices,
                        bardAdditionalMuse:undefined,
                        ...(witchBook??{}),
                        // Oracle: fill the repertoire around the new mystery's granted spells.
                        ...(pool&&oracleMysteryName(sub)?(()=>{const m=oracleMysteryName(sub)!;const free=(rank:number,list:string[])=>oracleRepertoireChoices(m,rank,prev.level,list.filter(n=>oracleGrantedSpells(m,20).every(g=>normalizeRulesName(g.name)!==normalizeRulesName(n))));
                          return {selectedCantrips:free(0,pool.cantrips),selectedRank1Spells:free(1,pool.rank1),selectedRank2Spells:free(2,pool.rank2),oracleSignatureChoices:{}};})():{}),
                      }));
                    }}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    {selectedClass.subclasses.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                {draft.className==='Investigator'&&draft.subclassName==='Empiricism'&&<div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Empiricism trained skill</label>
                  <select value={draft.investigatorMethodologySkill??'arcana'} onChange={e=>setDraft(prev=>({...prev,investigatorMethodologySkill:e.target.value as CharacterBuilderDraft['investigatorMethodologySkill']}))} className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm">
                    {(['arcana','crafting','occultism','society'] as const).map(skill=><option key={skill} value={skill}>{skill}</option>)}
                  </select>
                </div>}
                {selectedClass.name==='Bard'&&draft.level>=2&&draft.selectedFeats.some(n=>canonicalFeatName(n)==='multifarious muse')&&<div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Multifarious Muse</label>
                  <select value={draft.bardAdditionalMuse??''} onChange={e=>setDraft(prev=>({...prev,bardAdditionalMuse:e.target.value||undefined}))} className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]">
                    <option value="">Choose a different muse</option>{selectedClass.subclasses.filter(s=>s!==draft.subclassName).map(s=><option key={s} value={s}>{s}</option>)}
                  </select><p className="text-xs text-[#9CA3AF]">Grants its 1st-level muse feat and prerequisites, not its bonus repertoire spell.</p>
                </div>}
                {selectedClass.name==='Oracle'&&(()=>{const m=oracleMysteryName(draft.subclassName);const info=m?ORACLE_MYSTERIES[m]:undefined;return info&&<div className="space-y-1 text-xs text-[#9CA3AF]" data-testid="oracle-mystery">
                  <p>Trained in {info.skill}{m==='Lore'?' and a Lore of your choice':''}. Revelation spell: {info.revelation}. Mystery feat: {info.feat}. Curse: {info.curse.name}.</p>
                  {m==='Lore'&&<label className="block">Mystery Lore
                    <input value={draft.oracleLore??''} placeholder="Academia Lore" onChange={e=>setDraft(prev=>({...prev,oracleLore:e.target.value}))} className="w-full mt-1 px-3 py-2 rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"/>
                  </label>}
                </div>;})()}
                {selectedClass.name==='Alchemist'&&(()=>{const field=alchemistResearchField(draft.subclassName);if(!field)return null;
                  const defaults=defaultFormulaBook(field,draft.level);const budget=formulaBookBudget(draft.level).chosen;
                  const chosen=[...new Set((draft.alchemistFormulas??defaults.chosen).map(formulaFamily).filter(f=>!defaults.field.includes(f)))].slice(0,budget);
                  const options=[...new Set(commonFormulas('any',draft.level).map(r=>formulaFamily(r.n)))].filter(f=>!defaults.field.includes(f)&&!chosen.includes(f));
                  const set=(list:string[])=>setDraft(prev=>({...prev,alchemistFormulas:list}));
                  return <div className="space-y-1.5 text-xs" data-testid="alchemist-formulas">
                    <div className="text-[#B4BAC6] font-medium">Formula book ({chosen.length}/{budget} chosen)</div>
                    <p className="text-[#9CA3AF]">Research field formulas: {defaults.field.join(', ')}. One formula covers every type of that item.</p>
                    <div className="flex flex-wrap gap-1">{chosen.map(f=><button key={f} type="button" onClick={()=>set(chosen.filter(x=>x!==f))} className="px-2 py-1 rounded bg-[#62C38E]/20 text-[#62C38E]">{f} ×</button>)}</div>
                    {chosen.length<budget&&<select aria-label="Add formula" value="" onChange={e=>e.target.value&&set([...chosen,e.target.value])} className="w-full px-2 py-2 rounded-md bg-[#11141B] border border-white/15 text-[#F3F4F6]">
                      <option value="">Add a common formula…</option>{options.map(f=><option key={f} value={f}>{f}</option>)}
                    </select>}
                  </div>;})()}
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">{selectedClass.name==='Psychic'?'Subconscious Mind (sets key attribute)':'Class Key Attribute (+1)'}</label>
                  {selectedClass.name==='Psychic'?<select value={psychicSubconscious(draft.psychicSubconscious,draft.keyAbility)} onChange={e=>{const mind=e.target.value as PsychicSubconscious;setDraft(prev=>({...prev,psychicSubconscious:mind,keyAbility:PSYCHIC_SUBCONSCIOUS[mind].ability}));}} className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]">{Object.entries(PSYCHIC_SUBCONSCIOUS).map(([name,m])=><option key={name} value={name}>{name} ({m.ability.toUpperCase()})</option>)}</select>:<select
                    value={draft.keyAbility}
                    onChange={(e) => setDraft({ ...draft, keyAbility: e.target.value as AttributeKey })}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6] uppercase"
                  >
                    {(selectedClass.name==='Rogue'?rogueKeyAbilities(draft.subclassName):selectedClass.keyAbilities).map((ka) => (
                      <option key={ka} value={ka}>{ka.toUpperCase()}</option>
                    ))}
                  </select>}
                </div>
              </div>

              <p className="text-xs text-[#B4BAC6]">
                {selectedClass.roleSummary}
              </p>

              {order && <div className="space-y-1">
                <label className="block text-xs font-medium text-[#B4BAC6]">Voice of Nature</label>
                <select value={draft.druidVoiceOfNature ?? 'Animal Empathy'} onChange={e=>setDraft({...draft,druidVoiceOfNature:e.target.value as 'Animal Empathy'|'Plant Empathy'})} className="w-full px-3 py-2 rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]">
                  <option>Animal Empathy</option><option>Plant Empathy</option>
                </select>
                <p className="text-xs text-[#B4BAC6]">Order grants {order.feat}, trained {order.skill}, and {order.spells.join(', ')}.</p>
              </div>}
              {selectedClass.name==='Wizard'&&(
                <div className="space-y-2 border-t border-white/10 pt-2">
                  <label className="block text-xs font-medium text-[#B4BAC6]">Arcane thesis
                    <select value={draft.wizardThesis??''} onChange={e=>{
                      const wizardThesis=(e.target.value||undefined) as WizardThesis|undefined;
                      const wizardExperimentalFeat=wizardThesis==='Experimental Spellshaping'?'Reach Spell':undefined;
                      const grant=wizardThesisFeatGrant('Wizard',wizardThesis,wizardExperimentalFeat);
                      setDraft(prev=>({...prev,wizardThesis,wizardExperimentalFeat,
                        selectedFeats:prev.selectedFeats.filter(n=>n!==grant),
                        ...(wizardThesis==='Improved Familiar Attunement'?{attachCompanion:true,companionKind:'familiar' as const}:{})}));
                    }} className="block w-full mt-1 px-3 py-2 rounded bg-[#11141B] border border-white/15 text-sm">
                      <option value="">Choose a thesis</option>
                      {WIZARD_THESES.map(n=><option key={n}>{n}</option>)}
                    </select>
                  </label>
                  {draft.wizardThesis==='Experimental Spellshaping'&&(
                    <label className="block text-xs text-[#B4BAC6]">Bonus 1st-level spellshape feat
                      <select value={draft.wizardExperimentalFeat??''} onChange={e=>setDraft(prev=>({...prev,wizardExperimentalFeat:e.target.value,selectedFeats:prev.selectedFeats.filter(n=>n!==e.target.value)}))}
                        className="block w-full mt-1 px-3 py-2 rounded bg-[#11141B] border border-white/15 text-sm">
                        {EXPERIMENTAL_SPELLSHAPE_FEATS.map(n=><option key={n}>{n}</option>)}
                      </select>
                    </label>
                  )}
                  {draft.wizardThesis==='Improved Familiar Attunement'&&<p className="text-[11px] text-[#9CA3AF]">Grants Familiar without a class feat slot and one additional familiar ability. Drain Familiar replaces Drain Bonded Item.</p>}
                  {draft.wizardThesis==='Spell Substitution'&&<p className="text-[11px] text-[#9CA3AF]">During a recovery window, spend 10 minutes to replace an uncast prepared spell with another eligible spell from your book.</p>}
                  {['Spell Blending','Staff Nexus'].includes(draft.wizardThesis??'')&&<p className="text-[11px] text-[#9CA3AF]">Thesis is recorded; unsupported preparation or staff effects require manual adjudication.</p>}
                </div>
              )}

              {/* Remastered Attribute Boost Matrix */}
              <div className="space-y-3 pt-2 border-t border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-[#E5B85C]">
                    PF2e Remastered Attribute Boosts (Live Modifiers Below)
                  </div>
                  {selectedAncestry.fixedBoosts.length > 0 && (
                    <label className="inline-flex items-center gap-2 text-xs text-[#B4BAC6] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.useAlternateAncestryBoosts}
                        onChange={(e) => {
                          const alt = e.target.checked;
                          setDraft((prev) => {
                            const altBoosts: AttributeKey[] =
                              prev.keyAbility === 'con' ? ['con', 'dex'] : [prev.keyAbility, 'con'];
                            const stdFree: AttributeKey[] = selectedAncestry.fixedBoosts.includes('con')
                              ? ['dex']
                              : ['con'];
                            return {
                              ...prev,
                              useAlternateAncestryBoosts: alt,
                              ancestryFreeBoosts: alt ? altBoosts : stdFree,
                            };
                          });
                        }}
                      />
                      <span>Use Remastered 2 Free Ancestry Boosts</span>
                    </label>
                  )}
                </div>

                {/* Row 1: Ancestry Free Boosts */}
                <div className="space-y-1.5">
                  <div className="text-[11px] text-[#9CA3AF]">
                    Ancestry ({draft.ancestryName}):{' '}
                    {!draft.useAlternateAncestryBoosts && selectedAncestry.fixedBoosts.length > 0
                      ? `Fixed ${selectedAncestry.fixedBoosts.map((k) => `+${k.toUpperCase()}`).join(' ')}${selectedAncestry.flaw ? ` / -${selectedAncestry.flaw.toUpperCase()}` : ''} + Pick ${requiredAncestryFree} Free`
                      : `Pick ${requiredAncestryFree} Free Boosts`}
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {ATTRS.map((a) => {
                      const isFixed = !draft.useAlternateAncestryBoosts && selectedAncestry.fixedBoosts.includes(a.key);
                      const isSelected = draft.ancestryFreeBoosts.includes(a.key);
                      return (
                        <button
                          key={`anc-${a.key}`}
                          type="button"
                          disabled={isFixed}
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              ancestryFreeBoosts: toggleInList(prev.ancestryFreeBoosts, a.key, requiredAncestryFree),
                            }))
                          }
                          className={`py-2 min-h-[40px] rounded text-xs font-mono font-semibold border transition-colors ${
                            isFixed
                              ? 'bg-[#62C38E]/20 border-[#62C38E]/40 text-[#62C38E]'
                              : isSelected
                              ? 'bg-[#D4A24C] border-[#E5B85C] text-[#11141B]'
                              : 'bg-[#11141B] border-white/10 text-[#9CA3AF]'
                          }`}
                        >
                          {a.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Row 2: Background Boosts */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#9CA3AF] mb-1">
                      Background Boost 1 ({selectedBackground.name})
                    </label>
                    <select
                      value={draft.backgroundFixedBoost}
                      onChange={(e) => {
                        const val = e.target.value as AttributeKey;
                        setDraft((prev) => ({
                          ...prev,
                          backgroundFixedBoost: val,
                          backgroundFreeBoost: prev.backgroundFreeBoost === val ? ATTRS.find((x) => x.key !== val)!.key : prev.backgroundFreeBoost,
                        }));
                      }}
                      className="w-full px-2.5 py-2 min-h-[42px] rounded bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6] uppercase"
                    >
                      {selectedBackground.boostOptions.map((k) => (
                        <option key={k} value={k}>{k.toUpperCase()}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#9CA3AF] mb-1">
                      Background Boost 2 (Free, must differ)
                    </label>
                    <select
                      value={draft.backgroundFreeBoost}
                      onChange={(e) => setDraft({ ...draft, backgroundFreeBoost: e.target.value as AttributeKey })}
                      className="w-full px-2.5 py-2 min-h-[42px] rounded bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6] uppercase"
                    >
                      {ATTRS.filter((a) => a.key !== draft.backgroundFixedBoost).map((a) => (
                        <option key={a.key} value={a.key}>{a.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Row 3: 4 Free Level-1 Boosts */}
                <div className="space-y-1.5">
                  <div className="text-[11px] text-[#9CA3AF]">
                    Level 1 Free Boosts (Pick 4 distinct attributes: {draft.freeBoostsLvl1.length}/4)
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {ATTRS.map((a) => {
                      const active = draft.freeBoostsLvl1.includes(a.key);
                      return (
                        <button
                          key={`l1-${a.key}`}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              freeBoostsLvl1: toggleInList(prev.freeBoostsLvl1, a.key, 4),
                            }))
                          }
                          className={`py-2 min-h-[40px] rounded text-xs font-mono font-semibold border transition-colors ${
                            active
                              ? 'bg-[#D4A24C] border-[#E5B85C] text-[#11141B]'
                              : 'bg-[#11141B] border-white/10 text-[#9CA3AF]'
                          }`}
                        >
                          {a.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Row 4: Level 5 Boosts (if Level >= 5) */}
                {draft.level >= 5 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] text-[#9CA3AF]">
                      Level 5 Attribute Boosts (also used at 10, 15 and 20; pick 4 distinct attributes: {draft.freeBoostsLvl5.length}/4)
                    </div>
                    <div className="grid grid-cols-6 gap-1.5">
                      {ATTRS.map((a) => {
                        const active = draft.freeBoostsLvl5.includes(a.key);
                        return (
                          <button
                            key={`l5-${a.key}`}
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                freeBoostsLvl5: toggleInList(prev.freeBoostsLvl5, a.key, 4),
                              }))
                            }
                            className={`py-2 min-h-[40px] rounded text-xs font-mono font-semibold border transition-colors ${
                              active
                                ? 'bg-[#62C38E] border-[#62C38E] text-[#11141B]'
                                : 'bg-[#11141B] border-white/10 text-[#9CA3AF]'
                            }`}
                          >
                            {a.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: Skills & Feats */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#E5B85C]">
                    Trained Skills ({extraTrainedCount} / {maxExtraTrainedSkills} Free Picks Used)
                  </span>
                  <span className="text-[11px] text-[#9CA3AF]">Granted skills auto-locked</span>
                </div>
                {selectedClass.name==='Rogue'&&draft.subclassName==='Mastermind Racket'&&<label className="block text-xs mb-2 text-[#B4BAC6]">
                  Mastermind knowledge skill
                  <select value={draft.rogueMastermindSkill??'arcana'} onChange={e=>setDraft(prev=>({...prev,rogueMastermindSkill:e.target.value as typeof ROGUE_MASTERMIND_SKILLS[number]}))} className="w-full mt-1 px-2 py-2 rounded border border-white/15 bg-[#11141B] capitalize">
                    {ROGUE_MASTERMIND_SKILLS.map(k=><option key={k} value={k}>{k}</option>)}
                  </select>
                </label>}
                {ancestrySkills.skilled&&<label className="block text-xs text-[#B4BAC6] mb-2">Skilled Human — trained skill
                  <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.heritageSkillChoice??''} onChange={e=>{
                    const key=ALL_SKILLS.find(s=>s.key===e.target.value)?.key;
                    setDraft(prev=>({...prev,heritageSkillChoice:key,naturalSkillChoices:prev.naturalSkillChoices?.filter(k=>k!==key)}));
                  }}><option value="">Choose skill</option>{ancestrySkills.heritageOptions.map(s=><option key={s.key} value={s.key}>{s.label}</option>)}</select>
                </label>}
                {ancestrySkills.natural&&<div className="mb-2 space-y-1">
                  <p className="text-xs text-[#B4BAC6]">Natural Skill — choose two distinct trained skills ({ancestrySkills.naturalChoices.length}/2)</p>
                  <div className="grid grid-cols-2 gap-1">{ancestrySkills.naturalOptions.map(s=>{
                    const active=ancestrySkills.naturalChoices.includes(s.key);
                    return <button key={s.key} type="button" disabled={!active&&ancestrySkills.naturalChoices.length>=2}
                      onClick={()=>setDraft(prev=>({...prev,naturalSkillChoices:active?ancestrySkills.naturalChoices.filter(k=>k!==s.key):[...ancestrySkills.naturalChoices,s.key]}))}
                      className={`px-2 py-2 rounded border text-xs ${active?'bg-[#62C38E]/15 border-[#62C38E]/40':'bg-[#11141B] border-white/10'}`}>{s.label}</button>;
                  })}</div>
                </div>}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {ALL_SKILLS.map((sk) => {
                    const isLocked = lockedSkills.has(sk.key);
                    const isTrained = livePreview.skills[sk.key].profRank>0;
                    const mod = livePreview.skills[sk.key].modifier;
                    return (
                      <button
                        key={sk.key}
                        type="button"
                        disabled={isLocked}
                        onClick={() => toggleSkill(sk.key)}
                        className={`px-2.5 py-2 min-h-[40px] rounded border text-xs flex items-center justify-between transition-colors ${
                          isLocked
                            ? 'bg-[#62C38E]/15 border-[#62C38E]/40 text-[#62C38E]'
                            : isTrained
                            ? 'bg-[#D4A24C]/20 border-[#D4A24C]/60 text-[#F3F4F6]'
                            : 'bg-[#11141B] border-white/10 text-[#9CA3AF] hover:border-white/25'
                        }`}
                      >
                        <span className="truncate">{sk.label}</span>
                        <span className="font-mono tabular-nums ml-1">{formatMod(mod)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedClass.name==='Rogue'&&draft.level>=2&&<div className="space-y-2 border-t border-white/10 pt-2">
                <p className="text-xs font-semibold text-[#E5B85C]">Rogue skill increases</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Array.from({length:Math.min(20,draft.level)-1},(_,i)=>{
                    const level=i+2,ranks=rogueSkillRanksThrough(draft,level-1,lockedSkills,maxExtraTrainedSkills),cap=level>=15?8:level>=7?6:4;
                    const pick=draft.rogueSkillIncreases?.[i]??'';
                    return <label key={level} className="text-xs text-[#B4BAC6]">Level {level}
                      <select value={pick} onChange={e=>setDraft(prev=>{
                        const choices=Array.from({length:Math.max(i+1,prev.rogueSkillIncreases?.length??0)},(_,j)=>prev.rogueSkillIncreases?.[j]??'');
                        choices[i]=e.target.value as SkillKey|'';
                        return {...prev,rogueSkillIncreases:choices};
                      })} className="block w-full mt-1 px-2 py-2 rounded border border-white/15 bg-[#11141B]">
                        <option value="">Choose skill increase</option>
                        {ALL_SKILLS.map(sk=><option key={sk.key} value={sk.key} disabled={ranks[sk.key]>=cap}>{sk.label} ({['U','T','E','M','L'][ranks[sk.key]/2]} → {ranks[sk.key]<cap?['U','T','E','M','L'][ranks[sk.key]/2+1]:'max'})</option>)}
                      </select>
                    </label>;
                  })}
                </div>
              </div>}
              <div className="pt-2 border-t border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#E5B85C]">
                    Class, General &amp; Skill Feats
                  </span>
                  <span className="text-[11px] text-[#9CA3AF] tabular-nums">
                    {draft.selectedFeats.length} selected + {selectedClass.autoFeats.length + 1} automatic
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Array.from(new Set([...selectedClass.recommendedFeats, ...QUICK_GENERAL_FEATS])).map((featName) => {
                    const active = draft.selectedFeats.includes(featName);
                    const issue = active ? null : selectionIssue(featName);
                    return (
                      <button
                        key={featName}
                        type="button"
                        onClick={() => toggleFeat(featName)}
                        disabled={Boolean(issue)}
                        title={issue ?? undefined}
                        aria-label={issue ? `${featName}: ${issue}` : featName}
                        className={`px-3 py-2.5 min-h-[44px] rounded-md border text-left text-xs flex items-center justify-between transition-colors ${
                          active
                            ? 'bg-[#D4A24C]/20 border-[#D4A24C] text-[#F3F4F6] font-semibold'
                            : 'bg-[#11141B] border-white/10 text-[#B4BAC6] hover:border-white/25'
                        }`}
                      >
                        <span>{featName}{issue && <span className="block text-[10px] text-[#9CA3AF]">{issue}</span>}</span>
                        {active && <Check className="w-3.5 h-3.5 text-[#E5B85C] shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {order && draft.level>=2 && draft.level<=3 && draft.selectedFeats.some(n=>canonicalFeatName(n)==='order explorer') && <label className="block text-xs text-[#B4BAC6]">
                  Order Explorer — choose another order
                  <select value={draft.druidExploredOrder??''} onChange={e=>setDraft(prev=>({...prev,druidExploredOrder:e.target.value||undefined}))}
                    className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]">
                    <option value="">Choose an order</option>
                    {Object.entries(DRUID_ORDERS).filter(([name])=>name!==draft.subclassName).map(([name,o])=><option key={name} value={name}>{name} — {o.feat}</option>)}
                  </select>
                  {exploration?<span className="block mt-1">Grants {exploration.order.feat} and order membership, not the initial skill or order spell.</span>:<span className="block mt-1 text-[#E5B85C]">A valid other order and available level-2 class feat slot are required.</span>}
                </label>}
                <div className="space-y-2 rounded-md border border-white/10 p-2">
                  <p className="text-xs text-[#B4BAC6]">General feat slots: {generalAudit.used} / {generalAudit.slots.length} assigned</p>
                  {generalAudit.slots.map(slot => (
                    <label key={slot.label} className="block text-xs text-[#B4BAC6]">
                      {slot.label} — exact reviewed source (optional)
                      <select value={draft.reviewedGeneralChoices?.find(p=>p.slotLabel===slot.label)?.documentId??''}
                        onChange={e=>{const id=e.target.value;setDraft(prev=>({...prev,reviewedGeneralChoices:[...(prev.reviewedGeneralChoices??[]).filter(p=>p.slotLabel!==slot.label),...(id?[{slotLabel:slot.label,documentId:id}]:[])]}));}}
                        className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]">
                        <option value="">Ordinary general pick / empty</option>
                        {REVIEWED_GENERAL_FEATS.filter(f=>f.level<=slot.level).map(f=><option key={f.documentId} value={f.documentId}>{f.name} — Player Core</option>)}
                      </select>
                    </label>
                  ))}
                  {generalAudit.unmatched.length>0&&<p role="alert" className="text-xs text-[#E5B85C]">No eligible general feat slot for: {generalAudit.unmatched.join(', ')}.</p>}
                </div>
                {generalTrainingActive&&<label className="block text-xs text-[#B4BAC6]">General Training — bonus 1st-level general feat (prerequisite-free choices)
                  <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.generalTrainingChoice??''} onChange={e=>setDraft(prev=>({...prev,generalTrainingChoice:e.target.value}))}>
                    <option value="">Choose bonus feat</option>{trainingOptions.map(f=><option key={f.n} value={f.n}>{f.n}</option>)}
                  </select>
                </label>}
                {hasNativeAncestryFeat(livePreview.feats,'Elf Atavism')&&<label className="block text-xs text-[#B4BAC6]">Elf Atavism — GM-approved inherited heritage
                  <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.versatileChoices?.elfAtavism??''} onChange={e=>setDraft(prev=>({...prev,versatileChoices:{...prev.versatileChoices,elfAtavism:e.target.value}}))}>
                    <option value="">Choose elf heritage</option>{ELF_ATAVISM_OPTIONS.map(h=><option key={h}>{h}</option>)}<option value="manual">Other elf heritage (manual)</option>
                  </select>
                </label>}
                {draft.heritageName==='Beastkin'&&<label className="block text-xs text-[#B4BAC6]">Inherent animal (GM-approved species)
                  <input className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" maxLength={80} value={draft.versatileChoices?.inherentAnimal??''} onChange={e=>setDraft(prev=>({...prev,versatileChoices:{...prev.versatileChoices,inherentAnimal:e.target.value}}))} placeholder="e.g. wolf, eagle, spider"/>
                </label>}
                {draft.heritageName==='Dragonblood'&&<div className="space-y-2">
                  <label className="block text-xs text-[#B4BAC6]">Draconic exemplar
                    <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.versatileChoices?.exemplar??''} onChange={e=>setDraft(prev=>({...prev,versatileChoices:{...prev.versatileChoices,exemplar:e.target.value||undefined,resistance:undefined}}))}>
                      <option value="">No exemplar selected</option>{allowedExemplars(livePreview.feats).map(x=><option key={x.dragon} value={x.dragon}>{x.dragon} — {x.damageType}, {x.tradition}</option>)}
                    </select>
                  </label>
                  {hasNativeAncestryFeat(livePreview.feats,'Draconic Resistance')&&<label className="block text-xs text-[#B4BAC6]">Resistance damage type
                    <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.versatileChoices?.resistance??(draconicResistanceOptions(draft.versatileChoices?.exemplar).length===1?draconicResistanceOptions(draft.versatileChoices?.exemplar)[0]:'')} onChange={e=>setDraft(prev=>({...prev,versatileChoices:{...prev.versatileChoices,resistance:e.target.value}}))}>
                      <option value="">Choose resistance</option>{draconicResistanceOptions(draft.versatileChoices?.exemplar).map(x=><option key={x}>{x}</option>)}
                    </select>
                  </label>}
                </div>}
                {([['Draconic Aspect','draconicAspect'],['Bestial Manifestation','bestialManifestation']] as const).filter(([n])=>hasNativeAncestryFeat(livePreview.feats,n)).map(([name,key])=><label key={name} className="block text-xs text-[#B4BAC6]">{name} — natural attack
                  <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.versatileChoices?.[key]??''} onChange={e=>setDraft(prev=>({...prev,versatileChoices:{...prev.versatileChoices,[key]:e.target.value}}))}>
                    <option value="">Choose attack</option>{VERSATILE_ATTACKS[name].map(a=><option key={a.name} value={a.name}>{a.name} — 1d{a.die} {a.type}</option>)}
                  </select>
                </label>)}
                {obsessionActive&&<label className="block text-xs text-[#B4BAC6]">Gnome Obsession — new Lore topic
                  <input className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.gnomeObsessionLore??''}
                    onChange={e=>setDraft(prev=>({...prev,gnomeObsessionLore:e.target.value}))} maxLength={65} placeholder="e.g. Clockwork Lore" />
                  <span className="block mt-1">Grants Additional Lore and Assurance for this topic. Choose a new, GM-approved Lore subcategory; Assurance and one-day retraining require adjudication.</span>
                </label>}
                {activeAncestryMagic.map(n=><label key={n} className="block text-xs text-[#B4BAC6]">{n} — innate cantrip
                  <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.ancestryMagicChoices?.[n]??''} onChange={e=>setDraft(prev=>({...prev,ancestryMagicChoices:{...prev.ancestryMagicChoices,[n]:e.target.value}}))}>
                    <option value="">Choose cantrip</option>{ancestryFeatCantripOptions(n,draft.ancestryName,draft.heritageName,draft.heritageMagic).map(s=><option key={s.n} value={s.n}>{s.n}</option>)}
                  </select>
                </label>)}
                {fixedHeritageFeats(draft.ancestryName,draft.heritageName).length>0&&<p className="text-xs text-[#B4BAC6]">Heritage grants: {fixedHeritageFeats(draft.ancestryName,draft.heritageName).join(', ')}.</p>}
                <p className="text-[11px] text-[#9CA3AF]">Ancestry feat slots: {ancestryAudit.used} / {ancestryAudit.slots.length} assigned.</p>
                {ancestryAudit.unmatched.length>0&&<p role="alert" className="text-xs text-[#E5B85C]">No eligible ancestry feat slot for: {ancestryAudit.unmatched.join(', ')}.</p>}
                <label className="block text-xs text-[#B4BAC6]">Assurance — choose a trained skill
                  <select value="" onChange={e=>{if(e.target.value)handleAddCustomFeat('Assurance ('+e.target.value+')');}}
                    className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]">
                    <option value="">Select a skill</option>
                    {ALL_SKILLS.filter(s=>(draft.trainedSkills.includes(s.key)||lockedSkills.has(s.key))&&!draft.selectedFeats.some(f=>assuranceSkill(f)===s.key)).map(s=><option key={s.key} value={s.label}>{s.label}</option>)}
                    {!draft.selectedFeats.some(f=>loreAssuranceChoice(f)===loreIdentity(selectedBackground.loreName))&&<option value={loreIdentity(selectedBackground.loreName)+' Lore'}>{selectedBackground.loreName}</option>}
                  </select>
                </label>
                <label className="block text-xs text-[#B4BAC6]">Skill Training — choose an untrained skill (Intelligence +1)
                  <select value="" disabled={liveMods.int<1} onChange={e=>{if(e.target.value)handleAddCustomFeat('Skill Training ('+e.target.value+')');}} className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]">
                    <option value="">Select a skill</option>{ALL_SKILLS.filter(s=>(builderCtx.skills[s.key]??0)===0).map(s=><option key={s.key} value={s.label}>{s.label}</option>)}
                  </select>
                </label>
                <p className="text-[11px] text-[#9CA3AF]">For Additional Lore, enter a specific field using the custom feat field (e.g. Additional Lore (Sailing)).</p>
                <p className="text-[11px] text-[#9CA3AF]">Skill feat slots: {generalAudit.skillUsed} / {generalAudit.skillSlots.length} assigned (background grant separate).</p>
                {generalAudit.skillUnmatched.length > 0 && <p role="alert" className="text-xs text-[#E5B85C]">No eligible skill or general feat slot for: {generalAudit.skillUnmatched.join(', ')}. Restricted bonus slots require a known associated skill.</p>}
                <p className="text-[11px] text-[#9CA3AF]">Class feat slots: {slotAudit.used} / {slotAudit.slots.length} assigned (including modeled bonus slots).</p>
                {slotAudit.unmatched.length > 0 && <p role="alert" className="text-xs text-[#E5B85C]">No eligible class feat slot for: {slotAudit.unmatched.join(', ')}. Remove excess picks or verify an additional GM-approved grant.</p>}
                {featError && <p role="alert" className="text-xs text-[#E26A66]">{featError}</p>}
                {draft.className==='Barbarian'&&draft.selectedFeats.some(f=>canonicalFeatName(f)==='elemental evolution')&&<label className="block text-xs">Elemental Evolution damage type<select className="block w-full rounded border bg-[#11141B] p-2" value={draft.elementalEvolutionDamage??''} onChange={e=>setDraft(prev=>({...prev,elementalEvolutionDamage:e.target.value}))}><option value="">Choose an additional damage type</option>{elementalEvolutionOptions(draft.subclassName).map(t=><option key={t} value={t}>{t}</option>)}</select></label>}
                {/* Selected feats that aren't in the quick-pick list */}
                {draft.selectedFeats.filter((f) => !selectedClass.recommendedFeats.includes(f) && !QUICK_GENERAL_FEATS.includes(f)).length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {draft.selectedFeats
                      .filter((f) => !selectedClass.recommendedFeats.includes(f) && !QUICK_GENERAL_FEATS.includes(f))
                      .map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => toggleFeat(f)}
                          title="Remove"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-md border border-[#D4A24C] bg-[#D4A24C]/20 text-xs text-[#F3F4F6]"
                        >
                          {f} <X className="w-3 h-3" />
                        </button>
                      ))}
                  </div>
                )}

                {/* Find any feat from the bundled compendium */}
                {showFeatBrowser ? (
                  <FeatBrowser
                    title="Feat browser"
                    context={builderCtx}
                    preset={{ source: 'core', rarities: ['common'] }}
                    pickedNames={draft.selectedFeats}
                    onPick={(f) => handleAddCustomFeat(f.n)}
                    onClose={() => setShowFeatBrowser(false)}
                  />
                ) : (
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowFeatBrowser(true)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[42px] rounded-md bg-white/10 hover:bg-white/15 text-xs font-medium text-[#F3F4F6]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Browse &amp; filter all feats (search, type, traits, actions, prerequisites)</span>
                    </button>
                  </div>
                )}
              </div>

              {freeArchetype && (
                <div className="pt-2 border-t border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#E5B85C]">Free Archetype Feats</span>
                    <span className="text-[11px] text-[#9CA3AF] tabular-nums">
                      {faFeats.length} / {faSlots} slots
                    </span>
                  </div>
                  {faSlots === 0 ? (
                    <p className="text-[11px] text-[#9CA3AF]">Your first free archetype slot opens at level 2.</p>
                  ) : (
                    <>
                      {archetypeAudit.blocked.map((p) => <p key={'blocked-'+p.route+p.index} role="alert" className="text-xs text-[#E26A66]">{p.name} ({p.route === 'free' ? 'Free Archetype' : 'class feat'}): {p.reasons.join('; ')} — not applied.</p>)}
                      {archetypeAudit.review.map((p) => <p key={'review-'+p.route+p.index} className="text-xs text-[#E5B85C]">{p.name}: {p.reasons.join('; ')} (verify manually)</p>)}
                      <div className="space-y-1.5">
                        {faFeats.map((fn, idx) => (
                          <div
                            key={`${fn}-${idx}`}
                            className="flex items-center justify-between gap-2 rounded-md border border-[#D4A24C]/40 bg-[#D4A24C]/10 px-3 py-2 text-xs"
                          >
                            <span className="text-[#F3F4F6]">
                              <span className="text-[#9CA3AF] tabular-nums mr-2">Lvl {(idx + 1) * 2}</span>
                              {fn}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveFreeArchetypeFeat(idx)}
                              className="p-1 text-[#9CA3AF] hover:text-[#E26A66]"
                              title="Remove"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                      {faFeats.length < faSlots &&
                        (showFaBrowser ? (
                          <FeatBrowser
                            key={faFeats.length}
                            title={
                              faFeats.length === 0
                                ? 'Free archetype: pick a dedication'
                                : `Free archetype slot, level ${(faFeats.length + 1) * 2}`
                            }
                            context={builderCtx}
                            preset={{ kinds: ['archetype'], source: 'core', rarities: ['common'] }}
                            lockedKinds
                            slotLevel={(faFeats.length + 1) * 2}
                            ignoreDedicationLock={faFeats.length === 0}
                            poolFilter={faFeats.length === 0 && !archetypeAudit.accepted.some((p) => p.route === 'class' && / dedication$/i.test(p.name)) ? isDedicationFeat : isArchetypeFeat}
                            pickedNames={faFeats}
                            onPick={(f) => handleAddFreeArchetypeFeat(f.n)}
                            onClose={() => setShowFaBrowser(false)}
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setShowFaBrowser(true);
                              setFaError(null);
                            }}
                            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[42px] rounded-md bg-white/10 hover:bg-white/15 text-xs font-medium text-[#F3F4F6]"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>
                              {faFeats.length === 0
                                ? 'Choose a dedication'
                                : `Choose the level ${(faFeats.length + 1) * 2} archetype feat`}
                            </span>
                          </button>
                        ))}
                      {faError && <p className="text-[11px] text-[#E26A66]">{faError}</p>}
                    </>
                  )}
                </div>
              )}

              {dedicationPreview && dedicationPreview.applied.length > 0 && (
                <DedicationChoicesPanel
                  result={dedicationPreview}
                  skillFeatOptions={bonusSkillFeatOptions}
                  choices={draft.dedicationChoices ?? {}}
                  onChange={(dedicationChoices) => setDraft((prev) => ({ ...prev, dedicationChoices }))}
                />
              )}
            </div>
          )}

          {/* STEP 4: Weapons, Armor, Shield & Spells */}
          {step === 4 && (
            <div className="space-y-4">
              {draft.className === 'Champion' && draft.level >= 3 && (
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-[#B4BAC6]" htmlFor="champion-blessing">Blessing of the Devoted (level 3)</label>
                  <select id="champion-blessing" value={draft.championBlessingChoice??''}
                    onChange={e=>{const choice=e.target.value;if(choice==='shield'||choice==='swiftness'||choice==='armament')setDraft(prev=>({...prev,championBlessingChoice:choice}));}}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]">
                    <option value="" disabled>Choose a blessing</option>
                    <option value="shield">Blessed Shield — reinforcing rune</option>
                    <option value="swiftness">Blessed Swiftness — +5 ft status Speed</option>
                    <option value="armament">Blessed Armament — Ghost Touch</option>
                  </select>
                  {draft.championBlessingChoice==='armament'&&<>
                    <label className="block text-xs font-medium text-[#B4BAC6]" htmlFor="champion-armament">Blessed weapon</label>
                    <select id="champion-armament" value={draft.championArmamentSlot??'primary'}
                      onChange={e=>setDraft(prev=>({...prev,championArmamentSlot:e.target.value==='secondary'?'secondary':'primary'}))}
                      className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]">
                      <option value="primary">Primary weapon</option>
                      <option value="secondary" disabled={!draft.secondaryWeaponId||draft.secondaryWeaponId===draft.primaryWeaponId}>Secondary weapon</option>
                    </select>
                    <p className="text-xs text-[#B4BAC6]">Ghost Touch and critical specialization apply to the chosen weapon. Other rune choices and daily reassignment are not automated yet.</p>
                  </>}
                  {draft.championBlessingChoice==='swiftness'&&<p className="text-xs text-[#B4BAC6]">Speed bonus follows your mount when mounted. Ally defenses against movement reactions are not yet automated.</p>}
                </div>
              )}
              {draft.className === 'Fighter' && draft.level >= 5 && (
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1" htmlFor="fighter-weapon-group">Fighter Weapon Mastery — choose one group</label>
                  <select id="fighter-weapon-group" value={draft.fighterWeaponGroup ?? ''}
                    onChange={(e) => { const group = e.target.value; if (isFighterWeaponGroup(group)) setDraft(prev => ({...prev, fighterWeaponGroup: group})); }}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]">
                    <option value="" disabled>Choose a group</option>
                    {FIGHTER_WEAPON_GROUPS.map(group => <option key={group} value={group}>{group}</option>)}
                  </select>
                  <p className="text-xs text-[#B4BAC6] mt-1">Applies to this group only, even when your equipped weapon changes.</p>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Primary Weapon</label>
                  <select
                    value={draft.primaryWeaponId}
                    onChange={(e) => setDraft({ ...draft, primaryWeaponId: e.target.value })}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    {WEAPON_CATALOG.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} (1d{w.die} {w.damageType}{w.isRanged ? ` · ${w.rangeIncrementFt} ft` : ''}){getClassWeaponRank(draft.className, draft.level, w.category, w.group, draft.fighterWeaponGroup, draft.subclassName) === 0 ? ' · Untrained (base)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Secondary / Ranged Backup</label>
                  <select
                    value={draft.secondaryWeaponId}
                    onChange={(e) => setDraft({ ...draft, secondaryWeaponId: e.target.value })}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    <option value="">None</option>
                    {WEAPON_CATALOG.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} (1d{w.die} {w.damageType}){getClassWeaponRank(draft.className, draft.level, w.category, w.group, draft.fighterWeaponGroup, draft.subclassName) === 0 ? ' · Untrained (base)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Armor</label>
                  <select
                    value={draft.armorId}
                    onChange={(e) => setDraft({ ...draft, armorId: e.target.value })}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    {ARMOR_CATALOG.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} (+{a.acBonus} AC, DEX cap +{a.dexCap})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Shield</label>
                  <select
                    value={draft.shieldId}
                    onChange={(e) => setDraft({ ...draft, shieldId: e.target.value })}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    {SHIELD_CATALOG.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}{s.acBonus > 0 ? ` (+${s.acBonus} AC, H${s.hardness}, ${s.maxHp} HP)` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {onCreateRestricted&&<RestrictedSpellSelectionPanel draft={draft} value={restrictedSelection} onChange={value=>{setRestrictedSelection(value);setDraft(d=>({...d,clericDomain:undefined,clericSanctification:undefined}));}} disabled={restrictedCreationPending}/>}
              {chosenDeity&&deityBenefits&&<label className="block text-xs text-[#B4BAC6]">
                {deityBenefits.name} · Trained {deityBenefits.skill} · Favored weapon: {deityBenefits.weaponId}
                <select className="w-full rounded-md border border-white/15 bg-[#11141B] p-2 text-sm text-[#F3F4F6]"
                  disabled={restrictedCreationPending||deityBenefits.required}
                  value={draft.clericSanctification?.deityId===chosenDeity?draft.clericSanctification.choice:deityBenefits.sanctification[0]}
                  onChange={e=>{const choice=deityBenefits.sanctification.find(c=>c===e.target.value);if(choice)setDraft(d=>({...d,clericSanctification:{deityId:chosenDeity,choice}}));}}>
                  {deityBenefits.sanctification.map(c=><option key={c} value={c}>Sanctification: {c}</option>)}
                </select>
              </label>}
              {domainDeity&&domainOptions.length>0&&<label className="block text-xs text-[#B4BAC6]">
                Domain Initiate — primary domain
                <select className="w-full rounded-md border border-white/15 bg-[#11141B] p-2 text-sm text-[#F3F4F6]" disabled={restrictedCreationPending}
                  value={draft.clericDomain?.deityId===domainDeity?draft.clericDomain.domain:''}
                  onChange={e=>setDraft(d=>({...d,clericDomain:e.target.value?{deityId:domainDeity,domain:e.target.value}:undefined}))}>
                  <option value="">No domain selected (manual)</option>
                  {domainOptions.map(o=><option key={o.domain} value={o.domain}>{o.domain} — {o.spell}</option>)}
                </select>
              </label>}
              {rangerFavoredTerrainGranted(draft)&&(
 <label className="block text-sm text-[#E5B85C]">Favored terrain
 <select value={draft.rangerFavoredTerrain??''} onChange={e=>{const v=e.target.value;setDraft(prev=>({...prev,rangerFavoredTerrain:validRangerTerrain(v)?v:undefined}));}} className="block w-full mt-1 min-h-[44px] bg-[#11141B] rounded border border-white/15 text-[#F3F4F6] px-2">
 <option value="">Choose terrain</option>{RANGER_FAVORED_TERRAINS.map(t=><option key={t} value={t}>{t.charAt(0).toUpperCase()+t.slice(1)}</option>)}
 </select><span className="text-xs text-[#B4BAC6]">Ignore matching nonmagical difficult terrain on classified maps.</span></label>
 )}
 {draft.className==='Ranger' && rangerWardenChoiceCount(draft)>0 && (
                <div className="pt-3 border-t border-white/10 space-y-2">
                  <p className="text-xs font-semibold text-[#E5B85C]">Initial warden spells ({selectedRangerWardenSpells(draft).length}/{rangerWardenChoiceCount(draft)})</p>
                  <p className="text-xs text-[#9CA3AF]">Primal focus spells use Wisdom; effects currently require adjudication.</p>
                  <div className="flex flex-wrap gap-2">{INITIAL_WARDEN_SPELLS.map(name => <button key={name} type="button" aria-pressed={selectedRangerWardenSpells(draft).includes(name)} className={`px-3 py-2 border rounded text-xs ${selectedRangerWardenSpells(draft).includes(name)?'border-[#E5B85C] text-[#E5B85C]':'border-white/15 text-[#B4BAC6]'}`} onClick={()=>setDraft(prev=>({...prev,rangerWardenSpells:toggleInList(selectedRangerWardenSpells(prev),name,rangerWardenChoiceCount(prev))}))}>{name}</button>)}</div>
                  {rangerWardenChoiceCount(draft)<3 && (()=>{const repeated={...draft,selectedFeats:[...draft.selectedFeats,'Initiate Warden']};return rangerWardenChoiceCount(repeated)>rangerWardenChoiceCount(draft)&&!auditClassFeatSlots(repeated).unmatched.length;})() && <button type="button" className="text-xs text-[#E5B85C] underline" onClick={()=>setDraft(prev=>({...prev,selectedFeats:[...prev.selectedFeats,'Initiate Warden']}))}>Take Initiate Warden again using a spare class feat slot</button>}
                  {rangerWardenChoiceCount(draft)>1 && <button type="button" className="block text-xs text-[#B4BAC6] underline" onClick={()=>setDraft(prev=>{const i=prev.selectedFeats.lastIndexOf('Initiate Warden');const next={...prev,selectedFeats:prev.selectedFeats.filter((_,index)=>index!==i)};return {...next,rangerWardenSpells:selectedRangerWardenSpells(next)};})}>Remove one repeated Initiate Warden feat</button>}
                </div>
              )}
              {/* Tradition Spell Picker (if spellcaster) */}
              {tradition && selectedClass.castingType && (
                <div className="pt-3 border-t border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#E5B85C] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span className="capitalize">{tradition} {selectedClass.name==='Wizard'?'Spellbook':`Spells (${selectedClass.castingType})`}</span>
                    </span>
                    <span className="text-[11px] text-[#9CA3AF] tabular-nums">
                      Spell DC {livePreview.spellcasters[0]?.spellDC} · Atk {formatMod(livePreview.spellcasters[0]?.attackBonus ?? 0)}
                    </span>
                  </div>

                  {patron && <div className="space-y-2 rounded border border-white/15 p-2 text-xs">
                    <p>Patron grants {patron.hex}, {patron.spell}, and {patron.familiarAbility}. Choose the familiar's known spells below; the first prepared cantrips are selected from that library.</p>
                    <label className="block">Initial focus hex
                      <select className="w-full bg-[#11141B] border border-white/15 rounded p-2 mt-1" value={draft.witchInitialHex??'Patron’s Puppet'} onChange={e=>setDraft(prev=>({...prev,witchInitialHex:e.target.value as 'Phase Familiar'|'Patron’s Puppet'}))}>
                        <option>Patron’s Puppet</option><option>Phase Familiar</option>
                      </select>
                    </label>
                    {draft.selectedFeats.some(f=>f.toLowerCase().replace(/[’']/g,'')==='witchs armaments')&&<label className="block">Witch's Armaments
                      <select className="w-full bg-[#11141B] border border-white/15 rounded p-2 mt-1" value={draft.witchArmament??'Eldritch Nails'} onChange={e=>setDraft(prev=>({...prev,witchArmament:e.target.value as WitchArmament}))}>
                        {WITCH_ARMAMENTS.map(a=><option key={a}>{a}</option>)}
                      </select>
                    </label>}
                    {patron.name==='Wilding Steward'&&<label className="block">Patron's granted spell
                      <select className="w-full bg-[#11141B] border border-white/15 rounded p-2 mt-1" value={draft.witchWildingSpell??'Summon Animal'} onChange={e=>setDraft(prev=>({...prev,witchWildingSpell:e.target.value as 'Summon Animal'|'Summon Plant or Fungus'}))}>
                        <option>Summon Animal</option><option>Summon Plant or Fungus</option>
                      </select>
                    </label>}
                    {draft.selectedFeats.some(f=>f.toLowerCase()==='basic lesson')&&<div className="space-y-2">
                      <label className="block">Basic Lesson
                        <select className="w-full bg-[#11141B] border border-white/15 rounded p-2 mt-1" value={draft.witchLesson??''} onChange={e=>setDraft(prev=>({...prev,witchLesson:e.target.value,witchLessonSpell:undefined}))}>
                          <option value="">Choose a lesson</option>
                          {WITCH_BASIC_LESSONS.map(l=><option key={l.name}>{l.name}</option>)}
                        </select>
                      </label>
                      {basicLesson&&<p>Grants {basicLesson.hex} and {basicLesson.spell}.</p>}
                      {basicLesson?.name==='Lesson of Elements'&&<label>Granted spell
                        <select className="w-full bg-[#11141B] border border-white/15 rounded p-2 mt-1" value={basicLesson.spell} onChange={e=>setDraft(prev=>({...prev,witchLessonSpell:e.target.value}))}>
                          {WITCH_BASIC_LESSONS[1].spells.map(s=><option key={s}>{s}</option>)}
                        </select>
                      </label>}
                    </div>}
                  </div>}
                  {selectedClass.name==='Wizard'&&<p className="text-[11px] text-[#9CA3AF]">Select spells known in your spellbook. Daily preparations choose which {5+cantripExpansionBonus({...livePreview,feats:livePreview.feats.filter(f=>f.slot!==undefined)})} ordinary cantrips are available to cast. Approved curriculum resources are separate.</p>}
                  {SPELL_PICK_ROWS.filter((row) => row.rank <= maxSpellRank).map((row) => {
                    const bonus = cantripExpansionBonus({...livePreview,feats:livePreview.feats.filter(f=>f.slot!==undefined)});
                    const giftRank = row.rank <= 2 ? row.rank as 0 | 1 | 2 : undefined;
                    const gift = bloodline && giftRank !== undefined ? bloodline.gifts[giftRank] : undefined;
                    const psychic=selectedClass.name==='Psychic';
                    const mind=psychic?psychicMind(draft.subclassName):undefined;
                    const mystery=selectedClass.name==='Oracle'?oracleMysteryName(draft.subclassName):undefined;
                    const grants:string[]=mystery?oracleGrantedSpells(mystery,draft.level).filter(g=>g.rank===row.rank).map(g=>g.name):row.rank===0?[...(mind?.psi??[])]:mind?.ranked[row.rank-1]?[mind.ranked[row.rank-1]]:[];
                    const granted=(name:string)=>grants.some(g=>normalizeRulesName(g)===normalizeRulesName(name));
                    const bard=draft.className==='Bard';
                    const museSpell=bard&&row.rank===1?bardMuseSpell(draft.subclassName):undefined;
                    const bardLimited=bard&&row.rank>0&&row.rank<=2;
                    const selected = mystery ? oracleRepertoireChoices(mystery, row.rank, draft.level, draft[row.field] ?? [], bonus)
                      : bloodline && giftRank !== undefined ? sorcererFreeChoices(bloodline, giftRank, draft.level, draft[row.field] ?? [], bonus)
                      : bardLimited ? bardRepertoireChoices(draft[row.field]??[],draft.level,row.rank,museSpell) : (draft[row.field] ?? []).filter(n=>!granted(n));
                    const wizard = selectedClass.name==='Wizard';
                    const lowWizard = wizard&&draft.level<=3;
                    const bookBudget=wizardInitialRankedBudget(draft.level,draft.subclassName);
                    const pickMax = mystery?oracleFreeChoiceLimit(draft.level,row.rank,bonus):psychic?(row.rank===0?3+bonus:(livePreview.spellcasters[0]?.slotsMax[row.rank]??0)):patron&&row.rank===0?10:patron&&row.rank===1?5+(draft.level>=2?2:0):patron&&row.rank===2&&draft.level===3?2:gift ? sorcererGiftChoiceLimit(draft.level, row.rank, bonus) :
                      wizard&&row.rank===0?WIZARD_INITIAL_CANTRIPS:
                      lowWizard&&row.rank===1?Math.max(0,bookBudget-(draft.level>=3?draft.selectedRank2Spells.length:0)):
                      lowWizard&&row.rank===2?Math.max(0,Math.min(2,bookBudget-draft.selectedRank1Spells.length)):
                      row.rank===0?row.max+bonus:bardLimited?bardRankChoiceLimit(draft.level,row.rank):row.max;
                    const pool = Array.from(new Set([...(row.pool ? SPELL_POOL_BY_TRADITION[tradition][row.pool] : []), ...selected])).filter(sp => (!gift || normalizeRulesName(sp) !== normalizeRulesName(gift))&&(!museSpell||normalizeRulesName(sp)!==normalizeRulesName(museSpell))&&!granted(sp));
                    const pick=(name:string)=>setDraft(prev=>({...prev,[row.field]:toggleInList(bardLimited?bardRepertoireChoices(prev[row.field]??[],prev.level,row.rank,museSpell):selected,name,pickMax)}));
                    const signatureChoices=psychic&&draft.level>=3&&row.rank>0?(livePreview.spellcasters[0]?.spells??[]).filter(s=>s.rank===row.rank):[];
                    const currentSignature=signatureChoices.find(s=>livePreview.spellcasters[0]?.signatureSpells?.includes(s.name))?.name??'';
                    return (
                      <div key={row.rank} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[#9CA3AF]">
                            {row.rank === 0 ? 'Cantrips' : `Rank ${row.rank} Spells`} ({selected.length}/{pickMax} picked)
                          </span>
                          <button
                            type="button"
                            onClick={() => setSpellBrowserRank(spellBrowserRank === row.rank ? null : row.rank)}
                            className="text-[11px] text-[#E5B85C] hover:underline"
                          >
                            {spellBrowserRank === row.rank ? 'Close browser' : `Browse all ${tradition} ${row.rank === 0 ? 'cantrips' : `rank ${row.rank}`}`}
                          </button>
                        </div>
                        {gift && <p className="text-xs text-[#E5B85C]">Bloodline gift (always known): {gift}</p>}
                        {museSpell&&<div className="text-xs text-[#E5B85C]">Muse grant: {museSpell} (additional known spell, no extra slot)</div>}
                        {(bloodline||bard&&row.rank<=2) && draft.level >= 3 && row.rank > 0 && (
                          <label className="block text-xs text-[#9CA3AF]">Signature spell
                            <select className="ml-2 bg-[#11141B] text-[#F3F4F6]" value={(()=>{const v=(bloodline?draft.sorcererSignatureChoices:draft.bardSignatureChoices)?.[row.rank]??'';return [...selected,...(gift?[gift]:[]),...(museSpell?[museSpell]:[])].includes(v)?v:'';})()}
                              onChange={e => setDraft(prev => bloodline ? { ...prev, sorcererSignatureChoices: { ...prev.sorcererSignatureChoices, [row.rank]: e.target.value } } : { ...prev, bardSignatureChoices: { ...prev.bardSignatureChoices, [row.rank]: e.target.value } })}>
                              <option value="">Choose one</option>
                              {[...selected, ...(gift ? [gift] : []), ...(museSpell ? [museSpell] : [])].map(n => <option key={n} value={n}>{n}</option>)}
                            </select>
                          </label>
                        )}
                        {grants.length>0&&<div className="text-xs text-[#86EFAC]">{mystery?'Mystery grants':'Mind grants'}: {grants.join(' · ')}</div>}
                        {mystery && draft.level >= 3 && row.rank > 0 && (
                          <label className="block text-xs text-[#9CA3AF]">Signature spell
                            <select className="ml-2 bg-[#11141B] text-[#F3F4F6]" value={[...selected,...grants].includes(draft.oracleSignatureChoices?.[row.rank]??'')?draft.oracleSignatureChoices?.[row.rank]:''}
                              onChange={e => setDraft(prev => ({ ...prev, oracleSignatureChoices: { ...prev.oracleSignatureChoices, [row.rank]: e.target.value } }))}>
                              <option value="">Automatic</option>
                              {[...selected, ...grants].map(n => <option key={n} value={n}>{n}</option>)}
                            </select>
                          </label>
                        )}
                        {signatureChoices.length>0&&<label className="block text-xs text-[#B4BAC6]">Signature spell <select value={currentSignature} onChange={e=>setDraft(prev=>({...prev,psychicSignatures:{...prev.psychicSignatures,[row.rank]:e.target.value}}))} className="ml-2 bg-[#11141B] border border-white/15 rounded p-1">{signatureChoices.map(s=><option key={s.id} value={s.name}>{s.name}</option>)}</select></label>}
                        <div className="flex flex-wrap gap-1.5">
                          {pool.map((sp) => {
                            const on = selected.includes(sp);
                            return (
                              <button
                                key={sp}
                                type="button"
                                onClick={() =>
                                  pick(sp)
                                }
                                className={`px-2.5 py-1.5 min-h-[36px] rounded text-xs border transition-colors ${
                                  on
                                    ? 'bg-[#D4A24C] border-[#E5B85C] text-[#11141B] font-semibold'
                                    : 'bg-[#11141B] border-white/10 text-[#B4BAC6]'
                                }`}
                              >
                                {sp}
                              </button>
                            );
                          })}
                        </div>
                        {spellBrowserRank === row.rank && (
                          <SpellBrowser
                            key={`${tradition}-${row.rank}`}
                            title={`${tradition} ${row.rank === 0 ? 'cantrips' : `rank ${row.rank} spells`}`}
                            preset={{
                              traditions: [tradition],
                              ranks: [row.rank],
                              kinds: [row.rank === 0 ? 'cantrip' : 'spell'],
                              hideOwned: false,
                            }}
                            lockTraditions
                            maxRank={maxSpellRank}
                            ownedNames={gift ? [...selected, gift] : selected}
                            pickLabel={selected.length >= pickMax ? 'Swap in' : 'Add'}
                            onPick={(sp) => {
                              if (gift && normalizeRulesName(sp.n) === normalizeRulesName(gift)) return;
                              if (museSpell && normalizeRulesName(sp.n) === normalizeRulesName(museSpell)) return;
                              if (granted(sp.n)) return;
                              pick(sp.n);
                            }}
                            onClose={() => setSpellBrowserRank(null)}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* STEP 5: Companion / Eidolon / Familiar + Final Verification */}
          {step === 5 && (
            <div className="space-y-4">
              <div className="space-y-3">
                <label className="inline-flex items-center gap-2.5 text-sm font-medium text-[#F3F4F6] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedClass.name==='Witch'||rangerAnimalCompanionGranted(draft)||(order&&draft.level<=3?Boolean(druidCompanionKind):draft.attachCompanion)}
                    disabled={selectedClass.name==='Witch'||rangerAnimalCompanionGranted(draft)||Boolean(order&&draft.level<=3)}
                    onChange={(e) => setDraft({ ...draft, attachCompanion: e.target.checked })}
                  />
                  <span>Include Animal Companion, Summoner Eidolon, or Familiar</span>
                </label>

                {(selectedClass.name==='Witch'||rangerAnimalCompanionGranted(draft)||(order&&draft.level<=3?Boolean(druidCompanionKind):draft.attachCompanion)) && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    <select
                      value={selectedClass.name==='Witch'?'familiar':rangerAnimalCompanionGranted(draft)?'animal_companion':companionKind}
                      disabled={selectedClass.name==='Witch'||rangerAnimalCompanionGranted(draft)||Boolean(druidCompanionKind)}
                      onChange={(e) => {
                        const k = e.target.value as CompanionKind;
                        setDraft((prev) => ({
                          ...prev,
                          companionKind: k,
                          companionSubtype:
                            k === 'eidolon'
                              ? prev.subclassName
                              : k === 'animal_companion'
                              ? ANIMAL_COMPANION_PRESETS[0].subtype
                              : 'Familiar',
                        }));
                      }}
                      className="px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]"
                    >
                      <option value="animal_companion" disabled={draft.className==='Ranger'&&draft.level<=3&&!rangerAnimalCompanionGranted(draft)}>Animal Companion</option>
                      <option value="eidolon" disabled={draft.className !== 'Summoner'}>Summoner Eidolon</option>
                      <option value="familiar">Familiar (Tiny Minion)</option>
                    </select>

                    {(rangerAnimalCompanionGranted(draft)||companionKind !== 'familiar'||secondCompanion) && (
                      <select
                        value={companionKind === 'eidolon' ? draft.subclassName : draft.companionSubtype}
                        disabled={companionKind === 'eidolon'}
                        onChange={(e) => {
                          const sub = e.target.value;
                          const preset = ANIMAL_COMPANION_PRESETS.find((p) => p.subtype === sub);
                          setDraft((prev) => ({
                            ...prev,
                            companionSubtype: sub,
                            companionMount: preset ? preset.isMount : prev.companionMount,
                          }));
                        }}
                        className="px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]"
                      >
                        {(companionKind === 'eidolon' ? EIDOLON_PRESETS : ANIMAL_COMPANION_PRESETS).map((p) => (
                          <option key={p.subtype} value={p.subtype}>{p.subtype}</option>
                        ))}
                      </select>
                    )}

                    <input
                      type="text"
                      value={draft.companionName}
                      onChange={(e) => setDraft({ ...draft, companionName: e.target.value })}
                      placeholder="Companion Name"
                      className="px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]"
                    />

                    {secondCompanion&&<input type="text" value={draft.druidSecondCompanionName??''} onChange={e=>setDraft({...draft,druidSecondCompanionName:e.target.value})} placeholder="Second companion name" className="px-3 py-2 rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]"/>}
                    {(rangerAnimalCompanionGranted(draft)||companionKind === 'animal_companion'||secondCompanion) && (
                      <div className="sm:col-span-3 flex flex-wrap gap-4 text-xs text-[#B4BAC6] pt-1">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={livePreview.companions?.some(c=>c.kind==='animal_companion'&&c.isMature)??false}
                            disabled
                            readOnly
                          />
                          <span>Mature Companion (from a Mature … Companion feat: 1 free Stride/Strike if not Commanded)</span>
                        </label>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={rangerAnimalCompanionGranted(draft)?(ANIMAL_COMPANION_PRESETS.find(p=>p.subtype===draft.companionSubtype)?.isMount??false):draft.companionMount}
                            disabled={rangerAnimalCompanionGranted(draft)}
                            onChange={(e) => setDraft({ ...draft, companionMount: e.target.checked })}
                          />
                          <span>Mount Trait (Rideable in Combat)</span>
                        </label>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-white/10 space-y-2 text-xs text-[#B4BAC6]">
                <div className="font-semibold text-[#E5B85C]">Ready to Deploy Summary</div>
                <p>
                  <strong className="text-[#F3F4F6]">{livePreview.name}</strong> — Level {livePreview.level}{' '}
                  {livePreview.ancestry} ({livePreview.heritage}) {livePreview.className}
                  {livePreview.subclass ? ` · ${livePreview.subclass}` : ''} · {livePreview.background} · {livePreview.faction}
                </p>
                <p>
                  Weapons: {livePreview.weapons.map((w) => `${w.name} (${formatMod(w.attackBonus)})`).join(', ')}
                  {livePreview.shield ? ` · Shield: ${livePreview.shield.name}` : ''}
                </p>
                <p>
                  Feats ({livePreview.feats.length}): {livePreview.feats.map((f) => f.name).join(', ')}
                </p>
                {livePreview.companions && livePreview.companions.length > 0 && (
                  <p className="text-[#62C38E]">
                    Partner Attached: {livePreview.companions[0].name} ({livePreview.companions[0].subtype})
                  </p>
                )}
              </div>
            </div>
          )}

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

        {/* Live Character Sheet Preview Rail */}
        <aside className="lg:col-span-4 rounded-xl bg-[#11141B] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-display text-base font-bold text-[#F3F4F6] truncate">
                {livePreview.name}
              </div>
              <div className="text-[11px] text-[#9CA3AF] truncate">
                Lvl {livePreview.level} {livePreview.ancestry} {livePreview.className} · {livePreview.vision} vision
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleClassChange(draft.className)}
              title="Reset stats, gear & spells to recommended class template"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded bg-white/5 hover:bg-white/10 text-[11px] text-[#E5B85C] whitespace-nowrap shrink-0"
            >
              <Wand2 className="w-3 h-3" />
              <span>Recommended</span>
            </button>
          </div>

          {/* Live Core Vitals */}
          <div className="grid grid-cols-3 gap-1.5 text-center">
            {[
              { label: 'HP', val: `${livePreview.maxHp}` },
              { label: 'AC', val: `${livePreview.ac}` },
              { label: 'Speed', val: `${livePreview.speedFt} ft` },
              { label: 'Fort', val: formatMod(livePreview.saves.fortitude) },
              { label: 'Ref', val: formatMod(livePreview.saves.reflex) },
              { label: 'Will', val: formatMod(livePreview.saves.will) },
            ].map((st) => (
              <div key={st.label} className="rounded bg-[#1A1F2B] border border-white/5 py-1.5">
                <div className="text-[10px] text-[#9CA3AF]">{st.label}</div>
                <div className="text-sm font-bold text-[#F3F4F6] tabular-nums">{st.val}</div>
              </div>
            ))}
          </div>

          {/* Live Attribute Modifiers */}
          <div className="grid grid-cols-6 gap-1 text-center">
            {ATTRS.map((a) => (
              <div key={a.key} className="rounded bg-[#1A1F2B] py-1">
                <div className="text-[9px] text-[#9CA3AF]">{a.label}</div>
                <div className="text-xs font-mono font-bold text-[#E5B85C] tabular-nums">
                  {formatMod(liveMods[a.key])}
                </div>
              </div>
            ))}
          </div>

          {/* Live Primary Strike & Spell DC */}
          <div className="pt-2 border-t border-white/10 space-y-1 text-xs">
            <div className="flex justify-between text-[#B4BAC6]">
              <span>Perception</span>
              <span className="font-mono text-[#F3F4F6] tabular-nums">{formatMod(livePreview.perception)}</span>
            </div>
            {livePreview.weapons[0] && (
              <div className="flex justify-between text-[#B4BAC6]">
                <span className="truncate mr-2">{livePreview.weapons[0].name}</span>
                <span className="font-mono text-[#E5B85C] tabular-nums shrink-0">
                  {formatMod(livePreview.weapons[0].attackBonus)} ({livePreview.weapons[0].damageDice}d{livePreview.weapons[0].damageDie}
                  {livePreview.weapons[0].damageBonus >= 0
                    ? `+${livePreview.weapons[0].damageBonus}`
                    : livePreview.weapons[0].damageBonus}
                  )
                </span>
              </div>
            )}
            {livePreview.spellcasters[0] && (
              <div className="flex justify-between text-[#B4BAC6]">
                <span>Spell DC / Atk</span>
                <span className="font-mono text-[#62C38E] tabular-nums">
                  DC {livePreview.spellcasters[0].spellDC} / {formatMod(livePreview.spellcasters[0].attackBonus)}
                </span>
              </div>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
};
