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
  buildCharacterSheetFromDraft,
  computeDraftAttributes,
  createRecommendedDraft,
  resolveClassTradition,
} from '../lib/pf2eBuilderData';
import { ANIMAL_COMPANION_PRESETS, EIDOLON_PRESETS } from '../lib/pf2eCompanions';
import {
  isCoreCommonFeat,
  listCompendiumFeats,
  lookupCompendiumFeat,
  normalizeRulesName,
} from '../lib/pf2eRulesCompendium';

const byName = (a: string, b: string) => a.localeCompare(b);
const ALL_FEAT_NAMES: string[] = listCompendiumFeats().map((f) => f.n).sort(byName);
const CORE_FEAT_NAMES: string[] = listCompendiumFeats(isCoreCommonFeat).map((f) => f.n).sort(byName);
const ARCHETYPE_FEATS = listCompendiumFeats((f) => f.t.includes('archetype'));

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
  /** Off: suggest only common feats from Player Core 1 & 2. On: every feat in the compendium. */
  const [showAllFeats, setShowAllFeats] = useState(false);
  const featSuggestions = showAllFeats ? ALL_FEAT_NAMES : CORE_FEAT_NAMES;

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
  const livePreview = useMemo(() => buildCharacterSheetFromDraft(draft), [draft]);

  const requiredAncestryFree = draft.useAlternateAncestryBoosts ? 2 : selectedAncestry.freeBoosts;
  const maxExtraTrainedSkills = Math.max(
    1,
    selectedClass.baseTrainedSkills + Math.max(0, liveMods.int) + (draft.heritageName === 'Skilled Human' ? 1 : 0)
  );
  const lockedSkills = useMemo(
    () => new Set<SkillKey>([...selectedClass.autoSkills, selectedBackground.trainedSkill]),
    [selectedClass, selectedBackground]
  );
  const extraTrainedCount = draft.trainedSkills.filter((k) => !lockedSkills.has(k)).length;
  const maxSpellRank = Math.min(3, Math.ceil(draft.level / 2));

  const handleClassChange = (newClassName: string) => {
    const rec = createRecommendedDraft(newClassName, draft.level);
    setDraft((prev) => ({
      ...rec,
      name: prev.name,
      level: prev.level,
      faction: prev.faction,
      ancestryName: prev.ancestryName,
      heritageName: prev.heritageName,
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

  const handleAddCustomFeat = () => {
    const clean = customFeatInput.trim();
    if (!clean) return;
    setDraft((prev) => ({
      ...prev,
      selectedFeats: Array.from(new Set([...prev.selectedFeats, clean])),
    }));
    setCustomFeatInput('');
  };

  const faSlots = freeArchetype ? Math.floor(Math.min(10, Math.max(1, draft.level)) / 2) : 0;
  const faFeats = (draft.freeArchetypeFeats ?? []).slice(0, faSlots);
  const faDedications = faFeats.filter((f) => /\bdedication\b/i.test(f));
  // Suggest dedications, plus feats whose prerequisites name a chosen dedication.
  const faOptions = useMemo(() => {
    const nextSlotLevel = (faFeats.length + 1) * 2;
    const chosenLower = faDedications.map((d) => d.toLowerCase());
    return ARCHETYPE_FEATS.filter((f) => {
      if (!showAllFeats && !isCoreCommonFeat(f)) return false;
      if (f.l > nextSlotLevel) return false;
      if (faFeats.includes(f.n)) return false;
      if (f.t.includes('dedication')) return true;
      const pre = (f.pre ?? '').toLowerCase();
      return chosenLower.some((d) => pre.includes(d));
    })
      .map((f) => f.n)
      .sort((a, b) => a.localeCompare(b));
  }, [faFeats, faDedications, showAllFeats]);

  const handleAddFreeArchetypeFeat = () => {
    const clean = faInput.trim();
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
  };

  const handleRemoveFreeArchetypeFeat = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      freeArchetypeFeats: (prev.freeArchetypeFeats ?? []).filter((_, i) => i !== idx),
    }));
  };

  const handleFinish = () => {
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
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Starting Level (1–10)</label>
                  <select
                    value={draft.level}
                    onChange={(e) => setDraft({ ...draft, level: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6] tabular-nums"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((lvl) => (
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
                        {a.name} ({a.hp} HP · {a.speedFt} ft)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Heritage</label>
                  <select
                    value={draft.heritageName}
                    onChange={(e) => setDraft({ ...draft, heritageName: e.target.value })}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    {selectedAncestry.heritages.map((h) => (
                      <option key={h.name} value={h.name}>
                        {h.name}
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
                      Level 5 Attribute Boosts (Pick 4 distinct attributes: {draft.freeBoostsLvl5.length}/4)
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
                    Class &amp; General Feats (All Automated in Combat)
                  </span>
                  <span className="text-[11px] text-[#9CA3AF] tabular-nums">
                    {draft.selectedFeats.length} selected + {selectedClass.autoFeats.length + 1} automatic
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Array.from(
                    new Set([
                      ...selectedClass.recommendedFeats,
                      'Battle Medicine',
                      'Toughness',
                      'Fleet',
                      'Cat Fall',
                      'Intimidating Glare',
                      'Beastmaster Dedication',
                    ])
                  ).map((featName) => {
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

                {/* Add Any Official Rulebook Feat by Name */}
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={customFeatInput}
                    onChange={(e) => setCustomFeatInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddCustomFeat()}
                    placeholder="Add any other PF2e feat by name (e.g. Bon Mot, Snagging Strike)..."
                    list="builder-all-feats"
                    className="flex-1 min-w-0 px-3 py-2 min-h-[42px] rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]"
                  />
                  <datalist id="builder-all-feats">
                    {featSuggestions.map((n) => (
                      <option key={n} value={n} />
                    ))}
                  </datalist>
                  <button
                    type="button"
                    onClick={handleAddCustomFeat}
                    className="inline-flex items-center gap-1 px-3 py-2 min-h-[42px] rounded-md bg-white/10 hover:bg-white/15 text-xs font-medium text-[#F3F4F6] whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Feat</span>
                  </button>
                </div>
                <label className="inline-flex items-center gap-2 text-[11px] text-[#9CA3AF] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showAllFeats}
                    onChange={(e) => setShowAllFeats(e.target.checked)}
                    className="rounded border-white/20 bg-[#1A1F2B] accent-[#D4A24C]"
                  />
                  <span>
                    Suggest feats from all books, including uncommon and rare ({ALL_FEAT_NAMES.length.toLocaleString()} vs{' '}
                    {CORE_FEAT_NAMES.length.toLocaleString()} common Player Core feats)
                  </span>
                </label>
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
                      {faFeats.length < faSlots && (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={faInput}
                            onChange={(e) => {
                              setFaInput(e.target.value);
                              setFaError(null);
                            }}
                            onKeyDown={(e) => e.key === 'Enter' && handleAddFreeArchetypeFeat()}
                            placeholder={
                              faFeats.length === 0
                                ? 'Pick a dedication (e.g. Wizard Dedication)...'
                                : `Level ${(faFeats.length + 1) * 2} archetype feat...`
                            }
                            list="builder-fa-feats"
                            className="flex-1 min-w-0 px-3 py-2 min-h-[42px] rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]"
                          />
                          <datalist id="builder-fa-feats">
                            {faOptions.map((n) => (
                              <option key={n} value={n} />
                            ))}
                          </datalist>
                          <button
                            type="button"
                            onClick={handleAddFreeArchetypeFeat}
                            className="inline-flex items-center gap-1 px-3 py-2 min-h-[42px] rounded-md bg-white/10 hover:bg-white/15 text-xs font-medium text-[#F3F4F6] whitespace-nowrap"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add</span>
                          </button>
                        </div>
                      )}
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
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Primary Weapon</label>
                  <select
                    value={draft.primaryWeaponId}
                    onChange={(e) => setDraft({ ...draft, primaryWeaponId: e.target.value })}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    {WEAPON_CATALOG.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} (1d{w.die} {w.damageType}{w.isRanged ? ` · ${w.rangeIncrementFt} ft` : ''})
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
                        {w.name} (1d{w.die} {w.damageType})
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

                  {/* Cantrips */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] text-[#9CA3AF]">Cantrips (Pick up to 5)</div>
                    <div className="flex flex-wrap gap-1.5">
                      {SPELL_POOL_BY_TRADITION[tradition].cantrips.map((sp) => {
                        const on = draft.selectedCantrips.includes(sp);
                        return (
                          <button
                            key={sp}
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                selectedCantrips: toggleInList(prev.selectedCantrips, sp, 5),
                              }))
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
                  </div>

                  {/* Rank 1 */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] text-[#9CA3AF]">Rank 1 Spells (Pick up to 4)</div>
                    <div className="flex flex-wrap gap-1.5">
                      {SPELL_POOL_BY_TRADITION[tradition].rank1.map((sp) => {
                        const on = draft.selectedRank1Spells.includes(sp);
                        return (
                          <button
                            key={sp}
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                selectedRank1Spells: toggleInList(prev.selectedRank1Spells, sp, 4),
                              }))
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
                  </div>

                  {maxSpellRank >= 2 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] text-[#9CA3AF]">Rank 2 Spells (Pick up to 3)</div>
                      <div className="flex flex-wrap gap-1.5">
                        {SPELL_POOL_BY_TRADITION[tradition].rank2.map((sp) => {
                          const on = draft.selectedRank2Spells.includes(sp);
                          return (
                            <button
                              key={sp}
                              type="button"
                              onClick={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  selectedRank2Spells: toggleInList(prev.selectedRank2Spells, sp, 3),
                                }))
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
                    </div>
                  )}

                  {maxSpellRank >= 3 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] text-[#9CA3AF]">Rank 3 Spells (Pick up to 3)</div>
                      <div className="flex flex-wrap gap-1.5">
                        {SPELL_POOL_BY_TRADITION[tradition].rank3.map((sp) => {
                          const on = draft.selectedRank3Spells.includes(sp);
                          return (
                            <button
                              key={sp}
                              type="button"
                              onClick={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  selectedRank3Spells: toggleInList(prev.selectedRank3Spells, sp, 3),
                                }))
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
                    </div>
                  )}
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
