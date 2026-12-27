import type { CampaignActPlan, CampaignState, WorldFlagMetadata } from '../../types/pf2e';
import { STARSTONE_ECHOES_ROADMAP } from './starstone/roadmap';
import { WORLD_FLAG_CATALOG } from './starstone/worldFlags';
import {
  getAdventurePathModule,
  listRegisteredApCampaignDefinitions,
  toCampaignDefinition,
} from '../../lib/campaigns/apFramework/registry';

export const STARSTONE_CAMPAIGN_ID = 'starstone-echoes';
export const CUSTOM_CAMPAIGN_ID = 'custom';
export interface CampaignDefinition {
  id: string;
  title: string;
  roadmap: CampaignActPlan[];
  worldFlags: Readonly<Record<string, WorldFlagMetadata>>;
  supportsGeneratedSessions: boolean;
}
const starstone: CampaignDefinition = {
  id: STARSTONE_CAMPAIGN_ID, title: 'Chronicles of the Starstone Echoes',
  roadmap: STARSTONE_ECHOES_ROADMAP, worldFlags: WORLD_FLAG_CATALOG,
  supportsGeneratedSessions: true,
};
const custom: CampaignDefinition = {
  id: CUSTOM_CAMPAIGN_ID, title: 'Custom Campaign', roadmap: [], worldFlags: {},
  supportsGeneratedSessions: false,
};
// Only authored story packs appear as new-playthrough choices. Custom is a legacy/import fallback.
export const AUTHORED_CAMPAIGN_DEFINITIONS: readonly CampaignDefinition[] = [starstone];
export const CAMPAIGN_DEFINITIONS: readonly CampaignDefinition[] = [...AUTHORED_CAMPAIGN_DEFINITIONS, custom];
/** Authored stories including any dynamically registered Adventure Path modules. */
export function listAuthoredCampaignDefinitions(): readonly CampaignDefinition[] {
  return [...AUTHORED_CAMPAIGN_DEFINITIONS, ...listRegisteredApCampaignDefinitions()];
}
/** Missing IDs belong to pre-registry saves. Unknown explicit IDs never fall back to Starstone. */
export function campaignDefinition(id?: string): CampaignDefinition {
  if (id === undefined) return starstone;
  const builtin = CAMPAIGN_DEFINITIONS.find(d => d.id === id);
  if (builtin) return builtin;
  const ap = getAdventurePathModule(id);
  if (ap) return toCampaignDefinition(ap);
  return { ...custom, id };
}
export function campaignRoadmap(campaign: Pick<CampaignState, 'campaignDefinitionId' | 'campaignArc'>): CampaignActPlan[] {
  return campaign.campaignArc ?? campaignDefinition(campaign.campaignDefinitionId).roadmap;
}
export function supportsGeneratedSessions(campaign: Pick<CampaignState, 'campaignDefinitionId'>): boolean {
  return campaignDefinition(campaign.campaignDefinitionId).supportsGeneratedSessions;
}
export function campaignFlagMetadata(campaign: Pick<CampaignState, 'campaignDefinitionId'>, flag: string): WorldFlagMetadata | undefined {
  const flags = campaignDefinition(campaign.campaignDefinitionId).worldFlags;
  return Object.prototype.hasOwnProperty.call(flags, flag) ? flags[flag] : undefined;
}
export function describeCampaignFlag(campaign: Pick<CampaignState, 'campaignDefinitionId'>, flag: string): WorldFlagMetadata {
  return campaignFlagMetadata(campaign, flag) ?? {
    flag, title: flag.replace(/[_-]+/g, ' ').replace(/\b\w/g, m => m.toUpperCase()),
    category: 'intel', summary: 'Recorded in this campaign.',
    rippleEffect: 'Carried forward into future sessions and handoff packets.',
  };
}
/** Merge canonical chapters only for their own pack, preserving custom/unknown packs verbatim. */
export function synchronizeCampaignRoadmap(campaign: Pick<CampaignState, 'campaignDefinitionId' | 'campaignArc' | 'sessions'>): CampaignActPlan[] {
  const definition = campaignDefinition(campaign.campaignDefinitionId);
  const existing = campaign.campaignArc ?? definition.roadmap;
  const canonical = definition.roadmap;
  const numbers = new Set(canonical.map(a => a.actNumber));
  const acts = canonical.length ? [...canonical, ...existing.filter(a => !numbers.has(a.actNumber))] : existing;
  return acts.map(act => ({
    ...act,
    chapters: act.chapters.filter(ch => definition.id !== STARSTONE_CAMPAIGN_ID || ch.sessionNumber !== 0 || campaign.sessions.some(s=>s.sessionNumber===0)).map(ch => {
      const session = campaign.sessions.find(s => s.sessionNumber === ch.sessionNumber);
      return session ? {...ch, linkedSessionId: session.id, title: session.title, levelRange: session.levelRange} : ch;
    }),
  }));
}
