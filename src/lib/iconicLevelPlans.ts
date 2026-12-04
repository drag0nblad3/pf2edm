import type { AttributeKey, CharacterSheet, ImportedFeat, SkillKey, SpellEntry } from '../types/pf2e';
import { classifyImportedFeat, resolveSpellEntry } from './pf2eCompendium';
import { listCompendiumFeats, listCompendiumSpells, normalizeRulesName } from './pf2eRulesCompendium';
import { canonicalFeatName, checkFeatEligibility, contextFromCharacter, featKind } from './rulesFilter';

export const ICONIC_LEVEL_CAP = 20;
interface IconicPlan {
  boosts: readonly AttributeKey[];
  skills: readonly SkillKey[];
  preferred: readonly string[];
}
/** Native build priorities: fixed per hero, with deterministic legal fallbacks when
 * a player has already taken a choice or a prerequisite isn't satisfied. */
export const ICONIC_PLANS: Readonly<Record<string, IconicPlan>> = {
  'iconic-valeros': { boosts: ['str','con','dex','wis'], skills: ['athletics','intimidation','medicine','acrobatics'], preferred: ['Reactive Shield','Intimidating Strike','Slam Down','Shield Warden','Quick Shield Block','Combat Reflexes','Aggressive Block','Shield Paragon','Titan Wrestler','Intimidating Prowess','Battle Cry'] },
  'iconic-kyra': { boosts: ['wis','str','con','cha'], skills: ['medicine','religion','diplomacy','athletics'], preferred: ['Continual Recovery','Ward Medic','Treat Condition','Selective Energy','Restorative Channel','Cast Down','Channel Smite','Heroic Recovery','Divine Effusion','Fast Recovery'] },
  'iconic-ezren': { boosts: ['int','dex','con','wis'], skills: ['arcana','crafting','society','occultism'], preferred: ['Conceal Spell','Spell Penetration','Advanced School Spell','Quickened Casting','Effortless Concentration','Spell Mastery','Unified Theory','Recognize Spell','Magical Shorthand'] },
  'iconic-merisiel': { boosts: ['dex','con','wis','cha'], skills: ['stealth','thievery','acrobatics','deception','society'], preferred: ['Dread Striker','Gang Up','Opportune Backstab','Precise Debilitations','Preparation','Instant Opening','Hidden Paragon','Quiet Allies','Foil Senses','Swift Sneak','Legendary Sneak','Quick Unlock'] },
  'iconic-harsk': { boosts: ['dex','con','wis','str'], skills: ['survival','nature','stealth','medicine'], preferred: ['Mature Animal Companion','Incredible Companion','Specialized Companion','Running Reload','Crossbow Ace','Swift Prey','Masterful Hunter','Terrain Expertise','Experienced Tracker','Forager'] },
  'iconic-talia': { boosts: ['cha','dex','con','wis'], skills: ['intimidation','diplomacy','arcana','medicine'], preferred: ['Reinforce Eidolon','Protective Bond','Tandem Movement','Eidolon Opportunity','Effortless Concentration','Legendary Negotiation','Battle Cry'] },
  'iconic-amiri': { boosts: ['str','con','dex','wis'], skills: ['athletics','intimidation','survival','acrobatics'], preferred: ['Raging Intimidation','Swipe','Giant\'s Stature','Furious Bully','Titan\'s Stature','Whirlwind Strike','Brutal Critical','Unstoppable Juggernaut','Titan Wrestler','Intimidating Prowess','Scare to Death'] },
  'iconic-seelah': { boosts: ['str','cha','con','wis'], skills: ['athletics','religion','diplomacy','medicine'], preferred: ['Shield Warden','Quick Shield Block','Shield of Reckoning','Divine Reflexes','Shield Paragon','Titan Wrestler','Glad-Hand','Group Impression'] },
  'iconic-lem': { boosts: ['cha','dex','con','wis'], skills: ['performance','diplomacy','occultism','deception'], preferred: ['Hymn of Healing','Courageous Advance','Dirge of Doom','Inspire Heroics','Quickened Casting','Effortless Concentration','Eternal Composition','Virtuosic Performer','Bon Mot','Legendary Performer'] },
  'iconic-lini': { boosts: ['wis','dex','con','int'], skills: ['nature','medicine','survival','athletics'], preferred: ['Mature Animal Companion','Incredible Companion','Specialized Companion','Primal Focus','Effortless Concentration','Primal Aegis','Continual Recovery','Ward Medic','Natural Medicine'] },
  'iconic-seoni': { boosts: ['cha','dex','con','wis'], skills: ['intimidation','diplomacy','arcana','deception'], preferred: ['Dangerous Sorcery','Advanced Bloodline','Greater Bloodline','Quickened Casting','Overwhelming Energy','Effortless Concentration','Bloodline Conduit','Bon Mot','Battle Cry','Scare to Death'] },
  'iconic-sajan': { boosts: ['str','dex','con','wis'], skills: ['athletics','acrobatics','medicine','stealth'], preferred: ['Flurry of Maneuvers','Stand Still','Whirling Throw','Dragon Roar','Mixed Maneuver','Timeless Body','Perfected Form','Titan Wrestler','Quick Climb','Cloud Jump'] },
  'iconic-fumbus': { boosts: ['int','dex','con','wis'], skills: ['crafting','medicine','stealth','thievery'], preferred: ['Calculated Splash','Directional Bombs','Sticky Bomb','Expanded Splash','Uncanny Bombs','Eternal Elixir','Craft Anything','Magical Crafting','Impeccable Crafting','Rapid Affixture'] },
  'iconic-feiya': { boosts: ['int','dex','con','wis'], skills: ['occultism','arcana','medicine','society'], preferred: ['Greater Lesson','Major Lesson','Incredible Familiar','Quickened Casting','Effortless Concentration','Hex Master','Continual Recovery','Ward Medic','Unified Theory'] },
};

