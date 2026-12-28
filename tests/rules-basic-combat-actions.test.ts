import {unsettledStationaryReactors} from '../src/lib/rules/integration/stationaryMoveReactions';
import './rules-social-skill-actions.cases';
import './rules-athletics-maneuvers.cases';
import './movement-presentation.cases';
import './battle-map-presentation.cases';
import './combat-feedback.cases';
import './rules-ground-movement-consequences.cases';
import {movementSuppressesReactions} from '../src/lib/rules/integration/legacyReactiveStrike';
import {projectChargeFirstStride} from '../src/lib/rules/integration/combatTargetingPreview';
import {previewSpellTargetPick} from '../src/lib/rules/integration/boardActionPlanning';
import {buildBoardEffectAreas} from '../src/lib/rules/integration/boardEffectPreview';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {previewMovementRoute,visiblePlanningTarget} from '../src/lib/rules/integration/boardActionPlanning';
import { equipmentRequest, dispatchCombatAction } from '../src/lib/rules/integration/basicCombatActions';
import { planEquipmentAction } from '../src/lib/rules/integration/equipmentActions';
import { combatConditionCandidates, combatStatusPenalty, combatStatusBonus } from '../src/lib/rules/integration/combatConditionModifiers';
import { combatContextOptions } from '../src/lib/rules/integration/combatContextOptions';
import { getEffectiveAttackBonus, isOffGuardAgainst } from '../src/lib/combatEngine';
import { combatActionRestrictions, combatConditionOptions, projectCombatConditions } from '../src/lib/rules/integration/combatConditionProjection';
import { canOfferReaction } from '../src/lib/playerRules';
import { planGroundMovement } from '../src/lib/rules/integration/groundMovement';
import { computeReachableCells, buildTileMap } from '../src/lib/combatEngine';
import type { CombatEncounterData, GridTile } from '../src/types/pf2e';
import { reactiveStrikeCandidates } from '../src/lib/rules/integration/legacyReactiveStrike';
import { playerActionPayment, playerTurnActions } from '../src/lib/playerRules';
import type { WeaponAttack } from '../src/types/pf2e';
import assert from 'node:assert/strict';
import type { Combatant } from '../src/types/pf2e';
import { initialCombatantSnapshot, updateLegacyCombatants, previewBasicAction, executeBasicAction, resumeCombatAction, shieldRequest, standRequest, moveRequest } from '../src/lib/rules/integration/basicCombatActions';
import { tickConditionDurations } from '../src/lib/combatEngine';
import { computeMAP, evaluateDegreeOfSuccess } from '../src/lib/pf2eRules';
const base = { id:'hero', name:'Hero', side:'pc', actionsRemaining:3, reactionAvailable:true, conditions:[],
  shieldHeld:true, shield:{name:'Steel shield',acBonus:2,hardness:5,maxHp:20,currentHp:20},
  quickenedAction:true } as unknown as Combatant;
