import { validateBackupCampaign } from '../deviceBackup';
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
import { migrateCampaignState } from './stateMigration';


/**
 * Full portable campaign save backup (.json) export and restore.
 */
export function buildCampaignBackupJson(campaign: CampaignState): string {
  return JSON.stringify(
    {
      format: 'wayfinder_campaign_backup_v1',
      exportedAt: new Date().toISOString(),
      campaign,
    },
    null,
    2
  );
}

export function parseCampaignBackupJson(rawText: string): CampaignState {
  const cleaned = rawText.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const parsed = JSON.parse(cleaned);
  const candidate: CampaignState | undefined =
    parsed?.format === 'wayfinder_campaign_backup_v1' && parsed?.campaign
      ? parsed.campaign
      : parsed?.campaignTitle && Array.isArray(parsed?.roster) && Array.isArray(parsed?.sessions)
      ? parsed
      : undefined;

  if (!candidate || !candidate.campaignTitle || !Array.isArray(candidate.roster) || !Array.isArray(candidate.sessions)) {
    throw new Error('File is not a valid Wayfinder Chronicle campaign backup (.json).');
  }

  return migrateCampaignState(validateBackupCampaign(candidate));
}
