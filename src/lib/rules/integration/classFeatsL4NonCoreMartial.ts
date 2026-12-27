import type {RuleSource,StateChange} from '../core/contracts';
import {areaCatches} from '../combat/areaGeometry';
import {getTileElevationFt} from '../combat/gridGeometry';
import type { Combatant, CombatEncounterData, DegreeOfSuccess, GridTile } from '../../../types/pf2e';
import { isDniFeat } from '../../compendium/contentDni';

import { getBurstCells } from '../combat/areaGeometry';
import { exclusiveScopedEffect, refreshScopedEffect, hasScopedEffect } from '../effects/sourceScopedEffects';
import { planCombatActionDebit, applyCombatActionDebit } from './combatActionDebit';
import { grantCombatTemporaryHp } from './combatTemporaryHp';
import { settleCombatConditionGrants } from './combatConditionGrants';
interface ClassFeatSpec {
  id: string;
  name: string;
  level: number;
  classes: readonly string[];
}

export const NONCORE_MARTIAL_FEAT_SPECS = {
  // Guardian (1 remaining), Thaumaturge (1 remaining), Magus (7 remaining)
  flyingTackle: { id: 'feats:zEvU1ZlqSsXNPghw', name: 'Flying Tackle', level: 4, classes: ['guardian'] },
  pairedLink: { id: 'feats:S5vOQ7J8DKR8sEj0', name: 'Paired Link', level: 4, classes: ['thaumaturge'] },
  distantWaterbirdsPoise: { id: 'feats:3HaftIWhhxIGWzE7', name: "Distant Waterbird's Poise", level: 4, classes: ['magus'] },
  emergencyTarge: { id: 'feats:uY03kVQBA81gbTj9', name: 'Emergency Targe', level: 4, classes: ['magus'] },
  explodingBullet: { id: 'feats:REkmAk9D1JREM6nj', name: 'Exploding Bullet', level: 4, classes: ['magus'] },
  heavenEarthEncompassingSleeves: { id: 'feats:ndjGUomHdBdyEhwZ', name: 'Heaven-Earth Encompassing Sleeves', level: 4, classes: ['magus'] },
  shatteringSpellstrike: { id: 'feats:0PiyHEuxpB5zPctX', name: 'Shattering Spellstrike', level: 4, classes: ['magus'] },
  strikersScroll: { id: 'feats:Gz9NQBjSDRQP8YTY', name: "Striker's Scroll", level: 4, classes: ['magus'] },
  // Commander (11)
  commandersCompanion: { id: 'feats:cxWEBBu8oyKTrqbi', name: "Commander's Companion", level: 1, classes: ['commander'] },
  plantBanner: { id: 'feats:xEeCaJsQeDtRAVk1', name: 'Plant Banner', level: 1, classes: ['commander'] },
  adaptiveStratagem: { id: 'feats:44pzixSVmRQiUoba', name: 'Adaptive Stratagem', level: 2, classes: ['commander'] },
  defensiveSwap: { id: 'feats:l3YdGb3S9f4dVdUz', name: 'Defensive Swap', level: 2, classes: ['commander'] },
  tacticalExpansion: { id: 'feats:7CbjQCIEiGRp9Q2n', name: 'Tactical Expansion', level: 2, classes: ['commander'] },
  bannerTwirl: { id: 'feats:9L0iFYeSCMvrzme4', name: 'Banner Twirl', level: 4, classes: ['commander'] },
  bannersInspiration: { id: 'feats:L2mQO4q8nPdUDVjO', name: "Banner's Inspiration", level: 4, classes: ['commander'] },
  observationalAnalysis: { id: 'feats:bYyou5TjkCmzoizu', name: 'Observational Analysis', level: 4, classes: ['commander'] },
  // Exemplar (11)
  energizedSpark: { id: 'feats:9rHQn9Hn8JhY2e4V', name: 'Energized Spark', level: 1, classes: ['exemplar'] },
  twinStars: { id: 'feats:pJaJUmTrQkXW2s9G', name: 'Twin Stars', level: 1, classes: ['exemplar'] },
  vowOfMortalDefiance: { id: 'feats:KFM6XeDnQoYQsIM5', name: 'Vow of Mortal Defiance', level: 1, classes: ['exemplar'] },
  hurlAtTheHorizon: { id: 'feats:VTmRh5FJTxo4btKO', name: 'Hurl at the Horizon', level: 2, classes: ['exemplar'] },
  leapTheFalls: { id: 'feats:U13oe5dQFLvgNkUG', name: 'Leap the Falls', level: 2, classes: ['exemplar'] },
  redGoldMortality: { id: 'feats:zpeIbe0nQG52YU7a', name: 'Red-Gold Mortality', level: 2, classes: ['exemplar'] },
  followTheThreadsOfFate: { id: 'feats:KlqL2QCGvcf6vbta', name: 'Follow the Threads of Fate', level: 4, classes: ['exemplar'] },
  onlyTheWorthy: { id: 'feats:OoEkGGDBoNOJ9XFP', name: 'Only the Worthy', level: 4, classes: ['exemplar'] },
  steelOnSteel: { id: 'feats:0WKTvyN5nkNRed6e', name: 'Steel on Steel', level: 4, classes: ['exemplar'] },
  throughTheNeedlesEye: { id: 'feats:qrATFcnSEmEcD6bJ', name: "Through the Needle's Eye", level: 4, classes: ['exemplar'] },
  toppleTheTitans: { id: 'feats:F8V4dN91JmHIOQCv', name: 'Topple The Titans', level: 4, classes: ['exemplar'] },
  // Gunslinger (14)
  blastLock: { id: 'feats:XLoRtMn48f2KKvsu', name: 'Blast Lock', level: 1, classes: ['gunslinger'] },
  coverFire: { id: 'feats:IzkL60LlKzbKIhY1', name: 'Cover Fire', level: 1, classes: ['gunslinger'] },
  hitTheDirt: { id: 'feats:6LFBPpPPJjDq07fg', name: 'Hit the Dirt!', level: 1, classes: ['gunslinger'] },
  fakeOut: { id: 'feats:Stydu9VtrhQZFZxt', name: 'Fake Out', level: 2, classes: ['gunslinger'] },
  riskyReload: { id: 'feats:BmAk6o14CutgnIOG', name: 'Risky Reload', level: 2, classes: ['gunslinger'] },
  alchemicalShot: { id: 'feats:Q1O4P1YIkCfeedHH', name: 'Alchemical Shot', level: 4, classes: ['gunslinger'] },
  instantBackup: { id: 'feats:dC14a0DZqDBA9B8g', name: 'Instant Backup', level: 4, classes: ['gunslinger'] },
  ostentatiousReload: { id: 'feats:KU6nyh8DyQ7NoRQj', name: 'Ostentatious Reload', level: 4, classes: ['gunslinger'] },
  // Inventor (13)
  builtInTools: { id: 'feats:gFQFgREm3HaFx1mf', name: 'Built-In Tools', level: 1, classes: ['inventor'] },
  noNoICreatedYou: { id: 'feats:XHy9inDi3oGZNd43', name: 'No! No! I Created You!', level: 1, classes: ['inventor'] },
  prototypeCompanion: { id: 'feats:8zHsIubGREIrGfAA', name: 'Prototype Companion', level: 1, classes: ['inventor'] },
  collapseArmor: { id: 'feats:DFusBl7CyNkuDTRa', name: 'Collapse Armor', level: 2, classes: ['inventor'] },
  collapseConstruct: { id: 'feats:wKFQreilUASJkKzV', name: 'Collapse Construct', level: 2, classes: ['inventor'] },
  oilFire: { id: 'feats:cexPKeX0kBKGd2TR', name: 'Oil Fire', level: 2, classes: ['inventor'] },
  dualFormWeapon: { id: 'feats:XWtNGOkMHcrdrRw8', name: 'Dual-Form Weapon', level: 4, classes: ['inventor'] },
  duoDragonKick: { id: 'feats:wOb5YGq1EcRn3lwl', name: 'Duo Dragon Kick', level: 4, classes: ['inventor'] },
  gadgetSpecialist: { id: 'feats:DQN7YC7s7T0pL6Aa', name: 'Gadget Specialist', level: 4, classes: ['inventor'] },
} as const satisfies Record<string, ClassFeatSpec>;

