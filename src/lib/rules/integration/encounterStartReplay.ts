import type {CharacterSheet,CombatEncounterData,Combatant} from '../../../types/pf2e';
import {initializeEncounterWithExploration} from '../combat/encounterInitialization';
import type {ReviewedInitiativeAuthority} from './reviewedInitiativeReplacement';
export {validEncounterStartEvidence,type EncounterStartEvidence} from '../core/transactionSupport';
import {SeededRandom,validEncounterStartEvidence,type EncounterStartEvidence} from '../core/transactionSupport';
import {initialCombatantSnapshot} from './basicCombatState';
import {bindEncounterRegeneration} from './nativeRegenerationAuthority';
import {replayRegenerationCheckpoint} from './regenerationCheckpointReplay';
import {buildTileMap} from '../combat/gridGeometry';
import type {EncounterCheckpoint} from './encounterCheckpoint';
import {equalJson} from '../core/predicates';
import type {Json} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {projectRegenerationReceiptClock} from './regenerationReceiptClock';

export function reconstructEncounterStart(party:CharacterSheet[],encounter:CombatEncounterData,flags:string[],template:'none'|'weak'|'elite',evidence:EncounterStartEvidence,reviewedInitiative:readonly ReviewedInitiativeAuthority[]=[]){
 if(!validEncounterStartEvidence(evidence))throw Error('Invalid encounter start entropy');
 const init=initializeEncounterWithExploration(party,encounter,flags,template,reviewedInitiative,new SeededRandom(evidence.seed),evidence.afterYou??[],evidence.leads,evidence.initiativeActions??[]);
 const snapshot=initialCombatantSnapshot(init.combatants);
 const binding=bindEncounterRegeneration(encounter.enemies,flags,snapshot.state);
 const primary=snapshot.state.filter(a=>!a.masterCombatantId);
 const owner=primary[0];
 if(!owner||owner.defeated||snapshot.state[0].id!==owner.id)throw Error('Unsupported initial initiative owner');
 const authority=projectRegenerationReceiptClock(encounter.id,primary.map(a=>a.id),binding.grants,snapshot,owner.id,1);
 return {init,snapshot,binding,ownerId:owner.id,authority};
}

/** Bounded checkpoint authority reconstruction for a seeded encounter.
 * Geometry starts from the encounter's authored terrain and exploration
 * lights, not the mutable checkpoint. Unknown actions and unrecorded
 * revisions remain explicit blockers; this is not a legacy migration. */
export function replayEncounterRegeneration(party:CharacterSheet[],encounter:CombatEncounterData,flags:string[],template:'none'|'weak'|'elite',
 checkpoint:Pick<EncounterCheckpoint,'startEvidence'|'snapshot'|'ownerId'|'round'>,reviewedInitiative:readonly ReviewedInitiativeAuthority[]=[],encounterStartSeconds?:number){
 if(!checkpoint.startEvidence)throw Error('Missing encounter start evidence');
 const start=reconstructEncounterStart(party,encounter,flags,template,checkpoint.startEvidence,reviewedInitiative);
 if(start.binding.blocked.length)throw Error('Unreviewed regeneration placements: '+start.binding.blocked.map(b=>b.actorId).join(', '));
 return replayBoundEncounterRegeneration(start,party,encounter,checkpoint,encounterStartSeconds);
}

export function replayBoundEncounterRegeneration(start:ReturnType<typeof reconstructEncounterStart>,party:readonly CharacterSheet[],encounter:CombatEncounterData,checkpoint:Pick<EncounterCheckpoint,'snapshot'|'ownerId'|'round'>,encounterStartSeconds?:number){
 if(start.binding.blocked.length)throw Error('Unreviewed regeneration placements');
 const tileMap=buildTileMap(encounter.terrainTiles);
 const lightSources=[...(encounter.lightSources??[]),...start.init.extraLightSources],darknessZones=encounter.darknessZones??[];
 const ground={encounter,tileMap,movementConsequences:{encounterLevel:Math.round(party.reduce((sum,p)=>sum+p.level,0)/Math.max(1,party.length)),hazardsDisabled:false,turnOwnerId:start.ownerId},strike:{encounter,tileMap,lightSources,darknessZones,turnOwnerId:start.ownerId,round:1,defensiveWindows:true,outcomeWindows:true,nowSeconds:encounterStartSeconds}};
 const geometry={sizeGeometry:{encounter,tileMap},auraGeometry:{encounter,lightSources,darknessZones},encounterStartSeconds};
 return replayRegenerationCheckpoint(encounter.id,start.snapshot.state,start.binding.grants,geometry,checkpoint.snapshot,checkpoint.ownerId,checkpoint.round,ground);
}

/** The strict board has no native objective or mutable lighting journal yet.
 * Do not restore a presentation-side geometry change as authoritative state. */
export function replayNativeRegenerationBoardCheckpoint(party:CharacterSheet[],encounter:CombatEncounterData,flags:string[],template:'none'|'weak'|'elite',checkpoint:EncounterCheckpoint,reviewedInitiative:readonly ReviewedInitiativeAuthority[]=[],encounterStartSeconds?:number){
 if(!checkpoint.startEvidence)throw Error('Missing encounter start evidence');
 const start=reconstructEncounterStart(party,encounter,flags,template,checkpoint.startEvidence,reviewedInitiative);
 if(!start.binding.grants.length||start.binding.blocked.length||encounter.objectives?.length)throw Error('Unsupported native regeneration encounter');
 const json=(value:unknown)=>JSON.parse(JSON.stringify(value)) as Json;
 if(!equalJson(json(checkpoint.lightSources),json([...(encounter.lightSources??[]),...start.init.extraLightSources]))||!equalJson(json(checkpoint.darknessZones),json(encounter.darknessZones??[]))||checkpoint.completedObjectiveIds?.length||Object.keys(checkpoint.objectiveProgress??{}).length)throw Error('Unrecorded native regeneration board geometry or objective change');
 return replayBoundEncounterRegeneration(start,party,encounter,checkpoint,encounterStartSeconds);
}

/** Live publication derives the candidate boundary from the receipt, then
 * independently replays it. The receipt alone never establishes authority. */
export function regenerationSnapshotBoundary(start:ReturnType<typeof reconstructEncounterStart>,snapshot:RuleSnapshot<Combatant[]>){
 const last=[...snapshot.receipts].reverse().find(r=>r.request.actionId==='basic:end-turn');
 if(!last)return {ownerId:start.ownerId,round:1};
 const event=last.events.find(e=>e.type==='turn.start');
 if(!event||typeof event.data.round!=='number')throw Error('Missing regeneration turn boundary');
 return {ownerId:event.actorId,round:event.data.round};

}
