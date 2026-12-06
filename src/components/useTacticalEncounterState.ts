import { expectedAncestryAuthority } from '../lib/rules/integration/ancestryAuthority';
import { encounterRoundSeconds, encounterTimeScope } from '../lib/rules/integration/encounterTime';
import { projectBattlefieldTiles } from '../lib/rules/integration/battlefieldObjects';
import { expectedEidolonWeaponLinks } from '../lib/rules/imports/eidolonWeaponLink';
import { expectedEidolonArmor } from '../lib/rules/imports/eidolonEquipment';
import { expectedWornSaveAcquisitions, expectedEncounterWornSkills } from '../lib/rules/imports/wornItemModifiers';
import { expectedMonsterSaveRoots } from '../lib/rules/imports/monsterSaveModifiers';
import { expectedDiehardAcquisitions } from '../lib/rules/integration/dyingState';
import { loadEncounterCheckpoint, encounterCheckpointIdentity } from '../lib/rules/integration/encounterCheckpoint';
import { pendingCombatPrompt } from '../lib/rules/integration/combatPrompt';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { initialCombatantSnapshot, updateLegacyCombatants } from '../lib/rules/integration/basicCombatActions';
import { Combatant } from '../types/pf2e';
import { hasCondition, initializeEncounterWithExploration, creatureDistanceFt, checkCreatureLine } from '../lib/combatEngine';
import { effectiveRunicWeapon, withinSpellAura } from '../lib/playerRules';
import { withMarshalAura } from '../lib/rules/integration/dedicationCombatEffects';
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
  const [initBundle] = useState(() =>
    initializeEncounterWithExploration(party, encounter, worldFlags, subtierTemplate, reviewedInitiativeAuthority)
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
  // A moving Bless aura is derived from current positions, not copied into lasting buffs.
  const combatants=useMemo(()=>storedCombatants.map(c=>{
    if(c.defeated)return c;
    const inAura=(a:Combatant,r:number)=>withinSpellAura(r,creatureDistanceFt(a,c),checkCreatureLine(a,c,tileMap).blocked);
    const bane=storedCombatants.find(a=>a.side==='pc'&&c.side==='enemy'&&!a.defeated&&a.conditions.some(k=>k.name==='Bane Aura'&&k.affectedIds?.includes(c.id)&&inAura(a,k.auraRadiusFt??10)));
    if(c.side!=='pc')return bane?{...c,conditions:[...c.conditions,{name:'Baned' as const,value:1,sourceId:bane.id}]}:c;
    const marshal=(x:Combatant)=>withMarshalAura(x,storedCombatants,inAura);
    const aura=!hasCondition(c,'Blessed')&&storedCombatants.find(a=>a.side==='pc'&&!a.defeated&&a.conditions.some(k=>k.name==='Bless Aura'&&inAura(a,k.auraRadiusFt??15)));
    const runic=c.conditions.filter(k=>k.name==='Runic Weapon');
    const weapons=runic.length?c.weapons.map(w=>{const effects=runic.filter(k=>k.weaponId===w.id);return effects.length?effectiveRunicWeapon(w,Math.max(...effects.map(k=>k.value??1))):w;}):c.weapons;
    return marshal(aura||runic.length?{...c,weapons,conditions:aura?[...c.conditions,{name:'Blessed' as const,sourceId:aura.id}]:c.conditions}:c);
  }),[storedCombatants,tileMap]);
  const [turnIndex, setTurnIndex] = useState(()=>restored?restored.snapshot.state.findIndex(c=>c.id===restored.ownerId):0);
  const turnIndexRef = useRef<number>(turnIndex);
  turnIndexRef.current = turnIndex;
  return {trustedAncestries, trustedWornAcquisitions, trustedWornSkills, trustedEidolonWeapons, trustedEidolonArmor, trustedMonsterRoots, trustedStartSeconds, checkpointIdentity, trustedDiehard, initialRestrictedAuthority, restoration, setRestoration, restored, checkpointWarning, setCheckpointWarning, initBundle, combatantSnapshot, setCombatantSnapshot, storedCombatants, tileMap, setCombatants, pilotSequence, presentedPilotReceipts, pilotBusyRef, pilotOwnerRef, pilotError, setPilotError, resolverPending, combatants, turnIndex, setTurnIndex, turnIndexRef};
}
