import type {AdventurePathModule} from '../campaigns/apFramework/types';
import type {CampaignState,CombatEncounterData} from '../../types/pf2e';
import type {CampaignRun} from './campaign';
import type {LiveModuleState} from './rewards';
import type {SlashCustomCommand} from './slashCommands';

/**
 * Optional code-owned mechanics bridge for a Live DM campaign.
 * Keeps printed AP subsystems, encounter adjustments, and read-only AI context in TypeScript
 * so the AI only handles narrative roleplay and improvisation.
 */
export interface LiveCampaignExtension {
  readonly campaignId:string;
  /** Extends the registered AdventurePathModule with AP subsystems, custom hub modes, and state lifecycle. */
  enhanceModule?(base:AdventurePathModule<LiveModuleState>):AdventurePathModule<LiveModuleState>;
  /** Compact, factual status block injected into the prompt tail (preserves Turn 0/1 caching). */
  promptContext?(campaign:CampaignState|undefined,run:CampaignRun):string|null;
  /** Compiles an exact printed AP encounter when an AuthoredEncounter specifies `authoredEncounterId`. */
  buildAuthoredEncounter?(
    authoredEncounterId:string,
    campaign:CampaignState|undefined,
    run:CampaignRun,
    fightId:string,
  ):CombatEncounterData|null;
  /** Applies campaign-wide combat projections (e.g. House Approach, Mask powers) to unplanned fights too. */
  adjustEncounter?(
    campaign:CampaignState|undefined,
    run:CampaignRun,
    encounter:CombatEncounterData,
  ):CombatEncounterData;
  /** Campaign-specific engine-only slash commands. */
  slashCommands?(campaign:CampaignState|undefined):readonly SlashCustomCommand<CampaignRun>[];
}

const REGISTRY=new Map<string,LiveCampaignExtension>();

export function registerLiveCampaignExtension(ext:LiveCampaignExtension):void {
  REGISTRY.set(ext.campaignId,ext);
}

export function getLiveCampaignExtension(campaignId?:string):LiveCampaignExtension|undefined {
  return campaignId?REGISTRY.get(campaignId):undefined;
}
