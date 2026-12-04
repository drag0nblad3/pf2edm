import type { ImportedFeat, SpellEntry } from '../../types/pf2e';

const RESOLVED_CACHE_KEY = 'wayfinder_resolved_rules_cache_v1';

interface CachedRules {
  spells: Record<string, Partial<SpellEntry>>;
  feats: Record<string, Partial<ImportedFeat>>;
}

export function loadResolvedRulesCache(): CachedRules {
  try {
    const raw = localStorage.getItem(RESOLVED_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CachedRules;
      return {
        spells: parsed.spells ?? {},
        feats: parsed.feats ?? {},
      };
    }
  } catch {
    // ignore
  }
  return { spells: {}, feats: {} };
}

export function saveResolvedSpellRule(name: string, patch: Partial<SpellEntry>) {
  const cache = loadResolvedRulesCache();
  cache.spells[name.trim().toLowerCase()] = patch;
  try {
    localStorage.setItem(RESOLVED_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore
  }
}

export function saveResolvedFeatRule(name: string, patch: Partial<ImportedFeat>) {
  const cache = loadResolvedRulesCache();
  cache.feats[name.trim().toLowerCase()] = patch;
  try {
    localStorage.setItem(RESOLVED_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore
  }
}
