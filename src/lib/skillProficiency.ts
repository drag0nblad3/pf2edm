import type { ImportedFeat, ProficiencyRank } from '../types/pf2e';

/** Untrained Improvisation and Clever Improviser do not confer training.
 * Their bonus applies to untrained skill checks, not weapons or saves. */
export function untrainedImprovisationBonus(level: number, feats: ImportedFeat[] = [], specials: string[] = []): number {
  const names = [...feats.map(f=>f.name), ...specials].map(n=>n.trim().toLowerCase());
  if (!names.some(n=>n==='untrained improvisation'||n==='clever improviser')) return 0;
  return level >= 7 ? level : Math.floor(level / 2);
}
export function skillProficiency(level: number, rank: ProficiencyRank, untrainedBonus = 0): number {
  return rank > 0 ? level + rank : untrainedBonus;
}
