import {classAdvancementEntitlements, type AdvancementFeatSlot} from './characterSourceFacts';
import {advancementFeatCandidates,acquireAdvancementFeat} from './advancementFeatChoices';
import type { CharacterSheet, SpellEntry } from '../types/pf2e';
import { resolveSpellEntry } from './pf2eCompendium';
import { listCompendiumSpells, normalizeRulesName } from './pf2eRulesCompendium';
import { canonicalFeatName, featKind } from './rulesFilter';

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
/** Use the shared source-bound acquisition path for ordinary iconic slots,
 * retaining the authored preference order. Unsupported obligations remain
 * visible gaps in the compatibility forecast, not invented feat grants. */
export function applyIconicFeatPlan(pc: CharacterSheet): { character: CharacterSheet; highlights: string[] } {
  const plan = getIconicPlan(pc);
  if (!plan) return { character: pc, highlights: [] };
  let character = pc;
  const highlights: string[] = [];
  const priorities = new Map(plan.preferred.map((name, i) => [normalizeRulesName(name), i]));
  const general = ['Toughness','Fleet','Diehard','Incredible Initiative','Fast Recovery','Breath Control','Feather Step'];
  const generalOrder = new Map(general.map((name, i) => [normalizeRulesName(name), i]));
  const slots=pc.level>=2?classAdvancementEntitlements(pc.className,pc.level)?.featSlots??[]:[];
  for(const [index,entitlement] of slots.entries()){
    const slot=entitlement.kind;
    const names=new Set(character.feats.map(f=>canonicalFeatName(f.name)));
    const priority=(n:string)=>priorities.get(normalizeRulesName(n))??(slot==='general'?100+(generalOrder.get(normalizeRulesName(n))??100):200);
    const candidates=advancementFeatCandidates(character,index).filter(c=>
      c.feat.sourceId&&featKind(c.feat)!=='archetype'&&!names.has(canonicalFeatName(c.feat.n))&&
      (c.status==='eligible'||c.status==='choice-required'&&c.parameterChoices?.options.length))
      .sort((a,b)=>priority(a.feat.n)-priority(b.feat.n)||b.feat.rm-a.feat.rm||b.feat.l-a.feat.l||a.feat.n.localeCompare(b.feat.n,'en'));
    let filled=false;
    for(const candidate of candidates){
      for(const extra of candidate.status==='eligible'?[undefined]:candidate.parameterChoices!.options){
        const result=acquireAdvancementFeat(character,{slotIndex:index,sourceId:candidate.feat.sourceId!,...(extra===undefined?{}:{extra})});
        if(!result.ok)continue;
        character=result.character;highlights.push(result.highlight);filled=true;break;
      }
      if(filled)break;
    }
    if(!filled)highlights.push('Unfilled '+slot+' feat slot — '+(entitlement.restriction??'choose manually'));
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
