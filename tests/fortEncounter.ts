import {createInitialCampaignState} from '../src/data/campaigns/starstone/initialState';
import type {CombatEncounterData} from '../src/types/pf2e';
/** The campaign's own Session 8 gatehouse fight. */
export const fortEncounter=()=>createInitialCampaignState().sessions.flatMap(s=>Object.values(s.nodes)).flatMap(n=>n.type==='combat'?[n.encounter as CombatEncounterData]:[]).find(e=>e.id==='enc-s8-bastion-gatehouse')!;
