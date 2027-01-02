import { BUILDER_BACKGROUNDS, featOptionLabel } from '../data/characterBuilder/backgrounds';
import { BACKGROUND_DEITY_FILTERS, BACKGROUND_DEITY_PICKS, BACKGROUND_FILTERS, BACKGROUND_PICKS } from '../lib/builderPickerOptions';
import { ALL_SKILLS } from '../lib/pf2eRules';
import type { SkillKey } from '../types/pf2e';
import type { CharacterBuilderViewContext } from './CharacterBuilder';
import { FilterPicker } from './FilterPicker';
import { LorePicker } from './LorePicker';
import type { LoreGroup } from '../data/characterBuilder/loreSubjects';

const field = 'w-full mt-1 px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]';
const skillName = (key: string) => ALL_SKILLS.find((s) => s.key === key)?.label ?? key;

function Choice({ label, value, options, onChange }: { label: string; value: string; options: readonly (readonly [string, string])[]; onChange: (value: string) => void }) {
  return <label className="block text-xs text-[#B4BAC6]">{label}
    <select className={field} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="" disabled>Choose</option>
      {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
    </select>
  </label>;
}
/** The kinds of Lore that answer a background's own words for what it is about. */
const LORE_KINDS: Record<string, readonly LoreGroup[]> = {
  'your deity or cult': ['Faiths', 'Groups'], 'a city or settlement': ['Places'], 'the place you come from': ['Places'], 'a terrain': ['Terrain'], 'a deity': ['Faiths'],
  'the kind of creature your eidolon is': ['Creatures', 'Undead'], 'a kind of undead found nearby': ['Undead'], 'labor or your school': ['Work', 'Studies', 'Groups'],
};

/** The background, and each choice it leaves to the player. */
export function BackgroundChoiceFields({ context }: { context: CharacterBuilderViewContext }) {
  const { draft, selectedBackground: bg, handleBackgroundChange, updateBackground } = context;
  const base = BUILDER_BACKGROUNDS.find((b) => b.name === bg.name)!;
  const chosenSkill = bg.skillChoice?.length === 1 || bg.skillChoice?.some((s) => s === draft.backgroundTraining);
  const known = bg.deityChoice && !draft.backgroundDeityId ? [] : [
    ...(chosenSkill || !bg.skillChoice ? bg.trainedSkills : base.trainedSkills).map(skillName),
    ...(bg.loreName && (!bg.loreChoice || draft.backgroundLore) ? [bg.loreName] : []),
  ];
  const feats = [(bg.skillChoice && !chosenSkill) || bg.deityChoice && !draft.backgroundDeityId || bg.featChoice && !draft.backgroundFeatOption ? '' : bg.bonusFeat, bg.generalFeat].filter(Boolean);
  return <div className="space-y-2">
    <FilterPicker label="Background" value={draft.backgroundName} options={BACKGROUND_PICKS} filters={BACKGROUND_FILTERS} browse="skill" onChange={handleBackgroundChange} />
    <p className="text-[11px] text-[#9CA3AF]">
      {bg.summary}{known.length > 0 && ` Trained in ${known.join(', ')}.`}{feats.length > 0 && ` Gives ${feats.join(' and ')}.`}
    </p>
    {bg.ability && <p className="text-[11px] text-[#F3F4F6]">{bg.ability}</p>}
    {bg.rarity && <p className="text-[11px] text-[#D4A24C]">{bg.rarity === 'rare' ? 'Rare' : 'Uncommon'}. Confirm access with your GM.</p>}
    {bg.deityChoice && <FilterPicker label="Deity you were raised to follow" value={draft.backgroundDeityId ?? ''} options={BACKGROUND_DEITY_PICKS} filters={BACKGROUND_DEITY_FILTERS}
      onChange={(backgroundDeityId) => updateBackground({ backgroundDeityId, backgroundTraining: undefined })} />}
    {bg.skillChoice && bg.skillChoice.length > 1 && <Choice label={bg.name === 'Haunted' ? 'Skill your entity knows' : 'Trained skill'} value={bg.skillChoice.find((s) => s === draft.backgroundTraining) ?? ''}
      options={bg.skillChoice.map((s) => [s, skillName(s)] as const)} onChange={(v) => updateBackground({ backgroundTraining: v as SkillKey })} />}
    {typeof bg.loreChoice === 'string' && <LorePicker key={bg.name} groups={LORE_KINDS[bg.loreChoice]} label={`Lore about ${bg.loreChoice}`} value={draft.backgroundLore} onChange={(backgroundLore) => updateBackground({ backgroundLore })} />}
    {Array.isArray(bg.loreChoice) && <Choice label="Lore" value={draft.backgroundLore ?? ''} options={(bg.loreChoice as readonly string[]).map((l) => [l, l] as const)} onChange={(backgroundLore) => updateBackground({ backgroundLore })} />}
    {Array.isArray(bg.featOption) && <Choice label={featOptionLabel(bg)} value={draft.backgroundFeatOption ?? ''} options={(bg.featOption as readonly string[]).map((o) => [o, o] as const)} onChange={(backgroundFeatOption) => updateBackground({ backgroundFeatOption })} />}
    {bg.featChoice && <Choice label="Skill feat" value={draft.backgroundFeatOption ?? ''} options={bg.featChoice.map((f) => [f, f] as const)} onChange={(backgroundFeatOption) => updateBackground({ backgroundFeatOption })} />}
    {base.bonusFeat === 'Additional Lore' && <LorePicker key={bg.name + ' extra'} label="Additional Lore" taken={[bg.loreName]} value={draft.backgroundAdditionalLore} onChange={(backgroundAdditionalLore) => updateBackground({ backgroundAdditionalLore })} />}
  </div>;
}
