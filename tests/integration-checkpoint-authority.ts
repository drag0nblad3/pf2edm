// Test-only version bridge while ownership fixes are reviewed independently.
// Authority ALWAYS comes from the actual input sheets and placement, never
// the checkpoint's asserted stamps. The legacy decoder ignores extra args.
import {expectedDiehardAcquisitions} from '../src/lib/rules/integration/dyingState';
import * as monster from '../src/lib/rules/imports/monsterSaveModifiers';
import * as worn from '../src/lib/rules/imports/wornItemModifiers';
import {decodeEncounterCheckpoint,loadEncounterCheckpoint,saveEncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import type {CharacterSheet,CombatEncounterData} from '../src/types/pf2e';
type Inputs=readonly [readonly CharacterSheet[],CombatEncounterData,readonly string[]];
function authority(party:Inputs[0],encounter:Inputs[1],flags:Inputs[2]):[unknown,unknown,unknown,undefined,undefined,undefined,undefined,undefined,ReturnType<typeof expectedDiehardAcquisitions>]{
 const monsterRoots=Reflect.get(monster,'expectedMonsterSaveRoots');
 const wornAcquisitions=Reflect.get(worn,'expectedWornSaveAcquisitions');
 return [typeof monsterRoots==='function'?monsterRoots(encounter.enemies,flags):undefined,
  typeof wornAcquisitions==='function'?wornAcquisitions(party):undefined,worn.expectedEncounterWornSkills(party),undefined,undefined,undefined,undefined,undefined,expectedDiehardAcquisitions(party)];
}
export function decodeFixtureCheckpoint(raw:string,identity:string,...inputs:Inputs){
 const decode=decodeEncounterCheckpoint as (...args:[string,string,unknown,unknown,unknown,undefined,undefined,undefined,undefined,undefined,ReturnType<typeof expectedDiehardAcquisitions>])=>ReturnType<typeof decodeEncounterCheckpoint>;
 return decode(raw,identity,...authority(...inputs));
}
export function saveFixtureCheckpoint(storage:Parameters<typeof saveEncounterCheckpoint>[0],key:string,value:Parameters<typeof saveEncounterCheckpoint>[2],...inputs:Inputs){
 const save=saveEncounterCheckpoint as (...args:[typeof storage,string,typeof value,unknown,unknown,unknown,undefined,undefined,undefined,undefined,undefined,ReturnType<typeof expectedDiehardAcquisitions>])=>ReturnType<typeof saveEncounterCheckpoint>;
 return save(storage,key,value,...authority(...inputs));
}
export function loadFixtureCheckpoint(storage:Parameters<typeof loadEncounterCheckpoint>[0],key:string,identity:string,...inputs:Inputs){
 const load=loadEncounterCheckpoint as (...args:[typeof storage,string,string,unknown,unknown,unknown,undefined,undefined,undefined,undefined,undefined,ReturnType<typeof expectedDiehardAcquisitions>])=>ReturnType<typeof loadEncounterCheckpoint>;
 return load(storage,key,identity,...authority(...inputs));
}