const request=shieldRequest('tx','hero');
const initial=initialCombatantSnapshot([base]);
const preview=previewBasicAction(initial,request);
assert.equal(preview.route,'resolver');
assert.ok(preview.route==='resolver' && preview.result.allowed);
assert.equal(initial.state[0].actionsRemaining,3);
const done=executeBasicAction(initial,request,0);
assert.equal(done.revision,1);
assert.equal(done.state[0].actionsRemaining,2);
assert.equal(done.state[0].quickenedAction,true);
assert.equal(done.state[0].reactionAvailable,true);
assert.equal(done.receipts.length,1);
import {CONDITION_TRANSITION} from '../src/lib/rules/integration/conditionTransitionDefinitions';
import {mutate as replayBasicChange} from '../src/lib/rules/integration/basicCombatState';
const raisedReceipt=done.receipts[0].changes.filter(c=>c.type===CONDITION_TRANSITION);
assert.equal(raisedReceipt.length,1);
assert.equal(raisedReceipt[0].data.actionId,'basic:raise-shield');
assert.throws(()=>replayBasicChange([base],{...raisedReceipt[0],source:{...raisedReceipt[0].source,id:'forged'}}));
assert.throws(()=>replayBasicChange([base],{...raisedReceipt[0],data:{...raisedReceipt[0].data,effectId:'forged'}}));
assert.deepEqual(done.state[0].conditions,[{name:'Shield Raised',durationRounds:1,expiresOnId:'hero',expiresAt:'start',value:undefined}]);
assert.equal(executeBasicAction(done,request,0),done);
assert.equal(executeBasicAction(done,shieldRequest('duplicate','hero'),1),done);
const unrelated=tickConditionDurations(done.state,['enemy'],'start');
assert.equal(unrelated.combatants[0].conditions.length,1);
const expired=updateLegacyCombatants(done,s=>tickConditionDurations(s,['hero'],'start').combatants);
assert.equal(expired.state[0].conditions.length,0);
assert.equal(expired.revision,2);
assert.equal(executeBasicAction(expired,shieldRequest('stale','hero'),1),expired);
const roundtrip=JSON.parse(JSON.stringify(expired));
assert.equal(executeBasicAction(roundtrip,request,0),roundtrip);
for (const patch of [
  {actionsRemaining:0}, {shieldHeld:false}, {shield:undefined},
  {shield:{...base.shield!,currentHp:10}}, {conditions:[{name:'Unconscious'}]},
]) {
  const state=initialCombatantSnapshot([{...base,...patch} as Combatant]);
  const p=previewBasicAction(state,request);
  assert.ok(p.route==='resolver'&&!p.result.allowed);
  assert.equal(executeBasicAction(state,request,0),state);
}
const tandem=initialCombatantSnapshot([{...base,actionsRemaining:0,tandemBonusAction:true}]);
const tandemDone=executeBasicAction(tandem,request,0);
assert.equal(tandemDone.revision,1);
assert.equal(tandemDone.state[0].tandemBonusAction,false);
assert.equal(tandemDone.state[0].quickenedAction,true);
const enemy=initialCombatantSnapshot([{...base,side:'enemy'}]);
assert.equal(executeBasicAction(enemy,request,0).state[0].actionsRemaining,2);
const eidolon=initialCombatantSnapshot([{...base,actionsRemaining:0,companionKind:'eidolon',masterCombatantId:'master'}, {...base,id:'master'}]);
const shared=executeBasicAction(eidolon,request,0);
assert.equal(shared.state[1].actionsRemaining,2);
assert.equal(shared.state[0].conditions.length,1);
assert.equal(shared.state[1].conditions.length,0);
// Live legacy callers must use canonical trait and numerical semantics.
assert.equal(computeMAP(1,['Agile']),-4);
assert.equal(computeMAP(1,['not-agile']),-5);
assert.equal(computeMAP(2,['agile'],true),-4);
assert.equal(computeMAP(2,[],true),-6);
assert.equal(evaluateDegreeOfSuccess(20,5,15),'failure');
assert.equal(evaluateDegreeOfSuccess(1,25,15),'success');
console.log('Production basic-action pilot checks passed.');

// Standing is a Move action, not eligible for a Strike/Stride-only extra action.
const prone=initialCombatantSnapshot([{...base,conditions:[{name:'Prone'}],actionsRemaining:1}]);
const stand=standRequest('stand-tx','hero');
const stood=executeBasicAction(prone,stand,0);
assert.equal(stood.revision,1);
assert.equal(stood.state[0].actionsRemaining,0);
assert.equal(stood.state[0].quickenedAction,true);
assert.equal(stood.state[0].conditions.length,0);
assert.equal(stood.receipts[0].changes.filter(c=>c.type===CONDITION_TRANSITION).length,1);
assert.equal(executeBasicAction(stood,stand,0),stood);
for(const name of ['Grabbed','Restrained','Immobilized','Stunned','Unconscious'] as const){
 const blocked=initialCombatantSnapshot([{...base,conditions:[{name:'Prone'},{name}]}]);
 const p=previewBasicAction(blocked,stand);
 assert.ok(p.route==='resolver'&&!p.result.allowed,name);
 assert.equal(executeBasicAction(blocked,stand,0),blocked);
}
// Fleeing and Confused creatures may still Stand (Player Core conditions).
for(const name of ['Fleeing','Confused'] as const){
 const compelled=initialCombatantSnapshot([{...base,conditions:[{name:'Prone'},{name}]}]);
 const after=executeBasicAction(compelled,stand,0);
 assert.equal(after.revision,1,name);
 assert.deepEqual(after.state[0].conditions.map(c=>c.name),[name]);
}
const enemyProne=initialCombatantSnapshot([{...prone.state[0],side:'enemy'}]);
assert.equal(executeBasicAction(enemyProne,stand,0).state[0].conditions.length,0);

