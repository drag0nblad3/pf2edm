import type {CharacterSheet,CombatEncounterData} from '../../../types/pf2e';
import {initializeEncounterWithExploration} from '../combat/encounterInitialization';
import type {ReviewedInitiativeAuthority} from './reviewedInitiativeReplacement';
export {validEncounterStartEvidence,type EncounterStartEvidence} from '../core/transactionSupport';
import {SeededRandom,validEncounterStartEvidence,type EncounterStartEvidence} from '../core/transactionSupport';
import {initialCombatantSnapshot} from './basicCombatState';
import {bindEncounterRegeneration} from './nativeRegenerationAuthority';
import {projectRegenerationReceiptClock} from './regenerationReceiptClock';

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
