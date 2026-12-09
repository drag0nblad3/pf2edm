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
import { getLevelDC, rollD20 } from '../pf2eRules';
import { resolveEarnIncomeTask } from '../rules/exploration/earnIncome';
import {canAttemptSkillAction} from '../rules/exploration/skillActionAccess';
import {explorationSkillModifier,explorationLoreModifier} from '../rules/exploration/untrainedImprovisation';
export { earnIncomeDailyGp } from '../rules/exploration/earnIncome';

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
export interface IncomeSkillOption { key: IncomeSkill; label: string; modifier: number; profRank: ProficiencyRank; eligible:boolean }

export function incomeSkillData(pc: CharacterSheet, skill: IncomeSkill): IncomeSkillOption | undefined {
  if (skill.startsWith('lore:')) {
    const index = Number(skill.slice(5));
    const lore = Number.isSafeInteger(index) && index >= 0 ? pc.lores?.[index] : undefined;
    return lore ? { key: skill, label: lore.name, modifier: explorationLoreModifier(pc,lore), profRank: lore.profRank, eligible:canAttemptSkillAction(pc,lore.profRank,2) } : undefined;
  }
  if (skill !== 'crafting' && skill !== 'performance') return undefined;
  const entry = pc.skills[skill];
  return entry ? { key: skill, label: skill === 'crafting' ? 'Crafting' : 'Performance', modifier: explorationSkillModifier(pc,skill), profRank: entry.profRank, eligible:canAttemptSkillAction(pc,entry.profRank,2) } : undefined;
}

/** Eligible Crafting, Performance and known Lore options, best modifier first.
 * Keep the existing exported name for callers. */
export function trainedIncomeSkills(pc: CharacterSheet): IncomeSkillOption[] {
  const keys: IncomeSkill[] = ['crafting', 'performance', ...(pc.lores ?? []).map((_, i): IncomeSkill => `lore:${i}`)];
  return keys.flatMap((key) => {
    const data = incomeSkillData(pc, key);
    return data?.eligible ? [data] : [];
  }).sort((a, b) => b.modifier - a.modifier);
}

export function runEarnIncomeCheck(
  pc: CharacterSheet,
  skill: IncomeSkill,
  taskLevel: number,
  days: number,
  afterSessionNumber: number
): EarnIncomeResult {
  // Campaign job availability policy (not a universal RAW character-level restriction).
  const clampedLevel = Math.max(0, Math.min(20, pc.level, Math.trunc(taskLevel)));
  if(!Number.isSafeInteger(days)||days<1)throw Error('Invalid requested downtime days');
  const clampedDays=days;
  const skillData = incomeSkillData(pc, skill);
  const prof: ProficiencyRank = skillData?.profRank ?? 0;
  const modifier = skillData?.modifier ?? 0;
  const dc = getLevelDC(clampedLevel);
  const resolved=resolveEarnIncomeTask({taskLevel:clampedLevel,proficiency:prof,modifier,dc,requestedDays:clampedDays,availableDays:clampedDays,...(prof===0&&skillData?.eligible?{untrainedActionPermission:true as const}:{})},()=>rollD20());
  const {total,degree,dailyGp,totalGp,daysSpent}=resolved;
  const naturalRoll=resolved.natural??0;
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
    summary: `${pc.name} spent ${daysSpent}d on Level ${clampedLevel} ${skillLabel} work (rolled ${total} vs DC ${dc}: ${degreeText}) and earned ${formatGpAmount(totalGp)}.`,
    goldDeltaGp: totalGp,
    daysSpent,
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
