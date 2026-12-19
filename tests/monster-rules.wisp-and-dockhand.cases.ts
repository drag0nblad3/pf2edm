import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {decideEnemyAction,buildTileMap} from '../src/lib/combatEngine';
import type {CombatEncounterData} from '../src/types/pf2e';
import {initializeCombatants} from '../src/lib/combatEngine';
import {initialCombatantSnapshot,dispatchCombatAction,moveRequest,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {reviewedWispLights,wispFeedRequest} from '../src/lib/rules/integration/wispAbilities';
import {isReviewedWispShock} from '../src/lib/rules/integration/wispAbilities';
import {strikePilotIssues} from '../src/lib/rules/integration/atomicStrike';
import {wispGoDarkRequest,wispGoDarkIssue} from '../src/lib/rules/integration/wispAbilities';
import {wispDarkState,wispUnseenFor,locateDarkWisp,wispVisibilityIssue,settleWispSeek} from '../src/lib/rules/integration/wispVisibility';
import {DOCKHAND_BOTTLE_ID,reviewedDockhandBottle,bottleStockIssue,dockhandBottleDrawRequest,bottleDrawIssue} from '../src/lib/rules/integration/dockhandBottle';
import {heftCrateRequest,planHeftCrate,chooseHeftCrate} from '../src/lib/rules/integration/dockhandHeftCrate';
import {projectBattlefieldTiles,CRATE_TERRAIN_CHANGE} from '../src/lib/rules/integration/battlefieldObjects';
import { defenseEncounter, defenseActor, weaponSheet } from './monster-rules.traits-defenses-and-source-facts.cases';
import { flyingWisp, flightEncounter, flightGeometry, afraid, shock } from './monster-rules.shadow-and-wisp.cases';


const realShockTarget=initializeCombatants([weaponSheet],{...flightEncounter,pcSpawns:[{x:1,y:0}]},[]).find(c=>c.side==='pc')!;
assert.ok(realShockTarget);
const durableShockTarget:Combatant={...realShockTarget,x:1,y:0,zFt:0,conditions:[],currentHp:100,maxHp:100,ac:20,shield:undefined,reactionAvailable:false,heroPoints:0,resistances:[],weaknesses:[],immunities:[]};
const shockInit=initialCombatantSnapshot([flyingWisp,durableShockTarget]);
const shockReq=strikeRequest('wisp-shock-native',flyingWisp.id,durableShockTarget.id,shock.id);
const shocked=dispatchCombatAction(shockInit,shockReq,0,flightGeometry,{next:()=>0.5});
assert.ok(shocked.route.route==='resolver'&&shocked.route.result.status==='completed',JSON.stringify(shocked.route));
assert.equal(shocked.snapshot.state[0].actionsRemaining,2);
assert.equal(shocked.snapshot.state[0].attacksThisTurn,1);
assert.equal(shocked.snapshot.state[1].currentHp,86,'natural 11 hits AC 20; two d8 rolls of 5 plus 4');
assert.deepEqual(dispatchCombatAction(shocked.snapshot,shockReq,0,flightGeometry,{next:()=>0}).snapshot,shocked.snapshot,'duplicate request must not spend or deal damage again');
const replayShock=JSON.parse(JSON.stringify(shocked.snapshot)) as typeof shocked.snapshot;
assert.equal(replayShock.state[1].currentHp,86);
assert.equal(isReviewedWispShock(replayShock.state[0],replayShock.state[0].weapons[0]),true);

const darkActor={...flyingWisp,actionsRemaining:3};
const darkTarget={...durableShockTarget,x:1};
const darkObserver={...durableShockTarget,id:'far-observer',x:8,conditions:[{name:'Blinded' as const}]};
const darkInit=initialCombatantSnapshot([darkActor,darkTarget,darkObserver]);
const darkAction=dispatchCombatAction(darkInit,wispGoDarkRequest('dark-1',darkActor.id),0,flightGeometry,{next:()=>0});
assert.ok(darkAction.route.route==='resolver'&&darkAction.route.result.status==='completed',JSON.stringify(darkAction.route));
const darkWisp=darkAction.snapshot.state[0];
assert.equal(darkWisp.actionsRemaining,2);
assert.equal(wispUnseenFor(darkWisp,darkTarget),'hidden');
assert.equal(wispUnseenFor(darkWisp,darkObserver),'undetected');
assert.equal(reviewedWispLights([darkWisp]).length,0);
const foundWisp={...darkWisp,conditions:locateDarkWisp(darkWisp,darkObserver.id)};
assert.equal(wispUnseenFor(foundWisp,darkObserver),'hidden','Seek locates, does not observe');
assert.equal(wispUnseenFor(darkWisp,darkObserver),'undetected','observer change immutable');
const darkAttack=dispatchCombatAction(darkAction.snapshot,strikeRequest('dark-shock',darkActor.id,darkTarget.id,shock.id),darkAction.snapshot.revision,flightGeometry,{next:()=>0.4});
assert.ok(darkAttack.route.route==='resolver'&&darkAttack.route.result.status==='completed',JSON.stringify(darkAttack.route));
const revealedWisp=darkAttack.snapshot.state[0];
assert.equal(wispDarkState(revealedWisp)?.value,2);
assert.equal(wispUnseenFor(revealedWisp,darkObserver),'hidden');
const darkMoveEncounter={...flightEncounter,gridHeight:2};
const darkMoveGeometry={...flightGeometry,encounter:darkMoveEncounter,strike:{...flightGeometry.strike,encounter:darkMoveEncounter}};
const darkMove=dispatchCombatAction(darkAttack.snapshot,moveRequest('dark-fly',darkActor.id,'fly',0,1),darkAttack.snapshot.revision,darkMoveGeometry,{next:()=>0});
assert.ok(darkMove.route.route==='resolver'&&darkMove.route.result.status==='completed',JSON.stringify(darkMove.route));
assert.equal(wispUnseenFor(darkMove.snapshot.state[0],darkObserver),'undetected');
assert.equal(wispUnseenFor(darkMove.snapshot.state[0],darkTarget),'undetected');
assert.equal(reviewedWispLights(darkMove.snapshot.state).length,0);
const lightAgain=dispatchCombatAction(initialCombatantSnapshot([darkWisp,darkTarget]),wispGoDarkRequest('dark-off',darkWisp.id),0,flightGeometry,{next:()=>0});
assert.equal(wispDarkState(lightAgain.snapshot.state[0]),undefined);
assert.equal(reviewedWispLights(lightAgain.snapshot.state).length,1);
const fearReignite=dispatchCombatAction(initialCombatantSnapshot([{...darkWisp,currentHp:darkWisp.maxHp-10},afraid]),wispFeedRequest('feed-dark',darkWisp.id),0,flightGeometry,{next:()=>0});
assert.equal(fearReignite.snapshot.state[0].currentHp,darkWisp.maxHp-8);
assert.equal(wispDarkState(fearReignite.snapshot.state[0]),undefined);
assert.equal(reviewedWispLights(fearReignite.snapshot.state).length,1);
assert.ok(wispGoDarkIssue({...darkActor,monsterSaveRoot:undefined}));
assert.equal(wispVisibilityIssue(darkWisp,new Set([darkWisp.id,darkTarget.id,darkObserver.id])),undefined);
assert.ok(wispVisibilityIssue({...darkWisp,monsterSaveRoot:undefined},new Set([darkWisp.id,darkTarget.id])));
assert.equal(wispUnseenFor(JSON.parse(JSON.stringify(revealedWisp)),darkObserver),'hidden');
console.log('Source-owned Go Dark, observer location, Shock reveal, Fly transition, reignition and restore passed.');

for(const degree of ['success','criticalSuccess'] as const){
 const sought={...darkWisp,conditions:settleWispSeek(darkWisp,darkObserver.id,degree)};
 assert.equal(wispUnseenFor(sought,darkObserver),'hidden');
 assert.equal(reviewedWispLights([sought]).length,0,'Seek does not restore glow');
}
for(const degree of ['failure','criticalFailure'] as const)assert.equal(settleWispSeek(darkWisp,darkObserver.id,degree),darkWisp.conditions);

export const bottleEncounter={...defenseEncounter('Dockhand'),gridWidth:20,gridHeight:2};
const bottleActor={...defenseActor('Dockhand'),x:0,y:0,zFt:0,actionsRemaining:3};
export const bottleTarget={...durableShockTarget,x:3,y:0,zFt:0,ac:15,hasReactiveStrike:false,hasChampionsReaction:false};
export const bottleGeometry={encounter:bottleEncounter,tileMap:buildTileMap([]),strike:{encounter:bottleEncounter,tileMap:buildTileMap([]),lightSources:[],darknessZones:[],round:1,turnOwnerId:bottleActor.id}};
export const bottle=reviewedDockhandBottle(bottleActor)!;
assert.ok(bottle);
assert.equal(bottle.id,DOCKHAND_BOTTLE_ID);
assert.equal(bottle.loaded,false);
assert.equal(bottle.rangeIncrementFt,15);
assert.equal(reviewedDockhandBottle({...bottleActor,monsterSaveRoot:undefined}),undefined);
const bottleInit=initialCombatantSnapshot([bottleActor,bottleTarget]);
assert.equal(dispatchCombatAction(bottleInit,strikeRequest('unheld-bottle',bottleActor.id,bottleTarget.id,bottle.id),0,bottleGeometry,{next:()=>0.5}).snapshot.revision,0);
let bottleSnapshot=bottleInit;
for(let n=0;n<3;n++){
 const round=n+1,g={...bottleGeometry,strike:{...bottleGeometry.strike,round}};
 bottleSnapshot=initialCombatantSnapshot(bottleSnapshot.state.map(c=>c.id===bottleActor.id?{...c,actionsRemaining:3,attacksThisTurn:0}:c));
 const drawn=dispatchCombatAction(bottleSnapshot,dockhandBottleDrawRequest('draw-bottle-'+n,bottleActor.id),0,g,{next:()=>0.5});
 assert.ok(drawn.route.route==='resolver'&&drawn.route.result.status==='completed',JSON.stringify(drawn.route));
 assert.equal(drawn.snapshot.state[0].actionsRemaining,2);
 assert.equal(reviewedDockhandBottle(drawn.snapshot.state[0])?.loaded,true);
 assert.ok(bottleDrawIssue(drawn.snapshot.state[0],drawn.snapshot.state,{encounterId:bottleEncounter.id,round},g.tileMap));
 const thrownReq=strikeRequest('throw-bottle-'+n,bottleActor.id,bottleTarget.id,bottle.id);
 const thrown=dispatchCombatAction(drawn.snapshot,thrownReq,drawn.snapshot.revision,g,{next:()=>n===0?0:0.5});
 assert.ok(thrown.route.route==='resolver'&&thrown.route.result.status==='completed',JSON.stringify(thrown.route));
 assert.equal(thrown.snapshot.state[0].actionsRemaining,1);
 assert.equal(thrown.snapshot.state[0].attacksThisTurn,1);
 assert.equal(reviewedDockhandBottle(thrown.snapshot.state[0])?.loaded,false);
 if(n===0)assert.equal(thrown.snapshot.state[1].currentHp,bottleTarget.currentHp,'miss still consumes bottle');
 assert.deepEqual(dispatchCombatAction(thrown.snapshot,thrownReq,drawn.snapshot.revision,g,{next:()=>0}).snapshot,thrown.snapshot);
 bottleSnapshot=JSON.parse(JSON.stringify(thrown.snapshot));
}
export const emptyBottles=bottleSnapshot.state[0];
assert.ok(bottleStockIssue(emptyBottles,{encounterId:bottleEncounter.id,round:4}),'three carried empty bottles exhausted across rounds and restore');
assert.ok(bottleDrawIssue(emptyBottles,bottleSnapshot.state,{encounterId:bottleEncounter.id,round:4},bottleGeometry.tileMap));
console.log('Dockhand carried Bottle draw, native throws, miss, finite stock and restore passed.');

const afterEmpty=initialCombatantSnapshot(bottleSnapshot.state.map(c=>c.id===bottleActor.id?{...c,actionsRemaining:3,attacksThisTurn:0}:c));
const nextBottleGeometry={...bottleGeometry,strike:{...bottleGeometry.strike,round:4}};
assert.equal(dispatchCombatAction(afterEmpty,dockhandBottleDrawRequest('empty-stock',bottleActor.id),0,nextBottleGeometry,{next:()=>0}).snapshot.revision,0);
const fakeBottleActor={...bottleActor,monsterSaveRoot:undefined};
assert.equal(dispatchCombatAction(initialCombatantSnapshot([fakeBottleActor,bottleTarget]),dockhandBottleDrawRequest('foreign-draw',fakeBottleActor.id),0,bottleGeometry,{next:()=>0}).snapshot.revision,0);
const readyBottle=dispatchCombatAction(bottleInit,dockhandBottleDrawRequest('range-draw',bottleActor.id),0,bottleGeometry,{next:()=>0.5}).snapshot.state[0];
assert.deepEqual(strikePilotIssues([readyBottle,{...bottleTarget,x:18}],readyBottle.id,bottleTarget.id,bottle.id,bottleGeometry.strike,'ordinary',1),[]);
assert.ok(strikePilotIssues([readyBottle,{...bottleTarget,x:19}],readyBottle.id,bottleTarget.id,bottle.id,bottleGeometry.strike,'ordinary',1).length);
const aiBottleActor={...bottleActor,attacksThisTurn:1};
assert.equal(decideEnemyAction(aiBottleActor,[aiBottleActor,bottleTarget],bottleEncounter,bottleGeometry.tileMap,1).type,'draw-bottle');
const aiDrawn={...readyBottle,attacksThisTurn:1};
assert.equal(decideEnemyAction(aiDrawn,[aiDrawn,bottleTarget],bottleEncounter,bottleGeometry.tileMap,1).weapon?.id,bottle.id);

export const crateEncounter:CombatEncounterData={...bottleEncounter,gridWidth:8,gridHeight:8,terrainTiles:[{x:1,y:2,terrain:'cover',objectKind:'crate',label:'Cargo crate'},{x:2,y:1,terrain:'difficult',label:'Rough floor'}]};
export const crateActor:Combatant={...bottleActor,x:1,y:1,zFt:0,actionsRemaining:3};
export const crateTarget:Combatant={...bottleTarget,heldWeaponHands:{},heldItemHands:{},shieldHeld:false,freeHands:2,x:3,y:2,zFt:0,saves:{fortitude:0,reflex:0,will:0},conditions:[],currentHp:100,maxHp:100,heroPoints:0};
const crateAlly:Combatant={...crateTarget,id:'crate-ally',side:'enemy',x:2,y:2};
export const crateChoice={crateX:1,crateY:2,x:3,y:2};
export const crateTiles=buildTileMap(crateEncounter.terrainTiles);
export const crateGeometry={encounter:crateEncounter,tileMap:crateTiles,strike:{...bottleGeometry.strike,encounter:crateEncounter,tileMap:crateTiles,turnOwnerId:crateActor.id}};
export const crateState=[crateActor,crateTarget,crateAlly];
const cratePlan=planHeftCrate(crateActor,crateState,crateEncounter,crateTiles,crateChoice)!;
assert.ok(cratePlan);
assert.deepEqual(cratePlan.cells,['2,1','2,2','3,1','3,2']);
assert.deepEqual(cratePlan.targets.map(c=>c.id),[crateTarget.id,crateAlly.id],'burst includes friendly fire');
assert.equal(planHeftCrate(crateActor,crateState,crateEncounter,crateTiles,{...crateChoice,x:7}),undefined);
assert.equal(planHeftCrate({...crateActor,monsterSaveRoot:undefined},crateState,crateEncounter,crateTiles,crateChoice),undefined);
assert.equal(planHeftCrate(crateActor,crateState,crateEncounter,buildTileMap([{x:1,y:2,terrain:'cover',label:'Cargo crate'}]),crateChoice),undefined,'labels cannot grant object identity');
const crateInit=initialCombatantSnapshot(crateState);
const crateReq=heftCrateRequest('heft-1',crateActor.id,crateChoice);
const hefted=dispatchCombatAction(crateInit,crateReq,0,crateGeometry,{next:()=>0.5});
assert.ok(hefted.route.route==='resolver'&&hefted.route.result.status==='completed',JSON.stringify(hefted.route));
assert.equal(hefted.snapshot.state.find(c=>c.id===crateActor.id)?.actionsRemaining,1);
assert.equal(hefted.snapshot.state.find(c=>c.id===crateActor.id)?.attacksThisTurn,0);
assert.equal(hefted.snapshot.state.find(c=>c.id===crateTarget.id)?.currentHp,92);
assert.equal(hefted.snapshot.state.find(c=>c.id===crateAlly.id)?.currentHp,92);
export const crateRestored=JSON.parse(JSON.stringify(hefted.snapshot)) as typeof hefted.snapshot;
export const debris=projectBattlefieldTiles(crateEncounter,crateRestored.receipts,crateRestored.state);
assert.equal(debris.get('1,2')?.terrain,'open');
assert.equal(debris.get('1,2')?.objectKind,undefined);
for(const k of cratePlan.cells)assert.equal(debris.get(k)?.terrain,'difficult');
assert.equal(crateTiles.get('1,2')?.objectKind,'crate','base map unchanged');
assert.equal(chooseHeftCrate(crateActor,[crateActor,crateTarget],crateEncounter,debris),undefined);
// A board with legacy dynamic effects can provide movement geometry without
// a native activity route. Do not repeatedly select an unexecutable action.
const movementOnly={encounter:crateEncounter,tileMap:crateTiles};
const crateAiState=[crateActor,crateTarget];
assert.ok(chooseHeftCrate(crateActor,crateAiState,crateEncounter,crateTiles,crateGeometry));
const unavailable=decideEnemyAction(crateActor,crateAiState,crateEncounter,crateTiles,1,[],[],movementOnly);
assert.ok(!['heft-crate','swig','draw-bottle'].includes(unavailable.type),JSON.stringify(unavailable));
const bottleUnavailable=decideEnemyAction(aiBottleActor,[aiBottleActor,bottleTarget],bottleEncounter,bottleGeometry.tileMap,1,[],[],{encounter:bottleEncounter,tileMap:bottleGeometry.tileMap});
assert.notEqual(bottleUnavailable.type,'draw-bottle');
const repaid={...crateRestored,state:crateRestored.state.map(c=>c.id===crateActor.id?{...c,actionsRemaining:3}:c)};
assert.equal(dispatchCombatAction(repaid,heftCrateRequest('heft-reuse',crateActor.id,crateChoice),repaid.revision,crateGeometry,{next:()=>0.5}).snapshot.revision,repaid.revision,'stale geometry cannot resurrect crate');
assert.deepEqual(dispatchCombatAction(hefted.snapshot,crateReq,0,crateGeometry,{next:()=>0}).snapshot,hefted.snapshot);
const forgedCrateReceipt={...hefted.snapshot.receipts[0],changes:hefted.snapshot.receipts[0].changes.map(c=>c.type===CRATE_TERRAIN_CHANGE?{...c,data:{...c.data,cells:['7,7']}}:c)};
assert.throws(()=>projectBattlefieldTiles(crateEncounter,[forgedCrateReceipt],crateRestored.state),/crate terrain/);
console.log('Heft Crate source, friendly fire, native damage, terrain journal, stale geometry and restore passed.');
import {clearDebrisRequest,clearDebrisChoices} from '../src/lib/rules/integration/clearDebris';
{
 const reader=crateRestored.state.find(a=>a.id===crateTarget.id)!;
 const g={...crateGeometry,strike:{...crateGeometry.strike,turnOwnerId:reader.id}};
 assert.ok(clearDebrisChoices(reader,crateRestored.state,{...g,tileMap:debris}).some(p=>p.x===2&&p.y===1));
 const noRoll={next:()=>{throw Error('Clearing debris does not roll');}};
 const r=dispatchCombatAction(crateRestored,clearDebrisRequest('clear-debris-first',reader.id,2,1),crateRestored.revision,g,noRoll);
 assert.ok(r.route.route==='resolver'&&r.route.result.status==='completed',JSON.stringify(r.route));
 assert.equal(r.snapshot.state.find(a=>a.id===reader.id)?.actionsRemaining,reader.actionsRemaining-1);
 const restored=projectBattlefieldTiles(crateEncounter,JSON.parse(JSON.stringify(r.snapshot.receipts)),r.snapshot.state);
 assert.equal(restored.get('2,1')?.terrain,'difficult');assert.equal(restored.get('2,1')?.label,'Rough floor');
 assert.equal(restored.get('2,1')?.clearableDebris,undefined);
 assert.equal(restored.get('3,2')?.clearableDebris?.terrain,'open');
 const again=dispatchCombatAction(r.snapshot,clearDebrisRequest('clear-debris-second',reader.id,3,2),r.snapshot.revision,g,noRoll);
 assert.ok(again.route.route==='resolver'&&again.route.result.status==='completed',JSON.stringify(again.route));
 assert.equal(projectBattlefieldTiles(crateEncounter,again.snapshot.receipts,again.snapshot.state).get('3,2')?.terrain,'open');
 assert.equal(dispatchCombatAction(again.snapshot,clearDebrisRequest('clear-debris-empty',reader.id,3,2),again.snapshot.revision,g,noRoll).snapshot.revision,again.snapshot.revision);
 assert.equal(dispatchCombatAction(again.snapshot,clearDebrisRequest('clear-debris-far',reader.id,7,7),again.snapshot.revision,g,noRoll).snapshot.revision,again.snapshot.revision);
 console.log('Clear debris: native Interact, source overlay restoration, replay and one-time clearing.');
}



// Both live action definitions compose the same scoped-resource primitive;
// the source-specific benefits are no longer the ledger mutation owner.
import {ABILITY_SPEND_EFFECT} from '../src/lib/rules/integration/abilityResources';
import {dockhandSwigDefinition} from '../src/lib/rules/integration/dockhandSwig';
import {wispFeedDefinition} from '../src/lib/rules/integration/wispAbilities';
for(const definition of [dockhandSwigDefinition,wispFeedDefinition]){
 assert.equal(definition.effects.filter(e=>e.type===ABILITY_SPEND_EFFECT).length,1);
 assert.equal(definition.effects.at(-1)?.type,ABILITY_SPEND_EFFECT);
}
assert.equal(fearReignite.snapshot.receipts[0].changes.filter(c=>c.type===ABILITY_SPEND_EFFECT).length,1);

assert.equal(fearReignite.snapshot.receipts[0].changes.filter(c=>c.type==='primitive.native-healing').length,1);
const nativeFeedHeal=fearReignite.snapshot.receipts[0].changes.find(c=>c.type==='primitive.native-healing')!;
assert.equal(nativeFeedHeal.data.amount,2);
assert.deepEqual(nativeFeedHeal.data.dice,[{sides:4,value:1},{sides:4,value:1}]);

import {CONDITION_TRANSITION} from '../src/lib/rules/integration/conditionTransitions';
assert.equal(fearReignite.snapshot.receipts[0].changes.filter(c=>c.type===CONDITION_TRANSITION).length,1);
// Swig now performs its subordinate Interacts before applying the benefit.
for(const d of [dockhandSwigDefinition,wispFeedDefinition]){
 const conditionIndex=d.effects.findIndex(e=>e.type===CONDITION_TRANSITION);
 assert.ok(conditionIndex>=0&&conditionIndex<d.effects.findIndex(e=>e.type===ABILITY_SPEND_EFFECT));
}

import {instantiateCreature} from '../src/lib/bestiary';
import {applyHeftCrateChange} from '../src/lib/rules/integration/dockhandHeftCrate';
for(const template of ['weak','elite'] as const){
 const placement=instantiateCreature({compendiumId:'pathfinder-npc-core:Wv4jaiD6X8negvH2',id:'scaled-crate-dockhand',spawnX:1,spawnY:1});
 const encounter={...crateEncounter,enemies:[placement],creatureTemplates:{[placement.id]:template}};
 const actor=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!;
 const delta=template==='elite'?2:-2;
 assert.ok(reviewedDockhandBottle(actor));
 const wrong={...actor,effectiveCreatureTemplate:template==='elite'?'weak' as const:'elite' as const};
 assert.equal(reviewedDockhandBottle(wrong),undefined);
 const target={...crateTarget,saves:{fortitude:0,reflex:13+delta-15,will:0}};
 const state=[actor,target];
 const g={...crateGeometry,encounter,strike:{...crateGeometry.strike,encounter,turnOwnerId:actor.id}};
 assert.equal(planHeftCrate(actor,state,encounter,crateTiles,crateChoice)?.dc,13+delta);
 assert.equal(planHeftCrate(wrong,[wrong,target],encounter,crateTiles,crateChoice),undefined);
 const result=dispatchCombatAction(initialCombatantSnapshot(state),heftCrateRequest('scaled-crate-'+template,actor.id,crateChoice),0,g,{next:()=>0.5});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state.find(c=>c.id===target.id)?.currentHp,100-(8+delta));
 const receipt=result.snapshot.receipts[0].changes.find(c=>c.type==='dockhand.crate-damage')!;
 assert.throws(()=>applyHeftCrateChange(state,{...receipt,data:{...receipt.data,amount:2*(12+delta)+1}}),/Invalid crate damage/);
}


