import {showSkillAuras} from '../lib/rules/combat/skillAuras';
import {showBoard} from '../lib/rules/combat/visibility';
import {constructCheckpointIssue} from '../lib/campaigns/companionVitality';
import { expectedCarriedItems } from '../lib/combatCarriedItems';
import {campaignStorage} from '../lib/campaigns/indexedSaveStorage';
import {reconstructEncounterStart,replayBoundEncounterRegeneration,regenerationSnapshotBoundary,replayNativeRegenerationBoardCheckpoint} from '../lib/rules/integration/encounterStartReplay';
import type {CombatantSnapshot} from '../lib/rules/integration/basicCombatActions';
import type {EncounterCheckpoint,RegenerationCheckpointBinding} from '../lib/rules/integration/encounterCheckpoint';
import { expectedAncestryAuthority } from '../lib/rules/integration/ancestryAuthority';
import { encounterRoundSeconds, encounterTimeScope } from '../lib/rules/integration/encounterTime';
import { projectBattlefieldTiles } from '../lib/rules/integration/battlefieldObjects';
import { expectedEidolonWeaponLinks } from '../lib/rules/imports/eidolonWeaponLink';
import { expectedEidolonArmor } from '../lib/rules/imports/eidolonEquipment';
import { expectedWornSaveAcquisitions, expectedEncounterWornSkills } from '../lib/rules/imports/wornItemModifiers';
import { expectedMonsterSaveRoots } from '../lib/rules/imports/monsterSaveModifiers';
import { expectedDiehardAcquisitions } from '../lib/rules/integration/dyingState';
import { loadEncounterCheckpoint, encounterCheckpointIdentity } from '../lib/rules/integration/encounterCheckpoint';
import {savedPaidAuraCensus,restoredBoardPaidAuras} from '../lib/rules/integration/boardPaidAuraCheckpoint';
import {SeededRandom,type EncounterStartEvidence} from '../lib/rules/core/transactionSupport';
import { pendingCombatPrompt } from '../lib/rules/integration/combatPrompt';
import React, { useCallback, useEffect,useMemo, useRef, useState } from 'react';
import { initialCombatantSnapshot, updateLegacyCombatants } from '../lib/rules/integration/basicCombatActions';
import { Combatant } from '../types/pf2e';
import { startEncounter } from '../lib/rules/integration/encounterStart';
import { projectCombatReadState } from '../lib/rules/integration/combatReadProjection';
import type { RestrictedSpellAuthority } from '../lib/rules/integration/restrictedSpellAuthority';
import type { TacticalCombatBoardProps } from './TacticalCombatBoard';
import {afterYouEvidence} from '../lib/rules/integration/swashbucklerReactions';
import {initiativeActionsEvidence} from '../lib/rules/integration/initiativeFreeActions';
export function useTacticalEncounterState({encounter,party,worldFlags,subtierTemplate='none',checkpointKey,encounterStartSeconds,reviewedInitiativeAuthority=[],restrictedSpellAuthority,nativeRegeneration=false,afterYou=[],investigationLeads,initiativeActions=[]}: Omit<TacticalCombatBoardProps,'onComplete'>) {
  const trustedAncestries=useMemo(()=>expectedAncestryAuthority(party),[party]);
  const trustedWornAcquisitions=useMemo(()=>expectedWornSaveAcquisitions(party),[party]);
  const trustedWornSkills=useMemo(()=>expectedEncounterWornSkills(party),[party]);
  const trustedEidolonWeapons=useMemo(()=>expectedEidolonWeaponLinks(party),[party]);
  const trustedEidolonArmor=useMemo(()=>expectedEidolonArmor(party),[party]);
  const trustedMonsterRoots=useMemo(()=>expectedMonsterSaveRoots(encounter.enemies,worldFlags,encounter.flagEffects),[encounter.enemies,worldFlags,encounter.flagEffects]);
  const [trustedStartSeconds]=useState(()=>encounterRoundSeconds(encounterStartSeconds,1));
  const checkpointIdentity=encounterCheckpointIdentity(encounterTimeScope((checkpointKey??'')+(nativeRegeneration?':native-regeneration-v1':''),trustedStartSeconds),encounter.id,encounter.creatureTemplates&&Object.keys(encounter.creatureTemplates).length?subtierTemplate+':'+JSON.stringify(Object.entries(encounter.creatureTemplates).sort()):subtierTemplate,party,worldFlags);
  // Freeze trusted encounter-start authority, never derive it from a restored snapshot.
  const [trustedDiehard]=useState(()=>expectedDiehardAcquisitions(party));
  const [trustedCarried]=useState(()=>expectedCarriedItems(party));
  const [initialRestrictedAuthority]=useState<RestrictedSpellAuthority>(()=>restrictedSpellAuthority??new Map());
  const [restoreRegeneration]=useState<RegenerationCheckpointBinding|undefined>(()=>nativeRegeneration?(checkpoint:EncounterCheckpoint)=>replayNativeRegenerationBoardCheckpoint(party,encounter,worldFlags,subtierTemplate,checkpoint,reviewedInitiativeAuthority,trustedStartSeconds):undefined);
  const [restoration,setRestoration]=useState(()=>{
    try{const loaded=checkpointKey?loadEncounterCheckpoint(campaignStorage,checkpointKey,checkpointIdentity,trustedMonsterRoots,trustedWornAcquisitions,trustedWornSkills,trustedEidolonWeapons,trustedEidolonArmor,initialRestrictedAuthority,encounter,trustedAncestries,trustedDiehard,savedPaidAuraCensus(campaignStorage.getItem(checkpointKey),trustedStartSeconds),restoreRegeneration,undefined,undefined,trustedCarried):{status:'empty' as const};
      if(loaded.status==='loaded'){const issue=constructCheckpointIssue(party,loaded.value.snapshot.state);if(issue)return {status:'invalid' as const,reason:issue};}
      return loaded;
    }
    catch(e){return {status:'invalid' as const,reason:e instanceof Error?e.message:String(e)};}
  });
  const restored=restoration.status==='loaded'?restoration.value:undefined;
  // The board's aura authority is rebuilt from the restored receipts, never adopted from the save.
  const [restoredAuras]=useState(()=>{try{return restored?.auraGroups?.length&&!nativeRegeneration?restoredBoardPaidAuras(restored.snapshot,encounter,restored.round,encounterRoundSeconds(trustedStartSeconds,restored.round)!):undefined;}catch{return undefined;}});
  const [checkpointWarning,setCheckpointWarning]=useState(restoration.status==='invalid'?restoration.reason:'');
  // Old checkpoints have no reconstructible start; never attach a fresh seed to them.
  const [startEvidence]=useState<EncounterStartEvidence|undefined>(()=>restored?restored.startEvidence:restoration.status==='empty'?{algorithm:'mulberry32-v1',seed:Math.floor(Math.random()*0x100000000),...afterYouEvidence(afterYou),...initiativeActionsEvidence(initiativeActions),...(investigationLeads&&Object.keys(investigationLeads).length?{leads:investigationLeads}:{})}:undefined);
  const [initBundle] = useState(() =>
    startEncounter(party, encounter, worldFlags, subtierTemplate, reviewedInitiativeAuthority,startEvidence?new SeededRandom(startEvidence.seed):undefined,startEvidence?startEvidence.afterYou??[]:afterYou,startEvidence?startEvidence.leads:investigationLeads,startEvidence?startEvidence.initiativeActions??[]:initiativeActions)
  );
  const [combatantSnapshot, publishSnapshot] = useState(() => restored?.snapshot??initialCombatantSnapshot(initBundle.combatants));
  const [nativeStart]=useState(()=>{
    if(!nativeRegeneration||!startEvidence)return undefined;
    try{return reconstructEncounterStart(party,encounter,worldFlags,subtierTemplate,startEvidence,reviewedInitiativeAuthority);}catch{return undefined;}
  });
  const [regenerationFailure,setRegenerationFailure]=useState(()=>nativeRegeneration&&(!nativeStart||nativeStart.binding.blocked.length||!nativeStart.binding.grants.length||!!encounter.objectives?.length)?'Native regeneration requires a seeded, objective-free encounter with fully reviewed placements.':'');
  const [pilotError,setPilotError]=useState('');
  const snapshotRef=useRef(combatantSnapshot);
  const verifiedCache=useRef<{snapshot:CombatantSnapshot;authority:ReturnType<typeof replayBoundEncounterRegeneration>}|undefined>(undefined);
  const verified=useMemo(()=>{
    if(!nativeStart||regenerationFailure)return undefined;
    if(verifiedCache.current?.snapshot===combatantSnapshot)return verifiedCache.current.authority;
    try{const authority=replayBoundEncounterRegeneration(nativeStart,party,encounter,{snapshot:combatantSnapshot,...regenerationSnapshotBoundary(nativeStart,combatantSnapshot)},trustedStartSeconds);verifiedCache.current={snapshot:combatantSnapshot,authority};return authority;}catch{return undefined;}
  },[nativeStart,combatantSnapshot,regenerationFailure]);
  const regenerationIssue=regenerationFailure||(nativeRegeneration&&!verified?'Native regeneration history is not independently replayable.':'');
  const setCombatantSnapshot=useCallback((update:React.SetStateAction<CombatantSnapshot>)=>{
    if(!nativeRegeneration){publishSnapshot(update);return;}
    if(!nativeStart||regenerationIssue)return;
    const previous=snapshotRef.current,next=typeof update==='function'?update(previous):update;
    if(next===previous)return;
    try{
      if(next.revision!==previous.revision+1)throw Error('Unrecorded native publication');
      const authority=replayBoundEncounterRegeneration(nativeStart,party,encounter,{snapshot:next,...regenerationSnapshotBoundary(nativeStart,next)},trustedStartSeconds);
      verifiedCache.current={snapshot:next,authority};snapshotRef.current=next;publishSnapshot(next);
    }catch(e){setRegenerationFailure('Native publication refused: '+String(e));}
  },[nativeRegeneration,nativeStart,regenerationIssue]);
  const storedCombatants = combatantSnapshot.state;
  const tileMap=useMemo(()=>projectBattlefieldTiles(encounter,combatantSnapshot.receipts,storedCombatants),[encounter,combatantSnapshot.receipts,storedCombatants]);
  // Before anything below asks who is beside whom.
  useMemo(()=>showBoard(tileMap),[tileMap]);
  useMemo(()=>showSkillAuras(storedCombatants),[storedCombatants]);
  useEffect(()=>{showBoard(tileMap);return ()=>{showBoard(undefined);showSkillAuras([]);};},[tileMap]);
  const setCombatants = useCallback((update: React.SetStateAction<Combatant[]>) => {
    if(nativeRegeneration){setPilotError('This action requires an unimplemented legacy mutation; no combatant changes were made.');return;}
    setCombatantSnapshot(previous => updateLegacyCombatants(previous, state => typeof update === 'function' ? update(state) : update));
  }, [nativeRegeneration,setCombatantSnapshot]);
  const pilotSequence = useRef(restored?.sequence??0);
  const presentedPilotReceipts = useRef(restored?.presentedReceipts??0);
  const pilotBusyRef=useRef(false);
  const pilotOwnerRef=useRef<string|undefined>(restored?.snapshot.pending?restored.ownerId:undefined);
  const resolverPending=useMemo(()=>pendingCombatPrompt(combatantSnapshot),[combatantSnapshot]);
  const combatants=useMemo(()=>projectCombatReadState(storedCombatants,tileMap),[storedCombatants,tileMap]);
  const [turnIndex, setTurnIndex] = useState(()=>restored?restored.snapshot.state.findIndex(c=>c.id===restored.ownerId):0);
  const turnIndexRef = useRef<number>(turnIndex);
  turnIndexRef.current = turnIndex;
  return {restoredAuras,regeneration:verified,regenerationIssue,restoreRegeneration,trustedAncestries, trustedWornAcquisitions, trustedWornSkills, trustedEidolonWeapons, trustedEidolonArmor, trustedMonsterRoots, trustedStartSeconds, checkpointIdentity, trustedDiehard, trustedCarried, initialRestrictedAuthority, restoration, setRestoration, restored, checkpointWarning, setCheckpointWarning, startEvidence, initBundle, combatantSnapshot, setCombatantSnapshot, storedCombatants, tileMap, setCombatants, pilotSequence, presentedPilotReceipts, pilotBusyRef, pilotOwnerRef, pilotError, setPilotError, resolverPending, combatants, turnIndex, setTurnIndex, turnIndexRef};
}
