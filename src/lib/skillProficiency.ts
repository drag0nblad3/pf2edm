import type { ImportedFeat, ProficiencyRank } from '../types/pf2e';

/** Untrained Improvisation and Clever Improviser do not confer training.
 * Their bonus applies to untrained skill checks, not weapons or saves. */
export function untrainedImprovisationBonus(level: number, feats: ImportedFeat[] = [], specials: string[] = []): number {
  const names = [...feats.map(f=>f.name), ...specials].map(n=>n.trim().toLowerCase());
  if (!names.some(n=>n==='untrained improvisation'||n==='clever improviser')) return 0;
  return Math.max(0, level >= 7 ? level : level >= 5 ? level - 1 : level - 2);
}
export function skillProficiency(level: number, rank: ProficiencyRank, untrainedBonus = 0): number {
  return rank > 0 ? level + rank : untrainedBonus;
}

export function canAttemptTrainedAction(rank: ProficiencyRank | undefined, feats: ImportedFeat[] = []): boolean {
  return rank === undefined || rank >= 2 || feats.some(f=>f.name.trim().toLowerCase()==='clever improviser');
}
