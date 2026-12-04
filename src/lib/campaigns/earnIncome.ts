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
import { evaluateDegreeOfSuccess, rollD20 } from '../pf2eRules';

/**
 * PF2e Remastered Level-Based DCs (Table 10-5, Levels 0-10)
 */
const PF2E_LEVEL_DCS: Record<number, number> = {
  0: 14,
  1: 15,
  2: 16,
  3: 18,
  4: 19,
  5: 20,
  6: 22,
  7: 23,
  8: 24,
  9: 26,
  10: 27,
};

/**
 * PF2e Remastered Earn Income Table (daily earnings in gp, Levels 0-8)
 * Columns: fail, trained, expert, master, legendary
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
};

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

export function runEarnIncomeCheck(
  pc: CharacterSheet,
  skill: SkillKey,
  taskLevel: number,
  days: number,
  afterSessionNumber: number
): EarnIncomeResult {
  const clampedLevel = Math.max(0, Math.min(7, taskLevel));
  const clampedDays = Math.max(1, Math.min(14, Math.floor(days)));
  const skillData = pc.skills[skill];
  const prof: ProficiencyRank = skillData?.profRank ?? 0;
  const modifier = skillData?.modifier ?? 0;
  const dc = PF2E_LEVEL_DCS[clampedLevel] ?? 15;
  const naturalRoll = rollD20();
  const total = naturalRoll + modifier;
  const degree = evaluateDegreeOfSuccess(naturalRoll, total, dc);

  const rankKey: 'T' | 'E' | 'M' | 'L' =
    prof >= 8 ? 'L' : prof >= 6 ? 'M' : prof >= 4 ? 'E' : 'T';

  let dailyGp = 0;
  if (degree === 'criticalSuccess') {
    const critRow = EARN_INCOME_DAILY_GP[clampedLevel + 1] ?? EARN_INCOME_DAILY_GP[8];
    dailyGp = critRow[rankKey];
  } else if (degree === 'success') {
    const row = EARN_INCOME_DAILY_GP[clampedLevel] ?? EARN_INCOME_DAILY_GP[1];
    dailyGp = row[rankKey];
  } else if (degree === 'failure') {
    const row = EARN_INCOME_DAILY_GP[clampedLevel] ?? EARN_INCOME_DAILY_GP[1];
    dailyGp = row.fail;
  } else {
    dailyGp = 0;
  }

  const totalGp = Math.round(dailyGp * clampedDays * 100) / 100;
  const degreeText =
    degree === 'criticalSuccess'
      ? 'Critical Success'
      : degree === 'success'
      ? 'Success'
      : degree === 'failure'
      ? 'Failure'
      : 'Critical Failure';

  const skillLabel = skill.charAt(0).toUpperCase() + skill.slice(1);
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
