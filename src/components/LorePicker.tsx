import { useMemo } from 'react';
import { BACKGROUND_DEITIES } from '../data/characterBuilder/backgroundDeities';
import type { LoreGroup } from '../data/characterBuilder/loreSubjects';
import { COMMON_LANGUAGES, UNCOMMON_LANGUAGE_CHOICES } from '../data/characterBuilder/languages';
import { ALL_SKILLS } from '../lib/pf2eRules';
import { LORE_FILTERS, lorePicks, loreTooBroad } from '../lib/rules/exploration/loreSubjects';
import type { CharacterSheet } from '../types/pf2e';
import { FilterPicker } from './FilterPicker';

const FAITHS = BACKGROUND_DEITIES.map((d) => d.name);

/** Picks a Lore from the game's own list, so that every one can come up in play. Gives "<subject> Lore". */
export function LorePicker({ label, value, onChange, groups, taken, known, coastal }: {
  label: string;
  value: string | undefined;
  onChange: (value: string) => void;
  /** Only these kinds, when the rule says what the Lore must be about. */
  groups?: readonly LoreGroup[];
  /** Lores the character already has. */
  taken?: readonly string[];
  /** Lores to offer as the character's own, such as the ones a skill increase can raise. */
  known?: readonly string[];
  coastal?: boolean;
}) {
  const options = useMemo(() => lorePicks({ groups, taken, known, coastal, faiths: FAITHS, current: value }), [groups, taken, known, coastal, value]);
  const subject = value?.trim().replace(/\s*\bLore$/i, '').toLowerCase(), broad = value && subject ? loreTooBroad(value) : undefined;
  return <div className="space-y-1">
    <FilterPicker label={label} placeholder="Choose a Lore" filters={LORE_FILTERS} browse="kind" options={options} onChange={onChange}
      value={options.find((o) => o.label.toLowerCase() === subject)?.value ?? ''} />
    {broad && <p role="alert" className="text-xs text-[#FCA5A5]">{broad}</p>}
  </div>;
}

const SETTLEMENT = 'feats:R7BO8br4BjCmpjit', PAST_LIFE = 'feats:Z30nSkai5UmZCyKu', PIRATE = 'feats:l1eCHNahsBb7rUkT', ANIMAL_ACTOR = 'feats:pShjDoTqAdX1m3DK', LINGUIST = 'feats:u6SDVWbzHnBBPNMo';
const PLACES: readonly LoreGroup[] = ['Places'], CREATURES: readonly LoreGroup[] = ['Creatures'];
const field = 'w-full rounded-md bg-[#11141B] border border-white/20 p-2 min-h-[44px] text-xs text-[#F3F4F6]';

/** The choice of a feat that grants a new Lore. Two-part answers are stored as "first | second". */
export function NewLoreFeatField({ pc, featId, options, value, onChange }: { pc: CharacterSheet; featId: string; options: readonly string[]; value: string; onChange: (value: string) => void }) {
  const taken = useMemo(() => pc.lores.map((l) => l.name), [pc.lores]), [first = '', second = ''] = value.split(' | ');
  const select = (label: string, current: string, rows: readonly (readonly [string, string])[], change: (v: string) => void) => <label className="block text-xs text-[#B4BAC6]">{label}
    <select className={field} value={current} onChange={(e) => change(e.target.value)}><option value="">Choose</option>{rows.map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select></label>;
  const pair = (a: string, b: string) => onChange(a || b ? `${a} | ${b}` : '');
  if (featId === LINGUIST) return <label className="block text-xs text-[#B4BAC6]">New languages
    <input className={field} placeholder="Four new languages, separated by | (more with master/legendary Society)" value={value} onChange={(e) => onChange(e.target.value)} /></label>;
  if (featId === SETTLEMENT) return <div className="space-y-2">
    <LorePicker label="Settlement" groups={PLACES} taken={taken} value={first} onChange={(v) => pair(v, second)} />
    {select('Language spoken there', second, [...COMMON_LANGUAGES, ...UNCOMMON_LANGUAGE_CHOICES].filter((l) => !pc.languages.includes(l)).map((l) => [l, l] as const), (v) => pair(first, v))}
  </div>;
  if (featId === PAST_LIFE) return <div className="space-y-2">
    {select('Trained skill', first, ALL_SKILLS.filter((s) => pc.skills[s.key]?.profRank === 0).map((s) => [s.key, s.label] as const), (v) => pair(v, second))}
    <LorePicker label="Lore" taken={taken} value={second} onChange={(v) => pair(first, v)} />
  </div>;
  const fixed = options.includes(value) ? value : '';
  return <div className="space-y-2">
    {options.length > 0 && select('Feat option', fixed, options.map((o) => [o, o] as const), onChange)}
    <LorePicker label={featId === PIRATE ? 'Or a coastal city' : options.length ? 'Or another Lore' : 'Lore'} coastal={featId === PIRATE} taken={taken}
      groups={featId === PIRATE ? PLACES : featId === ANIMAL_ACTOR ? CREATURES : undefined} value={fixed ? '' : value} onChange={onChange} />
  </div>;
}