const short={id:'short',isRanged:false,reachFt:5,attackBonus:10} as WeaponAttack;
const long={id:'long',isRanged:false,reachFt:10,attackBonus:8} as WeaponAttack;
const subject={...base,x:0,y:0,zFt:0};
const foe={...base,id:'enemy',side:'enemy' as const,x:2,y:0,zFt:0,hasReactiveStrike:true,weapons:[short,long]};
const ally={...foe,id:'ally',side:'ally' as const};
const reactors=reactiveStrikeCandidates(subject,subject,[subject,foe,ally],'stationary',()=>true);
assert.equal(reactors.length,1);
assert.equal(reactors[0].weapon.id,'long');
// Standing opens its reaction window when it is over: the mover is already on
// its feet, a critical hit has nothing to disrupt, and a decline costs nothing.
{
 const claw={id:'claw',name:'Claw',group:'brawling',isRanged:false,reachFt:5,attackBonus:10,damageDice:1,damageDie:6,damageBonus:2,damageType:'slashing',reload:0,traits:['Unarmed'],propertyRunes:[]} as unknown as WeaponAttack;
 const saves={fortitude:5,reflex:5,will:5};
 const riser={...subject,conditions:[{name:'Prone'}],actionsRemaining:2,quickenedAction:false,currentHp:50,maxHp:50,tempHp:0,level:4,ac:15,weapons:[],saves} as Combatant;
 const watcher={...foe,x:1,weapons:[claw],reactionAvailable:true,level:4,ac:15,saves} as Combatant;
 const board={gridWidth:8,gridHeight:8,ambientLight:'bright'} as CombatEncounterData,tileMap=new Map();
 const g={encounter:board,tileMap,strike:{encounter:board,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:riser.id,defensiveWindows:true,outcomeWindows:true}};
 const top={next:()=>0.999},request=standRequest('stand-window',riser.id);
 const opened=dispatchCombatAction(initialCombatantSnapshot([riser,watcher]),request,0,g,top).snapshot;
 assert.deepEqual(opened.pending?.choices.map(c=>c.actionId),['reaction:reactive-strike']);
 assert.deepEqual(opened.pending!.workingState.find(c=>c.id===riser.id)!.conditions,[]);
 const answer=(choiceId:string|null)=>resumeCombatAction(structuredClone(opened),{id:'answer',transactionId:request.id,windowId:opened.pending!.windowId,choiceId},opened.revision,g,top).snapshot;
 const actor=(s:typeof opened,id:string)=>s.state.find(c=>c.id===id)!;
 const struck=answer(opened.pending!.choices[0].id),declined=answer(null);
 assert.equal(struck.receipts[0].status,'completed');
 assert.ok(actor(struck,riser.id).currentHp<50);
 for(const s of [struck,declined])assert.deepEqual([actor(s,riser.id).conditions.length,actor(s,riser.id).actionsRemaining],[0,1]);
 assert.deepEqual([struck,declined].map(s=>actor(s,watcher.id).reactionAvailable),[false,true]);
 assert.deepEqual(unsettledStationaryReactors(struck.receipts[0].events),[],'the board must not Strike again');
 const alone=dispatchCombatAction(initialCombatantSnapshot([riser]),request,0,g,top).snapshot.receipts[0];
 assert.ok(!alone.events.some(e=>e.data.window),'an uneventful Stand keeps its old receipt');
 // An effect on a hit that has no rules here yet does not cost the foe its reaction.
 assert.ok(dispatchCombatAction(initialCombatantSnapshot([riser,{...watcher,weapons:[{...claw,attackEffects:['unmigrated-effect']}]} as Combatant]),request,0,g,top).snapshot.pending);
 // A Strike the resolver cannot run is named for the board, never dropped.
 const unknown={...watcher,weapons:[{...claw,traits:['unmigrated-trait']}]} as Combatant;
 const left=dispatchCombatAction(initialCombatantSnapshot([riser,unknown]),request,0,g,top).snapshot;
 assert.ok(!left.pending);
 assert.deepEqual(unsettledStationaryReactors(left.receipts[0].events),[watcher.id]);
 assert.equal(unsettledStationaryReactors(executeBasicAction(initialCombatantSnapshot([riser,watcher]),request,0).receipts[0].events),undefined,'no encounter authority');
}
assert.equal(reactiveStrikeCandidates(subject,subject,[foe],'stationary',()=>false).length,0);
assert.equal(reactiveStrikeCandidates(subject,subject,[{...foe,reactionAvailable:false}],'manipulate',()=>true).length,0);
assert.deepEqual(playerActionPayment(0,true,true,1,'stride',['stride','strike']),{regularCost:0,useQuickened:true,useTandem:false});
assert.deepEqual(playerActionPayment(0,true,true,1,'ordinary'),{regularCost:0,useQuickened:false,useTandem:true});
assert.equal(playerActionPayment(0,true,true,2,'stride'),null);
assert.deepEqual(playerTurnActions(1,2,true),{regular:2,quickened:false});
console.log('Stand, shared resources and reaction eligibility checks passed.');

