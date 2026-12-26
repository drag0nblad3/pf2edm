import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {objectiveAttemptIssue,objectiveCheck,rollObjective,settleSustainedObjectives} from '../src/lib/combatObjectives';
import {initializeCombatants} from '../src/lib/combatEngine';
import {createStarterRoster} from '../src/data/characterBuilder/iconics/roster/starter';
import {compileEncounterSpec,computeEncounterSpecXp} from '../src/lib/campaigns/apFramework/compiler';
import {SUNBOUGH_BOOK6_ENCOUNTER_MAP} from '../src/data/campaigns/sunbough/encountersBook6';
import {dispatchCombatAction,initialCombatantSnapshot,moveRequest,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {projectLinkedCombatantEncounter} from '../src/lib/rules/integration/linkedCombatants';
import {bestPublishedMonsterSave,nativeSaveAbilityIndices,authoredMonsterSaveId,routePublishedMonsterSave} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {strikeWeaponNativeIssues} from '../src/lib/rules/integration/strikeWeaponCapability';
import {decodeEncounterCheckpoint,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {expectedMonsterSaveRoots} from '../src/lib/rules/imports/monsterSaveModifiers';
import {settleTurnBoundary} from '../src/lib/rules/integration/turnBoundary';
import {getConditionValue} from '../src/lib/rules/combat/conditionState';

// A ritual somebody has to keep up every round, and what comes when nobody does.
const waves=[SUNBOUGH_BOOK6_ENCOUNTER_MAP.sunCircleWave1,SUNBOUGH_BOOK6_ENCOUNTER_MAP.sunCircleWave2,SUNBOUGH_BOOK6_ENCOUNTER_MAP.sunCircleWave3];
assert.deepEqual(waves.map(w=>computeEncounterSpecXp(w).totalXp),[60,60,110]);
const encounter:CombatEncounterData={...compileEncounterSpec(waves[0]),terrainTiles:[]};
const ritual=encounter.objectives!.find(o=>o.kind==='sustain_rounds')!;
const tiles=new Map();
const party=createStarterRoster(1).slice(0,2);
const start=initializeCombatants(party,encounter,[]).map(a=>({...a,actionsRemaining:3}));
const hero=start.find(a=>a.side==='pc')!;
const scholar={...hero,x:18,y:12,conditions:[],skills:{arcana:20,nature:10,occultism:27,religion:0}} as unknown as Combatant;

// Each skill has its own DC, so the best odds decide, not the highest bonus.
assert.deepEqual(objectiveCheck(ritual,scholar),{skill:'occultism',modifier:27,dc:40});
assert.deepEqual(objectiveCheck(ritual,{...scholar,skills:{...scholar.skills,occultism:24}} as unknown as Combatant),{skill:'arcana',modifier:20,dc:35});
const held=rollObjective(ritual,scholar,0,13,2);
assert.equal(held.degree,'success');assert.equal(held.progress,2);assert.equal(held.complete,false);
assert.equal(rollObjective(ritual,scholar,2,5,3).progress,2);
// It is a concentrate action inside the circle.
assert.equal(objectiveAttemptIssue(ritual,scholar,start,1,[]),undefined);
assert.equal(objectiveAttemptIssue(ritual,{...scholar,x:18,y:20},start,1,[]),'Out of range');
assert.equal(objectiveAttemptIssue(ritual,{...scholar,conditions:[{name:'Raging'}]} as unknown as Combatant,start,1,[]),'Cannot take this action now');

// A success holds that round only. The first lapse brings the swarm, later ones the annihilator.
assert.equal(settleSustainedObjectives(start,encounter,1,{[ritual.id]:1},tiles).lapsed.length,0);
const first=settleSustainedObjectives(start,encounter,2,{[ritual.id]:1},tiles);
const second=settleSustainedObjectives(first.state,encounter,3,{[ritual.id]:1},tiles);
const third=settleSustainedObjectives(second.state,encounter,4,{[ritual.id]:1},tiles);
assert.deepEqual([first,second,third].map(r=>r.lapsed[0].arrival?.name),['Burrowing Ant Swarm','Ironclad Annihilator','Ironclad Annihilator']);
const swarm=first.lapsed[0].arrival!,beetle=second.lapsed[0].arrival!;
assert.equal(first.state.at(-1)!.id,swarm.id);
assert.equal(swarm.initiative,Math.min(...start.map(a=>a.initiative))-1);assert.equal(swarm.actionsRemaining,0);
assert.deepEqual([swarm.level,swarm.maxHp,beetle.level,beetle.maxHp],[18,260,21,400]);
assert.equal(settleSustainedObjectives(start.map(a=>a.side==='enemy'?{...a,defeated:true}:a),encounter,2,{},tiles).lapsed.length,0);
// A new arrival acts when the order reaches it.
const boundary=settleTurnBoundary(first.state,first.state.at(-2)!.id,3,new Set(),{encounterStartSeconds:0,encounterId:encounter.id});
assert.equal(boundary.state[boundary.nextIdx].id,swarm.id);assert.equal(boundary.state[boundary.nextIdx].actionsRemaining,3);

// Saving mid-fight keeps the arrivals, and refuses ones the ritual never called.
const saved=(state:Combatant[]):EncounterCheckpoint=>({version:1,identity:'sun-circle',snapshot:initialCombatantSnapshot(state),ownerId:hero.id,round:5,sequence:2,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'} as unknown as EncounterCheckpoint);
const decode=(c:EncounterCheckpoint)=>decodeEncounterCheckpoint(JSON.stringify(c),c.identity,expectedMonsterSaveRoots(encounter.enemies),undefined,undefined,undefined,undefined,undefined,encounter);
assert.deepEqual(decode(saved(third.state)).snapshot.state.filter(a=>a.linkedCombatant).map(a=>a.name),['Burrowing Ant Swarm','Ironclad Annihilator','Ironclad Annihilator']);
const forged=(edit:(a:Combatant)=>Combatant)=>saved(third.state.map(a=>a.id===beetle.id?edit(a):a));
assert.throws(()=>decode(forged(a=>({...a,maxHp:1,currentHp:1}))),/Reinforcement/);
assert.throws(()=>decode(forged(a=>({...a,linkedCombatant:{...a.linkedCombatant!,reinforces:{...a.linkedCombatant!.reinforces!,stage:0}}}))),/reinforcement/i);

// Every creature the ritual can send fights with its own Strikes and area abilities.
for(const wave of waves){
 const e=compileEncounterSpec(wave),every={...e,enemies:[...e.enemies,...e.objectives!.flatMap(o=>o.reinforcements??[])]};
 for(const a of initializeCombatants([],every,[]))for(const w of a.weapons)assert.deepEqual(strikeWeaponNativeIssues(a,w,every),[],a.name+' '+w.name);
}
// Two creatures alone on the field; the encounter still lists every arrival in its place.
const board=projectLinkedCombatantEncounter(encounter,second.state);
const fight=(...pair:Combatant[])=>initialCombatantSnapshot(pair);
const victim=(x:number,y:number)=>({...hero,x,y,conditions:[],currentHp:900,maxHp:900,reactionAvailable:false,saves:{fortitude:15,reflex:15,will:15},feats:[],heroPoints:0}) as Combatant;
const context=(owner:string)=>({encounter:board,tileMap:tiles,lightSources:[],darknessZones:[],round:4,turnOwnerId:owner,nowSeconds:60});
for(const [actorBase,near,far,check] of [
 [swarm,[1,1],[6,1],(t:Combatant)=>{assert.ok(t.currentHp<900);assert.equal(getConditionValue(t,'Clumsy'),1);}],
 [beetle,[6,1],[12,1],(t:Combatant)=>{assert.equal(t.currentHp,900);assert.ok(t.conditions.some(c=>c.name==='Prone'));assert.ok(t.conditions.some(c=>c.name==='Stunned'));}],
] as const){
 const actor={...actorBase,x:1,y:1,actionsRemaining:3} as Combatant;
 const run=(at:readonly [number,number])=>{
  const target=victim(...at),snapshot=fight(actor,target),g=context(actor.id);
  assert.equal(nativeSaveAbilityIndices(actor,g as never).length,1,actor.name);
  const id=authoredMonsterSaveId(actor.sourceEnemyId!,nativeSaveAbilityIndices(actor,g as never)[0]);
  const best=bestPublishedMonsterSave(snapshot,actor.id,id,g as never);
  if(!best)return;
  const routed=routePublishedMonsterSave(snapshot,best.request,g as never,{next:()=>0.45});
  assert.equal(routed.kind,'native');
  return routed.kind==='native'?routed.result.snapshot.state.find(a=>a.id===target.id):undefined;
 };
 const hit=run(near);assert.ok(hit,actor.name);check(hit!);
 assert.equal(run(far),undefined,actor.name+' reaches only its own area');
}
{
 // Both arrivals fly, and the annihilator's Strike lands.
 const actor={...beetle,x:1,y:1,actionsRemaining:3} as Combatant,snapshot=fight(actor,victim(6,1)),g={encounter:board,tileMap:tiles,strike:{...context(actor.id),defensiveWindows:false,outcomeWindows:false}};
 const strike=dispatchCombatAction(snapshot,strikeRequest('mandible',actor.id,hero.id,'mandible'),0,g as never,{next:()=>0.5});
 assert.ok(strike.route.route==='resolver'&&strike.route.result.status==='completed',JSON.stringify(strike.route));
 assert.ok(strike.snapshot.state.find(a=>a.id===hero.id)!.currentHp<900);
 const flight=dispatchCombatAction(snapshot,moveRequest('flight',actor.id,'fly',4,6),0,g as never,{next:()=>0.5});
 assert.ok(flight.route.route==='resolver'&&flight.route.result.status==='completed',JSON.stringify(flight.route));
}
console.log('Sustained objective: per-skill DCs, once a round, reinforcements in order, save and reload, and their own actions passed.');
