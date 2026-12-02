import React, { useMemo, useState } from 'react';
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
import { ALL_SKILLS, formatMod } from '../lib/pf2eRules';
import {
  ARMOR_CATALOG,
  BUILDER_ANCESTRIES,
  BUILDER_BACKGROUNDS,
  BUILDER_CLASSES,
  CharacterBuilderDraft,
  SHIELD_CATALOG,
  SPELL_POOL_BY_TRADITION,
  WEAPON_CATALOG,
  builderWeaponAccess,
  builderWeaponCategory,
  buildCharacterSheetFromDraft,
  computeDraftAttributes,
  createRecommendedDraft,
  resolveClassTradition,
} from '../lib/pf2eBuilderData';
import { ANIMAL_COMPANION_PRESETS, EIDOLON_PRESETS } from '../lib/pf2eCompanions';
import { CompendiumFeat, listCompendiumFeats, lookupCompendiumFeat, normalizeRulesName } from '../lib/pf2eRulesCompendium';
import { nativeWeaponRank } from '../lib/ancestryWeapons';
import { checkFeatEligibility, contextFromCharacter } from '../lib/rulesFilter';
import { chosenAncestryLanguages, matchesAncestryFeat, matchesAdoptedAncestryFeat, validAncestryBoosts } from '../lib/ancestryRules';
import { assignAncestryFeats, adoptedAccess, commonAdoptionOptions, culturalBonusOptions, isAncientElf, ancientElfOptions, ancientElfDedication, heritageGrantedFeats, heritageSkillRanks, isSkilledHuman, isVersatileHuman, validHeritageGeneralFeat } from '../lib/ancestryProgression';
import { heritageCantripSpec, heritageCantripOptions, resolveHeritageCantrip, type InnateTradition } from '../lib/ancestryEffects';
import { energizedFontPrerequisite } from '../lib/ancestryActions';
import { ancestryLoreGrants, naturalSkillGrants, adaptedCantripOptions, adaptedCantripPlan, validObsessionLore, hasAncestryFeat, ancestryTrainingPlan, ancestryChoiceKinds, ancestryChoiceTradition, ancestryMagicOptions, bonusFeatOptions, resolveBonusFeat } from '../lib/ancestryFeats';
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

