import type { CampaignState, SessionNode } from '../../types/pf2e';
import { campaignDefinition, STARSTONE_CAMPAIGN_ID } from '../../data/campaigns/definitions';
import { NPC_PORTRAITS } from '../../data/campaigns/starstone/assets';
import { resolveApNpcPortrait, resolveApOutfitterAccess } from './apFramework/registry';

const OUTFITTER_NODE_IDS = new Set([
  'node-arrival-absalom',
  'node-valsin-oath',
  'node-sparring-conv',
  'node-lodge-absalom-hub',
  'node-masters-influence',
  'node-teahouse-conv',
  'node-teahouse-influence',
  'node-apothecary',
  'node-docks-conv',
  'node-precipice-chase',
]);

/** Only Starstone uses its explicitly authored shopping node IDs; AP modules may define their own. */
export function canAccessSessionOutfitter(campaign: CampaignState, sessionNumber: number, currentNode: SessionNode): boolean {
  const apOverride = resolveApOutfitterAccess(campaign, sessionNumber, currentNode);
  if (apOverride !== undefined) return apOverride;
  return (campaignDefinition(campaign.campaignDefinitionId).id === STARSTONE_CAMPAIGN_ID && OUTFITTER_NODE_IDS.has(currentNode.id)) ||
    (sessionNumber > 1 && (currentNode.type === 'hub' || currentNode.type === 'conversation'));
}

export function resolveCampaignNpcPortrait(campaign: CampaignState, npcId?: string, speakerName?: string): string | null {
    const apPortrait = resolveApNpcPortrait(campaign, npcId, speakerName);
    if (apPortrait !== undefined) return apPortrait;
    const portraits = campaignDefinition(campaign.campaignDefinitionId).id === STARSTONE_CAMPAIGN_ID ? NPC_PORTRAITS : {};
    const cleanName = speakerName?.trim().toLowerCase() ?? '';
    if (npcId) {
      const fromKnown = campaign.knownNpcs.find((n) => n.id === npcId)?.portraitUrl;
      if (fromKnown) return fromKnown;
      if (portraits[npcId]) return portraits[npcId];
    }
    if (cleanName) {
      const byName = campaign.knownNpcs.find(
        (n) => n.name.toLowerCase() === cleanName || cleanName.includes(n.name.toLowerCase())
      )?.portraitUrl;
      if (byName) return byName;
      if (portraits[cleanName]) return portraits[cleanName];
      const partialKey = Object.keys(portraits).find((k) => cleanName.includes(k));
      if (partialKey) return portraits[partialKey];
    }
    return null;
  }
