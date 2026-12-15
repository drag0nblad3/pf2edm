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

// Native Quick Repair uses the ordinary shield HP and Manipulate primitives.
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {quickRepairActionCost} from '../src/lib/rules/exploration/repairFeats';
import {combatRepairToolkit} from '../src/lib/rules/integration/combatToolkits';
import {combatRepairRequest} from '../src/lib/rules/integration/combatRepair';
import {resolveEquipmentReference} from '../src/lib/equipmentCompendium';
import type {Combatant} from '../src/types/pf2e';
{
 const feat=classifyImportedFeat('Quick Repair','Skill',1);
 const item=resolveEquipmentReference(undefined,['Steel Shield'],'shield');
 assert.ok(item);
 const master:Combatant={...hero,level:7,skills:{crafting:15},skillRanks:{crafting:6},feats:[feat],heldWeaponHands:{},heldItemHands:{},shieldHeld:false,carriedItems:[{id:'kit',name:'Repair Toolkit',hands:2,drawAllowed:true,toolkit:{kind:'repair',sourceId:'equipment:vLGDUFrg4yGzpTQX',bonus:0,worn:true,nativeBaseVerified:true}}],shield:{name:'Steel Shield',acBonus:2,hardness:5,maxHp:20,currentHp:1}};
 assert.equal(quickRepairActionCost(master),3);
 assert.equal(quickRepairActionCost({...master,level:15,skillRanks:{crafting:8}}),1);
 assert.equal(quickRepairActionCost({...master,skillRanks:{crafting:4}}),undefined);
 assert.equal(quickRepairActionCost({...master,feats:[]}),undefined);
 assert.ok(combatRepairToolkit(master));
 assert.equal(combatRepairToolkit({...master,shieldHeld:true}),undefined);
 assert.ok(combatRepairToolkit({...master,carriedItems:master.carriedItems!.map(i=>({...i,toolkit:{...i.toolkit!,worn:false}})),heldItemHands:{kit:2}}));
 const done=dispatchCombatAction(initialCombatantSnapshot([master]),combatRepairRequest('quick-repair-master',master.id,master.id,3),0,geometry,{next:()=>.99});
 assert.equal(done.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(done.route));
 assert.equal(done.snapshot.state[0].shield?.currentHp,20);
 assert.equal(done.snapshot.state[0].actionsRemaining,0);
 const legendary:Combatant={...master,level:15,skillRanks:{crafting:8},feats:[feat,classifyImportedFeat('Assurance (Crafting)','Skill',1)]};
 // Rolled legendary repair has the same check but costs one action.
 const fast=dispatchCombatAction(initialCombatantSnapshot([legendary]),combatRepairRequest('quick-repair-legendary',legendary.id,legendary.id,1),0,geometry,{next:()=>.99});
 assert.equal(fast.snapshot.state[0].actionsRemaining,2);
 assert.equal(fast.snapshot.state[0].shield?.currentHp,20);
 for(const actor of [{...master,actionsRemaining:2},{...master,feats:[]},{...master,shieldHeld:true},{...master,carriedItems:[]},{...master,shield:{...master.shield!,currentHp:0}}]){
  const denied=dispatchCombatAction(initialCombatantSnapshot([actor]),combatRepairRequest('invalid-quick-repair',actor.id,actor.id,3),0,geometry,{next:()=>{throw Error('Rejected Repair rolled');}});
  assert.equal(denied.snapshot.revision,0);
 }
}

// A corner blocks the anchor ray but not the closest occupied square of
// a Large acting creature. Manipulate and ranged triggers share geometry.
import {manipulateThreats,rangedAttackThreats} from '../src/lib/rules/integration/manipulateReactionDriver';
import {checkLineAndCover,checkCreatureLine} from '../src/lib/rules/combat/visibility';
import type {GridTile} from '../src/types/pf2e';
{
 const large={...dock,x:2,y:2,size:'Large' as const};
 const guard={...reactor,x:4,y:1,size:'Medium' as const};
 const tiles=new Map<string,GridTile>([['3,1',{x:3,y:1,terrain:'wall'}]]);
 const ground={...g,tileMap:tiles,strike:{...g.strike,tileMap:tiles}};
 assert.equal(checkLineAndCover(guard.x,guard.y,large.x,large.y,tiles).blocked,true);
 assert.equal(checkCreatureLine(guard,large,tiles,5,true).blocked,false);
 assert.deepEqual(manipulateThreats([large,guard],large,ground).map(c=>c.reactor.id),[guard.id]);
 assert.deepEqual(rangedAttackThreats([large,guard],large,ground).map(c=>c.reactor.id),[guard.id]);
 assert.equal(manipulateThreats([large,{...guard,reactionAvailable:false}],large,ground).length,0);
 const far={...guard,x:6,y:1};
 assert.equal(manipulateThreats([large,far],large,ground).length,0);
}
