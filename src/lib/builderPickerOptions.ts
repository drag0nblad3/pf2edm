import type { AncestryOption, ArmorCatalogItem, WeaponCatalogItem } from '../data/characterBuilder/types';
import { BUILDER_ANCESTRIES } from '../data/characterBuilder/ancestries';
import { BUILDER_BACKGROUNDS } from '../data/characterBuilder/backgrounds';
import { BACKGROUND_DEITIES } from '../data/characterBuilder/backgroundDeities';
import { WEAPON_CATALOG } from '../data/characterBuilder/equipment';
import { supportMark } from './optionSupport';
import { featKind, isDedicationFeat } from './compendium/featFiltering';
import type { CompendiumFeat } from './pf2eRulesCompendium';
import type { EquipmentRecord } from './equipmentCompendium';
import { ALL_SKILLS } from './pf2eRules';
import { catalogWeaponId, CHAMPION_DEITIES } from './rules/progression/championDeity';

/** What the builder's long lists show on each row, and what their filters narrow by. */
const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/[-_]/g, ' ');

export const WEAPON_FILTERS = { category: 'Category', group: 'Group', use: 'Melee or ranged', hands: 'Hands', damage: 'Damage', trait: 'Trait' };
export const weaponPick = (w: WeaponCatalogItem, note = '') => ({
  value: w.id,
  label: `${supportMark('item', w.name)}${w.name} (1d${w.die} ${w.damageType}${w.isRanged ? ` · ${w.rangeIncrementFt} ft` : ''})${note}`,
  detail: [title(w.category), title(w.group), w.hands === 2 ? 'two hands' : 'one hand', ...w.traits].join(' · '),
  tags: { category: title(w.category), group: title(w.group), use: w.isRanged ? 'Ranged' : 'Melee', hands: w.hands === 2 ? 'Two hands' : 'One hand', damage: title(w.damageType), trait: w.traits.map(title) },
});

export const ARMOR_FILTERS = { category: 'Category' };
export const armorPick = (a: ArmorCatalogItem, note = '') => ({
  value: a.id,
  label: `${supportMark('item', a.name)}${a.name} (+${a.acBonus} AC, DEX cap +${a.dexCap})${note}`,
  detail: title(a.category),
  tags: { category: title(a.category) },
});

export const FORMULA_FILTERS = { kind: 'Kind', level: 'Level' };
const FORMULA_KINDS = ['bomb', 'elixir', 'mutagen', 'poison', 'healing', 'drug', 'food', 'snare', 'tattoo', 'graft', 'oil', 'potion', 'scroll', 'talisman', 'wand', 'rune'];
export const formulaPick = (item: EquipmentRecord, name = item.n, value = item.id) => ({
  value, label: `${supportMark('item', item.n)}${name}`, detail: [`Level ${item.l}`, ...item.t].join(' · '),
  tags: { kind: FORMULA_KINDS.filter((k) => item.t.includes(k)).map(title), level: `Level ${item.l}` },
});

export const FEAT_FILTERS = { level: 'Level', kind: 'Kind', trait: 'Trait' };
export const featPick = (f: CompendiumFeat) => ({
  value: f.sourceId ?? f.n,
  label: `${supportMark('feat', f.n)}${f.n}`,
  detail: [`Level ${f.l}`, ...f.t, f.pre && `requires ${f.pre}`].filter(Boolean).join(' · '),
  tags: { level: `Level ${f.l}`, kind: isDedicationFeat(f) ? 'Dedication' : title(featKind(f)), trait: f.t.map(title) },
});

export const DEITY_FILTERS = { font: 'Divine Font', domain: 'Domain', weapon: 'Favored weapon', sanctification: 'Sanctification', skill: 'Divine skill' };
const DEITIES = new Map(CHAMPION_DEITIES.map((d) => [d.id, d]));
const weaponName = (slug: string) => WEAPON_CATALOG.find((w) => w.id === catalogWeaponId(slug))?.name ?? title(slug);
export function deityFacts(id: string, font?: string) {
  const d = DEITIES.get(id);
  if (!d) return {};
  const weapon = d.weapons.map(weaponName), domain = d.domains.map(title), skill = d.skills.map((s) => ALL_SKILLS.find((k) => k.key === s)?.label ?? title(s));
  return {
    detail: `${weapon.join(' or ')} · ${skill.join(' or ')} · ${domain.join(', ')}`,
    tags: { font: font ? title(font) : d.font.map(title), domain, weapon, sanctification: d.sanctification, skill },
  };
}

