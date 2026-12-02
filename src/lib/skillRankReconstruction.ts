import type { AttributeKey, ImportedFeat, ProficiencyRank } from '../types/pf2e';
import { getMaxSkillRankAtLevel, getSkillIncreaseBudgetAtLevel } from './pf2eClassProgression';

export interface RankCandidate {
  key: string;
  name: string;
  ability: AttributeKey;
  finalRank: ProficiencyRank;
  lore: boolean;
}
const loreKey = (name: string) => name.trim().toLowerCase().replace(/\s+lore$/, '');
/** Additional Lore advances independently of ordinary skill increases. */
export function additionalLoreRank(feats: ImportedFeat[], loreName: string, level: number): ProficiencyRank {
  const matching = feats.some(f => {
    if (f.level > level) return false;
    const name = f.name.trim().toLowerCase();
    const choice = /^additional lore\s*\(([^)]+)\)$/.exec(name)?.[1] ?? (name === 'additional lore' ? f.extra : undefined);
    return choice !== undefined && loreKey(choice) === loreKey(loreName);
  });
  return matching ? (level >= 15 ? 8 : level >= 7 ? 6 : level >= 3 ? 4 : 2) : 0;
}
export function reconstructSkillRanks(candidates: RankCandidate[], level: number, className: string,
  attributes: Record<AttributeKey, number>, sliced: boolean, feats: ImportedFeat[]): Record<string, ProficiencyRank> {
  if (!sliced) return Object.fromEntries(candidates.map(c => [c.key, c.finalRank]));
  const ranks: Record<string, ProficiencyRank> = {};
  const cap = getMaxSkillRankAtLevel(level, className);
  let budget = getSkillIncreaseBudgetAtLevel(level, className);
  for (const c of candidates) {
    const free = c.lore ? additionalLoreRank(feats, c.name, level) : 0;
    ranks[c.key] = Math.min(c.finalRank, Math.max(c.finalRank > 0 ? 2 : 0, free)) as ProficiencyRank;
  }
  const order = [...candidates].sort((a,b) => b.finalRank - a.finalRank || attributes[b.ability] - attributes[a.ability]);
  for (const tier of [4, 6, 8] as ProficiencyRank[]) {
    if (tier > cap || budget <= 0) break;
    for (const c of order) {
      if (budget <= 0) break;
      if (c.finalRank >= tier && ranks[c.key] === tier - 2) {
        ranks[c.key] = tier;
        budget--;
      }
    }
  }
  return ranks;
}
