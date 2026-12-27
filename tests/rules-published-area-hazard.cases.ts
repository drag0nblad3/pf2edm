import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData,GridTile} from '../src/types/pf2e';
import {initialSimpleHazardState} from '../src/lib/rules/exploration/hazardState';
import {bindPublishedAreaHazard,publishedAreaRecipients} from '../src/lib/rules/exploration/publishedAreaHazard';
import {reservePublishedAreaEntry,settlePublishedAreaEntry} from '../src/lib/rules/exploration/publishedAreaHazardTransactions';
import type {HazardSettlementState} from '../src/lib/rules/exploration/hazardSettlement';
import type {RuleSnapshot} from '../src/lib/rules/core/transactions';
const board=(terrainTiles:GridTile[]=[])=>({encounter:{id:'area-board',gridWidth:10,gridHeight:10,terrainTiles} as CombatEncounterData,responsesAuthorized:true as const});
const actor=(id:string,x:number,y:number,size='Medium')=>({id,name:id,side:'pc',level:3,currentHp:100,maxHp:100,tempHp:0,conditions:[],defeated:false,x,y,zFt:0,size,saves:{reflex:0,fortitude:0,will:0},actionsRemaining:3,attacksThisTurn:0} as unknown as Combatant);
const deadfall={placementId:'deadfall-fixture',sourceId:'hazards:0dg9YrjsDi6Ap3jF',triggerCell:'3,3',effectCell:'3,3'};
assert.ok(bindPublishedAreaHazard(deadfall,board()));
const actors=[actor('scout',3,3),actor('large',4,4,'Large'),actor('clear',6,6)];
const snap:RuleSnapshot<HazardSettlementState>={revision:0,receipts:[],state:{hazard:initialSimpleHazardState(deadfall),combatants:actors}};
const entry={actorId:'scout',from:{x:2,y:3,zFt:0},transactionId:'deadfall-step',stepAuthorized:true as const};
assert.deepEqual(publishedAreaRecipients(board(),actors,deadfall)?.recipients.map(r=>r.actorId),['scout','large']);
assert.equal(reservePublishedAreaEntry(snap,deadfall,board(),0,{...entry,from:{x:3,y:3,zFt:0}}),undefined);
const reserved=reservePublishedAreaEntry(snap,deadfall,board(),0,entry)!;
assert.ok(reserved);assert.equal(reserved.state.hazard.phase,'trigger-pending');
const loaded=JSON.parse(JSON.stringify(reserved)) as typeof reserved;
const settled=settlePublishedAreaEntry(loaded,deadfall,board(),1,{next:()=>0})!;
assert.ok(settled);assert.equal(settled.snapshot.state.hazard.phase,'spent');
assert.deepEqual(settled.receipt.request.targetIds,['scout','large']);
assert.equal(settled.receipt.randomDraws?.length,4);
assert.deepEqual(settled.snapshot.state.combatants.map(a=>a.currentHp),[96,96,100]);
assert.equal(settlePublishedAreaEntry(settled.snapshot,deadfall,board(),1,{next:()=>{throw Error('Replay rolled');}})?.snapshot.revision,2);
const steam={placementId:'steam-fixture',sourceId:'hazards:OSPYSuckHhHl4Cr9',triggerCell:'3,3',effectCell:'3,3'};
const steamActors=[actor('scout',3,3),actor('covered',3,5),actor('behind-wall',5,3),actor('far',8,8)];
const steamBoard=board([{x:3,y:4,terrain:'cover'},{x:4,y:3,terrain:'wall'}] as GridTile[]);
assert.deepEqual(publishedAreaRecipients(steamBoard,steamActors,steam)?.recipients,[{actorId:'scout',coverBonus:0},{actorId:'covered',coverBonus:2}]);
const steamSnap:RuleSnapshot<HazardSettlementState>={revision:0,receipts:[],state:{hazard:initialSimpleHazardState(steam),combatants:steamActors}};
const steamReserved=reservePublishedAreaEntry(steamSnap,steam,steamBoard,0,{...entry,transactionId:'steam-step'})!;
const blast=settlePublishedAreaEntry(steamReserved,steam,steamBoard,1,{next:()=>0})!;
assert.ok(blast);assert.equal(blast.receipt.randomDraws?.length,8);
assert.deepEqual(blast.snapshot.state.combatants.map(a=>a.currentHp),[88,88,100,100]);
assert.ok(blast.snapshot.state.combatants.slice(0,2).every(a=>a.conditions.some(c=>c.name==='Prone')));
assert.equal(reservePublishedAreaEntry({...steamSnap,state:{...steamSnap.state,hazard:{...steamSnap.state.hazard,phase:'disabled'}}},steam,steamBoard,0,entry),undefined);
console.log('Published area hazard dispatch: native footprint/radius, line of effect, cover, one-use reservation, shared typed damage, Prone and replay.');

