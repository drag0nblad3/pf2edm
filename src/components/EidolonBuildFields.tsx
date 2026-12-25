import type { CharacterBuilderDraft } from '../lib/characterBuilderDraft';
import {supportMark} from '../lib/optionSupport';
import { eidolonCantripOptions } from '../lib/eidolonMagic';
import { EIDOLON_ATTACK_STYLES, ELEMENTAL_CORES, nativeEidolonPreset, validEidolonBuild, type EidolonAttackStyle, type EidolonBuild } from '../lib/eidolonPresets';

/** Key attribute, starting attacks and type-specific choices for a summoner's eidolon. */
export function EidolonBuildFields({ draft, setDraft }: { draft: CharacterBuilderDraft; setDraft: (fn: (prev: CharacterBuilderDraft) => CharacterBuilderDraft) => void }) {
  const preset = draft.className === 'Summoner' ? nativeEidolonPreset(draft.subclassName) : undefined;
  if (!preset) return null;
  const build = validEidolonBuild(preset, draft.eidolonBuild), elemental = preset.subtype === 'Elemental Eidolon', core = build.core ?? 'fire';
  const fey = preset.subtype === 'Fey Eidolon', cantrips = fey ? eidolonCantripOptions(preset) : [];
  const set = (change: Partial<EidolonBuild>) => setDraft((prev) => ({ ...prev, eidolonBuild: validEidolonBuild(preset, { ...prev.eidolonBuild, ...change }) }));
  const style = 'w-full px-3 py-2 min-h-[44px] rounded bg-[#11141B] border border-white/15 text-sm';
  const forms = (value: string, pick: (name: string) => void) => <select className={style} value={value} onChange={(e) => pick(e.target.value)}>
    {preset.forms.map((f) => <option key={f.name} value={f.name}>{f.name} ({f.type})</option>)}</select>;
  return <div className="grid grid-cols-2 gap-2 text-xs">
    <label>Eidolon key attribute<select className={style} value={build.key ?? 'str'} onChange={(e) => set({ key: e.target.value as 'str' | 'dex' })}>
      <option value="str">Strength (+2 AC, Dex cap +3)</option><option value="dex">Dexterity (+1 AC, Dex cap +4)</option></select></label>
    {preset.small ? <label>Eidolon size<select className={style} value={build.size ?? 'Medium'} onChange={(e) => set({ size: e.target.value as 'Small' | 'Medium' })}>
      <option>Medium</option><option>Small</option></select></label> : <span />}
    <label>Primary attack{forms(build.primaryForm ?? preset.primaryForm, (primaryForm) => set({ primaryForm }))}</label>
    <label>Primary attack damage<select className={style} value={build.style ?? preset.style} onChange={(e) => set({ style: e.target.value as EidolonAttackStyle })}>
      {Object.entries(EIDOLON_ATTACK_STYLES).map(([key, row]) => <option key={key} value={key}>{row.label}</option>)}</select></label>
    <label>Secondary attack (1d6, agile, finesse){forms(build.secondaryForm ?? preset.secondaryForm, (secondaryForm) => set({ secondaryForm }))}</label>
    {elemental && <label>Elemental Core<select className={style} value={core} onChange={(e) => set({ core: e.target.value as EidolonBuild['core'] })}>
      {ELEMENTAL_CORES.map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}</select></label>}
    {(preset.subtype === 'Demon Eidolon' || elemental && core === 'metal') && <label>Versatile attack<select className={style} value={build.versatile ? build.versatile.attack + ':' + build.versatile.type : ''}
      onChange={(e) => { const [attack, type] = e.target.value.split(':'); set({ versatile: attack ? { attack, type } as EidolonBuild['versatile'] : undefined }); }}>
      <option value="">Choose</option>
      {(['primary', 'secondary'] as const).flatMap((attack) => (['bludgeoning', 'piercing', 'slashing'] as const).map((type) => <option key={attack + type} value={attack + ':' + type}>{attack === 'primary' ? 'Primary' : 'Secondary'}: versatile {type}</option>))}</select></label>}
    {fey && [0, 1].map((i) => <label key={i}>Eidolon cantrip {i + 1}<select className={style} value={build.cantrips?.[i] ?? ''}
      onChange={(e) => set({ cantrips: [0, 1].map((j) => (j === i ? e.target.value : build.cantrips?.[j] ?? '')).filter(Boolean) })}>
      <option value="">Choose</option>
      {cantrips.filter((n) => n !== build.cantrips?.[1 - i]).map((n) => <option key={n} value={n}>{supportMark('spell',n)}{n}</option>)}</select></label>)}
  </div>;
}