const mover={...base,x:0,y:0,zFt:0,speedFt:25,conditions:[{name:'Taking Cover' as const},{name:'Quickened' as const,extraActions:['stride','strike']}]};
const geometry={encounter:{gridWidth:8,gridHeight:8} as CombatEncounterData,tileMap:buildTileMap([])};
const movement=initialCombatantSnapshot([mover]);
const step=moveRequest('step','hero','step',1,0);
const stepped=executeBasicAction(movement,step,0,geometry);
assert.equal(stepped.revision,1);
assert.equal(stepped.state[0].x,1);
assert.equal(stepped.state[0].actionsRemaining,2);
assert.equal(stepped.state[0].quickenedAction,true);
assert.deepEqual(stepped.state[0].conditions,mover.conditions.filter(c=>c.name==='Quickened'));
assert.equal(stepped.receipts[0].events.filter(e=>e.type==='movement.leave').length,1);
assert.equal(executeBasicAction(stepped,step,0,geometry),stepped);
const stride=moveRequest('stride','hero','stride',3,0);
const strode=executeBasicAction(movement,stride,0,geometry);
assert.equal(strode.state[0].x,3);
assert.equal(strode.state[0].actionsRemaining,3);
assert.equal(strode.state[0].quickenedAction,false);
assert.equal(strode.receipts[0].events.filter(e=>e.type==='movement.leave').length,3);
assert.equal(executeBasicAction(movement,moveRequest('far','hero','stride',7,7),0,geometry),movement);
assert.equal(executeBasicAction(movement,step,0),movement);
const nearFoe={...foe,x:1,y:1};
const threatened=initialCombatantSnapshot([mover,nearFoe]);
assert.equal(planGroundMovement(threatened.state,'hero','stride',3,0,geometry).route,'legacy');
assert.equal(executeBasicAction(threatened,stride,0,geometry),threatened);
assert.equal(planGroundMovement(threatened.state,'hero','step',1,0,geometry).route,'resolver');
const hazardGeometry={...geometry,tileMap:buildTileMap([{x:1,y:0,terrain:'hazard'} as GridTile])};
assert.equal(planGroundMovement(movement.state,'hero','step',1,0,hazardGeometry).route,'rejected');
const ledgeGeometry={...geometry,tileMap:buildTileMap([{x:0,y:0,elevationFt:10} as GridTile])};
assert.equal(planGroundMovement(movement.state,'hero','step',1,0,ledgeGeometry).route,'rejected');
const corridor={encounter:{gridWidth:4,gridHeight:1} as CombatEncounterData,tileMap:ledgeGeometry.tileMap};
const route=computeReachableCells({...mover,zFt:10},corridor.encounter,corridor.tileMap,[mover],'stride').get('3,0');
assert.deepEqual(route?.path,['0,0','1,0','2,0','3,0']);
assert.equal(route?.dropFt,10);
console.log('Ground movement integration passed.');

