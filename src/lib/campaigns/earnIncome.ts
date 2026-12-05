import {
  AttributeKey,
  CampaignState,
  CampaignVaultItem,
  CharacterSheet,
  CompletedSessionRecord,
  ConsumableItem,
  DebriefScene,
  DowntimeActivityRecord,
  ProficiencyRank,
  SessionCompletionExtras,
  SessionModule,
  SessionValidationReport,
  SkillKey,
  SpellEntry,
} from '../../types/pf2e';
import { evaluateDegreeOfSuccess, getLevelDC, rollD20 } from '../pf2eRules';

/**
 * Earn Income table (Player Core Table 4-2): daily earnings in gp for task
 * levels 0-20. Key 21 is the special "20 (critical success)" row.
 * Columns: fail, trained, expert, master, legendary.
 */
const EARN_INCOME_DAILY_GP: Record<
  number,
  { fail: number; T: number; E: number; M: number; L: number }
> = {
  0: { fail: 0.01, T: 0.05, E: 0.05, M: 0.05, L: 0.05 },
  1: { fail: 0.02, T: 0.2, E: 0.2, M: 0.2, L: 0.2 },
  2: { fail: 0.04, T: 0.3, E: 0.3, M: 0.3, L: 0.3 },
  3: { fail: 0.08, T: 0.5, E: 0.5, M: 0.5, L: 0.5 },
  4: { fail: 0.1, T: 0.7, E: 0.8, M: 0.8, L: 0.8 },
  5: { fail: 0.2, T: 0.9, E: 1.0, M: 1.0, L: 1.0 },
  6: { fail: 0.3, T: 1.5, E: 2.0, M: 2.0, L: 2.0 },
  7: { fail: 0.4, T: 2.0, E: 2.5, M: 2.5, L: 2.5 },
  8: { fail: 0.5, T: 2.5, E: 3.0, M: 3.0, L: 3.0 },
  9: { fail: 0.6, T: 3, E: 4, M: 4, L: 4 },
  10: { fail: 0.7, T: 4, E: 5, M: 6, L: 6 },
  11: { fail: 0.8, T: 5, E: 6, M: 8, L: 8 },
  12: { fail: 0.9, T: 6, E: 8, M: 10, L: 10 },
  13: { fail: 1, T: 7, E: 10, M: 15, L: 15 },
  14: { fail: 1.5, T: 8, E: 15, M: 20, L: 20 },
  15: { fail: 2, T: 10, E: 20, M: 28, L: 28 },
  16: { fail: 2.5, T: 13, E: 25, M: 36, L: 40 },
  17: { fail: 3, T: 15, E: 30, M: 45, L: 55 },
  18: { fail: 4, T: 20, E: 45, M: 70, L: 90 },
  19: { fail: 6, T: 30, E: 60, M: 100, L: 130 },
  20: { fail: 8, T: 40, E: 75, M: 150, L: 200 },
  21: { fail: 0, T: 50, E: 90, M: 175, L: 300 },
};

/** Daily gp for one Earn Income result. Untrained characters can't Earn Income. */
export function earnIncomeDailyGp(taskLevel: number, prof: ProficiencyRank, degree: EarnIncomeResult['degree']): number {
  if (prof < 2) return 0;
  const level = Math.max(0, Math.min(20, Math.trunc(taskLevel)));
  const rankKey: 'T' | 'E' | 'M' | 'L' = prof >= 8 ? 'L' : prof >= 6 ? 'M' : prof >= 4 ? 'E' : 'T';
  if (degree === 'criticalSuccess') return EARN_INCOME_DAILY_GP[level + 1][rankKey];
  if (degree === 'success') return EARN_INCOME_DAILY_GP[level][rankKey];
  if (degree === 'failure') return EARN_INCOME_DAILY_GP[level].fail;
  return 0;
}

/** Player Core: items sell for half their price, rounded down to the copper.
 * There is no minimum sale price. Ported from stale PR #12. */
export function vaultResaleGp(item: Pick<CampaignVaultItem, 'gpValue'>): number {
  return Math.max(0, Math.floor(item.gpValue * 50 + 1e-8) / 100);
}

