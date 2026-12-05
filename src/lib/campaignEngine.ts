// Stable campaign-engine API. Implementations are owned by domain modules.
export { DEFAULT_STARTING_TREASURY_GP, migrateCampaignState } from './campaigns/stateMigration';
export { formatGpAmount, runEarnIncomeCheck, trainedIncomeSkills, incomeSkillData, vaultResaleGp } from './campaigns/earnIncome';
export type { EarnIncomeResult, IncomeSkill, IncomeSkillOption } from './campaigns/earnIncome';
export { previewIconicLevelPlan, previewPf2eLevelUp, applyPf2eLevelUp } from './campaigns/characterAdvancement';
export type { LevelUpPreview } from './campaigns/characterAdvancement';
export { settleCompletedSession } from './campaigns/sessionSettlement';
export { validateSessionModule } from './campaigns/sessionValidation';
export { buildCampaignBackupJson, parseCampaignBackupJson } from './campaigns/campaignBackup';