const scoped={...base,conditions:[{name:'Grabbed' as const,sourceId:'grappler'},{name:'Off-Guard' as const,vsId:'observer'}]};
assert.equal(projectCombatConditions(scoped)[0].sourceId,'grappler');
assert.deepEqual(combatConditionOptions(scoped),['self:condition:grabbed','self:condition:immobilized','self:condition:off-guard']);
const observerOnly={...base,conditions:[{name:'Off-Guard' as const,vsId:'observer'}]};
assert.deepEqual(combatConditionOptions(observerOnly),[]);
assert.deepEqual(combatConditionOptions(observerOnly,'observer'),['self:condition:off-guard']);
assert.deepEqual(combatConditionOptions(observerOnly,'other'),[]);
assert.ok(combatActionRestrictions(scoped,{id:'stride',traits:['move']}).some(r=>r.condition==='immobilized'));
assert.equal(combatActionRestrictions(scoped,{id:'strike',traits:['attack']}).length,0);
const restrained={...foe,conditions:[{name:'Restrained' as const}]};
assert.ok(combatActionRestrictions(restrained,{id:'strike',traits:['attack']}).some(r=>r.condition==='restrained'));
assert.equal(combatActionRestrictions(restrained,{id:'escape',traits:['attack']}).length,0);
assert.equal(reactiveStrikeCandidates(subject,subject,[restrained],'departure',()=>true).length,0);
assert.equal(reactiveStrikeCandidates(subject,subject,[{...foe,conditions:[{name:'Grabbed'}]}],'departure',()=>true).length,1);
assert.equal(canOfferReaction({...base,conditions:[{name:'Petrified'}]}),false);
for(const name of ['Grabbed','Restrained','Immobilized','Prone','Stunned','Petrified'] as const){
 const blocked=initialCombatantSnapshot([{...mover,conditions:[{name}]}]);
 assert.equal(planGroundMovement(blocked.state,'hero','stride',1,0,geometry).route,'rejected',name);
 assert.equal(executeBasicAction(blocked,step,0,geometry),blocked,name);
}
console.log('Shared inherited condition restrictions, scoped options and reaction eligibility passed.');