import {moveThroughPublishedAreaHazard} from '../src/lib/rules/integration/publishedAreaMovement';
const movingActors=actors.map(a=>({...a,speedFt:25,reactionAvailable:false,weapons:[],skills:{},diagonalStepsThisTurn:0,...(a.id==='scout'?{x:2,y:3}:{})}));
const moveStart:RuleSnapshot<HazardSettlementState>={revision:0,receipts:[],state:{hazard:initialSimpleHazardState(deadfall),combatants:movingActors}};
const paidMove={transactionId:'paid-deadfall-step',actorId:'scout',x:3,y:3,mode:'step' as const};
const through=moveThroughPublishedAreaHazard(moveStart,deadfall,board(),0,'scout',paidMove,{next:()=>0})!;
assert.ok(through?.triggered);
assert.equal(through.snapshot.state.hazard.phase,'spent');
assert.equal(through.snapshot.receipts.length,2);
assert.equal(through.snapshot.receipts[0].request.actionId,'basic:step');
assert.equal(through.snapshot.state.combatants[0].x,3);
assert.equal(through.snapshot.state.combatants[0].actionsRemaining,2);
assert.equal(through.snapshot.state.combatants[0].currentHp,96);
assert.equal(through.snapshot.state.combatants[1].currentHp,96);
assert.equal(moveStart.state.combatants[0].actionsRemaining,3);
const restored=JSON.parse(JSON.stringify(through.snapshot)) as typeof through.snapshot;
const again=moveThroughPublishedAreaHazard(restored,deadfall,board(),restored.revision,'scout',paidMove,{next:()=>{throw Error('Paid movement replay rolled');}})!;
assert.ok(again.replayed);assert.deepEqual(again.snapshot,restored);
const leave=moveThroughPublishedAreaHazard(restored,deadfall,board(),restored.revision,'scout',{...paidMove,transactionId:'leave-spent',x:2},{next:()=>{throw Error('Spent hazard rolled');}})!;
assert.ok(leave&&!leave.triggered);
assert.equal(leave.snapshot.state.combatants[0].actionsRemaining,1);
const back=moveThroughPublishedAreaHazard(leave.snapshot,deadfall,board(),leave.snapshot.revision,'scout',{...paidMove,transactionId:'return-spent'},{next:()=>{throw Error('Spent hazard rerolled');}})!;
assert.ok(back&&!back.triggered);
assert.equal(back.snapshot.state.combatants[0].currentHp,96);
console.log('Published area hazard uses a paid native Step, atomic returned hazard envelope, exact restored receipt and no retrigger.');

import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {disableSimpleHazard,restoreSimpleHazardState} from '../src/lib/rules/exploration/hazardState';
import {publishedAreaDisableChecks} from '../src/lib/rules/exploration/publishedAreaDisable';
// Existing Wary Disarmament defense applies to the actual disabler only,
// not an adjacent ally or a normal tripwire entry.
const waryFeat=classifyImportedFeat('Wary Disarmament','Skill',2);
const saveDc=bindPublishedAreaHazard(deadfall,board())!.profile.dc;
const waryActor:Combatant={...actor('wary',3,3),feats:[waryFeat],skillRanks:{thievery:4},saves:{fortitude:0,reflex:saveDc-12,will:0}};
const waryAlly={...waryActor,id:'wary-ally',x:4,y:4};
const waryDiscovered={...initialSimpleHazardState(deadfall),phase:'discovered' as const};
const disableEvidence=publishedAreaDisableChecks(deadfall.sourceId).find(e=>e.statistic==='thievery')!;
const failed=disableSimpleHazard({...deadfall,disable:disableEvidence},waryDiscovered,{id:waryActor.id,currentHp:100,statistic:'thievery',modifier:0,rank:4},true,'wary-area-disable',()=>1)!;
assert.equal(failed.check?.degree,'criticalFailure');
const warySnapshot:RuleSnapshot<HazardSettlementState>={revision:0,receipts:[],state:{hazard:failed.state,combatants:[waryActor,waryAlly]}};
const defended=settlePublishedAreaEntry(warySnapshot,deadfall,board(),0,{next:()=>.51})!;
assert.ok(defended);
const degree=(id:string)=>defended.receipt.events.find(e=>e.type==='check.degree'&&e.targetIds[0]===id)?.data.degree;
assert.equal(degree(waryActor.id),'success');
assert.equal(degree(waryAlly.id),'failure');
const spent=defended.snapshot.state.hazard;
assert.equal('failedThieveryDisable' in spent,false);
assert.deepEqual(restoreSimpleHazardState(deadfall,JSON.parse(JSON.stringify(spent))),spent);
assert.deepEqual(settlePublishedAreaEntry(defended.snapshot,deadfall,board(),defended.snapshot.revision,{next:()=>{throw Error('Spent hazard replay rolled');}})?.receipt,defended.receipt);
const normal=reservePublishedAreaEntry({...warySnapshot,state:{...warySnapshot.state,hazard:waryDiscovered}},deadfall,board(),0,{actorId:waryActor.id,from:{x:2,y:3,zFt:0},transactionId:'wary-ordinary-entry',stepAuthorized:true})!;
const ordinary=settlePublishedAreaEntry(normal,deadfall,board(),normal.revision,{next:()=>.51})!;
assert.equal(ordinary.receipt.events.find(e=>e.type==='check.degree'&&e.targetIds[0]===waryActor.id)?.data.degree,'failure');
console.log('Area hazard Wary Disarmament: immediate failed disabler only, valid spent state and exact receipt replay.');

