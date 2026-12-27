import type { CampaignState } from '../../types/pf2e';
import { createInitialCampaignState } from './starstone/initialState';
import { addSkillKitsOnce } from '../../lib/campaigns/skillKitUpdate';
import { createStarterRoster } from '../../lib/pathbuilderParser';
import { campaignDefinition, STARSTONE_CAMPAIGN_ID } from './definitions';
import { createRegisteredApCampaignState } from '../../lib/campaigns/apFramework/registry';

const initializers: ReadonlyMap<string, () => CampaignState> = new Map([[STARSTONE_CAMPAIGN_ID, createInitialCampaignState]]);

/** Campaign identity is distinct from the independently saved playthrough/slot ID. */
export function createCampaignState(definitionId = STARSTONE_CAMPAIGN_ID, title?: string): CampaignState {
  return addSkillKitsOnce(authoredCampaignState(definitionId, title));
}

function authoredCampaignState(definitionId: string, title?: string): CampaignState {
  const definition = campaignDefinition(definitionId);
  const initialize = initializers.get(definition.id);
  if (initialize) return initialize();
  const apState = createRegisteredApCampaignState(definition.id, title);
  if (apState) return apState;
  const roster = createStarterRoster();
  return {
    id: 'camp-custom', campaignDefinitionId: definition.id,
    campaignTitle: title?.trim() || definition.title, arcTitle: 'Act I', currentAct: 1,
    lodgeName: 'Campaign Headquarters', ventureCaptain: 'Campaign Guide', overarchingPlot: '',
    worldFlags: [], foreshadowingLedger: [], knownNpcs: [],
    factionReputation: {"Envoy's Alliance": 0, 'Grand Archive': 0, 'Horizon Hunters': 0, 'Radiant Oath': 0, 'Verdant Wheel': 0, 'Vigilant Seal': 0},
    roster, activePartyIds: roster.slice(0,4).map(c => c.id),
    sessions: [], completedSessions: [], activeSessionId: null, treasuryGp: 24,
    vaultItems: [], downtimeLog: [], campaignArc: definition.roadmap,
  };
}
