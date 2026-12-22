import { suddenChargeRequest,defensiveAdvanceRequest } from '../src/lib/rules/integration/basicCombatActions';
import {decodeEncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {PICKUP_ITEM,RELEASE_ITEM,projectUnattendedItems,validateUnattendedItemHistory} from '../src/lib/rules/integration/unattendedItems';
import {planGroundMovement,projectGroundMove} from '../src/lib/rules/integration/groundMovement';
import { planSuddenCharge, suddenChargeStrikeChoices } from '../src/lib/rules/integration/suddenCharge';
import { runningReloadRequest } from '../src/lib/rules/integration/basicCombatActions';
import { planRunningReload } from '../src/lib/rules/integration/runningReload';
import { quickDrawRequest,quickShotRequest } from '../src/lib/rules/integration/basicCombatActions';
import { quickDrawIssues,QUICK_SHOT,quickShotWeapon } from '../src/lib/rules/integration/quickDraw';
import { equipmentRequest } from '../src/lib/rules/integration/basicCombatActions';
import { planEquipmentAction } from '../src/lib/rules/integration/equipmentActions';
import { pairedActivityRequest } from '../src/lib/rules/integration/basicCombatActions';
import assert from 'node:assert/strict';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import type { Combatant } from '../src/types/pf2e';
import { initialCombatantSnapshot, previewBasicAction, strikeRequest, dispatchCombatAction, resumeCombatAction } from '../src/lib/rules/integration/basicCombatActions';
import { SeededRandom } from '../src/lib/rules/core/transactionSupport';
import { sword, hero, enemy, geometry } from './rules-atomic-strike.core-reactions-checkpoints.cases';
import { outcomeGeometry, armoredEnemy, monk, drawBlade, drawingHero, manipulator, equipmentGeometry } from './rules-atomic-strike.outcome-and-paired-actions.cases';


const quickDrawer={...drawingHero,feats:[{id:'quick-draw',name:'Quick Draw'}] as Combatant['feats'],attacksThisTurn:1,quickenedAction:true};
const quickDraw=quickDrawRequest('quick-draw','hero','enemy',drawBlade.id);
const safeDrawState=initialCombatantSnapshot([quickDrawer,enemy]);
const quickDrawPreview=previewBasicAction(safeDrawState,quickDraw,equipmentGeometry);
assert.ok(quickDrawPreview.route==='resolver'&&quickDrawPreview.result.allowed,JSON.stringify(quickDrawPreview));
const quickDrawDone=dispatchCombatAction(safeDrawState,quickDraw,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.equal(quickDrawDone.receipts[0].status,'completed');
assert.equal(quickDrawDone.state.find(c=>c.id==='hero')?.heldWeaponHands?.[drawBlade.id],1);
assert.equal(quickDrawDone.state.find(c=>c.id==='hero')?.actionsRemaining,2);
assert.equal(quickDrawDone.state.find(c=>c.id==='hero')?.quickenedAction,true);
assert.equal(quickDrawDone.state.find(c=>c.id==='hero')?.attacksThisTurn,2);
assert.ok(quickDrawDone.receipts[0].events.some(e=>e.type==='check.before'&&e.instance?.mode==='subordinate'&&e.data.map===1));
assert.equal(safeDrawState.state[0].heldWeaponHands?.[drawBlade.id],undefined);
// Duelist's literal GrantItem uses the existing Draw/Strike transaction.
const duelist={...quickDrawer,level:2,feats:[classifyImportedFeat('Duelist Dedication','Archetype',2)]};
const duelDraw=dispatchCombatAction(initialCombatantSnapshot([duelist,enemy]),quickDraw,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.equal(duelDraw.receipts[0]?.status,'completed');
assert.equal(duelDraw.state[0].heldWeaponHands?.[drawBlade.id],1);
assert.equal(duelDraw.state[0].actionsRemaining,2);
assert.equal(duelDraw.state[0].attacksThisTurn,2);
assert.ok(quickDrawIssues([drawingHero,enemy],'hero','enemy',drawBlade.id,equipmentGeometry).length);
assert.ok(quickDrawIssues([{...quickDrawer,finisherUsed:true},enemy],'hero','enemy',drawBlade.id,equipmentGeometry).length);
const threatenedQuick=initialCombatantSnapshot([quickDrawer,manipulator]);
const quickPending=dispatchCombatAction(threatenedQuick,quickDraw,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.ok(quickPending.pending);
const quickAnswer={id:'quick-react',transactionId:quickDraw.id,windowId:quickPending.pending.windowId,choiceId:quickPending.pending.choices[0].id};
const interruptedQuick=resumeCombatAction(JSON.parse(JSON.stringify(quickPending)),quickAnswer,quickPending.revision,equipmentGeometry,new SeededRandom(999)).snapshot;
assert.equal(interruptedQuick.receipts[0].status,'disrupted');
assert.equal(interruptedQuick.state[0].heldWeaponHands?.[drawBlade.id],undefined);
assert.equal(interruptedQuick.state[0].attacksThisTurn,1);
assert.equal(interruptedQuick.state[0].actionsRemaining,2);
const acceptedQuick=resumeCombatAction(quickPending,{...quickAnswer,id:'quick-decline',choiceId:null},quickPending.revision,equipmentGeometry,new SeededRandom(999)).snapshot;
assert.equal(acceptedQuick.receipts[0].status,'completed');
assert.equal(acceptedQuick.state[0].heldWeaponHands?.[drawBlade.id],1);
assert.equal(acceptedQuick.state[0].attacksThisTurn,2);
assert.equal(acceptedQuick.state[0].actionsRemaining,2);
console.log('Quick Draw composition, parent cost, child MAP, interruption and resume passed.');
// Quick Shot has a distinct source gate but shares the Draw–Strike driver.
{
 const root=classifyImportedFeat('Archer Dedication','Archetype',2);
 const shot=classifyImportedFeat('Quick Shot','Archetype',4);
 const bow={...drawBlade,id:'draw-bow',group:'bow' as const,isRanged:true,rangeIncrementFt:60,reload:0,loaded:true};
 const crossbow={...bow,id:'draw-crossbow',group:'crossbow' as const,reload:1,loaded:true};
 const archer={...quickDrawer,level:4,feats:[root,shot],weapons:[bow]};
 const issues=(a:Combatant,w=bow)=>quickDrawIssues([a,enemy],a.id,enemy.id,w.id,equipmentGeometry,QUICK_SHOT);
 assert.ok(quickShotWeapon(bow));
 assert.ok(quickShotWeapon(crossbow));
 assert.ok(!quickShotWeapon({...crossbow,loaded:false}));
 assert.ok(!quickShotWeapon(drawBlade));
 assert.deepEqual(issues(archer),[]);
 assert.ok(issues({...archer,feats:[shot]}).length);
 assert.ok(issues({...archer,feats:[root,shot,shot]}).length);
 assert.ok(issues({...archer,level:3}).length);
 assert.ok(issues({...archer,feats:[root,{...shot,publishedFeatSourceId:'feats:forged',sourceLink:undefined}]}).length);
 assert.ok(quickDrawIssues([archer,enemy],archer.id,enemy.id,bow.id,equipmentGeometry).length);
 for(const w of [bow,crossbow]){
  const actor={...archer,weapons:[w]};
  const req=quickShotRequest('quick-shot-'+w.id,actor.id,enemy.id,w.id);
  const snap=initialCombatantSnapshot([actor,enemy]);
  const result=dispatchCombatAction(snap,req,0,equipmentGeometry,new SeededRandom(42)).snapshot;
  assert.equal(result.receipts[0]?.status,'completed');
  assert.equal(result.state[0].actionsRemaining,2);
  assert.equal(result.state[0].attacksThisTurn,2);
  assert.equal(result.state[0].quickenedAction,true);
  assert.equal(result.state[0].heldWeaponHands?.[w.id],1);
  const threatened=dispatchCombatAction(initialCombatantSnapshot([actor,manipulator]),req,0,equipmentGeometry,new SeededRandom(42)).snapshot;
  assert.ok(threatened.pending);
  const response={id:'shot-react-'+w.id,transactionId:req.id,windowId:threatened.pending.windowId,choiceId:threatened.pending.choices[0].id};
  const disrupted=resumeCombatAction(JSON.parse(JSON.stringify(threatened)),response,threatened.revision,equipmentGeometry,new SeededRandom(999)).snapshot;
  assert.equal(disrupted.receipts[0]?.status,'disrupted');
  assert.equal(disrupted.state[0].attacksThisTurn,1);
  assert.equal(disrupted.state[0].heldWeaponHands?.[w.id],undefined);
  const declinedDraw=resumeCombatAction(threatened,{...response,id:'shot-decline-draw-'+w.id,choiceId:null},threatened.revision,equipmentGeometry,new SeededRandom(42)).snapshot;
  assert.ok(declinedDraw.pending,'Declining Draw must not skip the ranged trigger');
  const rangedAnswer={id:'shot-decline-ranged-'+w.id,transactionId:req.id,windowId:declinedDraw.pending.windowId,choiceId:null};
  const completed=resumeCombatAction(JSON.parse(JSON.stringify(declinedDraw)),rangedAnswer,declinedDraw.revision,equipmentGeometry,new SeededRandom(42)).snapshot;
  assert.equal(completed.receipts[0]?.status,'completed');
  assert.equal(completed.state[0].attacksThisTurn,2);
  assert.equal(completed.state[0].actionsRemaining,2);
 }
}

const reloadGun={...drawBlade,id:'reload-gun',isRanged:true,rangeIncrementFt:30,reload:1,loaded:false};
const runningHero={...hero,feats:[{id:'running-reload',name:'Running Reload'}] as Combatant['feats'],weapons:[reloadGun],heldWeaponHands:{'reload-gun':1 as const},shieldHeld:false,freeHands:1,quickenedAction:true};
const runRequest=runningReloadRequest('run-reload','hero',reloadGun.id,'stride',3,0);
const runInit=initialCombatantSnapshot([runningHero]);
const runDone=dispatchCombatAction(runInit,runRequest,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.equal(runDone.receipts[0].status,'completed');
assert.equal(runDone.state[0].x,3);
assert.equal(runDone.state[0].weapons[0].loaded,true);
assert.equal(runDone.state[0].actionsRemaining,2);
assert.equal(runDone.state[0].quickenedAction,true);
assert.equal(runDone.state[0].attacksThisTurn,0);
assert.equal(runDone.receipts[0].events.filter(e=>e.type==='movement.enter').length,3);
const stepRun=dispatchCombatAction(runInit,runningReloadRequest('step-reload','hero',reloadGun.id,'step',1,0),0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.equal(stepRun.receipts[0].status,'completed');
assert.equal(stepRun.state[0].x,1);
assert.equal(stepRun.state[0].actionsRemaining,2);
assert.ok(!planRunningReload([runningHero],{actorId:'hero',weaponId:reloadGun.id,mode:'step',x:3,y:0},equipmentGeometry).ok);
const arrivalThreat={...manipulator,x:4};
const runThreat=initialCombatantSnapshot([{...runningHero,currentHp:100,maxHp:100},arrivalThreat]);
const runPending=dispatchCombatAction(runThreat,runRequest,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.ok(runPending.pending);
assert.equal(runPending.pending.workingState[0].x,3);
assert.equal(runPending.pending.workingState[0].weapons[0].loaded,false);
const runAnswer={id:'run-react',transactionId:runRequest.id,windowId:runPending.pending.windowId,choiceId:runPending.pending.choices[0].id};
const interruptedRun=resumeCombatAction(JSON.parse(JSON.stringify(runPending)),runAnswer,runPending.revision,equipmentGeometry,new SeededRandom(999)).snapshot;
assert.equal(interruptedRun.receipts[0].status,'disrupted');
assert.equal(interruptedRun.state[0].x,3);
assert.equal(interruptedRun.state[0].weapons[0].loaded,false);
assert.equal(interruptedRun.state[0].actionsRemaining,2);
const declinedRun=resumeCombatAction(runPending,{...runAnswer,id:'run-decline',choiceId:null},runPending.revision,equipmentGeometry,new SeededRandom(999)).snapshot;
assert.equal(declinedRun.receipts[0].status,'completed');
assert.equal(declinedRun.state[0].x,3);
assert.equal(declinedRun.state[0].weapons[0].loaded,true);
assert.equal(declinedRun.state[0].actionsRemaining,2);
console.log('Running Reload ground movement and destination Manipulate window passed.');

const charger={...hero,feats:[{id:'sudden-charge',name:'Sudden Charge'}] as Combatant['feats'],quickenedAction:true,attacksThisTurn:1};
const chargeTarget={...enemy,x:7,currentHp:100,maxHp:100};
const chargeSelect={actorId:'hero',first:{x:3,y:0},second:{x:6,y:0},strike:{targetId:'enemy',weaponId:'sword'}};
const chargeInit=initialCombatantSnapshot([charger,chargeTarget]);
const chargeReq=suddenChargeRequest('charge',chargeSelect);
const previewWalker={...charger,conditions:[{name:'Taking Cover' as const}],diagonalStepsThisTurn:1};
const previewPlan=planGroundMovement([previewWalker,chargeTarget],'hero','stride',1,1,equipmentGeometry);
assert.equal(previewPlan.route,'resolver');
if(previewPlan.route==='resolver'){
 const preview=projectGroundMove([previewWalker,chargeTarget],'hero',previewPlan,equipmentGeometry)[0];
 assert.equal(preview.x,1);assert.equal(preview.y,1);
 assert.equal(preview.diagonalStepsThisTurn,2);
 assert.equal(preview.actionsRemaining,previewWalker.actionsRemaining);
 assert.ok(!preview.conditions.some(c=>c.name==='Taking Cover'));
 assert.equal(previewWalker.diagonalStepsThisTurn,1);
}
const chargeDone=dispatchCombatAction(chargeInit,chargeReq,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.equal(chargeDone.receipts[0].status,'completed');
assert.equal(chargeDone.state[0].x,6);
assert.equal(chargeDone.state[0].actionsRemaining,1);
assert.equal(chargeDone.state[0].quickenedAction,true);
assert.equal(chargeDone.state[0].flourishUsed,true);
assert.equal(chargeDone.state[0].attacksThisTurn,2);
const chargeMoves=chargeDone.receipts[0].events.filter(e=>e.type==='movement.enter');
assert.equal(chargeMoves.length,6);
assert.equal(new Set(chargeMoves.map(e=>e.instance?.id)).size,2);
assert.ok(chargeDone.receipts[0].events.some(e=>e.type==='check.before'&&e.instance?.mode==='subordinate'&&e.data.map===1));
assert.equal(suddenChargeStrikeChoices(chargeInit.state,chargeSelect,equipmentGeometry).length,1);
assert.ok(!planSuddenCharge([{...charger,flourishUsed:true},chargeTarget],chargeSelect,equipmentGeometry).ok);
assert.ok(!planSuddenCharge(chargeInit.state,{...chargeSelect,first:{x:6,y:0}},equipmentGeometry).ok);
const noStrike=dispatchCombatAction(chargeInit,suddenChargeRequest('charge-move-only',{...chargeSelect,strike:undefined}),0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.equal(noStrike.receipts[0].status,'completed');
assert.equal(noStrike.state[0].attacksThisTurn,1);
assert.equal(noStrike.state[0].flourishUsed,true);
const chargeThreat={...manipulator,id:'charger-foe',x:1,y:1};
const endangered=initialCombatantSnapshot([{...charger,currentHp:1},chargeTarget,chargeThreat]);
const chargePending=dispatchCombatAction(endangered,chargeReq,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.ok(chargePending.pending);
const chargeDecision={id:'charge-react',transactionId:chargeReq.id,windowId:chargePending.pending.windowId,choiceId:chargePending.pending.choices[0].id};
const stoppedCharge=resumeCombatAction(JSON.parse(JSON.stringify(chargePending)),chargeDecision,chargePending.revision,equipmentGeometry,new SeededRandom(999)).snapshot;
assert.equal(stoppedCharge.receipts[0].status,'disrupted');
const stoppedCharger=stoppedCharge.state.find(c=>c.id==='hero')!;
assert.equal(chargePending.pending.workingState.find(c=>c.id==='hero')?.actionsRemaining,1);
// Falling unconscious clears remaining actions; the original parent debit is still recorded once.
assert.equal(stoppedCharger.actionsRemaining,0);
assert.equal(stoppedCharge.receipts[0].changes.filter(c=>c.type==='actions.set'&&c.entityId==='hero').length,1);
assert.equal(stoppedCharger.flourishUsed,true);
assert.equal(stoppedCharger.attacksThisTurn,1);
assert.equal(stoppedCharger.currentHp,0);
console.log('Sudden Charge distinct Strides, optional Strike, Flourish and interruption passed.');
{
 // Defensive Advance: Raise a Shield, Stride, then an optional melee Strike.
 const champion={...hero,className:'Champion',level:1,attacksThisTurn:0,shieldHeld:true,shield:{name:'Steel Shield',acBonus:2,hardness:5,maxHp:20,currentHp:20},feats:[classifyImportedFeat('Defensive Advance','Class',1)]} as Combatant;
 const foe={...enemy,x:5,currentHp:100,maxHp:100};
 const sel={actorId:'hero',first:{x:4,y:0},strike:{targetId:'enemy',weaponId:'sword'}};
 const done=dispatchCombatAction(initialCombatantSnapshot([champion,foe]),defensiveAdvanceRequest('defensive-advance',sel),0,equipmentGeometry,new SeededRandom(42)).snapshot;
 assert.equal(done.receipts[0].status,'completed');
 const c=done.state.find(a=>a.id==='hero')!;
 assert.deepEqual([c.x,c.actionsRemaining,c.flourishUsed,c.attacksThisTurn],[4,1,true,1]);
 assert.ok(c.conditions.some(k=>k.name==='Shield Raised'));
 const walk=dispatchCombatAction(initialCombatantSnapshot([champion,foe]),defensiveAdvanceRequest('defensive-walk',{actorId:'hero',first:{x:2,y:0}}),0,equipmentGeometry,new SeededRandom(42)).snapshot;
 assert.equal(walk.state[0].x,2);assert.equal(walk.state[0].attacksThisTurn,0);
 assert.ok(!planSuddenCharge([{...champion,shieldHeld:false},foe],{...sel,second:sel.first},equipmentGeometry,'defensive').ok);
 assert.ok(!planSuddenCharge([{...champion,feats:[]},foe],{...sel,second:sel.first},equipmentGeometry,'defensive').ok);
 assert.ok(!planSuddenCharge([champion,foe],{...sel,first:{x:2,y:0},second:{x:2,y:0}},equipmentGeometry,'defensive').ok);
 console.log('Defensive Advance: shield raised, Stride, optional Strike in reach.');
}

const repeatThreat={...manipulator,id:'repeat-threat',x:1,y:1};
const shortCharge={actorId:'hero',first:{x:1,y:0},second:{x:2,y:0}};
const shortReq=suddenChargeRequest('charge-two-opportunities',shortCharge);
const repeatInit=initialCombatantSnapshot([{...charger,currentHp:100,maxHp:100},repeatThreat]);
const firstChargeWindow=dispatchCombatAction(repeatInit,shortReq,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.ok(firstChargeWindow.pending);
const firstChargeChoice=firstChargeWindow.pending.choices[0];
const secondChargeWindow=resumeCombatAction(firstChargeWindow,{id:'decline-first-stride',transactionId:shortReq.id,windowId:firstChargeWindow.pending.windowId,choiceId:null},firstChargeWindow.revision,equipmentGeometry,new SeededRandom(1)).snapshot;
assert.ok(secondChargeWindow.pending);
assert.notEqual(secondChargeWindow.pending.windowId,firstChargeWindow.pending.windowId);
assert.equal(secondChargeWindow.pending.choices[0].reactorId,firstChargeChoice.reactorId);
assert.equal(secondChargeWindow.pending.workingState[0].x,1);
assert.equal(secondChargeWindow.pending.workingState[0].actionsRemaining,1);
const bothDeclined=resumeCombatAction(JSON.parse(JSON.stringify(secondChargeWindow)),{id:'decline-second-stride',transactionId:shortReq.id,windowId:secondChargeWindow.pending.windowId,choiceId:null},secondChargeWindow.revision,equipmentGeometry,new SeededRandom(1)).snapshot;
assert.equal(bothDeclined.receipts[0].status,'completed');
assert.equal(bothDeclined.state[0].x,2);
assert.equal(bothDeclined.state[0].actionsRemaining,1);
assert.equal(bothDeclined.state[1].reactionAvailable,true);
const acceptedFirst=resumeCombatAction(firstChargeWindow,{id:'accept-first-stride',transactionId:shortReq.id,windowId:firstChargeWindow.pending.windowId,choiceId:firstChargeChoice.id},firstChargeWindow.revision,equipmentGeometry,new SeededRandom(1)).snapshot;
assert.equal(acceptedFirst.pending,undefined);
assert.equal(acceptedFirst.receipts[0].status,'completed');
assert.equal(acceptedFirst.state[0].x,2);
assert.equal(acceptedFirst.state[1].reactionAvailable,false);
assert.equal(acceptedFirst.state[0].actionsRemaining,1);
console.log('Separate Stride opportunities and reaction resource consumption passed.');

 // First-phase interruption during Running Reload must not reload or move
 // beyond the square where the incapacitating reaction actually happens.
const dangerousReload=initialCombatantSnapshot([{...runningHero,currentHp:1},{...manipulator,x:1,y:1}]);
const dangerousRequest=runningReloadRequest('reload-departure','hero',reloadGun.id,'stride',3,0);
const departureReload=dispatchCombatAction(dangerousReload,dangerousRequest,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.ok(departureReload.pending);
const departureDecision={id:'reload-departure-accept',transactionId:dangerousRequest.id,windowId:departureReload.pending.windowId,choiceId:departureReload.pending.choices[0].id};
const departureStopped=resumeCombatAction(JSON.parse(JSON.stringify(departureReload)),departureDecision,departureReload.revision,equipmentGeometry,new SeededRandom(1)).snapshot;
assert.equal(departureStopped.receipts[0].status,'disrupted');
assert.equal(departureStopped.state[0].x,0);
assert.equal(departureStopped.state[0].currentHp,0);
assert.equal(departureStopped.state[0].weapons[0].loaded,false);
assert.equal(departureStopped.receipts[0].changes.filter(c=>c.type==='actions.set'&&c.entityId==='hero').length,1);
assert.equal(departureStopped.receipts[0].changes.some(c=>c.type==='equipment.change'),false);
assert.deepEqual(resumeCombatAction(departureStopped,departureDecision,departureReload.revision,equipmentGeometry,new SeededRandom(99)).snapshot,departureStopped);
console.log('Shared sequential activity driver retains interrupted movement, cost and replay invariants.');

const momentumWeapon={...sword,traits:['Forceful','Sweep','Backswing']};
const momentumHero={...hero,weapons:[momentumWeapon],attacksThisTurn:1};
const momentumTarget={...enemy,maxHp:100,currentHp:100};
const momentumInit=initialCombatantSnapshot([momentumHero,momentumTarget]);
const momentumFirst=dispatchCombatAction(momentumInit,strikeRequest('momentum-first','hero','enemy','sword'),0,geometry,new SeededRandom(42)).snapshot;
assert.equal(momentumFirst.receipts[0].status,'completed');
assert.equal(momentumFirst.state[0].weaponAttemptsThisTurn?.length,1);
assert.equal(momentumFirst.state[0].attacksThisTurn,2);
const momentumSecond=dispatchCombatAction(momentumFirst,strikeRequest('momentum-second','hero','enemy','sword'),momentumFirst.revision,geometry,new SeededRandom(42)).snapshot;
assert.equal(momentumSecond.receipts[1].status,'completed');
assert.equal(momentumSecond.state[0].weaponAttemptsThisTurn?.length,2);
assert.equal(momentumSecond.state[0].attacksThisTurn,3);
assert.deepEqual(dispatchCombatAction(momentumSecond,strikeRequest('momentum-second','hero','enemy','sword'),momentumFirst.revision,geometry,new SeededRandom(99)).snapshot,momentumSecond);
console.log('Atomic Strike records weapon attempts exactly once.');

const gripSword={...sword,handsRequired:1 as const,traits:['Two-Hand d12']};
const gripHero={...hero,weapons:[gripSword],heldWeaponHands:{sword:1},shieldHeld:false,freeHands:1,quickenedAction:true};
const gripInit=initialCombatantSnapshot([gripHero]);
const gripReq=equipmentRequest('grip-two','hero','basic:grip-two',{kind:'weapon',weaponId:'sword'});
const gripDone=dispatchCombatAction(gripInit,gripReq,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.equal(gripDone.receipts[0].status,'completed');
assert.equal(gripDone.state[0].heldWeaponHands?.sword,2);
assert.equal(gripDone.state[0].actionsRemaining,2);
assert.equal(gripDone.state[0].quickenedAction,true);
const releaseReq=equipmentRequest('release-one','hero','basic:release-grip',{kind:'weapon',weaponId:'sword'});
const released=dispatchCombatAction(gripDone,releaseReq,gripDone.revision,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.equal(released.receipts[1].status,'completed');
assert.equal(released.state[0].heldWeaponHands?.sword,1);
assert.equal(released.state[0].actionsRemaining,2);
assert.equal(released.receipts[1].changes.some(c=>c.type==='actions.set'||c.type==='action.spent'),false);
const noActionsGrip=initialCombatantSnapshot([{...gripDone.state[0],actionsRemaining:0},manipulator]);
const freeRelease=dispatchCombatAction(noActionsGrip,releaseReq,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.equal(freeRelease.pending,undefined);
assert.equal(freeRelease.receipts[0].status,'completed');
assert.equal(freeRelease.state[1].reactionAvailable,true);
assert.equal(freeRelease.state[0].heldWeaponHands?.sword,1);
const contestedGrip=initialCombatantSnapshot([gripHero,manipulator]);
const gripPending=dispatchCombatAction(contestedGrip,gripReq,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.ok(gripPending.pending);
const gripInterrupted=resumeCombatAction(JSON.parse(JSON.stringify(gripPending)),{id:'grip-react',transactionId:gripReq.id,windowId:gripPending.pending.windowId,choiceId:gripPending.pending.choices[0].id},gripPending.revision,equipmentGeometry,new SeededRandom(999)).snapshot;
assert.equal(gripInterrupted.receipts[0].status,'disrupted');
assert.equal(gripInterrupted.state[0].heldWeaponHands?.sword,1);
const aimWeapon={...reloadGun,id:'aim',traits:['Fatal Aim d12'],handsRequired:1 as const,loaded:true};
const aimHero={...hero,weapons:[aimWeapon],heldWeaponHands:{aim:2},shieldHeld:false,freeHands:0};
const aimInit=initialCombatantSnapshot([aimHero]);
assert.equal(planEquipmentAction(aimInit.state,'hero','basic:release-grip',{kind:'weapon',weaponId:'aim'},equipmentGeometry).route,'rejected');
const aimOne=dispatchCombatAction(aimInit,equipmentRequest('aim-one','hero','basic:grip-one',{kind:'weapon',weaponId:'aim'}),0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.equal(aimOne.receipts[0].status,'completed');
assert.equal(aimOne.state[0].actionsRemaining,2);
assert.equal(aimOne.state[0].heldWeaponHands?.aim,1);
console.log('Grip Interact and Release costs, reaction suppression, and disruption passed.');

const inheritedMonk={...monk,className:'Monk',feats:[]};
const inheritedFlurry=dispatchCombatAction(initialCombatantSnapshot([inheritedMonk,armoredEnemy]),pairedActivityRequest('inherited-flurry','flurry-of-blows','hero','enemy',['fist','fist']),0,outcomeGeometry,new SeededRandom(42));
assert.ok(inheritedFlurry.route.route==='resolver'&&inheritedFlurry.route.result.status==='completed',JSON.stringify(inheritedFlurry.route));
assert.equal(inheritedFlurry.snapshot.state[0].actionsRemaining,2);
assert.equal(inheritedFlurry.snapshot.state[0].attacksThisTurn,2);
console.log('Class-granted Flurry executes without a duplicate imported feat.');

// Generic loose items use the same Interact resolver, hands and reaction path
// as ordinary equipment. Neither the actor nor the item type owns a pickup rule.
{
 const encounter={...equipmentGeometry.encounter,id:'loose-item-fixture',enemies:[],terrainTiles:[],unattendedItems:[
  {id:'bottle',name:'Bottle of alcohol',hands:1 as const,x:0,y:0,zFt:0},
  {id:'box',name:'Heavy box',hands:2 as const,x:0,y:1,zFt:0}
 ]};
 const g={...equipmentGeometry,encounter,strike:{...equipmentGeometry.strike,encounter}};
 const holder={...drawingHero,carriedItems:[],heldItemHands:{}};
 const other={...enemy,heldWeaponHands:{},freeHands:2,shieldHeld:false,reactionAvailable:false};
 const state=initialCombatantSnapshot([holder,other]);
 const select=(id:string)=>({kind:'ground-item' as const,groundItemId:id});
 const pick=equipmentRequest('pickup-loose','hero',PICKUP_ITEM,select('bottle'));
 const result=dispatchCombatAction(state,pick,0,g,new SeededRandom(15)).snapshot;
 assert.equal(result.receipts[0]?.status,'completed');
 assert.equal(result.state[0].actionsRemaining,2);
 assert.equal(result.state[0].heldItemHands?.['battlefield-item:bottle'],1);
 assert.equal(result.state[0].freeHands,1);
 assert.equal(projectUnattendedItems(result,encounter)[0].holderId,'hero');
 assert.equal(projectUnattendedItems(result,encounter)[0].cell,null);
 const box=equipmentRequest('pickup-heavy','hero',PICKUP_ITEM,select('box'));
 assert.equal(dispatchCombatAction(result,box,result.revision,g,new SeededRandom(1)).snapshot.revision,result.revision);
 const enemyGeo={...g,strike:{...g.strike,turnOwnerId:'enemy'}};
 const duplicate=equipmentRequest('duplicate','enemy',PICKUP_ITEM,select('bottle'));
 assert.equal(dispatchCombatAction(result,duplicate,result.revision,enemyGeo,new SeededRandom(1)).snapshot.revision,result.revision);
 const release=equipmentRequest('release-loose','hero',RELEASE_ITEM,select('bottle'));
 const released=dispatchCombatAction(result,release,result.revision,g,new SeededRandom(1)).snapshot;
 assert.equal(released.receipts.at(-1)?.request.id,'release-loose');
 assert.equal(released.receipts.at(-1)?.status,'completed');
 assert.equal(released.state[0].actionsRemaining,2);
 assert.equal(released.state[0].freeHands,2,JSON.stringify({held:released.state[0].heldItemHands,carried:released.state[0].carriedItems,weapon:released.state[0].heldWeaponHands,changes:released.receipts.at(-1)?.changes}));
 assert.deepEqual(projectUnattendedItems(released,encounter)[0].cell,{x:0,y:0,zFt:0});
 const taken=dispatchCombatAction(released,duplicate,released.revision,enemyGeo,new SeededRandom(1)).snapshot;
 assert.equal(taken.receipts.at(-1)?.status,'completed');
 assert.equal(taken.state[1].heldItemHands?.['battlefield-item:bottle'],1);
 assert.equal(projectUnattendedItems(taken,encounter)[0].holderId,'enemy');
 validateUnattendedItemHistory(JSON.parse(JSON.stringify(taken)),encounter);
 const checkpoint={version:1,identity:'unattended-fixture',snapshot:taken,ownerId:'enemy',round:1,sequence:3,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
 const decoded=decodeEncounterCheckpoint(JSON.stringify(checkpoint),'unattended-fixture',undefined,undefined,undefined,undefined,undefined,undefined,encounter);
 assert.deepEqual(projectUnattendedItems(decoded.snapshot,encounter),projectUnattendedItems(taken,encounter));
 const forged=structuredClone(taken);
 delete forged.state[1].heldItemHands!['battlefield-item:bottle'];
 assert.throws(()=>validateUnattendedItemHistory(forged,encounter),/holder differs/);
 console.log('Unattended item: paid common pickup, hand capacity, free release, cross-owner recovery and receipt restoration passed.');
}

import {packSeekRequest} from '../src/lib/rules/integration/packAnimalSeek';
import {resolveCombatPerceptionCheck} from '../src/lib/rules/combat/statistics';
{
 const seeker:Combatant={...hero,x:0,y:0,zFt:0,perception:5,actionsRemaining:3,heldWeaponHands:{},heldItemHands:{},shieldHeld:false,conditions:[]};
 const other:Combatant={...enemy,x:1,y:0,zFt:0,heldWeaponHands:{},heldItemHands:{},shieldHeld:false,actionsRemaining:3,conditions:[],reactionAvailable:false};
 const dc=resolveCombatPerceptionCheck(seeker,{action:'seek',findingConcealedObject:true}).total+10;
 const encounter={...equipmentGeometry.encounter,id:'concealed-item-fixture',enemies:[],terrainTiles:[],ambientLight:'bright' as const,unattendedItems:[
  {id:'hidden-bottle',name:'Concealed bottle',hands:1 as const,x:0,y:1,zFt:0,concealmentDC:dc},
  {id:'visible-box',name:'Visible box',hands:1 as const,x:0,y:0,zFt:0}
 ]};
 const g={...equipmentGeometry,encounter,tileMap:new Map(),strike:{...equipmentGeometry.strike,encounter,tileMap:new Map(),turnOwnerId:seeker.id,lightSources:[],darknessZones:[]}};
 const start=initialCombatantSnapshot([seeker,other]);
 const pick=(id:string,actorId:string)=>equipmentRequest(id,actorId,PICKUP_ITEM,{kind:'ground-item',groundItemId:'hidden-bottle'});
 assert.equal(dispatchCombatAction(start,pick('blind-pick',seeker.id),0,g,new SeededRandom(1)).snapshot.revision,0);
 const search=dispatchCombatAction(start,packSeekRequest('seek-objects',seeker.id),0,g,{next:()=>.45});
 assert.equal(search.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(search.route));
 assert.equal(search.snapshot.state[0].actionsRemaining,2);
 assert.deepEqual(projectUnattendedItems(search.snapshot,encounter)[0].knownTo,[seeker.id]);
 const checkpoint={version:1,identity:'concealed-fixture',snapshot:search.snapshot,ownerId:seeker.id,round:1,sequence:1,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
 const decoded=decodeEncounterCheckpoint(JSON.stringify(checkpoint),'concealed-fixture',undefined,undefined,undefined,undefined,undefined,undefined,encounter);
 assert.deepEqual(projectUnattendedItems(decoded.snapshot,encounter)[0].knownTo,[seeker.id]);
 const enemyTurn={...g,strike:{...g.strike,turnOwnerId:other.id}};
 assert.equal(dispatchCombatAction(decoded.snapshot,pick('unknown-pick',other.id),decoded.snapshot.revision,enemyTurn,new SeededRandom(1)).snapshot.revision,decoded.snapshot.revision);
 const acquired=dispatchCombatAction(decoded.snapshot,pick('known-pick',seeker.id),decoded.snapshot.revision,g,new SeededRandom(1));
 assert.equal(acquired.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(acquired.route));
 assert.equal(projectUnattendedItems(acquired.snapshot,encounter)[0].holderId,seeker.id);
 console.log('Concealed object: secret paid Seek, observer-specific pickup, checkpoint and exact copy passed.');
}

// A modular weapon changes its actual physical damage mode through the
// ordinary paid Interact transaction, not a free Versatile Strike selection.
import {lookupEquipmentByName} from '../src/lib/equipmentCompendium';
import {acquiredPublishedBaseWeapon} from '../src/data/characterBuilder/publishedBaseWeapons';
import {mundaneWeaponProfile} from '../src/lib/inventoryWeapon';
{
 const record=lookupEquipmentByName('Tricky Pick')!;
 const pick=mundaneWeaponProfile(acquiredPublishedBaseWeapon(record)!,'modular-pick','Fighter',1,{str:4,dex:2,con:2,int:0,wis:0,cha:0},4,false);
 const wielder={...hero,weapons:[pick],heldWeaponHands:{[pick.id]:1},shieldHeld:false};
 const mode=equipmentRequest('modular:change',hero.id,'basic:modular-slashing',{kind:'weapon',weaponId:pick.id});
 const initial=initialCombatantSnapshot([wielder,enemy]);
 const changed=dispatchCombatAction(initial,mode,0,equipmentGeometry,new SeededRandom(42));
 assert.equal(changed.snapshot.receipts[0]?.status,'completed',JSON.stringify(changed.snapshot.receipts[0]));
 assert.equal(changed.snapshot.state[0].actionsRemaining,2);
 assert.equal(changed.snapshot.state[0].weapons[0].damageType,'slashing');
 assert.equal(initial.state[0].weapons[0].damageType,pick.damageType);
 const strike=previewBasicAction(changed.snapshot,strikeRequest('modular:strike',hero.id,enemy.id,pick.id),equipmentGeometry);
 assert.ok(strike.route==='resolver'&&strike.result.allowed,JSON.stringify(strike));
 const victim={...enemy,ac:pick.attackBonus+8,currentHp:100,maxHp:100,resistances:[{type:'slashing',value:100}]};
 const strikeRun=(a:Combatant)=>dispatchCombatAction(initialCombatantSnapshot([a,victim]),strikeRequest('modular:damage',hero.id,enemy.id,pick.id),0,equipmentGeometry,{next:()=>.5}).snapshot;
 assert.equal(strikeRun(changed.snapshot.state[0]).state[1].currentHp,100);
 assert.ok(strikeRun(wielder).state[1].currentHp<100);

 assert.equal(planEquipmentAction([{...wielder,heldWeaponHands:{}},enemy],hero.id,'basic:modular-slashing',{kind:'weapon',weaponId:pick.id},equipmentGeometry).route,'rejected');
 assert.equal(planEquipmentAction([{...wielder,weapons:[{...pick,equipmentSourceId:undefined}]},enemy],hero.id,'basic:modular-slashing',{kind:'weapon',weaponId:pick.id},equipmentGeometry).route,'rejected');
}

import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {attackRetaliationModifiers} from '../src/lib/rules/integration/monsterDamageHistory';
import {advanceCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';
{
 const source=lookupEquipmentByName('Retribution Axe')!;
 const axe=mundaneWeaponProfile(acquiredPublishedBaseWeapon(source)!,'retaliation-axe','Fighter',3,{str:4,dex:2,con:2,int:0,wis:0,cha:0},4,false);
 const bearer={...hero,level:3,weapons:[axe],heldWeaponHands:{[axe.id]:2},shieldHeld:false,actionsRemaining:3,currentHp:40,maxHp:40};
 const foe={...enemy,ac:axe.attackBonus+8,currentHp:100,maxHp:100,reactionAvailable:false};
 const struck=applyCombatDamage([bearer,foe],{targetId:bearer.id,rawDamage:3,damageType:'slashing',extra:{attackerId:foe.id,strike:true,physicalAttack:true}},foe.id,()=>1).state;
 assert.equal(attackRetaliationModifiers(struck[0],axe,foe.id)[0]?.value,2);
 const noAttack=applyCombatDamage([bearer,foe],{targetId:bearer.id,rawDamage:3,damageType:'fire',extra:{attackerId:foe.id}},foe.id,()=>1).state;
 assert.equal(attackRetaliationModifiers(noAttack[0],axe,foe.id).length,0);
 const expired=advanceCombatOwnedEffects(struck[0],{kind:'turn',actorId:bearer.id,boundary:'end'});
 assert.equal(attackRetaliationModifiers(expired,axe,foe.id).length,0);
 const req=strikeRequest('retaliation:hit',bearer.id,foe.id,axe.id);
 const run=(state:Combatant[])=>dispatchCombatAction(initialCombatantSnapshot(state),req,0,equipmentGeometry,{next:()=>.5}).snapshot;
 const benefited=run(struck),control=run([expired,foe]);
 assert.equal(benefited.receipts[0]?.status,'completed');
 assert.equal(control.receipts[0]?.status,'completed');
 assert.equal(control.state[1].currentHp-benefited.state[1].currentHp,2);
 assert.equal(attackRetaliationModifiers(benefited.state[0],axe,foe.id).length,0);
 // A subordinate Strike (Sudden Charge) uses the same roll owner.
 const chargeActor={...struck[0],className:'Fighter',feats:[classifyImportedFeat('Sudden Charge','Class',1)],flourishUsed:false,quickenedAction:false};
 const chargeFoe={...foe,x:3,y:0};
 const charge=suddenChargeRequest('axe-charge',{actorId:bearer.id,first:{x:1,y:0},second:{x:2,y:0},strike:{targetId:foe.id,weaponId:axe.id}});
 const charged=dispatchCombatAction(initialCombatantSnapshot([chargeActor,chargeFoe]),charge,0,equipmentGeometry,{next:()=>.5}).snapshot;
 assert.equal(charged.receipts[0]?.status,'completed',JSON.stringify(charged.receipts[0]));
 assert.equal(charged.receipts[0].changes.filter(c=>c.type==='strike.damage-roll-reward').length,1);
 assert.equal(attackRetaliationModifiers(charged.state[0],axe,foe.id).length,0);
 const failed=dispatchCombatAction(initialCombatantSnapshot([struck[0],foe]),req,0,equipmentGeometry,{next:()=>0}).snapshot;
 assert.equal(attackRetaliationModifiers(failed.state[0],axe,foe.id)[0]?.value,2);
}

// Separate action/skill traits must not block a basic attack.
for(const name of ['Capturing Spetum','Whip Claw','Sword Cane']){
 const source=lookupEquipmentByName(name)!;
 const weapon=mundaneWeaponProfile(acquiredPublishedBaseWeapon(source)!,'action-trait-'+name,'Fighter',1,{str:4,dex:2,con:2,int:0,wis:0,cha:0},4,false);
 const wielder={...hero,weapons:[weapon],heldWeaponHands:{[weapon.id]:weapon.handsRequired??1},shieldHeld:false};
 const victim={...enemy,ac:weapon.attackBonus+8,currentHp:100,maxHp:100,reactionAvailable:false};
 const snapshot=initialCombatantSnapshot([wielder,victim]);
 const hit=dispatchCombatAction(snapshot,strikeRequest('action-trait-hit:'+name,hero.id,enemy.id,weapon.id),0,equipmentGeometry,{next:()=>.5});
 assert.equal(hit.snapshot.receipts[0]?.status,'completed',name+': '+JSON.stringify(hit.route));
 assert.ok(hit.snapshot.state[1].currentHp<100,name);
 const stowed={...wielder,heldWeaponHands:{}};
 const miss=dispatchCombatAction(initialCombatantSnapshot([stowed,victim]),strikeRequest('stowed:'+name,hero.id,enemy.id,weapon.id),0,equipmentGeometry,{next:()=>{throw Error('Stowed weapon must not roll');}});
 assert.equal(miss.snapshot.state[0].actionsRemaining,3,name);
}
