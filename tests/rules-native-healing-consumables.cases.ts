import assert from 'node:assert/strict';
import type {Combatant,ConsumableItem} from '../src/types/pf2e';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
import {routeNativeHealingConsumable,isOrdinaryHealingConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {hero,enemy,defensiveGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';

const item:ConsumableItem={id:'healing-elixir',name:'Test elixir',category:'elixir',healFormula:'1d6+2',quantity:1,usedThisSession:0};
const actor:Combatant={...hero,currentHp:10,maxHp:30,tempHp:0,actionsRemaining:3,conditions:[],consumables:[item],heldWeaponHands:{},heldItemHands:{'owned-elixir':1},carriedItems:[{id:'owned-elixir',name:item.name,hands:1,drawAllowed:true,consumableId:item.id}],freeHands:1,attacksThisTurn:2};
const geometry={...defensiveGeometry.strike!,turnOwnerId:actor.id};
const run=(a:Combatant,id='healing')=>routeNativeHealingConsumable(initialCombatantSnapshot([a]),id,a.id,item.id,geometry,{next:()=>0.5});
const snapshot=initialCombatantSnapshot([actor]);
const first=routeNativeHealingConsumable(snapshot,'heal-1',actor.id,item.id,geometry,{next:()=>0.5});
assert.equal(first.kind,'native');
if(first.kind!=='native'||first.result.status!=='completed')throw Error('Healing route failed');
const after=first.result.snapshot;
assert.equal(after.state[0].currentHp,16);
assert.equal(after.state[0].actionsRemaining,2);
assert.equal(after.state[0].attacksThisTurn,2);
assert.equal(after.state[0].consumables?.[0].usedThisSession,1);
assert.equal(after.state[0].heldItemHands?.['owned-elixir'],undefined);
assert.equal(snapshot.state[0].currentHp,10);
assert.equal(snapshot.state[0].consumables?.[0].usedThisSession,0);
assert.ok(first.result.receipt.events.some(e=>e.type==='effect.outcome'&&e.data.kind==='healing'&&e.data.restored===6));
const replay=routeNativeHealingConsumable(after,'heal-1',actor.id,item.id,geometry,{next:()=>{throw Error('Replay rolled again');}});
assert.equal(replay.kind,'native');
if(replay.kind==='native'){assert.equal(replay.result.status,'replayed');assert.deepEqual(replay.result.snapshot,after);}
assert.equal(routeNativeHealingConsumable(after,'heal-2',actor.id,item.id,geometry,{next:()=>0.5}).kind,'unsupported');
// Independent reconstruction from the recorded command uses the same native route.
const restored=routeNativeDamageRequest(snapshot,first.result.receipt.request,geometry,{next:()=>0.5});
assert.equal(restored?.route.kind,'native');
if(restored?.route.kind==='native')assert.deepEqual(restored.route.result.snapshot,after);
const capped=run({...actor,currentHp:29});
assert.equal(capped.kind,'native');
if(capped.kind==='native')assert.equal(capped.result.snapshot.state[0].currentHp,30);
for(const a of [
 {...actor,actionsRemaining:0},
 {...actor,conditions:[{name:'Sickened' as const,value:1}]},
 {...actor,heldItemHands:{}},
 {...actor,carriedItems:[]},
 {...actor,consumables:[]},
 {...actor,consumables:[item,item]},
 {...actor,consumables:[{...item,usedThisSession:1}]},
 {...actor,consumables:[{...item,healFormula:'unbound'}]},
 {...actor,consumables:[{...item,removesConditions:['Frightened' as const]}]}
])assert.equal(run(a,'rejected').kind,'unsupported');
assert.equal(isOrdinaryHealingConsumable({...item,category:'scroll'}),false);
// One action is paid on declaration. A declined reaction permits healing;
// a critical Reactive Strike disrupts activation without consuming the dose.
const durable={...actor,currentHp:40,maxHp:100,ac:10};
const hostile={...enemy,x:durable.x+1,y:durable.y,zFt:durable.zFt,hasReactiveStrike:true,reactionAvailable:true};
const threatened=initialCombatantSnapshot([durable,hostile]);
function window(id:string){
 const opened=routeNativeHealingConsumable(threatened,id,durable.id,item.id,geometry,{next:()=>0.99});
 if(opened.kind!=='native'||opened.result.status!=='pending')throw Error('Expected Reactive Strike window: '+JSON.stringify(opened));
 assert.equal(opened.result.snapshot.state[0].actionsRemaining,3);
 assert.equal(opened.result.pending.workingState[0].actionsRemaining,2);
 assert.equal(opened.result.pending.workingState[0].consumables?.[0].usedThisSession,0);
 return opened.result;
}
function respond(id:string,accept:boolean){
 const opened=window(id),pending=opened.pending;
 const choice=pending.choices.find(c=>c.actionId==='reaction:reactive-strike');
 assert.ok(choice);
 const resumed=routeNativeDamageRequest(opened.snapshot,pending.request,geometry,{next:()=>0.99},{id:id+':answer',transactionId:id,windowId:pending.windowId,choiceId:accept?choice.id:null});
 if(resumed?.route.kind!=='native')throw Error('Healing reaction resume unavailable');
 return resumed.route.result;
}
const declined=respond('drink-decline',false);
assert.equal(declined.status,'completed');
assert.equal(declined.snapshot.state[0].currentHp,48);
assert.equal(declined.snapshot.state[0].actionsRemaining,2);
assert.equal(declined.snapshot.state[0].consumables?.[0].usedThisSession,1);
const interrupted=respond('drink-interrupt',true);
assert.equal(interrupted.status,'disrupted');
assert.equal(interrupted.snapshot.state[0].actionsRemaining,2);
assert.equal(interrupted.snapshot.state[0].consumables?.[0].usedThisSession,0);
assert.equal(interrupted.snapshot.state[0].heldItemHands?.['owned-elixir'],1);
assert.equal(interrupted.snapshot.state[1].reactionAvailable,false);
assert.ok(interrupted.snapshot.state[0].currentHp<40);
console.log('Native healing consumable held inventory, atomic debit, replay and Manipulate interruption cases');

const patient:Combatant={...hero,id:'patient',x:1,y:0,currentHp:3,maxHp:20,actionsRemaining:1,conditions:[],consumables:[]};
const allyRun=(target:Combatant,id:string,healer=actor)=>routeNativeHealingConsumable(initialCombatantSnapshot([healer,target]),id,healer.id,item.id,geometry,{next:()=>0.5},undefined,target.id);
const administered=allyRun(patient,'administer');
assert.equal(administered.kind,'native');
if(administered.kind!=='native'||administered.result.status!=='completed')throw Error('Ally administration failed');
const allyAfter=administered.result.snapshot;
assert.equal(allyAfter.state[0].currentHp,actor.currentHp);
assert.equal(allyAfter.state[0].actionsRemaining,2);
assert.equal(allyAfter.state[0].consumables?.[0].usedThisSession,1);
assert.equal(allyAfter.state[1].currentHp,9);
assert.equal(allyAfter.state[1].actionsRemaining,1);
assert.deepEqual(administered.result.receipt.request.targetIds,[patient.id]);
assert.deepEqual(administered.result.receipt.events.find(e=>e.type==='effect.outcome'&&e.data.kind==='healing')?.targetIds,[patient.id]);
assert.equal(administered.result.receipt.changes.find(c=>c.type==='consumable.heal')?.data.recipientId,patient.id);
const allyReplay=routeNativeDamageRequest(initialCombatantSnapshot([actor,patient]),administered.result.receipt.request,geometry,{next:()=>0.5});
assert.equal(allyReplay?.route.kind,'native');
if(allyReplay?.route.kind==='native')assert.deepEqual(allyReplay.route.result.snapshot,allyAfter);
for(const bad of [
 {...patient,x:5},
 {...patient,side:'enemy' as const},
 {...patient,defeated:true},
 {...patient,voidHealing:true},
 {...patient,conditions:[{name:'Sickened' as const,value:1}]}
])assert.equal(allyRun(bad,'bad-recipient').kind,'unsupported');
const dying={...patient,currentHp:0,conditions:[{name:'Dying' as const,value:1},{name:'Unconscious' as const}]};
const rescue=allyRun(dying,'rescue');
assert.equal(rescue.kind,'native');
if(rescue.kind==='native'){
 assert.equal(rescue.result.status,'completed');
 const healed=rescue.result.snapshot.state[1];
 assert.equal(healed.currentHp,6);
 assert.ok(!healed.conditions.some(c=>c.name==='Dying'||c.name==='Unconscious'));
 assert.equal(healed.conditions.find(c=>c.name==='Wounded')?.value,1);
}
console.log('Adjacent ally administration, recipient eligibility, recovery and owner-only debit cases');

import {probePartyConsumables} from '../src/lib/rules/integration/partyConsumableGreenlight';
import {searchEquipment} from '../src/lib/equipmentCompendium';
const published=searchEquipment({query:'Healing Potion',type:'consumable',maxLevel:1}).find(x=>/healing potion/i.test(x.n));
assert.ok(published,'Pinned healing potion fixture missing');
const owned={...actor,sourceCharacterId:'healing-probe',consumables:[{...item,category:'potion' as const,equipmentSourceId:published.id,name:published.n}]};
const [proof]=probePartyConsumables(owned,geometry.encounter);
assert.equal(proof.route,'native-healing-consumable');
assert.equal(proof.activationVerified,true,JSON.stringify(proof));
assert.ok(proof.issues.includes('bind:published-consumable-activation-not-bound'));
const [missingLink]=probePartyConsumables({...owned,carriedItems:[]},geometry.encounter);
assert.equal(missingLink.activationVerified,false);
const [drawProof]=probePartyConsumables({...owned,heldItemHands:{}},geometry.encounter);
assert.equal(drawProof.activationVerified,true,JSON.stringify(drawProof));

import type {CharacterSheet} from '../src/types/pf2e';
import {ordinaryCombatItems,changeOrdinaryHeldItem} from '../src/lib/combatCarriedItems';
import {dispatchCombatAction,equipmentRequest} from '../src/lib/rules/integration/basicCombatActions';
const sheet={id:'drink-projection',name:'Probe',equipment:[],weapons:[],consumables:[owned.consumables[0]],inventory:[],wornItemRules:[]} as unknown as CharacterSheet;
const projected=ordinaryCombatItems(sheet);
assert.equal(projected.length,1);
assert.equal(projected[0].consumableId,item.id);
assert.equal(projected[0].drawAllowed,true);
const fromSheet={...owned,carriedItems:projected,heldItemHands:{}};
const [projectedProof]=probePartyConsumables(fromSheet,geometry.encounter);
assert.equal(projectedProof.activationVerified,true,JSON.stringify(projectedProof));
const drawId=projected[0].id;
const draw=dispatchCombatAction(initialCombatantSnapshot([fromSheet]),equipmentRequest('physical-dose-draw',fromSheet.id,'basic:draw',{kind:'item',itemId:drawId}),0,{encounter:geometry.encounter,tileMap:geometry.tileMap,strike:geometry},{next:()=>0.5});
assert.equal(draw.snapshot.receipts.at(-1)?.status,'completed');
assert.equal(draw.snapshot.state[0].heldItemHands?.[drawId],1);
const consumed=routeNativeHealingConsumable(draw.snapshot,'physical-dose-use',fromSheet.id,item.id,geometry,{next:()=>0.5});
assert.equal(consumed.kind,'native');
if(consumed.kind==='native'){
 assert.equal(consumed.result.status,'completed');
 const after=consumed.result.snapshot.state[0];
 assert.equal(changeOrdinaryHeldItem(after,drawId,true),null);
}
// Multiple unpacked doses share one stable stock link; drawing never
// spends stock and consuming one dose does not leave the next one held.
const stackSheet={...sheet,consumables:[{...sheet.consumables[0],quantity:2}]};
const stackLinks=ordinaryCombatItems(stackSheet);
assert.equal(stackLinks.length,1);
assert.equal(stackLinks[0].drawAllowed,true);
const stackActor={...fromSheet,consumables:stackSheet.consumables,carriedItems:stackLinks,currentHp:10,maxHp:50};
const stackGeometry={encounter:geometry.encounter,tileMap:geometry.tileMap,strike:geometry};
const stackDraw=dispatchCombatAction(initialCombatantSnapshot([stackActor]),equipmentRequest('stack-draw-1',stackActor.id,'basic:draw',{kind:'item',itemId:stackLinks[0].id}),0,stackGeometry,{next:()=>0.5});
assert.equal(stackDraw.snapshot.receipts.at(-1)?.status,'completed');
assert.equal(stackDraw.snapshot.state[0].consumables?.[0].usedThisSession,0);
assert.equal(stackDraw.snapshot.state[0].heldItemHands?.[stackLinks[0].id],1);
const one=routeNativeHealingConsumable(stackDraw.snapshot,'stack-drink-1',stackActor.id,item.id,geometry,{next:()=>0.5});
if(one.kind!=='native'||one.result.status!=='completed')throw Error('First dose did not settle');
const afterOne=one.result.snapshot;
assert.equal(afterOne.state[0].consumables?.[0].usedThisSession,1);
assert.equal(afterOne.state[0].heldItemHands?.[stackLinks[0].id],undefined);
assert.equal(routeNativeHealingConsumable(afterOne,'stack-undrawn',stackActor.id,item.id,geometry,{next:()=>0.5}).kind,'unsupported');
const drawAgain=dispatchCombatAction(afterOne,equipmentRequest('stack-draw-2',stackActor.id,'basic:draw',{kind:'item',itemId:stackLinks[0].id}),afterOne.revision,stackGeometry,{next:()=>0.5});
assert.equal(drawAgain.snapshot.receipts.at(-1)?.status,'completed');
assert.equal(drawAgain.snapshot.state[0].actionsRemaining,0);
assert.equal(drawAgain.snapshot.state[0].consumables?.[0].usedThisSession,1);
// Begin a fresh turn without changing stock or the held dose.
const nextTurn={...drawAgain.snapshot,state:drawAgain.snapshot.state.map(c=>({...c,actionsRemaining:3}))};
const two=routeNativeHealingConsumable(nextTurn,'stack-drink-2',stackActor.id,item.id,geometry,{next:()=>0.5});
if(two.kind!=='native'||two.result.status!=='completed')throw Error('Second dose did not settle');
assert.equal(two.result.snapshot.state[0].consumables?.[0].usedThisSession,2);
assert.equal(two.result.snapshot.state[0].heldItemHands?.[stackLinks[0].id],undefined);
assert.equal(changeOrdinaryHeldItem(two.result.snapshot.state[0],stackLinks[0].id,true),null);
assert.equal(stackActor.consumables[0].usedThisSession,0);
console.log('Unpacked healing stack: one held dose, fresh Draw after use, exhaustion and original stock preservation');
assert.equal(ordinaryCombatItems({...sheet,consumables:[{...sheet.consumables[0],category:'scroll'}]}).length,0);

import type {InventoryItemEntry} from '../src/types/pf2e';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {liveCombatBulk} from '../src/lib/inventoryEncumbrance';
import {carriedItemCheckpointIssue,applyOrdinaryCarrySettlement,ordinaryCarrySettlement} from '../src/lib/combatCarriedItems';
const packSource=lookupEquipment('equipment:3lgwjrFEsQVKzhh7')!;
assert.ok(packSource,'Backpack source missing');
const backpack:InventoryItemEntry={id:'packed-drink-bag',name:packSource.n,category:'container',carryState:'worn',quantity:1,bulk:0.1,equipmentSourceId:packSource.id};
const packed:InventoryItemEntry={id:'packed-drink-dose',name:published.n,category:'consumable',carryState:'stowed',quantity:1,hands:1,bulk:0.1,linkedConsumableId:item.id,equipmentSourceId:published.id,containerId:backpack.id};
const packedSheet={...sheet,inventory:[backpack,packed]};
const packedLinks=ordinaryCombatItems(packedSheet);
const doseLink=packedLinks.find(i=>i.consumableId===item.id)!;
assert.ok(doseLink?.drawAllowed);
assert.equal(doseLink.initialContainerId,backpack.id);
assert.ok(!ordinaryCombatItems({...packedSheet,inventory:[{...backpack,carryState:'dropped'},packed]}).some(i=>i.consumableId===item.id));
assert.ok(ordinaryCombatItems({...packedSheet,consumables:[{...sheet.consumables[0],quantity:2}]}).some(i=>i.consumableId===item.id&&i.packedDoseStack));
const packedActor:Combatant={...fromSheet,carriedItems:packedLinks,heldItemHands:{},size:'Medium',playerAttributes:{str:0,dex:0,con:0,int:0,wis:0,cha:0},combatBulkBasis:{ownerId:fromSheet.sourceCharacterId!,size:'Medium',strength:0,capacityBonus:0,items:[backpack,packed],stock:[{id:item.id,name:published.n,quantity:1,used:0}]}};
const bulkBefore=liveCombatBulk(packedActor);
assert.ok(bulkBefore);
const packedInitial=initialCombatantSnapshot([packedActor]);
const packedDraw=dispatchCombatAction(packedInitial,equipmentRequest('packed-draw',packedActor.id,'basic:draw',{kind:'item',itemId:doseLink.id}),0,stackGeometry,{next:()=>0.5});
assert.equal(packedDraw.snapshot.receipts.at(-1)?.status,'completed');
const retrieved=packedDraw.snapshot.state[0];
assert.ok(retrieved.unpackedItemIds?.includes(doseLink.id));
assert.equal(retrieved.heldItemHands?.[doseLink.id],1);
assert.equal(retrieved.consumables?.[0].usedThisSession,0);
const bulkAfter=liveCombatBulk(retrieved);
assert.ok(bulkAfter);
assert.equal(bulkAfter.totalBulk*10+bulkAfter.remainderLight,bulkBefore.totalBulk*10+bulkBefore.remainderLight+1);
const authority=new Map([[retrieved.id,{items:packedLinks,bulk:packedActor.combatBulkBasis}]]);
assert.equal(carriedItemCheckpointIssue([retrieved],authority),undefined);
assert.ok(carriedItemCheckpointIssue([{...retrieved,unpackedItemIds:[]}],authority));
const saved=applyOrdinaryCarrySettlement(packedSheet,ordinaryCarrySettlement(retrieved)!);
assert.equal(saved.inventory?.find(i=>i.id===packed.id)?.carryState,'held');
assert.equal(saved.inventory?.find(i=>i.id===packed.id)?.containerId,undefined);
const forged={...retrieved,unpackedItemIds:[]};
assert.equal(routeNativeHealingConsumable(initialCombatantSnapshot([forged]),'forged-packed-dose',retrieved.id,item.id,geometry,{next:()=>0.5}).kind,'unsupported');
const packedUse=routeNativeHealingConsumable(packedDraw.snapshot,'packed-drink',retrieved.id,item.id,geometry,{next:()=>0.5});
if(packedUse.kind!=='native'||packedUse.result.status!=='completed')throw Error('Packed dose use failed');
assert.equal(packedUse.result.snapshot.state[0].consumables?.[0].usedThisSession,1);
assert.equal(packedUse.result.snapshot.state[0].heldItemHands?.[doseLink.id],undefined);
assert.ok(liveCombatBulk(packedUse.result.snapshot.state[0]));
console.log('Packed single dose: accessible container, Draw, Bulk relief removal, checkpoint, carry settlement, forged marker rejection and consumption');

import {containerLoad} from '../src/lib/inventoryContainers';
import {initialPackedDoseIds} from '../src/lib/combatCarriedItems';
const packedStackSheet={...packedSheet,consumables:[{...sheet.consumables[0],quantity:3}],inventory:[backpack,{...packed,quantity:3}]};
const packedStackLinks=ordinaryCombatItems(packedStackSheet);
const stackDoseLink=packedStackLinks.find(i=>i.consumableId===item.id)!;
assert.equal(stackDoseLink.packedDoseStack,true);
const packedStackActor:Combatant={...packedActor,consumables:packedStackSheet.consumables,carriedItems:packedStackLinks,combatBulkBasis:{...packedActor.combatBulkBasis!,items:[backpack,{...packed,quantity:3}],stock:[{id:item.id,name:published.n,quantity:3,used:0}]}};
const light=(a:Combatant)=>{const b=liveCombatBulk(a);assert.ok(b);return b.totalBulk*10+b.remainderLight;};
const beforeStackLight=light(packedStackActor);
const sd=dispatchCombatAction(initialCombatantSnapshot([packedStackActor]),equipmentRequest('packed-stack-draw',packedStackActor.id,'basic:draw',{kind:'item',itemId:stackDoseLink.id}),0,stackGeometry,{next:()=>0.5});
assert.equal(sd.snapshot.receipts.at(-1)?.status,'completed');
const stackHeld=sd.snapshot.state[0];
assert.equal(light(stackHeld),beforeStackLight+1);
assert.equal(stackHeld.consumables?.[0].usedThisSession,0);
assert.deepEqual(initialPackedDoseIds(packedStackLinks,stackHeld.heldItemHands),[stackDoseLink.id]);
const settledHeld=applyOrdinaryCarrySettlement(packedStackSheet,ordinaryCarrySettlement(stackHeld)!);
assert.equal(settledHeld.inventory?.find(i=>i.id===packed.id)?.containerId,backpack.id);
assert.equal(settledHeld.inventory?.find(i=>i.id===packed.id)?.carryState,'held');
assert.equal(containerLoad(settledHeld.inventory!,backpack.id).light,2);
const stowed=dispatchCombatAction(sd.snapshot,equipmentRequest('packed-stack-stow',packedStackActor.id,'basic:stow',{kind:'item',itemId:stackDoseLink.id}),sd.snapshot.revision,stackGeometry,{next:()=>0.5});
assert.equal(stowed.snapshot.receipts.at(-1)?.status,'completed');
assert.equal(light(stowed.snapshot.state[0]),beforeStackLight);
assert.ok(!stowed.snapshot.state[0].unpackedItemIds?.includes(stackDoseLink.id));
const used=routeNativeHealingConsumable(sd.snapshot,'packed-stack-use',packedStackActor.id,item.id,geometry,{next:()=>0.5});
if(used.kind!=='native'||used.result.status!=='completed')throw Error('Packed stack activation failed');
const stackAfterUse=used.result.snapshot.state[0];
assert.equal(stackAfterUse.consumables?.[0].usedThisSession,1);
assert.equal(light(stackAfterUse),beforeStackLight);
assert.ok(!stackAfterUse.unpackedItemIds?.includes(stackDoseLink.id));
assert.equal(stackAfterUse.heldItemHands?.[stackDoseLink.id],undefined);
assert.equal(carriedItemCheckpointIssue([stackAfterUse],new Map([[stackAfterUse.id,{items:packedStackLinks,bulk:packedStackActor.combatBulkBasis}]])),undefined);
console.log('Packed stack retrieves only one dose, retains packed remainder, stows and consumes without removing remaining relief');

import {setInventoryItemCarryState,setInventoryContainer,adjustInventoryQuantity,computeInventorySummary} from '../src/lib/inventoryState';
const editorSheet={...packedStackSheet,ancestry:'Human',size:'Medium' as const,className:'Fighter',level:1,attributes:{str:0,dex:0,con:0,int:0,wis:0,cha:0},feats:[],specials:[],wornItemRules:[]} as CharacterSheet;
const editorHold=setInventoryItemCarryState(editorSheet,packed.id,'held',1);
if(!editorHold.ok)throw Error(editorHold.reason);
assert.equal(editorHold.sheet.inventory?.find(i=>i.id===packed.id)?.containerId,backpack.id);
assert.equal(containerLoad(editorHold.sheet.inventory!,backpack.id).light,2);
assert.equal(computeInventorySummary(editorHold.sheet).handsUsed,1);
assert.equal(setInventoryItemCarryState(editorSheet,packed.id,'held',2).ok,false);
assert.equal(setInventoryItemCarryState(editorHold.sheet,backpack.id,'dropped').ok,false);
const editorStow=setInventoryItemCarryState(editorHold.sheet,packed.id,'stowed');
if(!editorStow.ok)throw Error(editorStow.reason);
assert.equal(containerLoad(editorStow.sheet.inventory!,backpack.id).light,3);
assert.equal(computeInventorySummary(editorStow.sheet).handsUsed,0);
const tooMany=adjustInventoryQuantity(editorHold.sheet,packed.id,38);
assert.equal(tooMany,editorHold.sheet);
const emptied=adjustInventoryQuantity(editorHold.sheet,packed.id,-3);
assert.ok(!emptied.inventory?.some(i=>i.linkedConsumableId===item.id&&i.carryState==='held'));
assert.equal(computeInventorySummary(emptied).handsUsed,0);
const unpackedSheet=setInventoryContainer(editorHold.sheet,packed.id,undefined);
if(!unpackedSheet.ok)throw Error(unpackedSheet.reason);
assert.equal(unpackedSheet.sheet.inventory?.find(i=>i.id===packed.id)?.containerId,undefined);
console.log('Inventory editor retains packed remainder, one-hand semantics, return capacity and empty stock cleanup');

import {healingDoseReadiness} from '../src/lib/rules/integration/nativeHealingConsumable';
assert.equal(healingDoseReadiness(packedStackActor,packedStackActor.consumables![0]).held,false);
assert.equal(healingDoseReadiness(stackHeld,stackHeld.consumables![0]).held,true);
assert.equal(healingDoseReadiness({...stackHeld,unpackedItemIds:[]},stackHeld.consumables![0]).held,false);
assert.equal(healingDoseReadiness(stackAfterUse,stackAfterUse.consumables![0]).held,false);

import './rules-alchemical-healing-doses.cases';

import {isNativeDrinkConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import {resolveEffectSave} from '../src/lib/rules/combat/statistics';
import {combatConditionCandidates} from '../src/lib/rules/integration/combatConditionModifiers';
import {advanceElapsedConditions,persistentElapsedCondition} from '../src/lib/rules/integration/elapsedConditions';
for(const [id,trait,bonus,seconds] of [
 ['ktjFOp3U0wQD9t0Z','poison',2,21600],
 ['AJ1dC7EtTIfBey0M','poison',3,21600],
 ['XWkeL34yJK6t5qUE','poison',4,21600],
 ['UqinuuCWePTYGhVO','disease',2,86400],
 ['biRbqKo2C97XLfQ0','disease',3,86400],
 ['ORDaAzMZLrf6Hn8A','disease',4,86400],
] as const){
 const source=lookupEquipment('equipment:'+id)!;
 assert.ok(source?.d.includes('+'+bonus+' item bonus'));
 const dose:ConsumableItem={...item,name:source.n,equipmentSourceId:source.id,healFormula:undefined};
 assert.equal(isNativeDrinkConsumable(dose),true);
 assert.equal(isOrdinaryHealingConsumable(dose),false);
 const owner={...actor,consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,name:dose.name}))};
 const start=initialCombatantSnapshot([owner]);
 const g={...geometry,nowSeconds:120};
 const result=routeNativeHealingConsumable(start,'preventive:'+id,owner.id,dose.id,g,{next:()=>{throw Error('Preventive dose must not roll healing');}});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Preventive dose failed: '+id);
 const after=result.result.snapshot.state[0];
 assert.equal(after.currentHp,owner.currentHp);
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.attacksThisTurn,2);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.equal(after.heldItemHands?.['owned-elixir'],undefined);
 const effect=after.conditions.find(c=>c.sourceId===source.id)!;
 assert.equal(effect.expiresAtSeconds,120+seconds);
 assert.equal(persistentElapsedCondition(effect),true);
 const candidates=(save:'fortitude'|'will'|'reflex',traits:string[])=>combatConditionCandidates(after,save,undefined,undefined,traits).filter(m=>m.source==='consumable-effect').map(m=>m.value);
 assert.deepEqual(candidates('fortitude',[trait]),[bonus]);
 assert.deepEqual(candidates('fortitude',[trait==='poison'?'disease':'poison']),[]);
 assert.deepEqual(candidates('will',[trait]),[]);
 assert.deepEqual(candidates('reflex',[trait]),[]);
 assert.equal(resolveEffectSave(after,'fortitude',[trait]).total,resolveEffectSave(owner,'fortitude',[trait]).total+bonus);
 const [preventiveProof]=probePartyConsumables({...owner,sourceCharacterId:'preventive-probe'},geometry.encounter);
 assert.equal(preventiveProof.route,'native-preventive-consumable');
 assert.equal(preventiveProof.activationVerified,true,JSON.stringify(preventiveProof));
 assert.equal(advanceElapsedConditions(after.conditions,120+seconds).some(c=>c.sourceId===source.id),false);
 assert.equal(routeNativeHealingConsumable(result.result.snapshot,'spent:'+id,owner.id,dose.id,g,{next:()=>0.5}).kind,'unsupported');
 assert.equal(isNativeDrinkConsumable({...dose,healFormula:'1d6'}),false);
}
for(const id of ['ANzB9WzlGQXDn76G','kajpTXg3oHIJStQa'])assert.equal(isNativeDrinkConsumable({...item,equipmentSourceId:'equipment:'+id,healFormula:undefined}),false);
console.log('Preventive elixirs: six exact owned sources, no HP changes, Fortitude trait scope, elapsed expiry and stock debit');