export type NonCoreMartialFeatKey = keyof typeof NONCORE_MARTIAL_FEAT_SPECS;

export function ownsNonCoreMartialFeat(actor: Partial<Combatant>, key: NonCoreMartialFeatKey): boolean {
  const spec = NONCORE_MARTIAL_FEAT_SPECS[key];
  if (actor.side !== 'pc' || actor.masterCombatantId || isDniFeat(spec.name, spec.id)) return false;
  const cls = actor.className?.trim().toLowerCase() ?? '';
  if (!(spec.classes as readonly string[]).includes(cls)) return false;
  if (typeof actor.level !== 'number' || !Number.isSafeInteger(actor.level) || actor.level < spec.level) return false;
  return !!actor.feats?.some(
    (f) =>
      f.category === 'Class' &&
      f.level >= spec.level &&
      f.level <= actor.level! &&
      f.name.trim().toLowerCase() === spec.name.toLowerCase() &&
      (!f.publishedFeatSourceId || f.publishedFeatSourceId === spec.id),
  );
}

// --- Guardian: Flying Tackle ---
export function flyingTackleTripDegree(actor: Combatant, degree: DegreeOfSuccess): DegreeOfSuccess {
  if (!ownsNonCoreMartialFeat(actor, 'flyingTackle')) return degree;
  return degree === 'success' ? 'criticalSuccess' : degree;
}

