import {instantiateCreature} from '../src/lib/bestiary';
import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {decideEnemyAction,buildTileMap} from '../src/lib/combatEngine';
import {initializeCombatants} from '../src/lib/combatEngine';
import {expectedMonsterSaveRoots} from '../src/lib/rules/imports/monsterSaveModifiers';
import {computeReachableCells} from '../src/lib/rules/combat/reachability';
import {initialCombatantSnapshot,dispatchCombatAction,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {strikePilotIssues} from '../src/lib/rules/integration/atomicStrike';
import {planHeftCrate,chooseHeftCrate} from '../src/lib/rules/integration/dockhandHeftCrate';
import {projectBattlefieldTiles} from '../src/lib/rules/integration/battlefieldObjects';
import {decodeEncounterCheckpoint,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {GUARD_CROSSBOW_ID,reviewedGuardCrossbow,guardBoltIssue,guardReloadRequest,guardReloadIssue} from '../src/lib/rules/integration/guardWeapons';
import {hasReviewedKeenEyes,keenEyesTargetDC,keenEyesSeekModifiers} from '../src/lib/rules/integration/keenEyes';
import {getTargetVisibilityState} from '../src/lib/rules/combat/visibility';
import {npcCombatInventory,npcCombatStockIssue,npcStockKey,npcStockPolicy} from '../src/lib/rules/integration/npcCombatInventory';
import {ownsAstralBlink,astralBlinkIssue,astralBlinkRequest,chooseAstralBlink,TELEPORT_EFFECT,applyTeleportChange} from '../src/lib/rules/integration/astralBlink';
import {astralPounceRequest,astralPounceIssue,ownsAstralPounce,chooseAstralPounce} from '../src/lib/rules/integration/astralPounce';
import { enemy, defenseEncounter, defenseActor } from './monster-rules.traits-defenses-and-source-facts.cases';
import { bottleEncounter, bottleTarget, bottleGeometry, emptyBottles, crateEncounter, crateActor, crateTarget, crateChoice, crateTiles, crateState, crateRestored, debris } from './monster-rules.wisp-and-dockhand.cases';


const crateAuthority=expectedMonsterSaveRoots(crateEncounter.enemies);
const checkpointCrateState=crateRestored.state.map(c=>({...c,wornSaveAcquisition:undefined,wornSkillState:undefined,eidolonWeaponLink:undefined}));
const crateCheckpoint:EncounterCheckpoint={version:1,identity:'crate-checkpoint',snapshot:{...crateRestored,state:checkpointCrateState},ownerId:crateActor.id,round:1,sequence:1,presentedReceipts:1,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
const crateRaw=JSON.stringify(crateCheckpoint);
assert.throws(()=>decodeEncounterCheckpoint(crateRaw,crateCheckpoint.identity,crateAuthority),/authoritative encounter map/);
const loadedCrate=decodeEncounterCheckpoint(crateRaw,crateCheckpoint.identity,crateAuthority,undefined,undefined,undefined,undefined,undefined,crateEncounter);
assert.equal(projectBattlefieldTiles(crateEncounter,loadedCrate.snapshot.receipts,loadedCrate.snapshot.state).get('3,1')?.terrain,'difficult');
assert.throws(()=>decodeEncounterCheckpoint(crateRaw,crateCheckpoint.identity,crateAuthority,undefined,undefined,undefined,undefined,undefined,{...crateEncounter,terrainTiles:[]}),/crate terrain/);
const movementTester={...crateTarget,x:4,y:1,actionsRemaining:3};
assert.equal(computeReachableCells(movementTester,crateEncounter,debris,[movementTester],'stride').get('3,1')?.cost,10,'debris costs extra movement');
assert.ok(chooseHeftCrate(crateActor,[crateActor,crateTarget],crateEncounter,crateTiles));

const guardEncounter={...defenseEncounter('Guard'),gridWidth:30,gridHeight:2};
const guardActor:Combatant={...defenseActor('Guard'),x:0,y:0,zFt:0,actionsRemaining:3};
export const guardTarget:Combatant={...bottleTarget,x:4,y:0,zFt:0,ac:20,currentHp:100,maxHp:100,reactionAvailable:false};
const guardGeometry={encounter:guardEncounter,tileMap:buildTileMap([]),strike:{...bottleGeometry.strike,encounter:guardEncounter,tileMap:buildTileMap([]),turnOwnerId:guardActor.id}};
const guardBow=reviewedGuardCrossbow(guardActor)!;
assert.ok(guardBow);
assert.equal(guardBow.id,GUARD_CROSSBOW_ID);
assert.equal(guardBow.loaded,true);
assert.equal(reviewedGuardCrossbow({...guardActor,monsterSaveRoot:undefined}),undefined);
assert.ok(guardActor.hasReactiveStrike);
assert.equal(decideEnemyAction(guardActor,[guardActor,guardTarget],guardEncounter,guardGeometry.tileMap,1).weapon?.id,guardBow.id);
// A fresh Guard may open by grabbing a caster beside it; once it has attacked, its likeliest choice is the sap, not the crossbow.
const guardFollowing={...guardActor,actionsRemaining:2,attacksThisTurn:1};
assert.equal(decideEnemyAction(guardFollowing,[guardFollowing,{...guardTarget,x:1}],guardEncounter,guardGeometry.tileMap,1,[],[],undefined,()=>0).weapon?.name,'Sap');
let guardSnapshot=initialCombatantSnapshot([guardActor,guardTarget]);
for(let n=0;n<12;n++){
 const round=n+1,g={...guardGeometry,strike:{...guardGeometry.strike,round}};
 guardSnapshot=initialCombatantSnapshot(guardSnapshot.state.map(c=>c.id===guardActor.id?{...c,actionsRemaining:3,attacksThisTurn:0}:c));
 if(n>0){
  assert.ok(strikePilotIssues(guardSnapshot.state,guardActor.id,guardTarget.id,guardBow.id,g.strike,'ordinary',1).length);
  const reload=dispatchCombatAction(guardSnapshot,guardReloadRequest('guard-reload-'+n,guardActor.id),guardSnapshot.revision,g,{next:()=>0});
  assert.ok(reload.route.route==='resolver'&&reload.route.result.status==='completed',JSON.stringify(reload.route));
  assert.equal(reload.snapshot.state[0].actionsRemaining,2);
  assert.equal(reload.snapshot.receipts.at(-1)?.changes.find(c=>c.type==='weapon.ready')?.data.weaponId,guardBow.id);
  guardSnapshot=reload.snapshot;
 }
 const req=strikeRequest('guard-bolt-'+n,guardActor.id,guardTarget.id,guardBow.id);
 const shot=dispatchCombatAction(guardSnapshot,req,guardSnapshot.revision,g,{next:()=>0});
 assert.ok(shot.route.route==='resolver'&&shot.route.result.status==='completed',JSON.stringify(shot.route));
 assert.equal(shot.snapshot.state[0].actionsRemaining,n===0?2:1);
 assert.equal(shot.snapshot.state[0].attacksThisTurn,1);
 assert.equal(reviewedGuardCrossbow(shot.snapshot.state[0])?.loaded,false);
 assert.equal(shot.snapshot.state[1].currentHp,100,'miss unloads weapon but deals no damage');
 assert.deepEqual(dispatchCombatAction(shot.snapshot,req,guardSnapshot.revision,g,{next:()=>0.5}).snapshot,shot.snapshot);
 guardSnapshot=JSON.parse(JSON.stringify(shot.snapshot));
}
const spentGuard=guardSnapshot.state[0],guardClock={encounterId:guardEncounter.id,round:13};
assert.equal(guardBoltIssue(spentGuard,guardClock),undefined);
assert.equal(guardReloadIssue(spentGuard,guardClock),undefined);
assert.equal(decideEnemyAction({...spentGuard,actionsRemaining:3,attacksThisTurn:0},guardSnapshot.state,guardEncounter,guardGeometry.tileMap,13).type,'reload');
console.log('Guard native crossbow, stronger melee choice, unlimited ammunition, paid reload and restore passed.');

export const watcherEncounter=defenseEncounter('Halfling Street Watcher');
export const watcher={...defenseActor('Halfling Street Watcher'),x:0,y:0,zFt:0};
const observedTarget:Combatant={...guardTarget,x:1,y:0,conditions:[]};
assert.ok(hasReviewedKeenEyes(watcher));
assert.equal(keenEyesTargetDC(watcher,5),3);
assert.equal(keenEyesTargetDC(watcher,11),9);
assert.equal(keenEyesTargetDC({...watcher,monsterSaveRoot:undefined},11),11);
assert.equal(hasReviewedKeenEyes({...watcher,abilities:[...watcher.abilities!,...watcher.abilities!]}),false);
for(const condition of ['Hidden','Undetected','Concealed'] as const){
 const obscured:Combatant={...observedTarget,conditions:[{name:condition,vsId:watcher.id}]};
 assert.equal(getTargetVisibilityState(watcher,obscured,watcherEncounter,buildTileMap([]),[],[]).flatCheckDC,condition==='Concealed'?3:9);
 assert.equal(getTargetVisibilityState({...watcher,monsterSaveRoot:undefined},obscured,watcherEncounter,buildTileMap([]),[],[]).flatCheckDC,condition==='Concealed'?5:11);
}
assert.equal(getTargetVisibilityState(watcher,observedTarget,watcherEncounter,buildTileMap([]),[],[]).flatCheckDC,0);
assert.equal(getTargetVisibilityState({...watcher,conditions:[{name:'Dazzled'}]},observedTarget,watcherEncounter,buildTileMap([]),[],[]).flatCheckDC,3);
assert.deepEqual(keenEyesSeekModifiers(watcher,30,'undetected'),[{source:'keen-eyes',type:'circumstance',value:2}]);
assert.deepEqual(keenEyesSeekModifiers(watcher,35,'hidden'),[]);
assert.deepEqual(keenEyesSeekModifiers(watcher,5,'concealed'),[]);
assert.deepEqual(keenEyesSeekModifiers({...watcher,monsterSaveRoot:undefined},5,'hidden'),[]);
for(const name of ['Halfling Troublemaker','Halfling Head Chef','Bill-Band','Halfling Smuggler','Halfling Yarnspinner']){
 const actor={...defenseActor(name),x:0,y:0,zFt:0};
 assert.ok(hasReviewedKeenEyes(actor),name);
 assert.equal(keenEyesTargetDC(actor,5),3,name);
 assert.equal(keenEyesTargetDC(actor,11),9,name);
 assert.deepEqual(keenEyesSeekModifiers(actor,30,'hidden'),[{source:'keen-eyes',type:'circumstance',value:2}],name);
 assert.deepEqual(keenEyesSeekModifiers(actor,35,'hidden'),[],name);
 assert.deepEqual(keenEyesSeekModifiers(actor,5,'concealed'),[],name);
 assert.equal(hasReviewedKeenEyes({...actor,monsterSaveRoot:undefined}),false,name);
 assert.equal(getTargetVisibilityState(actor,{...observedTarget,conditions:[{name:'Hidden',vsId:actor.id}]},watcherEncounter,buildTileMap([]),[],[]).flatCheckDC,9,name);
}
console.log('Keen Eyes source-owned targeting DCs and bounded Seek modifier passed.');

// The lifted crate is absent before impact, not merely after damage settlement.
const impactPlan=planHeftCrate(crateActor,crateState,crateEncounter,crateTiles,crateChoice)!;
assert.equal(impactPlan.impactTiles.get('1,2')?.terrain,'open');
assert.equal(impactPlan.impactTiles.get('3,2')?.terrain,undefined,'debris begins after impact');
assert.equal(crateTiles.get('1,2')?.terrain,'cover','impact geometry must not mutate original map');

// Spawn a second instance of the exact same source in the same encounter.
// Each gets its own stock; no sharing and no alteration of the statblock.
const twinFight={...bottleEncounter,enemies:[enemy('Dockhand'),{...enemy('Dockhand'),id:'dockhand-second',spawnX:4,spawnY:0}]};
const twins=initializeCombatants([],twinFight,[]).filter(c=>c.side==='enemy');
assert.equal(twins.length,2);
assert.deepEqual(npcCombatInventory(twins[0],twinFight.id).map(i=>[i.id,i.remaining]),[['bottle',3],['whiskey',1]]);
assert.deepEqual(npcCombatInventory(emptyBottles,bottleEncounter.id).map(i=>[i.id,i.remaining]),[['bottle',0],['whiskey',1]]);
assert.deepEqual(npcCombatInventory(twins[1],twinFight.id).map(i=>[i.id,i.remaining]),[['bottle',3],['whiskey',1]]);
assert.deepEqual(npcCombatInventory(spentGuard,guardEncounter.id),[]);
const newFight={...guardEncounter,id:'next-fight'};
const freshGuard=initializeCombatants([],newFight,[]).find(c=>c.side==='enemy')!;
assert.deepEqual(npcCombatInventory(freshGuard,newFight.id),[]);
assert.equal(freshGuard.abilityResources,undefined);
assert.equal(npcCombatStockIssue(spentGuard,newFight.id,11),'Enemy resource history belongs to another fight');
assert.ok(npcCombatStockIssue(spentGuard,guardEncounter.id,1));
assert.equal(npcCombatStockIssue({...spentGuard,weapons:spentGuard.weapons.map(w=>w.id===guardBow.id?{...w,loaded:true}:w)},guardEncounter.id,13),undefined);
assert.ok(npcCombatStockIssue({...spentGuard,monsterSaveRoot:undefined},guardEncounter.id,11));
assert.equal(npcStockKey('bolt'),'pathfinder-npc-core:Aktz95gNNzfAiTzk/item:IHyqTYfxD95yGZQe');
assert.deepEqual(npcStockPolicy('whiskey'),{kind:'scope',scope:'encounter',limit:1});
assert.deepEqual(npcCombatInventory(JSON.parse(JSON.stringify(spentGuard)),guardEncounter.id),npcCombatInventory(spentGuard,guardEncounter.id));
const guardSave:EncounterCheckpoint={...crateCheckpoint,identity:'guard-stock',snapshot:{...guardSnapshot,state:guardSnapshot.state.map(c=>({...c,wornSaveAcquisition:undefined,wornSkillState:undefined,eidolonWeaponLink:undefined}))},ownerId:spentGuard.id,round:13,presentedReceipts:0};
const guardSaveRaw=JSON.stringify(guardSave),guardAuthority=expectedMonsterSaveRoots(guardEncounter.enemies);
assert.deepEqual(npcCombatInventory(decodeEncounterCheckpoint(guardSaveRaw,guardSave.identity,guardAuthority,undefined,undefined,undefined,undefined,undefined,guardEncounter).snapshot.state[0],guardEncounter.id),[]);
assert.throws(()=>decodeEncounterCheckpoint(guardSaveRaw,guardSave.identity,guardAuthority,undefined,undefined,undefined,undefined,undefined,newFight),/Ability resource encounter differs from authoritative checkpoint/);
console.log('Encounter-only stock, independent owners, fresh battle, checkpoint and DM quantities passed.');

const blinkEncounter={...defenseEncounter('Stalker Automaton'),id:'blink-fight',terrainTiles:[{x:2,y:1,terrain:'greater_difficult' as const}]};
const blinkActor:Combatant={...defenseActor('Stalker Automaton'),x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0};
const blinkTarget:Combatant={...guardTarget,x:5,y:1,zFt:0,reactionAvailable:false};
const blinkTiles=buildTileMap(blinkEncounter.terrainTiles);
const blinkG={encounter:blinkEncounter,tileMap:blinkTiles,strike:{...bottleGeometry.strike,encounter:blinkEncounter,tileMap:blinkTiles,turnOwnerId:blinkActor.id}};
const blinkState=[blinkActor,blinkTarget];
assert.ok(ownsAstralBlink(blinkActor));
assert.equal(ownsAstralBlink({...blinkActor,monsterSaveRoot:undefined}),false);
assert.equal(astralBlinkIssue(blinkActor,blinkState,blinkG.strike,4,1),undefined);
assert.ok(astralBlinkIssue(blinkActor,blinkState,blinkG.strike,5,1),'range and occupancy');
assert.ok(astralBlinkIssue(blinkActor,[blinkActor,{...blinkTarget,x:4}],blinkG.strike,4,1),'occupied target');
assert.ok(astralBlinkIssue(blinkActor,blinkState,{...blinkG.strike,tileMap:buildTileMap([{x:2,y:1,terrain:'wall'}])},4,1),'blocked sight');
assert.ok(astralBlinkIssue(blinkActor,blinkState,{...blinkG.strike,tileMap:buildTileMap([{x:4,y:1,terrain:'hazard'}])},4,1),'unsupported landing');
assert.ok(astralBlinkIssue({...blinkActor,conditions:[{name:'Blinded'}]},blinkState,blinkG.strike,4,1));
assert.equal(chooseAstralBlink(blinkActor,blinkState,blinkG.strike,blinkTarget,new Map())?.x,4);
const blinkInit=initialCombatantSnapshot([{...blinkActor,diagonalStepsThisTurn:2,conditions:[{name:'Taking Cover'}]},blinkTarget]),blinkReq=astralBlinkRequest('blink-1',blinkActor.id,4,1);
const blinked=dispatchCombatAction(blinkInit,blinkReq,0,blinkG,{next:()=>{throw Error('Blink must not roll');}});
assert.ok(blinked.route.route==='resolver'&&blinked.route.result.status==='completed',JSON.stringify(blinked.route));
assert.equal(blinked.snapshot.state[0].x,4);
assert.equal(blinked.snapshot.state[0].actionsRemaining,2);
assert.equal(blinked.snapshot.state[0].attacksThisTurn,0);
assert.equal(blinked.snapshot.state[0].speedFt,blinkActor.speedFt,'teleport does not alter land speed');
assert.equal(blinked.snapshot.state[0].diagonalStepsThisTurn,2);
assert.ok(!blinked.snapshot.state[0].conditions.some(c=>c.name==='Taking Cover'));
const teleportDelta=blinked.snapshot.receipts.at(-1)!.changes.find(c=>c.type===TELEPORT_EFFECT)!;
assert.ok(teleportDelta);
assert.throws(()=>applyTeleportChange(blinkInit.state,{...teleportDelta,source:{...teleportDelta.source,id:'foreign'}}));
assert.throws(()=>applyTeleportChange(blinked.snapshot.state,teleportDelta));
const blinkRestored=JSON.parse(JSON.stringify(blinked.snapshot)) as typeof blinked.snapshot;
assert.equal(dispatchCombatAction(blinkRestored,astralBlinkRequest('blink-twice',blinkActor.id,3,1),blinkRestored.revision,blinkG,{next:()=>0}).snapshot.revision,blinkRestored.revision);
const blinkAgain=dispatchCombatAction(blinkRestored,astralBlinkRequest('blink-next-round',blinkActor.id,3,1),blinkRestored.revision,{...blinkG,strike:{...blinkG.strike,round:2}},{next:()=>0});
assert.ok(blinkAgain.route.route==='resolver'&&blinkAgain.route.result.status==='completed');
assert.deepEqual(dispatchCombatAction(blinked.snapshot,blinkReq,0,blinkG,{next:()=>0}).snapshot,blinked.snapshot);
console.log('Stalker Astral Blink native debit, sight, range, occupancy, cooldown, restore and AI planning passed.');

export const pounceEncounter={...blinkEncounter,id:'pounce-fight',gridWidth:10,gridHeight:5,terrainTiles:[]};
const pounceTiles=buildTileMap(pounceEncounter.terrainTiles);
export const pounceG={encounter:pounceEncounter,tileMap:pounceTiles,strike:{...blinkG.strike,encounter:pounceEncounter,tileMap:pounceTiles,round:1,turnOwnerId:blinkActor.id}};
const pounceActor={...blinkActor,x:1,y:1},pounceTarget={...blinkTarget,x:5,y:1,currentHp:100,maxHp:100};
const pounceState=[pounceActor,pounceTarget];
const pounceBase={actorId:pounceActor.id,targetId:pounceTarget.id,weaponId:'gCj4jckwLaBUrTPE',first:{x:4,y:1},second:{x:3,y:2}};
assert.ok(ownsAstralPounce(pounceActor));
assert.equal(ownsAstralPounce({...pounceActor,abilities:pounceActor.abilities?.filter(a=>a.name!=='Astral Pounce')}),false);
for(const firstMode of ['blink','stride'] as const){
 const selection={...pounceBase,firstMode};
 assert.equal(astralPounceIssue(pounceState,selection,pounceG),undefined);
 const start=initialCombatantSnapshot(pounceState),request=astralPounceRequest('pounce-'+firstMode,selection);
 const result=dispatchCombatAction(start,request,0,pounceG,{next:()=>0.99});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].attacksThisTurn,1);
 assert.equal(result.snapshot.state[0].x,3);
 assert.equal(result.snapshot.state[0].y,2);
 assert.ok(result.snapshot.state[1].currentHp<100);
 const restored=JSON.parse(JSON.stringify(result.snapshot)) as typeof result.snapshot;
 assert.ok(astralPounceIssue(restored.state,selection,pounceG),'shared Blink cooldown');
 assert.deepEqual(dispatchCombatAction(result.snapshot,request,0,pounceG,{next:()=>0}).snapshot,result.snapshot);
}
for(const firstMode of ['blink','stride'] as const){
 const selection={...pounceBase,firstMode};
 const ordinary=dispatchCombatAction(initialCombatantSnapshot(pounceState),astralPounceRequest('visible-'+firstMode,selection),0,pounceG,{next:()=>0.99});
 const hiddenActor:Combatant={...pounceActor,conditions:[{name:'Hidden',vsId:pounceTarget.id}]};
 const hiddenState=[hiddenActor,pounceTarget];
 assert.equal(astralPounceIssue(hiddenState,selection,pounceG),undefined);
 assert.ok(astralBlinkIssue(hiddenActor,hiddenState,pounceG.strike,4,1),'standalone Blink does not gain activity exception');
 const hidden=dispatchCombatAction(initialCombatantSnapshot(hiddenState),astralPounceRequest('hidden-'+firstMode,selection),0,pounceG,{next:()=>0.99});
 assert.ok(hidden.route.route==='resolver'&&hidden.route.result.status==='completed',JSON.stringify(hidden.route));
 const ac=(result:typeof hidden)=>Number(result.snapshot.receipts.at(-1)!.changes.find(c=>c.type==='strike.check')!.data.ac);
 assert.equal(ac(hidden),ac(ordinary)-2,'Hidden target receives off-guard AC for the subordinate Strike');
 assert.ok(!hidden.snapshot.state[0].conditions.some(c=>c.name==='Hidden'),'Strike reveals the actor');
 assert.equal(hidden.snapshot.state[0].actionsRemaining,1);
 assert.equal(hidden.snapshot.state[0].x,3);
 assert.ok(chooseAstralPounce(hiddenActor,hiddenState,pounceTarget,pounceG));
}
assert.ok(astralPounceIssue([{...pounceActor,conditions:[{name:'Undetected'}]},pounceTarget],{...pounceBase,firstMode:'blink'},pounceG));
assert.ok(astralPounceIssue(pounceState,{...pounceBase,firstMode:'blink',second:{x:5,y:1}},pounceG));
assert.ok(chooseAstralPounce(pounceActor,pounceState,pounceTarget,pounceG));
console.log('Stalker Astral Pounce both movement orders, action/MAP debit, shared Blink cooldown and target validation passed.');

// The same movement effect resolves rank-four innate spells, with their
// independent embedded-item resource keys and two-action cost.
import {ownedInnateTeleport,innateTeleportRequest,chooseInnateTeleport} from '../src/lib/rules/integration/astralBlink';
for(const name of ['Stalker Automaton','Brimorak']){
 const caster={...defenseActor(name),x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0,abilityResources:undefined,conditions:[]};
 const owned=ownedInnateTeleport(caster);
 assert.ok(owned,name+' owns a reviewed rank-four innate teleport');
 const arena={...defenseEncounter(name),id:'innate-teleport-'+name,gridWidth:40,gridHeight:10,ambientLight:'bright' as const,terrainTiles:[]};
 const tileMap=buildTileMap(arena.terrainTiles);
 const g={encounter:arena,tileMap,strike:{...blinkG.strike,encounter:arena,tileMap,turnOwnerId:caster.id,nowSeconds:120}};
 const target={...blinkTarget,x:25,y:1};
 const start=initialCombatantSnapshot([caster,target]);
 const req=(id:string,x:number,y:number)=>innateTeleportRequest(id,caster.id,x,y);
 const run=(snap:typeof start,r:ReturnType<typeof req>)=>dispatchCombatAction(snap,r,snap.revision,g,{next:()=>{throw Error('Unexpected teleport roll');}});
 for(const [x,y] of [[25,1],[26,1],[1,1]])assert.equal(run(start,req('illegal-'+x,x,y)).snapshot.revision,start.revision);
 const unowned=initialCombatantSnapshot([{...caster,monsterSaveRoot:undefined},target]);
 assert.equal(run(unowned,req('unowned',20,1)).snapshot.revision,unowned.revision);
 assert.ok(chooseInnateTeleport(caster,[caster,target],g.strike,target));
 const moved=run(start,req('cast',20,1));
 assert.ok(moved.route.route==='resolver'&&moved.route.result.status==='completed',JSON.stringify(moved.route));
 const after=moved.snapshot.state[0];
 assert.equal(after.x,20);assert.equal(after.actionsRemaining,1);assert.equal(after.attacksThisTurn,0);
 assert.ok(moved.snapshot.receipts.at(-1)?.changes.some(c=>c.type===TELEPORT_EFFECT));
 assert.ok(!moved.snapshot.receipts.at(-1)?.events.some(e=>e.type==='movement.leave'));
 // Elevation is a property of the whole landing footprint and shares the
 // same range/visibility/paid action checks as an ordinary translocation.
 const raisedTiles=buildTileMap([{x:6,y:1,terrain:'open',elevationFt:10},{x:7,y:1,terrain:'open',elevationFt:130}]);
 const raisedG={...g,tileMap:raisedTiles,strike:{...g.strike,tileMap:raisedTiles}};
 const elevated=dispatchCombatAction(start,req('elevated-cast',6,1),0,raisedG,{next:()=>{throw Error('Unexpected elevation roll');}});
 assert.equal(elevated.route.route,'resolver');
 assert.equal(elevated.snapshot.state[0].x,6,JSON.stringify(elevated.route));
 assert.equal(elevated.snapshot.state[0].zFt,10);
 assert.equal(elevated.snapshot.state[0].actionsRemaining,1);
 const tooHigh=dispatchCombatAction(start,req('too-high',7,1),0,raisedG,{next:()=>{throw Error('Invalid landing rolled');}});
 assert.equal(tooHigh.snapshot.revision,0);
 const refreshed=initialCombatantSnapshot([{...after,actionsRemaining:3},target]);
 const again=run(refreshed,req('repeat',18,1));
 if(owned.frequency==='unlimited'){assert.equal(again.snapshot.state[0].x,18);assert.equal(after.abilityResources,undefined);}
 else {assert.equal(after.abilityResources?.entries.find(e=>e.key===owned.key)?.uses.length,1);assert.equal(again.snapshot.revision,refreshed.revision);}
}
console.log('Rank-four innate teleport native placement, ownership, action cost, unlimited and daily stock passed.');
import {RAW_FOUNDRY_RAID_ENCOUNTER} from '../src/data/campaigns/starstone/sessionThreeEncounterPart01';
import {innateTeleportGreenlightIssues} from '../src/lib/rules/integration/limitedActionGreenlight';
const campaignStalker=initializeCombatants([],RAW_FOUNDRY_RAID_ENCOUNTER,[]).find(c=>c.name.includes('Stalker Automaton'))!;
const campaignTeleport=ownedInnateTeleport(campaignStalker);
assert.ok(campaignTeleport,'Actual session-three weak Stalker owns the same innate spell');
assert.match(innateTeleportGreenlightIssues(campaignStalker,campaignTeleport.row,RAW_FOUNDRY_RAID_ENCOUNTER)?.[0]??'',/ground and elevated teleport verified/);
console.log('Actual session-three weak Stalker native rank-four teleport probe passed.');
// The real weak campaign placement may attempt the at-will cast while
// threatened or stupefied. Both share the ordinary paid spell start.
{
 const caster:Combatant={...campaignStalker,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
 const arena={...RAW_FOUNDRY_RAID_ENCOUNTER,gridWidth:30,gridHeight:8,terrainTiles:[],ambientLight:'bright' as const};
 const tileMap=buildTileMap([]);
 const g={encounter:arena,tileMap,strike:{...blinkG.strike,encounter:arena,tileMap,turnOwnerId:caster.id,defensiveWindows:true,outcomeWindows:true,nowSeconds:120}};
 const weapon={id:'reactive-sword',name:'Sword',group:'sword',attackBonus:40,damageDice:1,damageDie:6,damageBonus:0,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:[],propertyRunes:[]} as Combatant['weapons'][number];
 const pc:Combatant={...blinkTarget,x:2,y:1,weapons:[weapon],hasReactiveStrike:true,reactionAvailable:true,heldWeaponHands:undefined,sourceCharacterId:undefined};
 const run=(accept:boolean)=>{
  const request=innateTeleportRequest('stalker-reactive-'+accept,caster.id,20,1);
  let result=dispatchCombatAction(initialCombatantSnapshot([caster,pc]),request,0,g,{next:()=>0.99});
  let offered=false;
  for(let n=0;result.snapshot.pending&&n<8;n++){
   const pending=result.snapshot.pending,choice=pending.choices.find(c=>c.reactorId===pc.id&&c.actionId==='reaction:reactive-strike');
   if(choice)offered=true;
   result=resumeCombatAction(JSON.parse(JSON.stringify(result.snapshot)),{id:request.id+':decision:'+n,transactionId:request.id,windowId:pending.windowId,choiceId:accept&&choice?choice.id:null},result.snapshot.revision,g,{next:()=>0.99});
  }
  assert.ok(offered,'cast offers a real Reactive Strike');
  assert.ok(result.route.route==='resolver'&&result.route.result.status===(accept?'disrupted':'completed'),JSON.stringify(result.route).slice(0,400));
  assert.equal(result.snapshot.state[0].actionsRemaining,1);
  assert.equal(result.snapshot.state[0].x,accept?1:20);
  assert.equal(result.snapshot.state[1].reactionAvailable,!accept);
 };
 run(false);run(true);
 for(const success of [false,true]){
  const a={...caster,conditions:[{name:'Stupefied' as const,value:1}]};
  const request=innateTeleportRequest('stalker-flat-'+success,a.id,20,1);
  const result=dispatchCombatAction(initialCombatantSnapshot([a]),request,0,g,{next:()=>success?0.99:0});
  assert.ok(result.route.route==='resolver'&&result.route.result.status===(success?'completed':'disrupted'),JSON.stringify(result.route).slice(0,400));
  assert.equal(result.snapshot.state[0].actionsRemaining,1);
  assert.equal(result.snapshot.state[0].x,success?20:1);
  assert.equal(result.snapshot.receipts[0].events.find(e=>e.id===request.id+':disruption')?.data.dc,6);
 }
 console.log('Session-three at-will cast: shared Reactive Strike and Stupefied disruption, paid actions and saved continuation passed.');
}