import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {resolveDamagePackets} from '../src/lib/damagePackets';
const fixedDoseRows=[
 ['u1gZaIZHnEfZDc1o','acid',5,3600],
 ['mRs24OwmGPjoIDvO','cold',5,3600],
 ['cAyxcRSSnfscGyMa','electricity',5,3600],
 ['bDnk4TSzvD5BQmE5','fire',5,3600],
 ['eSHX07MqMT4SM1zY','sonic',5,3600],
 ['yG6Za8FaG3hpXUGh','acid',10,3600],
 ['evdDpgFpiFZt9UyA','cold',10,3600],
 ['MHoghQhxbvZRyyaB','electricity',10,3600],
 ['kbjspHV7kwKKULmd','sonic',10,3600],
 ['vDgDrbSoGuiUIz2R','acid',15,3600],
 ['VZmUrseCZs9xMaxt','cold',15,3600],
 ['F8vrGctUqYIEkKOz','electricity',15,3600],
 ['1OJxRnPs0viJVrZq','fire',15,3600],
 ['GcllrP56XWEsYQ4j','sonic',15,3600],
 ['tyt6rFtv32MZ4DT9','speed',5,60],
 ['AqLxu3ir4UGzdOaz','speed',10,600],
 ['t4X6GDybqLmt7UkN','speed',10,3600],
] as const;
for(const [id,kind,value,seconds] of fixedDoseRows){
 const source=lookupEquipment('equipment:'+id)!;
 assert.ok(source);
 const dose:ConsumableItem={...item,name:source.n,category:kind==='speed'?'elixir':'potion',equipmentSourceId:source.id,healFormula:undefined};
 const owner:Combatant={...actor,side:'pc',speedFt:25,className:undefined,conditions:[],resistances:[],weaknesses:[],immunities:[],consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,name:dose.name}))};
 const g={...geometry,nowSeconds:120};
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'fixed-dose:'+id,owner.id,dose.id,g,{next:()=>0.5});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Fixed dose failed: '+id);
 const after=result.result.snapshot.state[0];
 assert.equal(after.currentHp,owner.currentHp);
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 const expired={...after,conditions:advanceElapsedConditions(after.conditions,120+seconds)};
 if(kind==='speed'){
  assert.equal(movementAllowanceFt(after,[after],'stride'),25+value);
  assert.equal(movementAllowanceFt(expired,[expired],'stride'),25);
  const alreadyFast:Combatant={...after,conditions:[...after.conditions,{name:'Bosun Command Speed'}]};
  assert.equal(movementAllowanceFt(alreadyFast,[alreadyFast],'stride'),35);
 }else{
  assert.equal(resolveDamagePackets(after,[{type:kind,amount:20}]).total,20-value);
  assert.equal(resolveDamagePackets(expired,[{type:kind,amount:20}]).total,20);
  assert.equal(resolveDamagePackets({...after,resistances:[{type:kind,value:18}]},[{type:kind,amount:20}]).total,2);
 }
 assert.equal(after.conditions.find(c=>c.sourceId===source.id)?.expiresAtSeconds,120+seconds);
}
console.log('Fixed timed drinks: exact resistance variants and land Speed, typed stacking, ordinary activation and expiry');

