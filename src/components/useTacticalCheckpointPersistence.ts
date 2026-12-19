import {campaignStorage} from '../lib/campaigns/indexedSaveStorage';
import {useEffect} from 'react';
import {saveEncounterCheckpoint,type EncounterCheckpoint} from '../lib/rules/integration/encounterCheckpoint';
import type {CombatEncounterData,Combatant} from '../types/pf2e';
import type {ReviewedAuraAuthority} from '../lib/rules/integration/reviewedAuraEffects';
import {boardPaidAuraCensus} from '../lib/rules/integration/boardPaidAuraCheckpoint';
import type {useTacticalEncounterState} from './useTacticalEncounterState';
import type {useTacticalBoardPresentationState} from './useTacticalBoardPresentationState';

type EncounterState=ReturnType<typeof useTacticalEncounterState>;
type PresentationState=ReturnType<typeof useTacticalBoardPresentationState>;

/** A committed snapshot and its presentation metadata share one checkpoint.
 * Pending legacy callbacks have no serializable decision: retain last save. */
export function useTacticalCheckpointPersistence(encounter:CombatEncounterData,checkpointKey:string|undefined,checkpointBlocked:boolean,turnOwner:Combatant|undefined,s:EncounterState,p:PresentationState,auras:ReviewedAuraAuthority){
 const {checkpointIdentity,startEvidence,trustedAncestries,trustedMonsterRoots,trustedWornAcquisitions,trustedWornSkills,trustedEidolonWeapons,trustedEidolonArmor,initialRestrictedAuthority,trustedDiehard,trustedCarried,combatantSnapshot,pilotOwnerRef,pilotSequence,presentedPilotReceipts,restoreRegeneration,setCheckpointWarning}=s;
 const {round,lightSources,storedLightSources,storedDarknessZones:darknessZones,logs,consumablesUsedByPc,adjudicationNotes,battleOutcome,completedObjectiveIds,objectiveProgress,pendingReaction,pendingHeroReroll}=p;
  useEffect(()=>{
    if(!checkpointKey||checkpointBlocked||!turnOwner||pendingReaction||pendingHeroReroll)return;
    const value:EncounterCheckpoint={version:1,identity:checkpointIdentity,snapshot:combatantSnapshot,startEvidence,...(restoreRegeneration?{nativeRegeneration:true as const}:{}),
      ownerId:pilotOwnerRef.current??turnOwner.id,round,...(auras.applications.length?{auraGroups:[...auras.groups]}:{}),sequence:pilotSequence.current,
      presentedReceipts:presentedPilotReceipts.current,lightSources:storedLightSources,darknessZones,logs,consumablesUsedByPc,adjudicationNotes,outcome:battleOutcome,completedObjectiveIds,objectiveProgress};
    try{saveEncounterCheckpoint(campaignStorage,checkpointKey,value,trustedMonsterRoots,trustedWornAcquisitions,trustedWornSkills,trustedEidolonWeapons,trustedEidolonArmor,initialRestrictedAuthority,encounter,trustedAncestries,trustedDiehard,auras.applications.length?boardPaidAuraCensus(combatantSnapshot,round,auras.nowSeconds!):undefined,restoreRegeneration,undefined,undefined,trustedCarried);setCheckpointWarning('');}
    catch(e){setCheckpointWarning('Encounter checkpoint not saved: '+(e instanceof Error?e.message:String(e)));}
  },[auras,checkpointKey,checkpointIdentity,startEvidence,trustedAncestries,trustedMonsterRoots,trustedWornAcquisitions,trustedWornSkills,trustedEidolonWeapons,trustedEidolonArmor,initialRestrictedAuthority,trustedDiehard,trustedCarried,restoreRegeneration,checkpointBlocked,combatantSnapshot,turnOwner?.id,round,lightSources,darknessZones,logs,consumablesUsedByPc,adjudicationNotes,battleOutcome,completedObjectiveIds,objectiveProgress,pendingReaction,pendingHeroReroll]);
}