// Hostile target history is recorded by the shared Strike and spell action
// owners (not by the eventual assessment action). Its clock is the observer's
// turn, so reactions and allies' turns are covered without round arithmetic.
export const OBSERVED_TARGET_CHANGE='combat.hostile-target-history';
const observationIdentity=(observer:Combatant,targetId:string)=>({ownerId:observer.id,sourceId:NONCORE_MARTIAL_FEAT_SPECS.observationalAnalysis.id,targetId,option:'prior-strike-or-spell'});
const observedEligible=(observer:Combatant,origin:Combatant)=>!observer.defeated&&ownsNonCoreMartialFeat(observer,'observationalAnalysis')&&origin.side!=='enemy'&&observer.side!=='enemy';
/** Observational Analysis: added to the bonus Combat Assessment itself gives. */
export function observationalAssessmentBonus(observer:Combatant,targetId:string){
 return (ownsNonCoreMartialFeat(observer,'observationalAnalysis')&&hasScopedEffect(observer.sourceScopedEffects??[],observationIdentity(observer,targetId))?2:0);
}
/** Returns a receipt only when a live observer can benefit. Targets are
 * derived from the validated action, never inferred from damage recipients. */
export function planHostileTargetHistory(state:readonly Combatant[],id:string,actorId:string,targetIds:readonly string[],source:RuleSource):StateChange[]{
 const actor=state.find(c=>c.id===actorId);
 if(!actor||!state.some(c=>observedEligible(c,actor)))return [];
 const ids=[...new Set(targetIds)].filter(id=>state.some(t=>t.id===id&&t.side==='enemy'));
 return ids.length?[{id:id+':target-history',type:OBSERVED_TARGET_CHANGE,entityId:actorId,source,data:{targetIds:ids}}]:[];
}
export function applyHostileTargetHistory(state:readonly Combatant[],change:StateChange):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),ids=change.data.targetIds;
 if(!actor||actor.side==='enemy'||change.type!==OBSERVED_TARGET_CHANGE||!change.id.endsWith(':target-history')||
 !Array.isArray(ids)||ids.length===0||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||!state.some(t=>t.id===id&&t.side==='enemy')))throw Error('Invalid hostile targeting history');
 return state.map(c=>observedEligible(c,actor)?{...c,sourceScopedEffects:(ids as string[]).reduce((effects,id)=>refreshScopedEffect(effects,observationIdentity(c,id),{kind:'turns',actorId:c.id,boundary:'start',remaining:2}),c.sourceScopedEffects??[])}:c);
}