export function getIconicPlan(pc: CharacterSheet): IconicPlan | undefined {
  return pc.source === 'iconic' && !pc.pathbuilderBlueprint ? ICONIC_PLANS[pc.id] : undefined;
}

type Slot = 'class' | 'skill' | 'general' | 'ancestry';
export function iconicSlots(pc: CharacterSheet, level: number): Slot[] {
  if (level < 3 || level > ICONIC_LEVEL_CAP) return [];
  const slots: Slot[] = [];
  if (level % 2 === 0) slots.push('class');
  if (level % 2 === 0 || /^(rogue|investigator)$/i.test(pc.className)) slots.push('skill');
  if ([3,7,11,15,19].includes(level)) slots.push('general');
  if ([5,9,13,17].includes(level)) slots.push('ancestry');
  return slots;
}
const categories: Record<Slot, ImportedFeat['category']> = {
  class: 'Class', skill: 'Skill', general: 'General', ancestry: 'Ancestry',
};
/** Select a real compendium entry only after its slot, access and prerequisites
 * pass the existing builder checks. Never auto-select a repeated or ambiguous feat. */
export function applyIconicFeatPlan(pc: CharacterSheet): { character: CharacterSheet; highlights: string[] } {
  const plan = getIconicPlan(pc);
  if (!plan) return { character: pc, highlights: [] };
  let character = pc;
  const highlights: string[] = [];
  const priorities = new Map(plan.preferred.map((name, i) => [normalizeRulesName(name), i]));
  const general = ['Toughness','Fleet','Diehard','Incredible Initiative','Fast Recovery','Breath Control','Feather Step'];
  const generalOrder = new Map(general.map((name, i) => [normalizeRulesName(name), i]));
  for (const slot of iconicSlots(pc, pc.level)) {
    const ctx = contextFromCharacter(character);
    const candidates = listCompendiumFeats(f => {
      if (f.l > pc.level || (f.ra && f.ra !== 'common') || featKind(f) !== slot) return false;
      if (slot === 'class' && !f.t.includes(pc.className.toLowerCase())) return false;
      if (slot === 'ancestry' && !f.t.includes(pc.ancestry.toLowerCase())) return false;
      if ([...ctx.owned].some(n => canonicalFeatName(n) === canonicalFeatName(f.n))) return false;
      // Choices needing extra selections (e.g. Assurance, Adapted Cantrip) are not fabricated.
      if (/\b(?:choose|select|pick) (?:one|a|an|two|three|four|five|up to) (?:skill|spell|cantrip|feat|language|ancestry|weapon group|archetype|heritage|familiar ability|alchemical item|formula|lesson|deity|domain)/i.test(f.d)) return false;
      return checkFeatEligibility(f, ctx, { slotLevel: pc.level }).status === 'ok';
    }).sort((a,b) => {
      const priority = (n: string) => priorities.get(normalizeRulesName(n)) ?? (slot === 'general' ? 100 + (generalOrder.get(normalizeRulesName(n)) ?? 100) : 200);
      return priority(a.n) - priority(b.n) || b.rm - a.rm || b.l - a.l || a.n.localeCompare(b.n, 'en');
    });
    const picked = candidates[0];
    if (!picked) {
      highlights.push(`Unfilled ${slot} feat slot — choose manually`);
      continue;
    }
    const feat = classifyImportedFeat(picked.n, categories[slot], pc.level);
    character = { ...character, feats: [...character.feats, feat] };
    // Existing native level-up accounts for Toughness on subsequent levels.
    // Account for its retroactive HP when acquired here, without reapplying it later.
    if (normalizeRulesName(feat.name) === 'toughness') {
      character = { ...character, maxHp: character.maxHp + pc.level, currentHp: character.currentHp + pc.level };
    }
    highlights.push(`${categories[slot]} feat: ${feat.name}`);
  }
  return { character, highlights };
}

