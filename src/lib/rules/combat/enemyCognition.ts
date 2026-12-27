/**
 * Enemy cognition: how cleverly a creature fights, from its own statblock.
 *
 * Ported from PR #8 onto the rules-engine enemy AI. Two things are kept
 * separate on purpose:
 *  - Cognition comes from the creature (Intelligence modifier, the mindless
 *    trait, animal instinct). It never reads PC sheet stats.
 *  - Pressure comes from the GM's difficulty setting for the encounter.
 *
 * The AI never targets the lowest-HP, lowest-AC or weakest-save PC. Targets
 * are scored by proximity, flanking, spreading pressure across the party and
 * visibility, then picked with a bounded random choice so enemies vary without
 * making nonsensical blunders.
 */
import type { Combatant, GridTile, WeaponAttack } from '../../../types/pf2e';
import {getTileElevationFt,creatureDistanceFt,withinCreatureReach} from './gridGeometry';
import {meleeReachFt} from './sizeEffects';
import {checkCreatureLine} from './visibility';
import {isFlankedBy} from './defensiveGeometry';

export type EnemySentience = 'mindless' | 'instinctive' | 'sapient';
export type EnemyDifficulty = 'forgiving' | 'standard' | 'challenging';
export const ENEMY_DIFFICULTIES: ReadonlyArray<{ value: EnemyDifficulty; label: string; hint: string }> = [
  { value: 'forgiving', label: 'Forgiving', hint: 'Enemies play loosely and rarely coordinate.' },
  { value: 'standard', label: 'Standard', hint: 'Enemies fight as their Intelligence suggests.' },
  { value: 'challenging', label: 'Challenging', hint: 'Enemies press every advantage they understand.' },
];

export interface EnemyAIProfile {
  intelligenceMod: number;
  sentience: EnemySentience;
  /** 0 (no tactics) to about 1 (brilliant, challenging). Scales flanking and cover awareness. */
  tactics: number;
  /** Score window for the random pick. Higher is looser play. */
  variety: number;
  /** How many Strikes the creature will make in a turn before doing something else. */
  attackLimit: number;
  /** 0 to about 1. Sapient creatures spread pressure across the party. */
  coordination: number;
}

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const CLEARLY_SAPIENT = ['humanoid', 'dragon', 'fey', 'fiend', 'celestial', 'monitor'];

export type CognitionSource = Pick<Combatant, 'traits' | 'intelligenceMod' | 'sentience'>;

export function enemySentience(enemy: CognitionSource): EnemySentience {
  const traits = new Set((enemy.traits ?? []).map((t) => t.toLowerCase()));
  if (traits.has('mindless')) return 'mindless';
  if (enemy.sentience) return enemy.sentience;
  const int = knownInt(enemy);
  // Undead, construct or ooze alone do not prove a lack of agency: only the
  // mindless trait does. Animals and very low Intelligence act on instinct.
  if (traits.has('animal') && (int === undefined || int <= -3)) return 'instinctive';
  if (!CLEARLY_SAPIENT.some((t) => traits.has(t)) && int !== undefined && int <= -4) return 'instinctive';
  return 'sapient';
}

function knownInt(enemy: CognitionSource): number | undefined {
  return typeof enemy.intelligenceMod === 'number' && Number.isFinite(enemy.intelligenceMod) ? enemy.intelligenceMod : undefined;
}

export function enemyAIProfile(enemy: CognitionSource, difficulty: EnemyDifficulty = 'standard'): EnemyAIProfile {
  const sentience = enemySentience(enemy);
  const intelligenceMod = knownInt(enemy) ?? (sentience === 'mindless' ? -5 : sentience === 'instinctive' ? -4 : 0);
  const aptitude = clamp((intelligenceMod + 5) / 10, 0, 1);
  const base = sentience === 'mindless' ? 0 : sentience === 'instinctive' ? 0.12 + 0.22 * aptitude : 0.35 + 0.6 * aptitude;
  const pressure = difficulty === 'forgiving' ? 0.65 : difficulty === 'challenging' ? 1.1 : 0.85;
  const tactics = base * pressure;
  return {
    intelligenceMod,
    sentience,
    tactics,
    variety: difficulty === 'forgiving' ? 7 : difficulty === 'challenging' ? 2.5 : 4.5,
    // Thinking creatures stop at two attacks and do something useful with the
    // third action; beasts and mindless things keep swinging.
    attackLimit: sentience !== 'sapient' || difficulty === 'challenging' ? 3 : 2,
    coordination: sentience === 'sapient' ? tactics : 0,
  };
}

export interface ScoredChoice<T> { value: T; score: number }

/** Bounded softmax over the top 4 choices within the variety window of the best. */
export function chooseEnemyOption<T>(choices: ScoredChoice<T>[], variety: number, random: () => number = Math.random): T | undefined {
  const ranked = choices.filter((c) => Number.isFinite(c.score)).sort((a, b) => b.score - a.score);
  if (!ranked.length) return undefined;
  const top = ranked[0].score;
  const pool = ranked.filter((c) => c.score >= top - variety).slice(0, 4);
  const weights = pool.map((c) => Math.exp((c.score - top) / Math.max(1, variety / 2)));
  let draw = clamp(random(), 0, 0.999999999) * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) {
    draw -= weights[i];
    if (draw < 0) return pool[i].value;
  }
  return pool[0].value;
}

