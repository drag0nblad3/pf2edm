// Scoped compatibility-projection verification; not a live cast test.
import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants,tickConditionDurations} from '../src/lib/combatEngine';
import {effectiveRunicWeapon,runicWeaponEligible} from '../src/lib/playerRules';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {encounterCheckpointIdentity,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {saveFixtureCheckpoint,loadFixtureCheckpoint} from './integration-checkpoint-authority';
import type {CombatEncounterData,Combatant,WeaponAttack} from '../src/types/pf2e';
const encounter:CombatEncounterData={id:'d-runic',title:'Runic weapon',subtitle:'Verification',description:'Projection and duration only',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1},{x:2,y:1}],ambientLight:'bright',enemies:[]};
const data=new Map<string,string>();
const storage={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v)},removeItem:(k:string)=>{data.delete(k)}};
let projections=0,clocks=0,checkpoints=0;
for(const level of [1,3,5]){
 const fighter=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',level));
 const wizard=buildCharacterSheetFromDraft(createRecommendedDraft('Wizard',level));
 const party=[fighter,wizard];
 const actors=initializeCombatants(party,encounter,[]);
 const target=actors.find(a=>a.sourceCharacterId===fighter.id);const caster=actors.find(a=>a.sourceCharacterId===wizard.id);assert.ok(target&&caster);
 const weapon=target.weapons.find(runicWeaponEligible);assert.ok(weapon);
 // Explicit fixture potency and dice isolate the cap and max rule. These
 // are test inputs, not claimed legal equipment for this character level.
 for(const rank of [1,2,3,5,6,8,9,10])for(const potency of [0,1,2,3])for(const dice of [1,2,3,4]){
  const base:WeaponAttack={...weapon,potency,attackBonus:12+potency,damageDice:dice};
  const before=JSON.stringify(base);
  const expected=rank>=9?3:rank>=6?2:1;
  const actual=effectiveRunicWeapon(base,rank);
  assert.equal(actual.potency,Math.max(potency,expected));
  assert.equal(actual.attackBonus,12+Math.max(potency,expected));
  assert.equal(actual.damageDice,Math.max(dice,expected+1));
  assert.deepEqual(effectiveRunicWeapon(actual,rank),actual,'No stacking on repeated projection');
  assert.equal(JSON.stringify(base),before);
  projections++;
 }
 const unarmed={...weapon,name:'Fist',traits:['unarmed']};
 assert.equal(runicWeaponEligible(unarmed),false);
 assert.equal(effectiveRunicWeapon(unarmed,1),unarmed);projections++;
 // Actual persisted native condition shape used by the board. Application
 // is constructed here, not cast; verify only duration and base ownership.
 const affected:Combatant={...target,conditions:[...target.conditions,{name:'Runic Weapon',weaponId:weapon.id,value:1,durationRounds:10,expiresOnId:caster.id,expiresAt:'start'}]};
 const baseWeapons=JSON.parse(JSON.stringify(target.weapons));
 let state:Combatant[]=actors.map(a=>a.id===target.id?affected:a);
 const identity=encounterCheckpointIdentity('d-runic',encounter.id,'none',party,[]);
 for(let remaining=10;remaining>0;remaining--){
  for(const [owner,phase] of [[target.id,'start'],[caster.id,'end']] as const){
   const ignored=tickConditionDurations(state,[owner],phase);
   const c:Combatant=ignored.combatants.find(a=>a.id===target.id)!;
   assert.equal(c.conditions.find(k=>k.name==='Runic Weapon')?.durationRounds,remaining);
   clocks++;
  }
  const cp:EncounterCheckpoint={version:1,identity,snapshot:initialCombatantSnapshot(state),ownerId:caster.id,round:11-remaining,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
  saveFixtureCheckpoint(storage,'d-runic',cp,party,encounter,[]);
  const loaded=loadFixtureCheckpoint(storage,'d-runic',identity,party,encounter,[]);assert.equal(loaded.status,'loaded');
  if(loaded.status!=='loaded')throw Error('Expected checkpoint');
  const restored:Combatant=loaded.value.snapshot.state.find(a=>a.id===target.id)!;
  assert.deepEqual(restored.weapons,baseWeapons);
  assert.equal(restored.conditions.find(k=>k.name==='Runic Weapon')?.weaponId,weapon.id);
  assert.equal(restored.conditions.find(k=>k.name==='Runic Weapon')?.durationRounds,remaining);checkpoints++;
  const advanced=tickConditionDurations([...loaded.value.snapshot.state],[caster.id],'start');
  state=advanced.combatants;
  const c:Combatant=state.find(a=>a.id===target.id)!;
  assert.deepEqual(c.weapons,baseWeapons);
  assert.equal(c.conditions.find(k=>k.name==='Runic Weapon')?.durationRounds,remaining===1?undefined:remaining-1);
  assert.equal(advanced.expired.filter(e=>e.combatantId===target.id&&e.name==='Runic Weapon').length,remaining===1?1:0);clocks++;
 }
}
console.log(JSON.stringify({scope:'native Runic Weapon arithmetic and condition clock/checkpoint compatibility only; no cast, Strike routing or compiled effect approval',projections,clocks,checkpoints}));
