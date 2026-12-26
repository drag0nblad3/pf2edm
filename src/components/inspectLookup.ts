import type {InspectDetail} from './InspectOverlay';
import {ACTION_COST_LABELS, actionCostKey} from '../lib/rulesFilter';
import {equipmentPrice, lookupEquipmentByName} from '../lib/equipmentCompendium';
import {listFamiliarAbilities, lookupCompendiumFeat, lookupCompendiumSpell, lookupTactic, normalizeRulesName} from '../lib/pf2eRulesCompendium';
import {BASICS} from './inspectBasics';
import {glossaryEntry, installRulesGlossary, type GlossaryKind} from '../lib/rulesGlossary';
import {SUPPORT, optionSupport, type SupportKind} from '../lib/optionSupport';

export type InspectKind = GlossaryKind | 'basic' | 'feat' | 'spell' | 'item' | 'familiar' | 'tactic';

let loading: Promise<void> | undefined;
/** Fetches the text once, on first use. Without it, holding a feat, spell or item still works. */
export function loadRulesGlossary(): Promise<void> {
  return loading ??= import('virtual:rules-glossary').then((m) => installRulesGlossary(m.default)).catch((error) => {
    loading = undefined;
    console.warn('Rules text is unavailable.', error);
  });
}

/** The `data-inspect` value that says what an element stands for. Holding it opens that entry. */
export const inspectRef = (kind: InspectKind | SupportKind, name: string) => kind + ':' + name;

const cost = (value: unknown) => {
  const key = actionCostKey(value);
  return key === 'p' ? undefined : key === 'v' ? String(value) : ACTION_COST_LABELS[key];
};
const stats = (rows: Array<[string, string | number | undefined | null]>) =>
  rows.filter(([, value]) => value !== undefined && value !== null && value !== '').map(([label, value]) => ({label, value: String(value)}));
const book = (source: string) => source.replace(/^Pathfinder /, '') || undefined;
/** The same mark the pickers show, in words, so a player sees here too whether the option plays. */
const played = (kind: SupportKind, name: string): InspectDetail['sections'] => {
  const status = optionSupport(kind, name);
  return status ? [{heading: `${SUPPORT[status].mark} ${SUPPORT[status].label}`, body: SUPPORT[status].detail}] : [];
};

function feat(name: string): InspectDetail | undefined {
  const hit = lookupCompendiumFeat(name);
  return hit ? {
    title: hit.n, subtitle: `Level ${hit.l} ${hit.c === 'ancestryfeature' ? 'ancestry' : hit.c} feat`, badge: cost(hit.a), accent: 'gold', traits: [...(hit.ra ? [hit.ra] : []), ...hit.t], footer: book(hit.src),
    sections: [
      ...stats([['Prerequisites', hit.pre], ['Frequency', hit.fr], ['Trigger', hit.tr], ['Requirements', hit.rq]]).map(({label, value}) => ({heading: label, body: value})),
      {body: hit.d}, ...played('feat', hit.n),
    ],
  } : undefined;
}

function spell(name: string): InspectDetail | undefined {
  const hit = lookupCompendiumSpell(name);
  if (!hit) return undefined;
  const defense = hit.sv ? `${hit.b ? 'Basic ' : ''}${hit.sv}` : hit.atk ? 'Spell attack' : undefined;
  return {
    title: hit.n, subtitle: hit.fo ? `Focus spell ${hit.r}` : hit.r === 0 || hit.t.includes('cantrip') ? 'Cantrip' : `Rank ${hit.r} spell`, badge: cost(hit.a), accent: 'purple',
    traits: [...(hit.ra ? [hit.ra] : []), ...hit.t], footer: book(hit.src),
    stats: stats([['Traditions', hit.tr.join(', ')], ['Range', hit.rng], ['Area', hit.ar && `${hit.ar.v}-foot ${hit.ar.t}`], ['Targets', hit.tg], ['Defense', defense], ['Duration', hit.du]]),
    sections: [{body: hit.d}, ...played('spell', hit.n)],
  };
}

function item(name: string): InspectDetail | undefined {
  // Supplies are also sold as "Minor Healing Potion", printed as "Healing Potion (Minor)".
  const hit = lookupEquipmentByName(name) ?? lookupEquipmentByName(name.replace(/^(minor|lesser|moderate|greater|major|true|supreme) (.+)$/i, '$2 ($1)'));
  if (!hit) return undefined;
  const plain = Object.entries(hit.stats).filter(([, value]) => typeof value === 'string' || typeof value === 'number') as Array<[string, string | number]>;
  return {
    title: hit.n, subtitle: `Level ${hit.l} ${hit.type}`, badge: equipmentPrice(hit) || undefined, accent: 'gold', traits: [...(hit.ra === 'common' ? [] : [hit.ra]), ...hit.t], footer: book(hit.src),
    stats: stats([['Category', hit.category], ['Group', hit.group], ['Bulk', hit.bulk], ['Usage', hit.usage?.replace(/-/g, ' ')],
      ...plain.map(([key, value]) => [key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase()), value] as [string, string | number])]),
    sections: [...(hit.d ? [{body: hit.d}] : []), ...played('item', hit.n)],
  };
}

const BASIC_LABEL = 'Basics';
/** A general explanation, which gives way to details about the thing itself. */
export const isBasic = (detail: InspectDetail) => detail.subtitle === BASIC_LABEL;