export interface EarnIncomeResult {
  naturalRoll: number;
  modifier: number;
  total: number;
  dc: number;
  degree: 'criticalSuccess' | 'success' | 'failure' | 'criticalFailure';
  dailyGp: number;
  totalGp: number;
  record: DowntimeActivityRecord;
}

export function formatGpAmount(gp: number): string {
  const rounded = Math.round(gp * 100) / 100;
  if (Number.isInteger(rounded)) return `${rounded} gp`;
  return `${rounded.toFixed(2).replace(/0$/, '')} gp`;
}

/** Earn Income is a Crafting, Lore or Performance action (Player Core).
 * A Lore is addressed by its index in the sheet's lores. */
export type IncomeSkill = 'crafting' | 'performance' | `lore:${number}`;
export interface IncomeSkillOption { key: IncomeSkill; label: string; modifier: number; profRank: ProficiencyRank }

export function incomeSkillData(pc: CharacterSheet, skill: IncomeSkill): IncomeSkillOption | undefined {
  if (skill.startsWith('lore:')) {
    const index = Number(skill.slice(5));
    const lore = Number.isSafeInteger(index) && index >= 0 ? pc.lores?.[index] : undefined;
    return lore ? { key: skill, label: lore.name, modifier: lore.modifier, profRank: lore.profRank } : undefined;
  }
  if (skill !== 'crafting' && skill !== 'performance') return undefined;
  const entry = pc.skills[skill];
  return entry ? { key: skill, label: skill === 'crafting' ? 'Crafting' : 'Performance', modifier: entry.modifier, profRank: entry.profRank } : undefined;
}

/** Trained Crafting, Performance and Lore options, best modifier first. */
export function trainedIncomeSkills(pc: CharacterSheet): IncomeSkillOption[] {
  const keys: IncomeSkill[] = ['crafting', 'performance', ...(pc.lores ?? []).map((_, i): IncomeSkill => `lore:${i}`)];
  return keys.flatMap((key) => {
    const data = incomeSkillData(pc, key);
    return data && data.profRank >= 2 ? [data] : [];
  }).sort((a, b) => b.modifier - a.modifier);
}

export function runEarnIncomeCheck(
  pc: CharacterSheet,
  skill: IncomeSkill,
  taskLevel: number,
  days: number,
  afterSessionNumber: number
): EarnIncomeResult {
  // The task level can't exceed your own level (Player Core Earn Income).
  const clampedLevel = Math.max(0, Math.min(20, pc.level, Math.trunc(taskLevel)));
  const clampedDays = Math.max(1, Math.min(14, Math.floor(days)));
  const skillData = incomeSkillData(pc, skill);
  const prof: ProficiencyRank = skillData?.profRank ?? 0;
  const modifier = skillData?.modifier ?? 0;
  const dc = getLevelDC(clampedLevel);
  const naturalRoll = rollD20();
  const total = naturalRoll + modifier;
  const degree = evaluateDegreeOfSuccess(naturalRoll, total, dc);
  const dailyGp = earnIncomeDailyGp(clampedLevel, prof, degree);

  const totalGp = Math.round(dailyGp * clampedDays * 100) / 100;
  const degreeText =
    degree === 'criticalSuccess'
      ? 'Critical Success'
      : degree === 'success'
      ? 'Success'
      : degree === 'failure'
      ? 'Failure'
      : 'Critical Failure';

  const skillLabel = skillData?.label ?? skill;
  const record: DowntimeActivityRecord = {
    id: `dt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    afterSessionNumber,
    characterId: pc.id,
    characterName: pc.name,
    activityType: 'earn_income',
    summary: `${pc.name} spent ${clampedDays}d on Level ${clampedLevel} ${skillLabel} work (rolled ${total} vs DC ${dc}: ${degreeText}) and earned ${formatGpAmount(totalGp)}.`,
    goldDeltaGp: totalGp,
    daysSpent: clampedDays,
  };

  return {
    naturalRoll,
    modifier,
    total,
    dc,
    degree,
    dailyGp,
    totalGp,
    record,
  };
}