import {getTargetVisibilityState} from '../src/lib/rules/combat/visibility';
import {applySaveFeatures} from '../src/lib/rules/combat/statistics';
for(const [id,kind,value,seconds] of [
 ['88pGCHV0uKMskTVO','vision',1,600],['Y8115p3cmQJBqk5d','vision',1,3600],['bz8Y8bVUe7QfBk9g','vision',1,86400],
 ['zM9VX3QwM81DzDUA','will',1,3600],['oCuwJ9IUDAuzsUwa','will',2,3600],['sWPkbSlWAEAStBqD','will',3,3600],
] as const){
 const source=lookupEquipment('equipment:'+id)!;
 const dose:ConsumableItem={...item,name:source.n,equipmentSourceId:source.id,healFormula:undefined};
 const owner:Combatant={...actor,vision:'normal',className:undefined,feats:[],hasBravery:false,conditions:[],consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,name:dose.name}))};
 const g={...geometry,nowSeconds:120};
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'sense-dose:'+id,owner.id,dose.id,g,{next:()=>0.5});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Sense/save dose failed: '+id);
 const after=result.result.snapshot.state[0];
 const expired={...after,conditions:advanceElapsedConditions(after.conditions,120+seconds)};
 if(kind==='vision'){
  const target:Combatant={...enemy,x:owner.x+1,y:owner.y,conditions:[]};
  const encounter={...g.encounter,ambientLight:'dark' as const};
  const visible=(a:Combatant)=>getTargetVisibilityState(a,target,encounter,new Map(),[],[]).state;
  assert.equal(visible(owner),'hidden');
  assert.equal(visible(after),'observed');
  assert.equal(visible(expired),'hidden');
 }else{
  const will=(a:Combatant,traits:string[])=>resolveEffectSave(a,'will',traits).total;
  assert.equal(will(after,['mental']),will(owner,['mental'])+value);
  assert.equal(will(after,['fear']),will(owner,['fear'])+value+1);
  assert.equal(will(expired,['fear']),will(owner,['fear']));
  assert.equal(applySaveFeatures(after,'will','success',{fear:true}),value===3?'criticalSuccess':'success');
  assert.equal(applySaveFeatures(after,'will','failure',{fear:true}),'failure');
 }
 assert.equal(after.conditions.find(c=>c.sourceId===source.id)?.expiresAtSeconds,120+seconds);
 assert.equal(after.consumables?.[0].usedThisSession,1);
}
console.log('Darkvision and courage drinks: three tiers each, actual sight and Will saves, fear upgrade and elapsed expiry');