export const ANCESTRY_FILTERS = { boost: 'Boost', rarity: 'Rarity', vision: 'Vision', hp: 'Hit Points', speed: 'Speed' };
export const ANCESTRY_PICKS = BUILDER_ANCESTRIES.map((a) => {
  const boosts = a.fixedBoosts.map((b) => b.toUpperCase()), rarity = title(a.rarity ?? 'common'), vision = title(a.vision);
  return {
    value: a.name,
    get label() { return `${supportMark('ancestry', a.name)}${a.name} (${a.hp} HP · ${a.speedFt} ft${rarity === 'Common' ? '' : ` · ${rarity.toLowerCase()}`})`; },
    detail: [boosts.length ? `Boosts ${boosts.join(', ')}` : 'Two free boosts', a.flaw && `flaw ${a.flaw.toUpperCase()}`, vision === 'Normal' ? undefined : vision].filter(Boolean).join(' · '),
    tags: { boost: boosts.length ? boosts : 'Free only', rarity, vision, hp: `${a.hp} HP`, speed: `${a.speedFt} ft` },
  };
});

const ATTRIBUTES = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];
const boostBadge = (keys: readonly string[]) => ({ text: keys.map((k) => k.toUpperCase()).join(' / '), spoken: 'Boost ' + keys.map((k) => k.toUpperCase()).join(' or ') });
export const BACKGROUND_FILTERS = { boost: { heading: 'Boosts', chips: ATTRIBUTES }, skill: 'Skill', feat: 'Feat', book: 'Book', rarity: 'Rarity' };
const skillName = (key: string) => ALL_SKILLS.find((s) => s.key === key)?.label ?? title(key);
export const BACKGROUND_PICKS = BUILDER_BACKGROUNDS.map((b) => {
  const skills = [...b.trainedSkills.map(skillName), ...(b.skillChoice && b.skillChoice.length > 6 ? ['a skill of your choice'] : b.skillChoice ? [b.skillChoice.map(skillName).join(' or ')] : b.deityChoice ? ['your deity’s skill'] : [])];
  const feats = [...(b.featBySkill ? [...new Set(Object.values(b.featBySkill))] : b.featChoice ? b.featChoice : b.bonusFeat ? [b.bonusFeat] : []), ...(b.generalFeat ? [b.generalFeat] : [])];
  return {
    value: b.name,
    get label() { return `${supportMark('background', b.name)}${b.name}${b.rarity ? ` (${b.rarity})` : ''}`; },
    badge: b.deityChoice ? { text: 'Deity', spoken: 'Boost from your deity' } : b.boosts === 3 ? { text: '3 free', spoken: 'Three free boosts' } : b.boostOptions.length === 6 ? { text: 'Any', spoken: 'Boost any' } : boostBadge(b.boostOptions),
    detail: [skills.join(', '), feats.join(' or '), b.boosts !== 3 && b.ability && b.ability.split(':')[0].replace(/\.$/, '')].filter(Boolean).join(' · '),
    keywords: `${b.summary} ${b.loreName} ${b.published ?? ''}`,
    tags: { boost: b.boostOptions.map((k) => k.toUpperCase()), skill: [...b.trainedSkills, ...(b.skillChoice ?? [])].map(skillName), feat: feats.map((f) => f.replace(/ \(.*/, '')), book: b.book, rarity: title(b.rarity ?? 'common') },
  };
});
export const BACKGROUND_DEITY_FILTERS = { boost: { heading: 'Divine attribute', chips: ATTRIBUTES }, skill: 'Divine skill' };
export const BACKGROUND_DEITY_PICKS = BACKGROUND_DEITIES.map((d) => {
  const skill = d.skills.map(skillName);
  return { value: d.id, label: d.name, badge: boostBadge(d.attributes), detail: skill.join(' or '), tags: { boost: d.attributes.map((k) => k.toUpperCase()), skill } };
});

export const HERITAGE_FILTERS = { from: 'Kind', rarity: 'Rarity' };
/** Versatile heritages are the ones every ancestry can take. */
const SHARED = (() => {
  const count = new Map<string, number>();
  for (const a of BUILDER_ANCESTRIES) for (const h of a.heritages) count.set(h.name, (count.get(h.name) ?? 0) + 1);
  return new Set([...count].filter(([, n]) => n > 1).map(([name]) => name));
})();
export const heritagePicks = (a: AncestryOption) => a.heritages.map((h) => ({
  value: h.name, label: supportMark('heritage', h.name) + h.name, detail: h.note,
  tags: { from: SHARED.has(h.name) ? 'Versatile' : a.name, rarity: title(h.rarity ?? 'common') },
}));