const penalized={...base,conditions:[{name:'Frightened' as const,value:1},{name:'Sickened' as const,value:2},{name:'Clumsy' as const,value:3},{name:'Enfeebled' as const,value:4},{name:'Courageous' as const},{name:'Blessed' as const}]};
assert.equal(combatStatusPenalty(penalized,'attack-melee'),4);
assert.equal(combatStatusPenalty(penalized,'attack-melee','dex'),3);
assert.equal(combatStatusPenalty(penalized,'damage-str'),4);
assert.equal(combatStatusPenalty(penalized,'ac'),3);
assert.equal(combatStatusBonus(penalized,'attack'),1);
assert.equal(combatStatusPenalty({...base,conditions:[{name:'Frightened',value:1},{name:'Frightened',value:3}]},'will'),3);
assert.ok(combatConditionCandidates(penalized,'attack-melee').some(m=>m.source==='enfeebled'&&m.value===-4));
assert.equal(isOffGuardAgainst({...base,conditions:[{name:'Confused'}]},null,[]).offGuard,true);
const ranged={id:'bow',name:'Bow',traits:['volley 30'],isRanged:true,rangeIncrementFt:60,attackBonus:10,attackAttribute:'dex',reload:0} as WeaponAttack;
const bowActor={...base,x:0,y:0,zFt:0,weapons:[ranged],attacksThisTurn:0,heldWeaponHands:{bow:1},conditions:[{name:'Prone' as const}]};
const near={...base,id:'target',x:2,y:0,zFt:0,conditions:[{name:'Off-Guard' as const,vsId:base.id}]};
const far={...near,x:13};
assert.equal(getEffectiveAttackBonus(bowActor,ranged,near,0).bonus,6);
assert.equal(getEffectiveAttackBonus(bowActor,ranged,near,0,{ignoreCircumstancePenalties:true}).bonus,8);
assert.equal(getEffectiveAttackBonus(bowActor,ranged,far,0,{ignoreCircumstancePenalties:true}).bonus,8);
assert.equal(getEffectiveAttackBonus(bowActor,ranged,far,1,{ignoreCircumstancePenalties:true}).bonus,3);
const projection=combatContextOptions(bowActor,near,'bow');
assert.ok(projection.options.includes('weapon:trait:volley'));
assert.ok(projection.options.includes('weapon:grip:1'));
assert.ok(projection.options.includes('target:condition:off-guard'));
assert.ok(projection.options.includes('self:condition:prone'));
assert.ok(!combatContextOptions(bowActor,near,'unknown').options.some(o=>o.startsWith('weapon:')));
assert.ok(!combatContextOptions({...bowActor,weapons:[{...ranged,traits:['volley 30','not-a-known-trait']}]},near,'bow').options.some(o=>o.startsWith('weapon:')));
console.log('Shared numerical condition candidates, untyped attack penalties and trusted weapon/target context passed.');

const pistol={id:'pistol',name:'Pistol',isRanged:true,reload:1,loaded:false,traits:[],handsRequired:1,attackHands:1} as unknown as WeaponAttack;
const holder={...mover,weapons:[pistol],shieldHeld:false,heldWeaponHands:{},freeHands:2,conditions:[]};
const equipment=initialCombatantSnapshot([holder]);
const draw=equipmentRequest('draw','hero','basic:draw',{kind:'weapon',weaponId:pistol.id});
const reload=equipmentRequest('reload','hero','basic:reload',{kind:'weapon',weaponId:pistol.id});
const noRoll={next:()=>{throw Error('Unexpected roll')}};
assert.equal(previewBasicAction(equipment,draw,geometry).route,'resolver');
const drawn=dispatchCombatAction(equipment,draw,0,geometry,noRoll).snapshot;
assert.equal(drawn.state[0].heldWeaponHands?.pistol,1);
assert.equal(drawn.state[0].actionsRemaining,2);
assert.equal(drawn.state[0].quickenedAction,true);
assert.equal(equipment.state[0].heldWeaponHands?.pistol,undefined);
assert.equal(dispatchCombatAction(drawn,draw,1,geometry,noRoll).snapshot.revision,1);
const loaded=dispatchCombatAction(drawn,reload,1,geometry,noRoll).snapshot;
assert.equal(loaded.state[0].weapons[0].loaded,true);
assert.equal(loaded.state[0].actionsRemaining,1);
const shieldHolder={...holder,shieldHeld:true,conditions:[{name:'Shield Raised' as const}]};
const shieldStowed=dispatchCombatAction(initialCombatantSnapshot([shieldHolder]),equipmentRequest('stow','hero','basic:stow',{kind:'shield'}),0,geometry,noRoll).snapshot;
assert.equal(shieldStowed.state[0].shieldHeld,false);
assert.equal(shieldStowed.state[0].conditions.length,0);
const grabbed=initialCombatantSnapshot([{...holder,conditions:[{name:'Grabbed'}]}]);
const failed=dispatchCombatAction(grabbed,draw,0,geometry,{next:()=>0}).snapshot;
assert.equal(failed.receipts[0].status,'disrupted');
assert.equal(failed.state[0].actionsRemaining,2);
assert.equal(failed.state[0].heldWeaponHands?.pistol,undefined);
const succeeded=dispatchCombatAction(grabbed,draw,0,geometry,{next:()=>0.5}).snapshot;
assert.equal(succeeded.state[0].heldWeaponHands?.pistol,1);
assert.equal(planEquipmentAction([{...holder,conditions:[{name:'Restrained'}]}],'hero','basic:draw',{kind:'weapon',weaponId:pistol.id},geometry).route,'rejected');
assert.equal(planEquipmentAction([holder,{...foe,x:1,y:0}],'hero','basic:draw',{kind:'weapon',weaponId:pistol.id},geometry).route,'legacy');
console.log('Transactional equipment actions, hand state and manipulate disruption passed.');