const GLOSSARY_LABELS: Record<GlossaryKind, string> = {
  condition: 'Condition', action: 'Action', feature: 'Feature', class: 'Class', ancestry: 'Ancestry', heritage: 'Heritage',
  background: 'Background', deity: 'Deity', trait: 'Trait',
};
const glossary = (kind: GlossaryKind) => (name: string): InspectDetail | undefined => {
  const hit = glossaryEntry(kind, name);
  return hit ? {
    title: hit.name, subtitle: hit.level ? `Level ${hit.level} ${GLOSSARY_LABELS[kind].toLowerCase()}` : GLOSSARY_LABELS[kind], badge: cost(hit.cost || 'p'),
    accent: kind === 'condition' ? 'purple' : kind === 'action' ? 'blue' : 'gold', traits: [...hit.traits], footer: book(hit.source),
    sections: [{body: hit.text}, ...(kind === 'feature' || kind === 'class' || kind === 'ancestry' || kind === 'heritage' || kind === 'background' ? played(kind, hit.name) : [])],
  } : undefined;
};
const basic = (name: string): InspectDetail | undefined => {
  const key = Object.keys(BASICS).find((k) => k.split('|').some((label) => label.toLowerCase() === name.toLowerCase()));
  return key ? {title: key.split('|')[0], subtitle: BASIC_LABEL, accent: 'blue', sections: [{body: BASICS[key]}]} : undefined;
};
/** Tried in this order, so where one name has several entries, the first kind wins. */
const LOOKUPS: Record<InspectKind, (name: string) => InspectDetail | undefined> = {
  condition: glossary('condition'), basic, action: glossary('action'), feat, feature: glossary('feature'), spell, class: glossary('class'),
  ancestry: glossary('ancestry'), heritage: glossary('heritage'), background: glossary('background'), item,
  familiar: (name) => {
    const hit = listFamiliarAbilities().find((a) => normalizeRulesName(a.n) === normalizeRulesName(name));
    return hit && {title: hit.n, subtitle: hit.m ? 'Master ability' : 'Familiar ability', accent: 'green', footer: book(hit.src), sections: [{body: hit.d}, ...played('familiar', hit.n)]};
  },
  tactic: (name) => {
    const hit = lookupTactic(name);
    return hit && {title: hit.n, subtitle: 'Commander tactic', badge: cost(hit.a), accent: 'blue', traits: hit.t, footer: book(hit.src), sections: [{body: hit.d}, ...played('tactic', hit.n)]};
  },
  deity: glossary('deity'), trait: glossary('trait'),
};
/** Kinds a mark uses that are printed under another heading. */
const ALIASES: Partial<Record<string, InspectKind>> = {subclass: 'feature'};

/** Words the screens use for something other than the rules entry of that name. */
const PLAIN_WORDS = new Set([
  'ancestry', 'archetype', 'area', 'attack', 'automatic', 'background', 'blocks', 'class', 'collapse', 'command', 'common', 'companion',
  'complex', 'downtime', 'exploration', 'familiar', 'focus', 'general', 'heavy', 'heritage', 'hide', 'hype', 'independent', 'light',
  'medium', 'message', 'mirror', 'move', 'none', 'pick', 'poison', 'potion', 'range', 'recovery', 'reflection', 'relic', 'resistance',
  'rune', 'scatter', 'scroll', 'secret', 'set', 'shield', 'skill', 'spellcasting', 'spirit', 'status', 'stop', 'summon', 'tactics', 'zone',
  'high alert',
  // Pathfinder Society factions, which are also printed as backgrounds.
  "envoy's alliance", 'grand archive', 'horizon hunters', 'radiant oath', 'verdant wheel', 'vigilant seal',
]);

/** What a piece of on-screen text might name: "+1 Striking Longsword", "Frightened 2", "Deadly d8", "Adds: Shield Block". */
export function nameCandidates(text: string): string[] {
  const whole = text.replace(/\s+/g, ' ').replace(/^[^\p{L}\p{N}+]+/u, '').replace(/[^\p{L}\p{N})!?]+$/u, '');
  const out = new Set<string>();
  const add = (name: string) => { if (name.length > 1 && name.length <= 80 && !name.includes(':')) out.add(name); };
  for (const base of [whole, whole.includes(': ') ? whole.slice(whole.lastIndexOf(': ') + 2) : '']) {
    add(base);
    const bare = base.replace(/\s*\([^)]*\)$/, '');
    add(bare);
    add(bare.replace(/\s+(?:[×x]?\d+|R\d+|d\d+|\d+ (?:ft|feet)|[BPS])$/, ''));
    add(bare.replace(/^\+\d\s+/, '').replace(/^(?:(?:greater|major|mythic) )?(?:striking|resilient) /i, ''));
  }
  return [...out];
}

/** The entry a `data-inspect` value names. */
export function detailForRef(ref: string): InspectDetail | undefined {
  const at = ref.indexOf(':'), kind = ref.slice(0, at), lookup = LOOKUPS[ALIASES[kind] ?? (kind as InspectKind)];
  return lookup?.(ref.slice(at + 1));
}
/** The entry some on-screen text names, if the whole text is a name. Prose never matches. */
export function detailForText(text: string): InspectDetail | undefined {
  for (const name of nameCandidates(text)) {
    if (PLAIN_WORDS.has(normalizeRulesName(name))) continue;
    for (const lookup of Object.values(LOOKUPS)) {
      const hit = lookup(name);
      if (hit) return hit;
    }
  }
  return undefined;
}
