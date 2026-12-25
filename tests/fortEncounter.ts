import {createInitialCampaignState} from '../src/data/campaigns/starstone/initialState';
import type {CombatEncounterData} from '../src/types/pf2e';
/** One of the campaign's own fights; the Session 8 gatehouse unless named. */
export const fortEncounter=(id='enc-s8-bastion-gatehouse')=>createInitialCampaignState().sessions.flatMap(s=>Object.values(s.nodes)).flatMap(n=>n.type==='combat'?[n.encounter as CombatEncounterData]:[]).find(e=>e.id===id)!;
