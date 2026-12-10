import assert from 'node:assert/strict';
import {hero,geometry,encounter,tileMap} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {initialCombatantSnapshot,dispatchCombatAction,resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {dockhandSwigRequest,dockhandRootId} from '../src/lib/rules/integration/dockhandSwig';
import {npcStockKey} from '../src/lib/rules/integration/npcCombatInventory';

const enc={...encounter,id:'swig-sequence-fixture',terrainTiles:[],pcSpawns:[],enemies:[instantiateCreature({compendiumId:dockhandRootId,id:'swig-fixture',spawnX:2,spawnY:2})]};
const spawned=initializeCombatants([],enc,[]).find(c=>c.side==='enemy')!;
const dock={...spawned,x:2,y:2,currentHp:100,maxHp:100,actionsRemaining:3,attacksThisTurn:0};
const reactor={...hero,x:3,y:2,hasReactiveStrike:true,actionsRemaining:0,attacksThisTurn:2};
const g={encounter:enc,tileMap,strike:{...geometry.strike,encounter:enc,turnOwnerId:dock.id,defensiveWindows:true,outcomeWindows:true}};
const req=dockhandSwigRequest('swig-sequence',dock.id);
const rng={next:()=>0.999999};
const opened=dispatchCombatAction(initialCombatantSnapshot([dock,reactor]),req,0,g,rng);
const first=opened.snapshot.pending;
assert.ok(first,JSON.stringify(opened.route));
assert.equal(first.phase,'resolution');
assert.equal(first.workingState.find(c=>c.id===dock.id)?.actionsRemaining,1);
assert.ok(!first.workingState.find(c=>c.id===dock.id)?.conditions.some(c=>c.name==='Dockhand Swig'));
function respond(snapshot:typeof opened.snapshot,accept:boolean,id:string){
 const restored=JSON.parse(JSON.stringify(snapshot)) as typeof snapshot;
 const pending=restored.pending!;
 const choice=pending.choices.find(c=>c.actionId==='reaction:reactive-strike'&&c.reactorId===reactor.id);
 assert.ok(choice);
 return resumeCombatAction(restored,{id,transactionId:req.id,windowId:pending.windowId,choiceId:accept?choice.id:null},restored.revision,g,rng);
}
const declinedFirst=respond(opened.snapshot,false,'decline-draw');
const second=declinedFirst.snapshot.pending;
assert.ok(second,JSON.stringify(declinedFirst.route));
assert.notEqual(second.windowId,first.windowId);
assert.equal(second.workingState.find(c=>c.id===dock.id)?.actionsRemaining,1);
assert.equal(second.workingState.find(c=>c.id===reactor.id)?.reactionAvailable,true);
const interruptedDraw=respond(opened.snapshot,true,'interrupt-draw');
const interruptedDrink=respond(declinedFirst.snapshot,true,'interrupt-drink');
const drank=respond(declinedFirst.snapshot,false,'decline-drink');
for(const result of [interruptedDraw,interruptedDrink,drank]){
 const completed=result===drank;
 assert.equal(result.snapshot.receipts.at(-1)?.status,completed?'completed':'disrupted',JSON.stringify(result.route));
 const a=result.snapshot.state.find(c=>c.id===dock.id)!,r=result.snapshot.state.find(c=>c.id===reactor.id)!;
 assert.equal(a.actionsRemaining,1);
 assert.equal(a.attacksThisTurn,0);
 assert.equal(r.attacksThisTurn,2);
 assert.equal(r.reactionAvailable,completed);
 assert.equal(a.conditions.some(c=>c.name==='Dockhand Swig'),completed);
 assert.equal(a.abilityResources?.entries.find(e=>e.key===npcStockKey('whiskey'))?.uses.length??0,completed?1:0);
}
console.log('Sequential Manipulate primitive: distinct resumable draws and consumption, paid interruption, single stock expenditure and condition grant.');