const spellPreferences: Record<string, string[]> = {
  'iconic-kyra': ['Heal','Restoration','Dispel Magic','Heroism','Breath of Life','Spirit Blast','Divine Wrath','Bless'],
  'iconic-ezren': ['Fireball','Lightning Bolt','Slow','Haste','Fly','Wall of Force','Chain Lightning','Disintegrate','Meteor Swarm'],
  'iconic-lem': ['Soothe','Haste','Slow','Fear','Heroism','Synesthesia','Invisibility','Dispel Magic'],
  'iconic-lini': ['Heal','Entangle','Fireball','Lightning Bolt','Fly','Wall of Stone','Chain Lightning','Earthquake'],
  'iconic-seoni': ['Fireball','Lightning Bolt','Haste','Slow','Fly','Chain Lightning','Disintegrate','Meteor Swarm'],
  'iconic-feiya': ['Fear','Slow','Haste','Dispel Magic','Synesthesia','Phantasmal Killer','Fly'],
  'iconic-talia': ['Haste','Slow','Fly','Dispel Magic','Dimension Door','Heroism'],
};
/** Prefer thematic spells, then legal common spells of the exact unlocked rank.
 * A heightened lower-rank spell is a fallback, never an off-tradition invention. */
export function iconicRankSpells(pc: CharacterSheet, tradition: SpellEntry['tradition'], rank: number, level: number, count: number, existing: readonly SpellEntry[]): SpellEntry[] {
  const owned = new Set(existing.filter(s => s.rank === rank).map(s => normalizeRulesName(s.name)));
  const names = spellPreferences[pc.id] ?? [];
  const priority = new Map(names.map((n,i) => [normalizeRulesName(n),i]));
  return listCompendiumSpells(s => s.r > 0 && s.r <= rank && !s.fo && (!s.ra || s.ra === 'common') && s.tr.includes(tradition) && !owned.has(normalizeRulesName(s.n)))
    .sort((a,b) => Number(b.r === rank)-Number(a.r === rank) || (priority.get(normalizeRulesName(a.n)) ?? 100) - (priority.get(normalizeRulesName(b.n)) ?? 100) || b.rm-a.rm || Number(!!b.dm)-Number(!!a.dm) || a.n.localeCompare(b.n,'en'))
    .slice(0, Math.max(0,count)).map(s => resolveSpellEntry(s.n,rank,tradition,level));
}