import {reviewedSwimSpeed} from '../src/lib/rules/combat/waterMovement';
for(const [id,kind,seconds] of [['bQPRKEpnLakJBAAh','targeting',60],['zcJgT5RS8p2MEbOB','swim',600]] as const){
 const source=lookupEquipment('equipment:'+id)!;
 const dose:ConsumableItem={...item,name:source.n,equipmentSourceId:source.id,healFormula:undefined};
 const owner:Combatant={...actor,x:0,y:0,zFt:0,size:'Medium',vision:'normal',conditions:[],consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,name:dose.name}))};
 const g={...geometry,nowSeconds:120};
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'movement-sense-dose:'+id,owner.id,dose.id,g,{next:()=>0.5});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Movement/sense dose failed: '+id);
 const after=result.result.snapshot.state[0];
 const expired={...after,conditions:advanceElapsedConditions(after.conditions,120+seconds)};
 if(kind==='targeting'){
  const target:Combatant={...enemy,x:6,y:0,zFt:0,size:'Medium',conditions:[{name:'Concealed'}]};
  const encounter={...g.encounter,ambientLight:'bright' as const};
  const view=(a:Combatant,b:Combatant)=>getTargetVisibilityState(a,b,encounter,new Map(),[],[]);
  assert.equal(view(after,target).state,'concealed');
  assert.equal(view(after,target).flatCheckDC,0);
  assert.ok(view(after,{...target,x:7}).flatCheckDC>0);
  assert.ok(view(expired,target).flatCheckDC>0);
  const dark={...encounter,ambientLight:'dark' as const};
  assert.equal(getTargetVisibilityState(after,{...target,conditions:[]},dark,new Map(),[],[]).flatCheckDC,5);
 }else{
  assert.equal(reviewedSwimSpeed(after),20);
  assert.equal(movementAllowanceFt(after,[after],'swim'),20);
  assert.equal(reviewedSwimSpeed(expired),undefined);
 }
 assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.equal(after.conditions.find(c=>c.sourceId===source.id)?.expiresAtSeconds,120+seconds);
}
console.log('Cat eye and sea touch: actual range-sensitive visibility and swim Speed consumption');
