import type {CharacterSheet,CombatEncounterData} from '../../../types/pf2e';
import {initializeEncounterWithExploration} from '../combat/encounterInitialization';
import type {ReviewedInitiativeAuthority} from './reviewedInitiativeReplacement';
import {SeededRandom} from '../core/transactionSupport';
import {initialCombatantSnapshot} from './basicCombatState';
import {bindEncounterRegeneration} from './nativeRegenerationAuthority';
import {projectRegenerationReceiptClock} from './regenerationReceiptClock';

/** Encounter-start entropy, not a serialized combatant roster. A checkpoint
 * seed reproduces the original draws; it does not authenticate their fairness.
 * Character sheets, placements, flags, templates and approved initiative
 * sources must still come from the independent encounter owner. */
export interface EncounterStartEvidence {
 readonly algorithm:'mulberry32-v1';
 readonly seed:number;
}
export function validEncounterStartEvidence(value:unknown):value is EncounterStartEvidence{
 if(!value||typeof value!=='object')return false;
 const row=value as Partial<EncounterStartEvidence>;
 return Object.keys(row).length===2&&row.algorithm==='mulberry32-v1'&&typeof row.seed==='number'&&Number.isSafeInteger(row.seed)&&row.seed>=0&&row.seed<=0xffffffff;
}
export function reconstructEncounterStart(party:CharacterSheet[],encounter:CombatEncounterData,flags:string[],template:'none'|'weak'|'elite',evidence:EncounterStartEvidence,reviewedInitiative:readonly ReviewedInitiativeAuthority[]=[]){
 if(!validEncounterStartEvidence(evidence))throw Error('Invalid encounter start entropy');
 const init=initializeEncounterWithExploration(party,encounter,flags,template,reviewedInitiative,new SeededRandom(evidence.seed));
 const snapshot=initialCombatantSnapshot(init.combatants);
 const binding=bindEncounterRegeneration(encounter.enemies,flags,snapshot.state);
 const primary=snapshot.state.filter(a=>!a.masterCombatantId);
 const owner=primary[0];
 if(!owner||owner.defeated||snapshot.state[0].id!==owner.id)throw Error('Unsupported initial initiative owner');
 const authority=projectRegenerationReceiptClock(encounter.id,primary.map(a=>a.id),binding.grants,snapshot,owner.id,1);
 return {init,snapshot,binding,ownerId:owner.id,authority};
}
