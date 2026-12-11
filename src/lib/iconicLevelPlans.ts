import {classAdvancementEntitlements, type AdvancementFeatSlot} from './characterSourceFacts';
import {ownedMaximumHpDelta} from './rules/imports/ownedVitalityRuntime';
import type { CharacterSheet, ImportedFeat, SpellEntry } from '../types/pf2e';
import { classifyImportedFeat, resolveSpellEntry } from './pf2eCompendium';
import { listCompendiumFeats, listCompendiumSpells, normalizeRulesName } from './pf2eRulesCompendium';
import { canonicalFeatName, checkFeatEligibility, contextFromCharacter, featKind } from './rulesFilter';

export const ICONIC_LEVEL_CAP = 20;
import type { IconicPlan } from '../data/characterBuilder/iconics/types';
import { ICONIC_PLANS, spellPreferences } from '../data/characterBuilder/iconics';
export { ICONIC_PLANS };



export function getIconicPlan(pc: CharacterSheet): IconicPlan | undefined {
  if(pc.pathbuilderBlueprint)return undefined;
  const preset=pc.source==='builder'?pc.iconicPresetId:pc.source==='iconic'?pc.id:undefined;
  return preset?ICONIC_PLANS[preset]:undefined;
}

type Slot = AdvancementFeatSlot;
export function iconicSlots(pc: CharacterSheet, level: number): Slot[] {
  if (level < 2 || level > ICONIC_LEVEL_CAP) return [];
  return classAdvancementEntitlements(pc.className,level)?.featSlots.map(s=>s.kind)??[];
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
  for (const entitlement of (pc.level>=2?classAdvancementEntitlements(pc.className,pc.level)?.featSlots??[]:[])) {
    const slot=entitlement.kind;
    // Do not auto-spend a restricted entitlement without verified style/methodology eligibility.
    if(entitlement.restriction){highlights.push(`Unfilled ${slot} feat slot — ${entitlement.restriction} selection required`);continue;}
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
    const acquired = { ...character, feats: [...character.feats, feat] };
    const hpDelta=ownedMaximumHpDelta(character,acquired);
    character = {...acquired,maxHp:acquired.maxHp+hpDelta,currentHp:acquired.currentHp+hpDelta};
    highlights.push(`${categories[slot]} feat: ${feat.name}`);
  }
  return { character, highlights };
}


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

/** Existing fallback repertoire for characters without a planned spell selection. */
export function getUnlockedSpellsForRank(tradition: SpellEntry['tradition'], rank: number, casterLevel: number): SpellEntry[] {
  const namesByTradition: Record<string, Record<number, string[]>> = {
    arcane: {
      2: ['Breathe Fire', 'Hydraulic Push'],
      3: ['Fireball', 'Lightning Bolt'],
      4: ['Fireball', 'Slow'],
      5: ['Cone of Cold', 'Lightning Bolt'],
    },
    divine: {
      2: ['Heal', 'Noise Blast'],
      3: ['Heal', 'Harm'],
      4: ['Heal', 'Bane'],
      5: ['Heal', 'Noise Blast'],
    },
    primal: {
      2: ['Chilling Spray', 'Heal'],
      3: ['Fireball', 'Lightning Bolt'],
      4: ['Heal', 'Slow'],
      5: ['Cone of Cold', 'Heal'],
    },
    occult: {
      2: ['Noise Blast', 'Soothe'],
      3: ['Slow', 'Haste'],
      4: ['Soothe', 'Fear'],
      5: ['Noise Blast', 'Slow'],
    },
  };
  const table = namesByTradition[tradition] ?? namesByTradition.arcane;
  const names = table[Math.min(5, Math.max(2, rank))] ?? ['Fireball'];
  return names.map((name) => resolveSpellEntry(name, rank, tradition, casterLevel));
}
