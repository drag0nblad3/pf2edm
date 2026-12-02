import type { Combatant } from '../types/pf2e';

export type EnemySentience = 'mindless' | 'instinctive' | 'sapient';
export type EnemyDifficulty = 'forgiving' | 'standard' | 'challenging';
export interface EnemyAIProfile {
  intelligenceMod: number;
  sentience: EnemySentience;
  tactics: number;
  variety: number;
  attackLimit: number;
  coordination: number;
}
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

/** Creature cognition and player-facing pressure are independent. Never use PC sheet stats. */
export function enemyAIProfile(enemy: Pick<Combatant, 'traits' | 'intelligenceMod' | 'sentience'>, difficulty: EnemyDifficulty = 'standard'): EnemyAIProfile {
  const traits = new Set((enemy.traits ?? []).map(t => t.toLowerCase()));
  const knownInt = typeof enemy.intelligenceMod === 'number' && Number.isFinite(enemy.intelligenceMod) ? enemy.intelligenceMod : undefined;
  // Mindless is explicit; undead/construct/ooze alone do not prove lack of agency.
  const clearlySapient = ['humanoid','dragon','fey','fiend','celestial','monitor'].some(t=>traits.has(t));
  const sentience = traits.has('mindless') ? 'mindless' : enemy.sentience ??
    (traits.has('animal') && (knownInt === undefined || knownInt <= -3) ? 'instinctive' :
      !clearlySapient && knownInt !== undefined && knownInt <= -4 ? 'instinctive' : 'sapient');
  const intelligenceMod = knownInt ?? (sentience === 'mindless' ? -5 : sentience === 'instinctive' ? -4 : 0);
  const aptitude = clamp((intelligenceMod + 5) / 10, 0, 1);
  const tactics = sentience === 'mindless' ? 0 : sentience === 'instinctive' ? 0.12 + 0.22 * aptitude : 0.35 + 0.60 * aptitude;
  const pressure = difficulty === 'forgiving' ? 0.65 : difficulty === 'challenging' ? 1.1 : 0.85;
  return { intelligenceMod, sentience, tactics: tactics * pressure,
    variety: difficulty === 'forgiving' ? 7 : difficulty === 'challenging' ? 2.5 : 4.5,
    attackLimit: sentience === 'mindless' || sentience === 'instinctive' || difficulty === 'challenging' ? 3 : 2,
    coordination: sentience === 'sapient' ? tactics * pressure : 0 };
}
export interface ScoredChoice<T> { value: T; score: number }
/** Sample only reasonably useful choices. A bounded score window prevents nonsensical blunders. */
export function chooseEnemyOption<T>(choices: ScoredChoice<T>[], variety: number, random: () => number = Math.random): T | undefined {
  const ranked = choices.filter(c => Number.isFinite(c.score)).sort((a,b) => b.score-a.score);
  if (!ranked.length) return undefined;
  const top = ranked[0].score;
  const pool = ranked.filter(c => c.score >= top - variety).slice(0, 4);
  const weights = pool.map(c => Math.exp((c.score-top)/Math.max(1, variety/2)));
  let draw = clamp(random(), 0, 0.999999999) * weights.reduce((a,b)=>a+b,0);
  for (let i=0;i<pool.length;i++) { draw -= weights[i]; if(draw<0) return pool[i].value; }
  return pool[0].value;
}
