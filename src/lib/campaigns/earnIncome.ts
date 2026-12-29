import {ancestryDowntimeModifiers} from '../ancestryCombatPassives';
import {acupunctureModifiers} from './acupuncture';
import {canAttemptSkillAction} from '../rules/exploration/skillActionAccess';
import {ownsActionSource} from '../rules/exploration/authoredSkillActions';
import {explorationSkillModifier,explorationLoreModifier} from '../rules/exploration/untrainedImprovisation';
import {sessionSkillModifiers} from './challengeChecks';
import {stackModifiers} from '../rules/resolution/modifiers';
import {assuranceResult} from '../rules/exploration/medicineFeats';
import {loreAssuranceResult} from '../rules/exploration/skillTrainingFeats';
import {
  CampaignVaultItem,
  CharacterSheet,
  DowntimeActivityRecord,
  ProficiencyRank,
} from '../../types/pf2e';
import { getLevelDC, rollD20 } from '../pf2eRules';
import { resolveEarnIncomeTask,type EarnIncomeTask } from '../rules/exploration/earnIncome';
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
const incomeSkillRules = {
  crafting:{label:'Crafting'}, performance:{label:'Performance'},
  diplomacy:{label:'Diplomacy',source:'feats:5nc5ridFBfYpn2Om'}, // Bargain Hunter
} as const;
type StandardIncomeSkill=keyof typeof incomeSkillRules;
export type IncomeSkill = StandardIncomeSkill | `lore:${number}`;
export interface IncomeSkillOption { key: IncomeSkill; label: string; modifier: number; profRank: ProficiencyRank; eligible:boolean }

export function incomeSkillData(pc: CharacterSheet, skill: IncomeSkill): IncomeSkillOption | undefined {
  if (skill.startsWith('lore:')) {
    const index = Number(skill.slice(5));
    const lore = Number.isSafeInteger(index) && index >= 0 ? pc.lores?.[index] : undefined;
    return lore ? { key: skill, label: lore.name, modifier: explorationLoreModifier(pc,lore)+stackModifiers([...sessionSkillModifiers(pc,'lore'),...acupunctureModifiers(pc),...ancestryDowntimeModifiers(pc)]).total, profRank: lore.profRank,eligible:canAttemptSkillAction(pc,lore.profRank,2) } : undefined;
  }
  if (!Object.hasOwn(incomeSkillRules,skill)) return undefined;
  const standard=skill as StandardIncomeSkill;
  const rule=incomeSkillRules[standard];
  const entry=pc.skills[standard];
  if(!entry)return undefined;
  // A feat substitution requires actual training, not a grant to attempt trained actions.
  if('source' in rule&&(!ownsActionSource(pc,rule.source)||entry.profRank<2))return undefined;
  return {key:standard,label:rule.label,modifier:explorationSkillModifier(pc,standard)+stackModifiers([...sessionSkillModifiers(pc,standard),...acupunctureModifiers(pc),...ancestryDowntimeModifiers(pc)]).total,profRank:entry.profRank,eligible:canAttemptSkillAction(pc,entry.profRank,2)};
}

/** Trained Crafting, Performance and Lore options, best modifier first. */
export function trainedIncomeSkills(pc: CharacterSheet): IncomeSkillOption[] {
  const keys: IncomeSkill[] = [...Object.keys(incomeSkillRules) as StandardIncomeSkill[], ...(pc.lores ?? []).map((_, i): IncomeSkill => `lore:${i}`)];
  return keys.flatMap((key) => {
    const data = incomeSkillData(pc, key);
    return data?.eligible ? [data] : [];
  }).sort((a, b) => b.modifier - a.modifier);
}

export function incomeAssuranceTotal(pc:CharacterSheet,skill:IncomeSkill){
 const data=incomeSkillData(pc,skill);
 if(!data?.eligible||data.profRank<2)return;
 return skill.startsWith('lore:')?loreAssuranceResult(pc,data.label):assuranceResult(pc,skill as StandardIncomeSkill,pc.level,data.profRank);
}

/** Declarative action-scoped outcomes for exact acquired sources. The
 * published Experienced Professional (Player Core) is bound to Lore only. */
const incomeOutcomeRules=[{
 source:'feats:sMm0UfYxEPpq2Yzd',minimumRank:2,skill:'lore',
 degreeAdjustments:[{source:'feats:sMm0UfYxEPpq2Yzd',from:'criticalFailure',to:'failure'}],
 multiplierRank:4,incomeMultipliers:[{source:'feats:sMm0UfYxEPpq2Yzd',initialDegree:'failure',factor:2}],
}] as const;
function incomeOutcomeModifiers(pc:CharacterSheet,data:IncomeSkillOption|undefined):Pick<EarnIncomeTask,'degreeAdjustments'|'incomeMultipliers'>{
 const applicable=incomeOutcomeRules.filter(rule=>data?.eligible&&data.key.startsWith(rule.skill+':')&&data.profRank>=rule.minimumRank&&
  pc.feats?.some(f=>f.level>=1&&f.level<=pc.level&&(f.sourceLink?
    f.sourceLink.documentId===rule.source&&f.sourceLink.revision==='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===rule.source):
    (f.publishedFeatSourceId??f.id)===rule.source)));
 return {degreeAdjustments:applicable.flatMap(rule=>[...rule.degreeAdjustments]),incomeMultipliers:applicable.flatMap(rule=>data!.profRank>=rule.multiplierRank?[...rule.incomeMultipliers]:[])};
}

export function runEarnIncomeCheck(
  pc: CharacterSheet,
  skill: IncomeSkill,
  taskLevel: number,
  days: number,
  afterSessionNumber: number,
  useAssurance=false
): EarnIncomeResult {
  // Campaign job availability policy (not a universal RAW character-level restriction).
  const clampedLevel = Math.max(0, Math.min(20, pc.level, Math.trunc(taskLevel)));
  if(!Number.isSafeInteger(days)||days<1)throw Error('Invalid requested downtime days');
  const clampedDays=days;
  const skillData = incomeSkillData(pc, skill);
  const prof: ProficiencyRank = skillData?.profRank ?? 0;
  const modifier = skillData?.modifier ?? 0;
  const dc = getLevelDC(clampedLevel);
  const fixedTotal=useAssurance?incomeAssuranceTotal(pc,skill):undefined;
  if(useAssurance&&fixedTotal===undefined)throw Error('Earn Income Assurance is unavailable');
  const resolved=resolveEarnIncomeTask({taskLevel:clampedLevel,proficiency:prof,modifier,dc,requestedDays:clampedDays,availableDays:clampedDays,fixedTotal,...incomeOutcomeModifiers(pc,skillData),untrainedActionPermission:prof===0&&skillData?.eligible===true?true:undefined},()=>rollD20());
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
    summary: `${pc.name} spent ${daysSpent}d on Level ${clampedLevel} ${skillLabel} work (${useAssurance?'Assurance':'rolled'} ${total} vs DC ${dc}: ${degreeText}) and earned ${formatGpAmount(totalGp)}.`,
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