// The published steam hazard can knock victims Prone. Existing grounded
// defenses must affect its save, without changing a different hazard.
{
 const steamDc=bindPublishedAreaHazard(steam,board())!.profile.dc;
 const stoneFeat=classifyImportedFeat('Steadying Stone','Class',1);
 const grounded:Combatant={...actor('scout',3,3),className:'Druid',playerSubclass:'Stone Order',feats:[stoneFeat],saves:{fortitude:0,reflex:steamDc-12,will:0}};
 const peer:Combatant={...grounded,id:'peer',x:4,feats:[]};
 const start:RuleSnapshot<HazardSettlementState>={revision:0,receipts:[],state:{hazard:initialSimpleHazardState(steam),combatants:[grounded,peer]}};
 const run=(snapshot:RuleSnapshot<HazardSettlementState>,placement:typeof steam=steam)=>{
  const pending=reservePublishedAreaEntry(snapshot,placement,board(),0,{...entry,transactionId:'grounded-defense'})!;
  assert.ok(pending);
  return settlePublishedAreaEntry(pending,placement,board(),1,{next:()=>.51})!;
 };
 const saved=run(start);
 const resultDegree=(result:ReturnType<typeof run>,id:string)=>result.receipt.events.find(e=>e.type==='check.degree'&&e.targetIds[0]===id)?.data.degree;
 assert.equal(resultDegree(saved,grounded.id),'success');
 assert.equal(resultDegree(saved,peer.id),'failure');
 assert.ok(saved.snapshot.state.combatants[0].currentHp>saved.snapshot.state.combatants[1].currentHp);
 const avoid=run({...start,state:{...start.state,combatants:[{...grounded,damageAvoidance:'reflex'},peer]}});
 assert.equal(resultDegree(avoid,grounded.id),'success');
 assert.equal(avoid.snapshot.state.combatants[0].currentHp,100);
 assert.equal(avoid.snapshot.state.combatants[1].currentHp,saved.snapshot.state.combatants[1].currentHp);
 const deadfallDc=bindPublishedAreaHazard(deadfall,board())!.profile.dc;
 const notProne=run({...start,state:{hazard:initialSimpleHazardState(deadfall),combatants:[{...grounded,saves:{...grounded.saves,reflex:deadfallDc-12}}, {...peer,saves:{...peer.saves,reflex:deadfallDc-12}}]}},deadfall);
 assert.equal(resultDegree(notProne,grounded.id),'failure');
}

