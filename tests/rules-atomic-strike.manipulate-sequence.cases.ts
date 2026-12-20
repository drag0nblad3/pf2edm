import assert from 'node:assert/strict';
import {hero,geometry,encounter,tileMap} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {initialCombatantSnapshot,dispatchCombatAction,resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {dockhandSwigRequest,dockhandRootId,chooseDockhandSwig} from '../src/lib/rules/integration/dockhandSwig';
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

// Ground Swig composes real shared transfers, not the Dockhand's stock debit.
import {getBasicCombatRegistry} from '../src/lib/rules/integration/basicCombatRegistry';
import {projectUnattendedItems,looseItemGeometry} from '../src/lib/rules/integration/unattendedItems';
{
 const groundEncounter={...enc,unattendedItems:[
  {id:'alcohol-a',name:'Bottle of alcohol',hands:1 as const,x:2,y:3,zFt:0,consumableTag:'alcohol'},
  {id:'alcohol-b',name:'Bottle of alcohol',hands:1 as const,x:2,y:3,zFt:0,consumableTag:'alcohol'},
  {id:'water',name:'Bottle of water',hands:1 as const,x:2,y:3,zFt:0,consumableTag:'water'},
 ]};
 const geo={...g,encounter:groundEncounter,strike:{...g.strike,encounter:groundEncounter}};
 const actor=dock;
 const start=initialCombatantSnapshot([actor]);
 const exhausted={...drank.snapshot.state.find(c=>c.id===dock.id)!,actionsRemaining:3};
 const selectGeometry=looseItemGeometry(initialCombatantSnapshot([exhausted]),geo,id=>getBasicCombatRegistry().action(id));
 assert.deepEqual(chooseDockhandSwig(exhausted,[exhausted],{encounterId:enc.id,round:1},tileMap,selectGeometry),{type:'swig',groundItemId:'alcohol-a'});
 const request=dockhandSwigRequest('ground-swig',actor.id,'alcohol-a');
 const done=dispatchCombatAction(start,request,0,geo,rng);
 assert.equal(done.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(done.route));
 const after=done.snapshot.state[0];
 assert.equal(after.actionsRemaining,1);
 assert.equal(after.abilityResources?.entries.find(e=>e.key===npcStockKey('whiskey'))?.uses.length??0,0);
 assert.ok(after.conditions.some(c=>c.name==='Dockhand Swig'));
 assert.ok(!after.carriedItems?.some(i=>i.id==='battlefield-item:alcohol-a'));
 const copies=projectUnattendedItems(JSON.parse(JSON.stringify(done.snapshot)),groundEncounter,id=>getBasicCombatRegistry().action(id));
 assert.equal(copies.find(x=>x.item.id==='alcohol-a')?.consumed,true);
 assert.ok(copies.find(x=>x.item.id==='alcohol-b')?.cell);
 const fresh={...done.snapshot,state:[{...after,actionsRemaining:3}]};
 for(const id of ['alcohol-a','water']){
  const rejected=dispatchCombatAction(fresh,dockhandSwigRequest('reject-'+id,actor.id,id),fresh.revision,geo,rng);
  assert.equal(rejected.snapshot.revision,fresh.revision);
 }
 // Two separate reaction windows; pickup remains held if drinking is disrupted.
 const open=dispatchCombatAction(initialCombatantSnapshot([actor,reactor]),request,0,geo,rng);
 assert.ok(open.snapshot.pending,JSON.stringify(open.route));
 const first=open.snapshot.pending;
 const decline=resumeCombatAction(open.snapshot,{id:'ground-decline',transactionId:request.id,windowId:first.windowId,choiceId:null},open.snapshot.revision,geo,rng);
 const second=decline.snapshot.pending;
 assert.ok(second,JSON.stringify(decline.route));
 assert.equal(second.workingState.find(c=>c.id===actor.id)?.heldItemHands?.['battlefield-item:alcohol-a'],1);
 const hit=second.choices.find(c=>c.actionId==='reaction:reactive-strike'&&c.reactorId===reactor.id);
 assert.ok(hit);
 const stopped=resumeCombatAction(JSON.parse(JSON.stringify(decline.snapshot)),{id:'ground-interrupt',transactionId:request.id,windowId:second.windowId,choiceId:hit.id},decline.snapshot.revision,geo,rng);
 assert.equal(stopped.snapshot.receipts.at(-1)?.status,'disrupted',JSON.stringify(stopped.route));
 assert.equal(projectUnattendedItems(stopped.snapshot,groundEncounter,id=>getBasicCombatRegistry().action(id)).find(x=>x.item.id==='alcohol-a')?.holderId,actor.id);
 assert.ok(!stopped.snapshot.state[0].conditions.some(c=>c.name==='Dockhand Swig'));
 console.log('Loose consumable sequence: real pickup, consumption, exact copy, stock independence and interrupted drink passed.');
}

import {improvisedRepairRequest} from '../src/lib/rules/integration/combatRepair';
import {equipmentUsable,settleEquipmentHp} from '../src/lib/rules/resolution/equipmentDurability';
import {resolveShieldBlock} from '../src/lib/rules/resolution/damage';
{
 const actor:Combatant={...hero,level:3,feats:[classifyImportedFeat('Improvised Repair','General',3)],shieldHeld:true,shield:{name:'Steel Shield',acBonus:2,hardness:5,maxHp:20,currentHp:8}};
 const patched=dispatchCombatAction(initialCombatantSnapshot([actor]),improvisedRepairRequest('improvised-repair',actor.id,actor.id),0,geometry,{next:()=>{throw Error('Patch does not roll');}});
 assert.equal(patched.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(patched.route));
 assert.equal(patched.snapshot.state[0].actionsRemaining,0);
 const shield=patched.snapshot.state[0].shield!;
 assert.equal(shield.currentHp,8);
 assert.equal(shield.temporaryPatch,true);
 assert.equal(equipmentUsable(shield),true);
 const block=resolveShieldBlock({blockableDamage:7,hardness:5,shield:{hp:8,brokenThreshold:10,temporaryPatch:true}});
 assert.equal(block.shieldHP,6);
 assert.equal(equipmentUsable(settleEquipmentHp(shield,block.shieldHP!)),false);
 assert.equal(settleEquipmentHp(shield,8).temporaryPatch,true);
 assert.equal(settleEquipmentHp(shield,9).temporaryPatch,true);
 assert.equal(settleEquipmentHp(shield,11).temporaryPatch,undefined);
 const denied=dispatchCombatAction(initialCombatantSnapshot([{...actor,feats:[]}]),improvisedRepairRequest('unowned-patch',actor.id,actor.id),0,geometry,{next:()=>0});
 assert.equal(denied.snapshot.revision,0);
}
