import type {Combatant,MapLightSource} from '../../../types/pf2e';
import type {NativeInitiativeObservation} from '../imports/runtimeModifiers';
import type {InitiativeSelection} from '../integration/reviewedInitiativeReplacement';
export interface EncounterInitResult {
  combatants: Combatant[];
  initiativeObservations: NativeInitiativeObservation[];
  initiativeSettlements: Array<{characterId:string;combatantId:string;selection:InitiativeSelection}>;
  explorationLogs: Array<{ actorName: string; summary: string; detail: string }>;
  extraLightSources: MapLightSource[];
}