// Hidden Step is a native movement transaction without a detection reset.
const hiddenStepActor={...mover,conditions:[{name:'Hidden' as const,vsId:'observer'},{name:'Undetected' as const,vsId:'other'}]};
const hiddenStep=initialCombatantSnapshot([hiddenStepActor]);
assert.equal(planGroundMovement(hiddenStep.state,'hero','step',1,0,geometry).route,'resolver');
assert.equal(planGroundMovement(hiddenStep.state,'hero','stride',1,0,geometry).route,'legacy');
const hiddenMoved=executeBasicAction(hiddenStep,step,0,geometry);
assert.equal(hiddenMoved.state[0].x,1);assert.deepEqual(hiddenMoved.state[0].conditions,hiddenStepActor.conditions);
assert.equal(hiddenMoved.state[0].actionsRemaining,2);

assert.equal(playerActionPayment(0,true,false,1,'ordinary',null)?.useQuickened,true);
assert.equal(playerActionPayment(0,true,false,1,'ordinary',['strike']),null);
assert.equal(playerActionPayment(0,true,false,2,'ordinary',null),null);

// A drawn route must be the route paid for and traversed, never a shortest-path substitution.
{
 const drawn=['0,0','0,1','1,1','2,0'];
 const p=planGroundMovement(movement.state,'hero','stride',2,0,geometry,drawn);
 assert.equal(p.route,'resolver');
 if(p.route!=='resolver')throw Error('Expected legal drawn path');
 assert.deepEqual(p.path,drawn);assert.equal(p.cost,15);
 const r=moveRequest('drawn-route','hero','stride',2,0,drawn);
 const preview=previewBasicAction(movement,r,geometry);
 assert.ok(preview.route==='resolver'&&preview.result.allowed);
 assert.equal(movement.state[0].x,0);assert.equal(movement.state[0].actionsRemaining,3);
 const done=executeBasicAction(movement,r,0,geometry);
 assert.equal(done.state[0].x,2);
 assert.equal(done.receipts[0].events.filter(e=>e.type==='movement.enter').length,3);
 for(const invalid of [['0,0','2,0'],['1,0','2,0'],['0,0','1,0','0,0','2,0'],['0,0','1,0'],['0,0','0,1','0,2','1,2','2,2','2,1','2,0']]){
   assert.equal(planGroundMovement(movement.state,'hero','stride',2,0,geometry,invalid).route,'rejected');
   assert.equal(executeBasicAction(movement,moveRequest('bad-route','hero','stride',2,0,invalid),0,geometry),movement);
 }
}

// Read-only planning uses the same route allowance and observer knowledge boundary.
{
 const actor={...mover,conditions:[],diagonalStepsThisTurn:0};
 const tiles=buildTileMap([{x:1,y:0,terrain:'difficult'},{x:2,y:0,terrain:'hazard',hazardKind:'environmental'},{x:3,y:0,terrain:'hazard',hazardKind:'trap'}]);
 const state=[actor],before=JSON.stringify(state),path=['0,0','1,0','2,0','3,0'];
 const cell=computeReachableCells(actor,geometry.encounter,tiles,state,'stride',undefined,false,path).get('3,0')!;
 assert.ok(cell);const p=previewMovementRoute(actor,'stride',cell,state,tiles);
 assert.equal(movementAllowanceFt(actor,state,'stride'),25);
 assert.equal(p.distanceFt,15);assert.equal(p.costFt,20);assert.equal(p.extraFt,5);assert.equal(p.remainingFt,5);
 assert.deepEqual(p.warnings.map(w=>w.key),['2,0']);
 assert.equal(previewMovementRoute(actor,'stride',cell,state,tiles,true).warnings.length,0);
 assert.equal(JSON.stringify(state),before);
 const unseen={...foe,conditions:[{name:'Undetected' as const,vsId:actor.id}]};
 assert.equal(visiblePlanningTarget(actor,unseen),false);
 assert.equal(visiblePlanningTarget(actor,{...unseen,conditions:[{name:'Hidden',vsId:actor.id}]}),true);
 assert.equal(visiblePlanningTarget(actor,{...unseen,conditions:[{name:'Undetected',vsId:'different-observer'}]}),true);
}