// Elapsed compiled defenses are neither permanent sheet bonuses nor absent
// just because the save belongs to a hazard. Use the real board clock.
import {activateCompiledEffect as activateHazardDefense,emptyCompiledEffects as emptyHazardEffects,type CompiledEffectDefinition as HazardDefenseDefinition} from '../src/lib/rules/effects/compiledEffects';
{
 const dc=bindPublishedAreaHazard(deadfall,board())!.profile.dc;
 const target={...actor('scout',3,3),saves:{fortitude:0,reflex:dc-12,will:0}};
 const def:HazardDefenseDefinition={source:{id:'spell-effects:hazard-clock-fixture',kind:'spell',name:'Timed save defense',origin:'fixture:clock'},duration:{kind:'origin-start-or-elapsed',rounds:10,seconds:60},members:[{kind:'modifier',id:'spell-effects:hazard-clock-fixture/rule:0',selectors:['reflex'],type:'status',value:1,predicate:{all:[]},requiresEffectTraits:false}]};
 const protectedTarget={...target,compiledEffects:activateHazardDefense(emptyHazardEffects(),def,{id:'hazard-clock-defense',originId:target.id,recipientId:target.id,clock:{kind:'elapsed',nowSeconds:100}})};
 const start:RuleSnapshot<HazardSettlementState>={revision:0,receipts:[],state:{hazard:initialSimpleHazardState(deadfall),combatants:[protectedTarget]}};
 const run=(nowSeconds?:number)=>{
  const g={...board(),...(nowSeconds===undefined?{}:{nowSeconds})};
  const pending=reservePublishedAreaEntry(start,deadfall,g,0,{...entry,transactionId:'timed-defense-entry'})!;
  const result=settlePublishedAreaEntry(pending,deadfall,g,1,{next:()=>.51})!;
  assert.ok(result);
  return result.receipt.events.find(e=>e.type==='check.degree')?.data.degree;
 };
 assert.equal(run(159),'success');
 assert.equal(run(160),'failure');
 assert.equal(run(),'failure');
}

// Hazard damage must use the same elapsed clock as its saving throw.
// The normal reserved entry settles existing compiled damage defenses;
// neither expiry nor an unknown clock can grant permanent immunity.
{
 const target=actor('scout',3,3);
 const damageType=bindPublishedAreaHazard(deadfall,board())!.profile.damageType;
 const def:HazardDefenseDefinition={
  source:{id:'spell-effects:hazard-damage-clock-fixture',kind:'spell',name:'Timed damage defense',origin:'fixture:clock'},
  duration:{kind:'origin-start-or-elapsed',rounds:10,seconds:60},
  members:[{kind:'damage-defense',id:'spell-effects:hazard-damage-clock-fixture/rule:0',defense:'immunity',damageType,value:1}]
 };
 const protectedTarget={...target,compiledEffects:activateHazardDefense(emptyHazardEffects(),def,{id:'hazard-damage-clock-defense',originId:target.id,recipientId:target.id,clock:{kind:'elapsed',nowSeconds:100}})};
 const start:RuleSnapshot<HazardSettlementState>={revision:0,receipts:[],state:{hazard:initialSimpleHazardState(deadfall),combatants:[protectedTarget]}};
 const run=(nowSeconds?:number)=>{
  const g={...board(),...(nowSeconds===undefined?{}:{nowSeconds})};
  const pending=reservePublishedAreaEntry(start,deadfall,g,0,{...entry,transactionId:'timed-damage-defense-entry'})!;
  const result=settlePublishedAreaEntry(pending,deadfall,g,1,{next:()=>0})!;
  assert.ok(result);
  return result.snapshot.state.combatants[0].currentHp;
 };
 assert.equal(run(159),100);
 assert.equal(run(160),96);
 assert.equal(run(),96);
}

// Area Armor is a typed area-save contribution for a real reserved hazard.
{
 const dc=bindPublishedAreaHazard(deadfall,board())!.profile.dc;
 const scout={...actor('scout',3,3),saves:{fortitude:0,reflex:dc-12,will:0}};
 const guard={...actor('guard',3,4),className:'Guardian',level:4,wornArmorCategory:'medium' as const,feats:[classifyImportedFeat('Area Armor','Class',4)]};
 const run=(owner:Combatant)=>{
  const start:RuleSnapshot<HazardSettlementState>={revision:0,receipts:[],state:{hazard:initialSimpleHazardState(deadfall),combatants:[scout,owner]}};
  const pending=reservePublishedAreaEntry(start,deadfall,board(),0,{...entry,transactionId:'area-armor-entry'})!;
  const result=settlePublishedAreaEntry(pending,deadfall,board(),1,{next:()=>.51})!;
  assert.ok(result);
  return result.receipt.events.find(e=>e.type==='check.degree'&&e.targetIds[0]===scout.id)?.data.degree;
 };
 assert.equal(run(guard),'success');
 assert.equal(run({...guard,feats:[]}),'failure');
 assert.equal(run({...guard,wornArmorCategory:'light'}),'failure');
 assert.equal(run({...guard,x:3,y:5}),'failure');
 console.log('Area Armor protects adjacent allies on actual geometric hazard Reflex saves');
}