interface CharacterBuilderProps {
  onCreate: (char: CharacterSheet) => void;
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

export const CharacterBuilder: React.FC<CharacterBuilderProps> = ({ onCreate, onCancel, freeArchetype = false }) => {
  const [step, setStep] = useState<BuilderStep>(1);
  const [draft, setDraft] = useState<CharacterBuilderDraft>(() => createRecommendedDraft('Fighter', 2));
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
  const languagePlan=chosenAncestryLanguages(draft.ancestryName,liveMods.int,draft.ancestryLanguages,(draft.ancestryOtherLanguages??'').split(','),draft.heritageName);
  const livePreview = useMemo(() => buildCharacterSheetFromDraft(draft), [draft]);
  const builderCtx = useMemo(() => contextFromCharacter(livePreview), [livePreview]);

  const requiredAncestryFree = draft.useAlternateAncestryBoosts ? 2 : selectedAncestry.freeBoosts;
  const baseLockedSkills = useMemo(
    () => new Set<SkillKey>([...selectedClass.autoSkills, selectedBackground.trainedSkill]),
    [selectedClass, selectedBackground]
  );
  const heritageRanks=heritageSkillRanks(draft.ancestryName,draft.heritageName,draft.level,draft.heritageSkill);
  const heritageSkillKeys=Object.keys(heritageRanks) as SkillKey[];
  const adopted=adoptedAccess(draft.ancestryName,draft.heritageName,draft.level,draft.selectedFeats,draft.adoptedAncestry,draft.adoptedApprovedFeats,draft.heritageGeneralFeat,draft.ancestryFeatChoices?.['General Training']);
  const paragon=draft.level>=3&&draft.selectedFeats.some(n=>normalizeRulesName(n)==='ancestral paragon');
  const ancestryProgress=assignAncestryFeats(draft.selectedFeats,draft.ancestryName,draft.heritageName,draft.level,lookupCompendiumFeat,{adopted,paragon,culturalBonus:draft.culturalBonusFeat});
  const culturalActive=ancestryProgress.assigned.some(a=>normalizeRulesName(a.feat.n)==='cultural adaptability');
  const cultural=ancestryProgress.culturalGrant;
  const adoptionRequested=culturalActive||[...draft.selectedFeats,draft.heritageGeneralFeat??'',draft.ancestryFeatChoices?.['General Training']??''].some(n=>normalizeRulesName(n)==='adopted ancestry');
  const adoptionFeats=adopted?draft.selectedFeats.filter(n=>{const hit=lookupCompendiumFeat(n);return hit?.c==='ancestry'&&!matchesAncestryFeat(hit.t,draft.ancestryName,draft.heritageName)&&matchesAdoptedAncestryFeat(hit.t,adopted.name);}):[];
  const adoptionComplete=(!adoptionRequested||!!adopted)&&(!draft.selectedFeats.some(n=>normalizeRulesName(n)==='ancestral paragon')||paragon);
  const ancestryPicks=[...ancestryProgress.assigned,...(cultural?[cultural]:[])].map(a=>({name:a.name}));
  const loreGrants=ancestryLoreGrants(ancestryPicks,draft.level,liveMods.int,draft.obsessionLore);
  const training=ancestryTrainingPlan(baseLockedSkills,heritageSkillKeys,loreGrants.flatMap(l=>l.skills));
  const natural=naturalSkillGrants(ancestryPicks,draft.naturalSkillChoices,[...training.locked,...draft.trainedSkills]);
  const lockedSkills=new Set([...training.locked,...natural.skills]);
  const obsessionActive=hasAncestryFeat(ancestryPicks,'Gnome Obsession');
  const ancientActive=isAncientElf(draft.ancestryName,draft.heritageName);
  const ancientChoice=ancientElfDedication(draft.ancestryName,draft.heritageName,draft.className,draft.ancientElfDedication);
  const adapted=adaptedCantripPlan(ancestryPicks,tradition,selectedClass.castingType,draft.selectedCantrips,draft.adaptedCantrip,draft.adaptedCantripReplacement);
  const maxExtraTrainedSkills=Math.max(1,selectedClass.baseTrainedSkills+Math.max(0,liveMods.int)+training.replacements);
  const innateSpec=heritageCantripSpec(draft.ancestryName,draft.heritageName);
  const innateTradition=innateSpec?.traditions.length===1?innateSpec.traditions[0]:draft.heritageCantripTradition;
  const innateOptions=useMemo(()=>innateTradition?heritageCantripOptions(innateTradition):[],[innateTradition]);
  const innateComplete=!innateSpec||!!resolveHeritageCantrip(draft.ancestryName,draft.heritageName,innateTradition,draft.heritageCantrip);
  const skilledHuman=isSkilledHuman(draft.ancestryName,draft.heritageName);
  const versatileHuman=isVersatileHuman(draft.ancestryName,draft.heritageName);
  const grantedHeritageFeats=heritageGrantedFeats(draft.ancestryName,draft.heritageName);
  const generalChoices=useMemo(()=>listCompendiumFeats(f=>f.l===1&&f.t.includes('general')&&!f.t.includes('archetype')).sort((a,b)=>a.n.localeCompare(b.n)),[]);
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
      heritageSkill: prev.heritageSkill,
      heritageGeneralFeat: prev.heritageGeneralFeat,
      naturalSkillChoices: prev.naturalSkillChoices,
      obsessionLore: prev.obsessionLore,
      ancientElfDedication: undefined,
      adaptedCantrip: undefined,
      adaptedCantripReplacement: undefined,
      heritageCantrip: prev.heritageCantrip,
      heritageCantripTradition: prev.heritageCantripTradition,
      selectedFeats: [...rec.selectedFeats,...prev.selectedFeats.filter(n=>lookupCompendiumFeat(n)?.c==='ancestry')],
      ancestryFeatChoices: prev.ancestryFeatChoices,
      ancestryLanguages: prev.ancestryLanguages,
      ancestryOtherLanguages: prev.ancestryOtherLanguages,
      adoptedAncestry: prev.adoptedAncestry,
      adoptedApprovedFeats: prev.adoptedApprovedFeats,
      culturalBonusFeat: prev.culturalBonusFeat,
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
      heritageSkill: undefined,
      heritageGeneralFeat: undefined,
      ancientElfDedication: undefined,
      naturalSkillChoices: [],
      obsessionLore: undefined,
      adaptedCantrip: undefined,
      adaptedCantripReplacement: undefined,
      heritageCantrip: undefined,
      heritageCantripTradition: undefined,
      adoptedAncestry: undefined,
      adoptedApprovedFeats: [],
      culturalBonusFeat: undefined,
      ancestryLanguages: [],
      ancestryOtherLanguages: '',
      ancestryFeatChoices: undefined,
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

  const toggleFeat = (featName: string) => {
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
    setDraft((prev) => ({
      ...prev,
      selectedFeats: Array.from(new Set([...prev.selectedFeats, clean])),
    }));
    setCustomFeatInput('');
  };

  const faSlots = freeArchetype ? Math.floor(Math.min(20, Math.max(1, draft.level)) / 2) : 0;
  const faFeats = (draft.freeArchetypeFeats ?? []).slice(0, faSlots);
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
    if (faFeats.length === 0 && !/\bdedication\b/i.test(name)) {
      setFaError('Your first free archetype feat must be a dedication feat.');
      return;
    }
    if (hit && hit.l > nextSlotLevel) {
      setFaError(`${name} is a level ${hit.l} feat; this slot is level ${nextSlotLevel}.`);
      return;
    }
    if (hit && !hit.t.includes('archetype')) {
      setFaError(`${name} isn't an archetype feat.`);
      return;
    }
    if (faFeats.some((f) => normalizeRulesName(f) === normalizeRulesName(name))) {
      setFaError(`${name} is already chosen.`);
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

  const invalidAncestryFeats=ancestryProgress.rejected;
  const generalChoice=validHeritageGeneralFeat(draft.heritageGeneralFeat);
  const heritageFeatContext={...builderCtx,owned:new Set(builderCtx.owned)};
  if(generalChoice)heritageFeatContext.owned.delete(normalizeRulesName(generalChoice.n));
  const duplicateGeneral=generalChoice&&[...draft.selectedFeats,...selectedClass.autoFeats,selectedBackground.bonusFeat].some(n=>normalizeRulesName(n)===normalizeRulesName(generalChoice.n));
  const heritageChoiceComplete=innateComplete&&(!skilledHuman||(!!draft.heritageSkill&&!baseLockedSkills.has(draft.heritageSkill)))&&(!versatileHuman||(!!generalChoice&&!duplicateGeneral&&checkFeatEligibility(generalChoice,heritageFeatContext,{slotLevel:1}).status!=='blocked'));
  const activeAncestryChoices=ancestryChoiceKinds(ancestryPicks);
  const bonusNames=new Set<string>();
  const ancestryChoicesComplete=activeAncestryChoices.every(kind=>{const value=draft.ancestryFeatChoices?.[kind];const trad=ancestryChoiceTradition(kind,draft.heritageName==='Wellspring Gnome'?draft.heritageCantripTradition:undefined);if(trad)return !!value&&ancestryMagicOptions(kind,trad).some(s=>s.n===value);const feat=resolveBonusFeat(kind,value,draft.className);if(!feat)return false;const key=normalizeRulesName(feat.n);if(bonusNames.has(key)||[...draft.selectedFeats,...selectedClass.autoFeats,selectedBackground.bonusFeat,...grantedHeritageFeats,draft.heritageGeneralFeat??''].some(n=>normalizeRulesName(n)===key))return false;bonusNames.add(key);const ctx={...builderCtx,owned:new Set(builderCtx.owned)};ctx.owned.delete(key);return checkFeatEligibility(feat,ctx,{slotLevel:1}).status!=='blocked';});
  const ancientCtx={...builderCtx,owned:new Set(builderCtx.owned)};if(ancientChoice)ancientCtx.owned.delete(normalizeRulesName(ancientChoice.n));
  const ancientComplete=!ancientActive||!!ancientChoice&&![...draft.selectedFeats,...(draft.freeArchetypeFeats??[])].some(n=>normalizeRulesName(n)===normalizeRulesName(ancientChoice.n))&&checkFeatEligibility(ancientChoice,ancientCtx,{slotLevel:2,ignoreDedicationLock:true}).status!=='blocked';
  const extraAncestryChoicesComplete=natural.complete&&(!obsessionActive||!!validObsessionLore(draft.obsessionLore))&&adapted.complete&&ancientComplete;
  const fontComplete=!hasAncestryFeat(ancestryPicks,'Energized Font')||energizedFontPrerequisite(livePreview);
  const culturalContext={...builderCtx,owned:new Set(builderCtx.owned)};if(cultural)culturalContext.owned.delete(normalizeRulesName(cultural.name));
  const culturalComplete=!culturalActive||!!cultural&&checkFeatEligibility(cultural.feat,culturalContext,{slotLevel:cultural.slotLevel}).status!=='blocked';
  const ancestryComplete=culturalComplete&&fontComplete&&extraAncestryChoicesComplete&&ancestryProgress.remaining===0&&!invalidAncestryFeats.length&&heritageChoiceComplete&&ancestryChoicesComplete&&adoptionComplete&&languagePlan.remaining===0;
  const fighterGroup=draft.fighterWeaponGroup??WEAPON_CATALOG.find(w=>w.id===draft.primaryWeaponId)?.group??'brawling';
  const permittedWeapons=WEAPON_CATALOG.filter(w=>builderWeaponAccess(w,livePreview.feats,draft.gmWeaponAccess));
  const equipmentComplete=[draft.primaryWeaponId,draft.secondaryWeaponId].every(id=>!id||permittedWeapons.some(w=>w.id===id));
  const weaponLabel=(w:typeof WEAPON_CATALOG[number])=>{const rank=nativeWeaponRank(draft.className,draft.subclassName,draft.level,{...w,category:builderWeaponCategory(w)},livePreview.feats,fighterGroup);return ['Untrained','Trained','Expert','Master','Legendary'][rank/2];};
  const ancestryBoostsComplete = validAncestryBoosts(draft.ancestryFreeBoosts, draft.useAlternateAncestryBoosts ? [] : selectedAncestry.fixedBoosts, requiredAncestryFree).length === requiredAncestryFree;
  const handleFinish = () => {
    if (!ancestryBoostsComplete || !ancestryComplete || !equipmentComplete) return;
    const built = buildCharacterSheetFromDraft(draft);
    onCreate(built);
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
            Build a Pathfinder agent in the Lodge. Uncommon/rare access and unautomated ancestry or heritage effects require GM review.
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

      {(!ancestryBoostsComplete || !ancestryComplete || !equipmentComplete) && (
        <p role="alert" className="text-xs text-amber-300">
          {!equipmentComplete && 'Select accessible equipment or record GM approval. '}
          {!ancestryBoostsComplete && 'Complete your distinct ancestry boosts in the attributes step. '}
          {invalidAncestryFeats.length > 0 && ('Remove or reorder invalid ancestry feat picks: ' + invalidAncestryFeats.join(', ') + '. ')}
          {ancestryProgress.remaining>0 && ('Choose '+ancestryProgress.remaining+' remaining ancestry feat(s) in Skills & Feats. ')}
          {!extraAncestryChoicesComplete && 'Complete Natural Skill, Gnome Obsession, Ancient Elf or Adapted Cantrip choices as applicable. '}
          {!heritageChoiceComplete && 'Complete the heritage choice in Skills & Feats. '}
          {!ancestryChoicesComplete && 'Complete ancestry feat bonus choices in Skills & Feats. '}
          {!culturalComplete && 'Complete the Cultural Adaptability bonus ancestry feat. '}
          {!fontComplete && 'Energized Font requires a focus pool and Gnome innate magic sharing a focus spell tradition. '}
          {!adoptionComplete && 'Choose an eligible adopted ancestry; Ancestral Paragon requires level 3. '}
          {languagePlan.remaining>0&&'Choose '+languagePlan.remaining+' more starting languages in Skills & Feats. '}
        </p>
      )}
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
                        {a.name} ({a.hp} HP · {a.speedFt} ft){a.rarity && a.rarity !== 'common' ? ' · ' + a.rarity : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Heritage</label>
                  <select
                    value={draft.heritageName}
                    onChange={(e) => setDraft({ ...draft, heritageName: e.target.value, heritageSkill: undefined, heritageGeneralFeat: undefined, ancientElfDedication: undefined, heritageCantrip: undefined, heritageCantripTradition: undefined })}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    {selectedAncestry.heritages.map((h) => (
                      <option key={h.name} value={h.name}>
                        {h.name}{h.rarity && h.rarity !== 'common' ? ' · ' + h.rarity : ''}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-[#9CA3AF] mt-1">
                    {selectedAncestry.heritages.find((h) => h.name === draft.heritageName)?.note}
                  </p>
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

              {/* Story Identity Fields (woven into campaign dialogues & recaps) */}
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
                    Subclass / Order / Racket / Eidolon
                  </label>
                  <select
                    value={draft.subclassName}
                    onChange={(e) => {
                      const sub = e.target.value;
                      const nextTrad = resolveClassTradition(selectedClass, sub);
                      const pool = nextTrad ? SPELL_POOL_BY_TRADITION[nextTrad] : null;
                      setDraft((prev) => ({
                        ...prev,
                        subclassName: sub,
                        companionSubtype: selectedClass.name === 'Summoner' ? sub : prev.companionSubtype,
                        attachCompanion: sub.includes('Animal Order') ? true : prev.attachCompanion,
                        selectedCantrips: pool ? pool.cantrips.slice(0, 5) : prev.selectedCantrips,
                        selectedRank1Spells: pool ? pool.rank1.slice(0, selectedClass.isBoundedCaster ? 2 : 3) : prev.selectedRank1Spells,
                      }));
                    }}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    {selectedClass.subclasses.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Class Key Attribute (+1)</label>
                  <select
                    value={draft.keyAbility}
                    onChange={(e) => setDraft({ ...draft, keyAbility: e.target.value as AttributeKey })}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6] uppercase"
                  >
                    {selectedClass.keyAbilities.map((ka) => (
                      <option key={ka} value={ka}>{ka.toUpperCase()}</option>
                    ))}
                  </select>
                </div>
              </div>

              <p className="text-xs text-[#B4BAC6]">
                {selectedClass.roleSummary}
              </p>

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
              <div className="rounded-md border border-white/15 p-3 space-y-2">
                <p className="text-xs font-semibold text-[#E5B85C]">Ancestry feat slots</p>
                {ancestryProgress.slots.map((level,i)=>(
                  <div key={level} className="flex items-center justify-between text-xs">
                    <span>Level {level}{level===3?' · Ancestral Paragon (1st-level feat)':''}</span>
                    <span>{ancestryProgress.assigned[i]?.name??'Not selected'}</span>
                  </div>
                ))}
                <p className="text-[11px] text-[#9CA3AF]">Use the feat browser below (Ancestry filter). Picks fill slots in order; remove and re-add to change order. Complex prerequisites and repeatable feat choices require GM review.</p>
                {adoptionRequested&&<div className="space-y-2 text-xs"><label className="block">Adopted Ancestry (common ancestries; GM access needed for others)<select value={draft.adoptedAncestry??''} onChange={e=>setDraft(prev=>({...prev,adoptedAncestry:e.target.value||undefined,adoptedApprovedFeats:[],culturalBonusFeat:undefined}))} className="mt-1 block w-full bg-[#11141B] border border-white/15 rounded p-2"><option value="">Choose ancestry</option>{commonAdoptionOptions(draft.ancestryName,draft.heritageName).map(n=><option key={n}>{n}</option>)}</select></label><p className="text-[#9CA3AF]">Approval does not change your ancestry, senses, size, or heritage. Each adopted feat must be checked for physiology and level.</p>{adoptionFeats.map(n=><label key={n} className="flex gap-2 items-center"><input type="checkbox" checked={draft.adoptedApprovedFeats?.includes(n)??false} onChange={e=>setDraft(prev=>({...prev,adoptedApprovedFeats:e.target.checked?[...new Set([...(prev.adoptedApprovedFeats??[]),n])]:prev.adoptedApprovedFeats?.filter(x=>x!==n)}))}/>GM approved {n}</label>)}</div>}
                {culturalActive&&<div className="space-y-1 text-xs"><label className="block">Cultural Adaptability — bonus level-1 ancestry feat<select value={draft.culturalBonusFeat??''} onChange={e=>setDraft(prev=>({...prev,culturalBonusFeat:e.target.value||undefined}))} className="mt-1 block w-full bg-[#11141B] border border-white/15 rounded p-2"><option value="">Choose bonus feat</option>{culturalBonusOptions(adopted,draft.selectedFeats).map(f=><option key={f.n} value={f.n}>{f.n}</option>)}</select></label>{draft.culturalBonusFeat&&<label className="flex gap-2"><input type="checkbox" checked={draft.adoptedApprovedFeats?.includes(draft.culturalBonusFeat)??false} onChange={e=>setDraft(prev=>({...prev,adoptedApprovedFeats:e.target.checked?[...new Set([...(prev.adoptedApprovedFeats??[]),prev.culturalBonusFeat!])]:prev.adoptedApprovedFeats?.filter(n=>n!==prev.culturalBonusFeat)}))}/>GM approved bonus feat physiology and access</label>}</div>}
                {ancientActive&&<label className="block text-xs">Ancient Elf — level-1 multiclass dedication (other prerequisites still apply)<select value={draft.ancientElfDedication??''} onChange={e=>setDraft(prev=>({...prev,ancientElfDedication:e.target.value||undefined}))} className="mt-1 block w-full bg-[#11141B] border border-white/15 rounded p-2"><option value="">Select dedication</option>{ancientElfOptions(draft.className).map(f=><option key={f.n} value={f.n}>{f.n}{f.pre?' — '+f.pre:''}</option>)}</select><span className="text-[11px] text-[#9CA3AF]">Age and other eligibility require GM review; some dedication effects remain manual.</span></label>}
                {natural.active&&<div className="space-y-1"><p className="text-xs text-[#62C38E]">Natural Skill: choose two otherwise untrained skills.</p>{[0,1].map(index=><select key={index} value={draft.naturalSkillChoices?.[index]??''} onChange={e=>setDraft(prev=>{const next=[...(prev.naturalSkillChoices??[])];next[index]=e.target.value as SkillKey;return {...prev,naturalSkillChoices:next};})} className="block w-full bg-[#11141B] border border-white/15 rounded p-2 text-xs"><option value="">Choose skill {index+1}</option>{ALL_SKILLS.filter(s=>!training.locked.has(s.key)&&!draft.trainedSkills.includes(s.key)&&!draft.naturalSkillChoices?.some((k,i)=>i!==index&&k===s.key)).map(s=><option key={s.key} value={s.key}>{s.label}</option>)}</select>)}</div>}
                {obsessionActive&&<label className="block text-xs">Gnome Obsession — chosen Lore (Additional Lore and Assurance)<input value={draft.obsessionLore??''} onChange={e=>setDraft(prev=>({...prev,obsessionLore:e.target.value}))} placeholder="e.g. Architecture" className="mt-1 block w-full bg-[#11141B] border border-white/15 rounded p-2"/></label>}
                {adapted.active&&<div className="space-y-1 text-xs"><p>Adapted Cantrip — from another tradition, cast as your class tradition.</p>{tradition&&selectedClass.castingType?<><select value={draft.adaptedCantrip??''} onChange={e=>setDraft(prev=>({...prev,adaptedCantrip:e.target.value||undefined}))} className="block w-full bg-[#11141B] border border-white/15 rounded p-2"><option value="">Choose cantrip</option>{adaptedCantripOptions(tradition).map(s=><option key={s.n} value={s.n}>{s.n}</option>)}</select>{selectedClass.castingType==='spontaneous'&&<select value={draft.adaptedCantripReplacement??''} onChange={e=>setDraft(prev=>({...prev,adaptedCantripReplacement:e.target.value||undefined}))} className="block w-full bg-[#11141B] border border-white/15 rounded p-2"><option value="">Choose repertoire cantrip to replace</option>{draft.selectedCantrips.map(n=><option key={n}>{n}</option>)}</select>}</>:<p className="text-amber-300">Requires a spellcasting class tradition.</p>}</div>}
                {loreGrants.map(l=><p key={l.name} className="text-xs text-[#62C38E]">{l.name}: {l.skills.join(' & ')} trained; Lore proficiency +{l.profRank}. Duplicate training adds a free skill pick.</p>)}
                {activeAncestryChoices.map(kind=>{const trad=ancestryChoiceTradition(kind,draft.heritageName==='Wellspring Gnome'?draft.heritageCantripTradition:undefined);const options=trad?ancestryMagicOptions(kind,trad):bonusFeatOptions(kind,draft.className).sort((a,b)=>a.n.localeCompare(b.n));return <label key={kind} className="block text-xs">{kind} — choose {trad?trad+(kind==='Otherworldly Acumen'?' rank 2 spell':' cantrip'):'bonus feat'}<select value={draft.ancestryFeatChoices?.[kind]??''} onChange={e=>setDraft(prev=>({...prev,ancestryFeatChoices:{...prev.ancestryFeatChoices,[kind]:e.target.value||undefined}}))} className="mt-1 block w-full bg-[#11141B] border border-white/15 rounded p-2"><option value="">Select</option>{options.map(opt=><option key={opt.n} value={opt.n}>{opt.n}</option>)}</select></label>;})}
                {grantedHeritageFeats.length>0&&<p className="text-xs text-[#62C38E]">Heritage grants: {grantedHeritageFeats.join(', ')}</p>}
                {innateSpec&&<div className="space-y-2 text-xs">
                  <p className="text-[#62C38E]">Innate cantrip · Charisma · at will</p>
                  {innateSpec.fixed?<p>{innateSpec.fixed} ({innateTradition})</p>:<>
                    {innateSpec.traditions.length>1&&<label className="block">Tradition
                      <select value={innateTradition??''} onChange={e=>setDraft(prev=>({...prev,heritageCantripTradition:(e.target.value||undefined) as InnateTradition|undefined,heritageCantrip:undefined}))} className="mt-1 block w-full bg-[#11141B] border border-white/15 rounded p-2">
                        <option value="">Select tradition</option>{innateSpec.traditions.map(t=><option key={t} value={t}>{t}</option>)}
                      </select>
                    </label>}
                    <label className="block">Cantrip
                      <select value={draft.heritageCantrip??''} disabled={!innateTradition} onChange={e=>setDraft(prev=>({...prev,heritageCantrip:e.target.value||undefined}))} className="mt-1 block w-full bg-[#11141B] border border-white/15 rounded p-2">
                        <option value="">Select cantrip</option>{innateOptions.map(s=><option key={s.n} value={s.n}>{s.n}</option>)}
                      </select>
                    </label>
                  </>}
                  <p className="text-[11px] text-[#9CA3AF]">Automatically heightened. Spell-specific effects and Fey-Touched daily changes may need manual review.</p>
                </div>}
                {skilledHuman&&<label className="block text-xs">Skilled Human: choose a skill (expert at level 5)
                  <select value={draft.heritageSkill??''} onChange={e=>{const skill=e.target.value as SkillKey;setDraft(prev=>({...prev,heritageSkill:skill||undefined,trainedSkills:prev.trainedSkills.filter(k=>k!==skill)}));}} className="mt-1 block w-full bg-[#11141B] border border-white/15 rounded p-2">
                    <option value="">Select skill</option>
                    {ALL_SKILLS.filter(s=>!baseLockedSkills.has(s.key)).map(s=><option key={s.key} value={s.key}>{s.label}</option>)}
                  </select>
                </label>}
                {versatileHuman&&<label className="block text-xs">Versatile Human: choose a 1st-level general feat
                  <select value={draft.heritageGeneralFeat??''} onChange={e=>setDraft(prev=>({...prev,heritageGeneralFeat:e.target.value||undefined}))} className="mt-1 block w-full bg-[#11141B] border border-white/15 rounded p-2">
                    <option value="">Select feat</option>
                    {generalChoices.map(f=><option key={f.n} value={f.n}>{f.n}{f.pre?' — '+f.pre:''}</option>)}
                  </select>
                  <span className="block text-[11px] text-[#9CA3AF]">Prerequisites must be met at level 1; complex requirements need review.</span>
                </label>}
              </div>
              <div className="p-2 rounded border border-white/10 space-y-2 text-xs">
                <strong className="text-[#E5B85C]">Starting languages · {languagePlan.selected.length}/{languagePlan.count} additional</strong>
                <p className="text-[#B4BAC6]">Automatic: {languagePlan.base.join(', ')}{languagePlan.selected.length?' · Chosen: '+languagePlan.selected.join(', '):''}</p>
                {languagePlan.count>0&&<><div className="flex flex-wrap gap-1">{languagePlan.allowed.map(n=>{const checked=(draft.ancestryLanguages??[]).includes(n);return <button key={n} type="button" aria-pressed={checked} disabled={!checked&&languagePlan.remaining===0} onClick={()=>setDraft(prev=>({...prev,ancestryLanguages:checked?(prev.ancestryLanguages??[]).filter(x=>x!==n):[...(prev.ancestryLanguages??[]),n]}))} className={'px-2 py-2 rounded border disabled:opacity-40 '+(checked?'border-[#62C38E] bg-[#62C38E]/20':'border-white/15 bg-white/5')}>{n}</button>;})}</div><label className="block">Other languages (comma-separated; GM access required)<input value={draft.ancestryOtherLanguages??''} onChange={e=>setDraft(prev=>({...prev,ancestryOtherLanguages:e.target.value}))} className="mt-1 block w-full p-2 rounded bg-[#11141B] border border-white/15" placeholder="GM-approved language"/></label></>}
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#E5B85C]">
                    Trained Skills ({extraTrainedCount} / {maxExtraTrainedSkills} Free Picks Used)
                  </span>
                  <span className="text-[11px] text-[#9CA3AF]">Class &amp; Background skills auto-locked</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {ALL_SKILLS.map((sk) => {
                    const isLocked = lockedSkills.has(sk.key);
                    const isTrained = isLocked || draft.trainedSkills.includes(sk.key);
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

              <div className="pt-2 border-t border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#E5B85C]">
                    Class, Ancestry &amp; General Feats (some require manual adjudication)
                  </span>
                  <span className="text-[11px] text-[#9CA3AF] tabular-nums">
                    {draft.selectedFeats.length} selected + {selectedClass.autoFeats.length + 1} automatic
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Array.from(new Set([...selectedClass.recommendedFeats, ...QUICK_GENERAL_FEATS])).map((featName) => {
                    const active = draft.selectedFeats.includes(featName);
                    return (
                      <button
                        key={featName}
                        type="button"
                        onClick={() => toggleFeat(featName)}
                        className={`px-3 py-2.5 min-h-[44px] rounded-md border text-left text-xs flex items-center justify-between transition-colors ${
                          active
                            ? 'bg-[#D4A24C]/20 border-[#D4A24C] text-[#F3F4F6] font-semibold'
                            : 'bg-[#11141B] border-white/10 text-[#B4BAC6] hover:border-white/25'
                        }`}
                      >
                        <span>{featName}</span>
                        {active && <Check className="w-3.5 h-3.5 text-[#E5B85C] shrink-0" />}
                      </button>
                    );
                  })}
                </div>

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
                            poolFilter={faFeats.length === 0 ? isDedicationFeat : isArchetypeFeat}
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
            </div>
          )}

          {/* STEP 4: Weapons, Armor, Shield & Spells */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="flex gap-2 text-xs items-center mb-2"><input type="checkbox" checked={draft.gmWeaponAccess??false} onChange={e=>setDraft(prev=>({...prev,gmWeaponAccess:e.target.checked}))}/> GM-approved uncommon weapon access</label>
                  {draft.className==='Fighter'&&draft.level>=5&&<label className="block text-xs mb-2">Weapon Mastery group<select value={fighterGroup} onChange={e=>setDraft(prev=>({...prev,fighterWeaponGroup:e.target.value as typeof fighterGroup}))} className="w-full p-2 rounded bg-[#11141B] border border-white/15">{Array.from(new Set(WEAPON_CATALOG.map(w=>w.group))).map(g=><option key={g}>{g}</option>)}</select></label>}
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Primary Weapon</label>
                  <select
                    value={draft.primaryWeaponId}
                    onChange={(e) => setDraft({ ...draft, primaryWeaponId: e.target.value })}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    {permittedWeapons.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} (1d{w.die} {w.damageType}{w.isRanged ? ` · ${w.rangeIncrementFt} ft` : ''}) · {weaponLabel(w)}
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
                    {permittedWeapons.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} (1d{w.die} {w.damageType}) · {weaponLabel(w)}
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

              {/* Tradition Spell Picker (if spellcaster) */}
              {tradition && selectedClass.castingType && (
                <div className="pt-3 border-t border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#E5B85C] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span className="capitalize">{tradition} Spells ({selectedClass.castingType})</span>
                    </span>
                    <span className="text-[11px] text-[#9CA3AF] tabular-nums">
                      Spell DC {livePreview.spellcasters[0]?.spellDC} · Atk {formatMod(livePreview.spellcasters[0]?.attackBonus ?? 0)}
                    </span>
                  </div>

                  {SPELL_PICK_ROWS.filter((row) => row.rank <= maxSpellRank).map((row) => {
                    const selected = draft[row.field] ?? [];
                    const pool = Array.from(new Set([...(row.pool ? SPELL_POOL_BY_TRADITION[tradition][row.pool] : []), ...selected]));
                    return (
                      <div key={row.rank} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[#9CA3AF]">
                            {row.rank === 0 ? 'Cantrips' : `Rank ${row.rank} Spells`} ({selected.length}/{row.max} picked)
                          </span>
                          <button
                            type="button"
                            onClick={() => setSpellBrowserRank(spellBrowserRank === row.rank ? null : row.rank)}
                            className="text-[11px] text-[#E5B85C] hover:underline"
                          >
                            {spellBrowserRank === row.rank ? 'Close browser' : `Browse all ${tradition} ${row.rank === 0 ? 'cantrips' : `rank ${row.rank}`}`}
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {pool.map((sp) => {
                            const on = selected.includes(sp);
                            return (
                              <button
                                key={sp}
                                type="button"
                                onClick={() =>
                                  setDraft((prev) => ({ ...prev, [row.field]: toggleInList(prev[row.field] ?? [], sp, row.max) }))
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
                            ownedNames={selected}
                            pickLabel={selected.length >= row.max ? 'Swap in' : 'Add'}
                            onPick={(sp) =>
                              setDraft((prev) => ({ ...prev, [row.field]: toggleInList(prev[row.field] ?? [], sp.n, row.max) }))
                            }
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
                {hasAncestryFeat(ancestryPicks,'Animal Accomplice')&&<p className="text-xs text-[#62C38E]">Animal Accomplice grants a familiar automatically. Select Familiar below to name it, or keep a separate class companion.</p>}
                <label className="inline-flex items-center gap-2.5 text-sm font-medium text-[#F3F4F6] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.attachCompanion}
                    onChange={(e) => setDraft({ ...draft, attachCompanion: e.target.checked })}
                  />
                  <span>Include Animal Companion, Summoner Eidolon, or Familiar</span>
                </label>

                {draft.attachCompanion && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    <select
                      value={draft.companionKind}
                      onChange={(e) => {
                        const k = e.target.value as CompanionKind;
                        setDraft((prev) => ({
                          ...prev,
                          companionKind: k,
                          companionSubtype:
                            k === 'eidolon'
                              ? EIDOLON_PRESETS[0].subtype
                              : k === 'animal_companion'
                              ? ANIMAL_COMPANION_PRESETS[0].subtype
                              : 'Familiar',
                        }));
                      }}
                      className="px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]"
                    >
                      <option value="animal_companion">Animal Companion</option>
                      <option value="eidolon">Summoner Eidolon</option>
                      <option value="familiar">Familiar (Tiny Minion)</option>
                    </select>

                    {draft.companionKind !== 'familiar' && (
                      <select
                        value={draft.companionSubtype}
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
                        {(draft.companionKind === 'eidolon' ? EIDOLON_PRESETS : ANIMAL_COMPANION_PRESETS).map((p) => (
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

                    {draft.companionKind === 'animal_companion' && (
                      <div className="sm:col-span-3 flex flex-wrap gap-4 text-xs text-[#B4BAC6] pt-1">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.companionMature}
                            onChange={(e) => setDraft({ ...draft, companionMature: e.target.checked })}
                          />
                          <span>Mature Companion (1 free Stride/Strike if not Commanded)</span>
                        </label>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.companionMount}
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
                disabled={!ancestryBoostsComplete || !ancestryComplete || !equipmentComplete}
                title={!ancestryBoostsComplete || !ancestryComplete ? 'Complete ancestry and heritage choices first' : undefined}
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