// Persistent effects follow the live owner and do not expose enemy-only aura details.
{
 const aura={...mover,x:2,y:2,conditions:[{name:'Bless Aura' as const,auraRadiusFt:10,durationRounds:2,sourceId:mover.id}]};
 const hiddenAura={...aura,id:'enemy-aura',side:'enemy' as const,conditions:[{name:'Bane Aura' as const,auraRadiusFt:10,sourceId:'enemy-aura'}]};
 const areas=buildBoardEffectAreas([aura,hiddenAura],geometry.encounter,geometry.tileMap,[]);
 assert.equal(areas.length,1);assert.ok(areas[0].cells.includes('2,2'));assert.equal(areas[0].duration,'2 rounds');
 assert.equal(buildBoardEffectAreas([aura,hiddenAura],geometry.encounter,geometry.tileMap,[],true).length,2);
 assert.ok(buildBoardEffectAreas([{...aura,x:5,y:5}],geometry.encounter,geometry.tileMap,[])[0].cells.includes('5,5'));
 assert.equal(buildBoardEffectAreas([{...aura,conditions:[{...aura.conditions[0],durationRounds:0}]}],geometry.encounter,geometry.tileMap,[]).length,0);
}

// Route suppression is one policy, and a second Stride inherits diagonal parity.
{
 const actor={...mover,conditions:[],diagonalStepsThisTurn:0};
 assert.equal(movementSuppressesReactions(actor,'step',5),true);
 const mobile={...actor,level:2,feats:[{name:'Mobility',level:2}]} as unknown as Combatant;
 assert.equal(movementSuppressesReactions(mobile,'stride',10),true);
 assert.equal(movementSuppressesReactions(mobile,'stride',15),false);
 assert.equal(movementSuppressesReactions({...mobile,level:1},'stride',10),false);
 const first=projectChargeFirstStride(actor,{x:1,y:1},geometry.encounter,geometry.tileMap,[actor])!;
 assert.equal(first.actor.diagonalStepsThisTurn,1);
 const cell=computeReachableCells(first.actor,geometry.encounter,geometry.tileMap,[first.actor],'stride',undefined,false,['1,1','2,2']).get('2,2')!;
 assert.equal(cell.cost,10);assert.equal(previewMovementRoute(first.actor,'sudden_charge',cell,[first.actor],geometry.tileMap).distanceFt,10);
 const caster={...actor,level:1};
 const target={...foe,x:2,y:0};
 const spell={name:'Force Barrage',rank:1,actions:'variable',ruleStatus:'automated'} as unknown as import('../src/types/pf2e').SpellEntry;
 const before=JSON.stringify(caster);
 const pick=previewSpellTargetPick(caster,spell,2,target,[],[caster,target],60,geometry.encounter,geometry.tileMap);
 assert.ok(pick.ok&&pick.targetIds?.length===1);
 const next=previewSpellTargetPick(caster,spell,2,target,[target.id],[caster,target],60,geometry.encounter,geometry.tileMap);
 assert.ok(next.ok&&next.targetIds?.length===2);
 assert.equal(previewSpellTargetPick(caster,spell,2,target,[target.id,target.id],[caster,target],60,geometry.encounter,geometry.tileMap).ok,false);
 assert.equal(JSON.stringify(caster),before);
}

