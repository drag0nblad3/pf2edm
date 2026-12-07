import { expectedAncestryAuthority } from '../lib/rules/integration/ancestryAuthority';
import { encounterRoundSeconds, encounterTimeScope } from '../lib/rules/integration/encounterTime';
import { projectBattlefieldTiles } from '../lib/rules/integration/battlefieldObjects';
import { expectedEidolonWeaponLinks } from '../lib/rules/imports/eidolonWeaponLink';
import { expectedEidolonArmor } from '../lib/rules/imports/eidolonEquipment';
import { expectedWornSaveAcquisitions, expectedEncounterWornSkills } from '../lib/rules/imports/wornItemModifiers';
import { expectedMonsterSaveRoots } from '../lib/rules/imports/monsterSaveModifiers';
import { expectedDiehardAcquisitions } from '../lib/rules/integration/dyingState';
import { loadEncounterCheckpoint, encounterCheckpointIdentity } from '../lib/rules/integration/encounterCheckpoint';
import {SeededRandom,type EncounterStartEvidence} from '../lib/rules/core/transactionSupport';
import { pendingCombatPrompt } from '../lib/rules/integration/combatPrompt';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { initialCombatantSnapshot, updateLegacyCombatants } from '../lib/rules/integration/basicCombatActions';
import { Combatant } from '../types/pf2e';
import { initializeEncounterWithExploration } from '../lib/combatEngine';
import { projectCombatReadState } from '../lib/rules/integration/combatReadProjection';
import type { RestrictedSpellAuthority } from '../lib/rules/integration/restrictedSpellAuthority';
import type { TacticalCombatBoardProps } from './TacticalCombatBoard';
export function useTacticalEncounterState({encounter,party,worldFlags,subtierTemplate='none',checkpointKey,encounterStartSeconds,reviewedInitiativeAuthority=[],restrictedSpellAuthority}: Omit<TacticalCombatBoardProps,'onComplete'>) {
  const trustedAncestries=useMemo(()=>expectedAncestryAuthority(party),[party]);
  const trustedWornAcquisitions=useMemo(()=>expectedWornSaveAcquisitions(party),[party]);
  const trustedWornSkills=useMemo(()=>expectedEncounterWornSkills(party),[party]);
  const trustedEidolonWeapons=useMemo(()=>expectedEidolonWeaponLinks(party),[party]);
  const trustedEidolonArmor=useMemo(()=>expectedEidolonArmor(party),[party]);
  const trustedMonsterRoots=useMemo(()=>expectedMonsterSaveRoots(encounter.enemies,worldFlags,encounter.flagEffects),[encounter.enemies,worldFlags,encounter.flagEffects]);
  const [trustedStartSeconds]=useState(()=>encounterRoundSeconds(encounterStartSeconds,1));
  const checkpointIdentity=encounterCheckpointIdentity(encounterTimeScope(checkpointKey??'',trustedStartSeconds),encounter.id,encounter.creatureTemplates&&Object.keys(encounter.creatureTemplates).length?subtierTemplate+':'+JSON.stringify(Object.entries(encounter.creatureTemplates).sort()):subtierTemplate,party,worldFlags);
  // Freeze trusted encounter-start authority, never derive it from a restored snapshot.
  const [trustedDiehard]=useState(()=>expectedDiehardAcquisitions(party));
  const [initialRestrictedAuthority]=useState<RestrictedSpellAuthority>(()=>restrictedSpellAuthority??new Map());
  const [restoration,setRestoration]=useState(()=>{
    try{return checkpointKey?loadEncounterCheckpoint(localStorage,checkpointKey,checkpointIdentity,trustedMonsterRoots,trustedWornAcquisitions,trustedWornSkills,trustedEidolonWeapons,trustedEidolonArmor,initialRestrictedAuthority,encounter,trustedAncestries,trustedDiehard):{status:'empty' as const};}
    catch(e){return {status:'invalid' as const,reason:e instanceof Error?e.message:String(e)};}
  });
  const restored=restoration.status==='loaded'?restoration.value:undefined;
  const [checkpointWarning,setCheckpointWarning]=useState(restoration.status==='invalid'?restoration.reason:'');
  // Old checkpoints have no reconstructible start; never attach a fresh seed to them.
  const [startEvidence]=useState<EncounterStartEvidence|undefined>(()=>restored?restored.startEvidence:restoration.status==='empty'?{algorithm:'mulberry32-v1',seed:Math.floor(Math.random()*0x100000000)}:undefined);
  const [initBundle] = useState(() =>
    initializeEncounterWithExploration(party, encounter, worldFlags, subtierTemplate, reviewedInitiativeAuthority,startEvidence?new SeededRandom(startEvidence.seed):undefined)
  );
  const [combatantSnapshot, setCombatantSnapshot] = useState(() => restored?.snapshot??initialCombatantSnapshot(initBundle.combatants));
  const storedCombatants = combatantSnapshot.state;
  const tileMap=useMemo(()=>projectBattlefieldTiles(encounter,combatantSnapshot.receipts,storedCombatants),[encounter,combatantSnapshot.receipts,storedCombatants]);
  const setCombatants = useCallback((update: React.SetStateAction<Combatant[]>) => {
    setCombatantSnapshot(previous => updateLegacyCombatants(previous, state => typeof update === 'function' ? update(state) : update));
  }, []);
  const pilotSequence = useRef(restored?.sequence??0);
  const presentedPilotReceipts = useRef(restored?.presentedReceipts??0);
  const pilotBusyRef=useRef(false);
  const pilotOwnerRef=useRef<string|undefined>(restored?.snapshot.pending?restored.ownerId:undefined);
  const [pilotError,setPilotError]=useState('');
  const resolverPending=useMemo(()=>pendingCombatPrompt(combatantSnapshot),[combatantSnapshot]);
  const combatants=useMemo(()=>projectCombatReadState(storedCombatants,tileMap),[storedCombatants,tileMap]);
  const [turnIndex, setTurnIndex] = useState(()=>restored?restored.snapshot.state.findIndex(c=>c.id===restored.ownerId):0);
  const turnIndexRef = useRef<number>(turnIndex);
  turnIndexRef.current = turnIndex;
  return {trustedAncestries, trustedWornAcquisitions, trustedWornSkills, trustedEidolonWeapons, trustedEidolonArmor, trustedMonsterRoots, trustedStartSeconds, checkpointIdentity, trustedDiehard, initialRestrictedAuthority, restoration, setRestoration, restored, checkpointWarning, setCheckpointWarning, startEvidence, initBundle, combatantSnapshot, setCombatantSnapshot, storedCombatants, tileMap, setCombatants, pilotSequence, presentedPilotReceipts, pilotBusyRef, pilotOwnerRef, pilotError, setPilotError, resolverPending, combatants, turnIndex, setTurnIndex, turnIndexRef};
}