// Existing Bosun activity uses the same native admission in tactical AI.
{
 const encounter={...defenseEncounter('Bosun'),gridWidth:8,gridHeight:8,terrainTiles:[]};
 const actor:Combatant={...defenseActor('Bosun'),x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
 const target:Combatant={...crateTarget,x:2,y:1,zFt:0,conditions:[]};
 const tileMap=buildTileMap([]),movement={encounter,tileMap};
 const state=[actor,target];
 assert.notEqual(decideEnemyAction(actor,state,encounter,tileMap,1,[],[],movement).type,'pike');
 const strike={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id};
 const wrongTurn={...movement,strike:{...strike,turnOwnerId:target.id}};
 assert.notEqual(decideEnemyAction(actor,state,encounter,tileMap,1,[],[],wrongTurn).type,'pike');
}

import {strikeGreenlightIssues} from '../src/lib/rules/integration/strikeGreenlight';
assert.deepEqual(strikeGreenlightIssues(bottleActor,DOCKHAND_BOTTLE_ID,bottleEncounter),[],'Native census pays the existing draw before a stowed bottle Strike');
for(const template of ['weak','elite'] as const){
 const placement=instantiateCreature({compendiumId:'pathfinder-npc-core:Wv4jaiD6X8negvH2',id:'bottle-census-'+template,spawnX:1,spawnY:1,template});
 const enc={...bottleEncounter,enemies:[placement]};
 const dockhand=initializeCombatants([],enc,[]).find(c=>c.side==='enemy')!;
 assert.deepEqual(strikeGreenlightIssues(dockhand,DOCKHAND_BOTTLE_ID,enc),[]);
}
