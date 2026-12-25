import type { CampaignState } from '../../types/pf2e';
import { campaignDefinition, CUSTOM_CAMPAIGN_ID, listAuthoredCampaignDefinitions, type CampaignDefinition } from './definitions';

export interface CampaignLibraryGroup {
  key: string;
  definitionId: string;
  title: string;
  authored: boolean;
  saves: CampaignState[];
}
/** Registered authored stories are listed even before their first playthrough.
 * Save slots stay flat in the persisted store; this index groups them by story.
 * Unknown/imported packs never become authored story choices automatically.
 */
export function groupCampaignSaves(saves: readonly CampaignState[], authored: readonly CampaignDefinition[] = listAuthoredCampaignDefinitions()): CampaignLibraryGroup[] {
  const groups = new Map<string, CampaignLibraryGroup>();
  for (const definition of authored) {
    groups.set(definition.id, { key: definition.id, definitionId: definition.id, title: definition.title, authored: true, saves: [] });
  }
  for (const save of saves) {
    const id = campaignDefinition(save.campaignDefinitionId).id;
    const key = id === CUSTOM_CAMPAIGN_ID ? 'imported:' + save.campaignTitle : id;
    let group = groups.get(key);
    if (!group) {
      group = { key, definitionId: id, title: save.campaignTitle, authored: false, saves: [] };
      groups.set(key, group);
    }
    group.saves.push(save);
  }
  return [...groups.values()];
}