export interface TargetFactors {
  distanceFt: number;
  /** The attacker would flank this target. */
  flanked: boolean;
  /** Other enemies within 10 feet of this target. */
  alliesNear: number;
  /** Flat check DC the attacker faces (0 observed, 5 concealed, 11 hidden). */
  flatCheckDC: number;
  /** The attacker already Struck this target this turn. */
  attackedThisTurn: boolean;
  /** A reviewed ability (such as Pack Attack) adds damage against this target. */
  abilityBonus?: boolean;
  /** Optional public-info tactical bonus from enemyTacticalAppraisal. */
  tacticalBonus?: number;
}

/** Target score from public tactical facts only. Never HP, AC or saves. */
export function scoreEnemyTarget(profile: EnemyAIProfile, f: TargetFactors): number {
  return Math.max(-8, -f.distanceFt / 10)
    + (f.attackedThisTurn ? 2 : 0)
    + (f.flanked ? 5 * profile.tactics : 0)
    + (f.abilityBonus ? 4 + 4 * profile.tactics : 0)
    - profile.coordination * Math.min(3, f.alliesNear) * 2
    - f.flatCheckDC * 0.35
    + (f.tacticalBonus ?? 0);
}

/** Movement bonus for a square that sets up a flank, scaled by tactics (35 at full). */
export function flankSeekingBonus(profile: EnemyAIProfile): number {
  return Math.round(35 * Math.min(1, profile.tactics / 0.5));
}

/** Score the current square and candidate squares against identical public
 * positional facts. In particular, an already established flank is not a
 * new benefit gained by moving to another equivalent square. */
export function enemyPositionScore(enemy:Combatant,nearestPc:Combatant,allCombatants:Combatant[],tileMap:Map<string,GridTile>,meleeWeapon:WeaponAttack|undefined,rangedWeapon:WeaponAttack|undefined,preferredSpacingFt:number,profile:EnemyAIProfile):number{
 const distance=creatureDistanceFt(enemy,nearestPc);
 if(enemy.tactics==='ranged_skirmisher'&&rangedWeapon){
  const hasLos=!checkCreatureLine(enemy,nearestPc,tileMap).blocked;
  return (hasLos?40:-30)+enemy.zFt*2-Math.abs(distance-preferredSpacingFt);
 }
 // Weaponless swarms must enter overlapping space; being within nominal
 // melee reach is not equivalent to reaching their area attack target.
 if(enemy.traits?.includes('swarm')&&!meleeWeapon&&!rangedWeapon)return -distance;
 if(!withinCreatureReach(enemy,nearestPc,meleeReachFt(enemy,meleeWeapon)))return -distance;
 return 50-distance+(isFlankedBy(nearestPc,enemy,allCombatants)?flankSeekingBonus(profile):0);
}

/** Score reachable squares using public tactical facts and retain the existing
 * minimum improvement threshold. Locomotion mode remains the caller's choice. */
export function chooseEnemyMovementDestination(enemy:Combatant,nearestPc:Combatant,allCombatants:Combatant[],tileMap:Map<string,GridTile>,reachable:ReadonlyMap<string,unknown>,meleeWeapon:WeaponAttack|undefined,rangedWeapon:WeaponAttack|undefined,preferredSpacingFt:number,_distToNearest:number,profile:EnemyAIProfile,destinationEvaluator?:(cx:number,cy:number,cz:number)=>number,destinationAllowed?:(x:number,y:number)=>boolean):{x:number;y:number}|undefined{
  if (reachable.size > 0) {
    const ranked: { x:number; y:number; score:number }[] = [];
    for (const [k] of reachable.entries()) {
      const [cx, cy] = k.split(',').map(Number);
      const cz = getTileElevationFt(cx, cy, tileMap);
      const projected={...enemy,x:cx,y:cy,zFt:cz};
      let score=enemyPositionScore(projected,nearestPc,allCombatants,tileMap,meleeWeapon,rangedWeapon,preferredSpacingFt,profile);
      if(destinationEvaluator)score+=destinationEvaluator(cx,cy,cz);
      ranked.push({x:cx,y:cy,score});
    }

    if (ranked.length) {
      const currentScore=enemyPositionScore(enemy,nearestPc,allCombatants,tileMap,meleeWeapon,rangedWeapon,preferredSpacingFt,profile)+(destinationEvaluator?destinationEvaluator(enemy.x,enemy.y,enemy.zFt):0);
      // Score cheaply first; only preflight the highest-ranked improving
      // routes until the native movement owner admits one.
      const bestCell=ranked.sort((a,b)=>b.score-a.score).find(c=>c.score>currentScore+2&&(!destinationAllowed||destinationAllowed(c.x,c.y)));
      if(bestCell)return {x:bestCell.x,y:bestCell.y};
    }
  }
}