// --- Commander: Plant Banner ---
/** The corner the banner stands in, or undefined while it is carried. */
export function plantedBannerCorner(commander: Combatant): { x: number; y: number } | undefined {
  const at = exclusiveScopedEffect(commander.sourceScopedEffects ?? [], commander.id, NONCORE_MARTIAL_FEAT_SPECS.plantBanner.id)?.option.split(',').map(Number);
  return at&&at.length===2&&at.every(Number.isSafeInteger)&&ownsNonCoreMartialFeat(commander,'plantBanner')&&commander.commanderBanner?.itemId==='class-commander-banner'&&!commander.commanderBanner.companionId ? { x: at[0], y: at[1] } : undefined;
}
/** Whether a creature is in the burst around the planted banner. */
export function plantedBannerContains(commander: Combatant, c: Combatant, radiusFt: number, g: { encounter: Pick<CombatEncounterData, 'gridWidth' | 'gridHeight'>; tileMap: Map<string, GridTile> }): boolean {
  const at = plantedBannerCorner(commander);
  if (!at||at.x<0||at.y<0||at.x>g.encounter.gridWidth||at.y>g.encounter.gridHeight) return false;
  const cells = getBurstCells(at.x, at.y, radiusFt, g.encounter, g.tileMap);
  const corner = { ...at, zFt: getTileElevationFt(at.x, at.y, g.tileMap) };
  return areaCatches({ shape: 'burst', sizeFt: radiusFt, origin: corner, aim: corner, cells }, c, []);
}
/** 4 temporary Hit Points, plus 4 at 4th level and every 4 levels after, for 1 round. */
export function plantBannerTempHp(commander: Combatant, ally: Combatant): Combatant {
  const amount = 4 * (1 + Math.floor(commander.level / 4));
  // Renewed, not stacked: the pool this banner gave is topped back up.
  return grantCombatTemporaryHp(ally, amount, 'Plant Banner', ally.temporaryHpSource === 'Plant Banner' || amount > ally.tempHp, undefined, undefined, { kind: 'turns', actorId: ally.id, boundary: 'start', remaining: 1 });
}

/** "Each time an ally starts their turn within the burst, their temporary Hit Points are renewed." */
export function renewPlantedBannerTempHp(state: readonly Combatant[], startIds: readonly string[], g: { encounter: Pick<CombatEncounterData, 'gridWidth' | 'gridHeight'>; tileMap: Map<string, GridTile> }): Combatant[] {
  return state.map((c) => {
    if (!startIds.includes(c.id) || c.defeated) return c;
    const commander = state.find((a) => a.id !== c.id && a.side === c.side && plantedBannerContains(a, c, 30, g));
    return commander ? plantBannerTempHp(commander, c) : c;
  });
}

export function tacticalExpansionExtraTactics(actor: Combatant): number {
  return ownsNonCoreMartialFeat(actor, 'tacticalExpansion') ? 2 : 0;
}

// --- Exemplar ---
export function hurlAtTheHorizonRangeFt(actor: Combatant, baseRangeFt: number): number {
  if (!ownsNonCoreMartialFeat(actor, 'hurlAtTheHorizon')) return baseRangeFt;
  return baseRangeFt > 0 ? baseRangeFt + 10 : 20;
}

/** Adjust a ranged weapon's effective increment when the weapon has the thrown trait. */
export function thrownIncrementWithHurlAtTheHorizon(
  actor: Combatant,
  traits: readonly string[],
  baseIncrementFt: number | undefined,
): number | undefined {
  if (!baseIncrementFt || baseIncrementFt <= 0) return baseIncrementFt;
  if (!traits.some((t) => t.trim().toLowerCase().startsWith('thrown'))) return baseIncrementFt;
  return hurlAtTheHorizonRangeFt(actor, baseIncrementFt);
}

// --- Gunslinger ---
export function hitTheDirtAcBonus(actor: Combatant): number {
  return ownsNonCoreMartialFeat(actor, 'hitTheDirt') && actor.reactionAvailable ? 2 : 0;
}

export function fakeOutAidBonus(actor: Combatant, degree: DegreeOfSuccess): number {
  if (!ownsNonCoreMartialFeat(actor, 'fakeOut')) return 0;
  return degree === 'criticalSuccess' ? 2 : degree === 'success' ? 1 : 0;
}

// --- Inventor ---
export function gadgetSpecialistDailyCount(actor: Combatant): number {
  if (!ownsNonCoreMartialFeat(actor, 'gadgetSpecialist')) return 0;
  return actor.level >= 14 ? 4 : actor.level >= 8 ? 3 : 2;
}
