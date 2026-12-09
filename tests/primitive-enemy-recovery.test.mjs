import assert from 'node:assert/strict';
import {initializeCombatants,resolveCombatSkillCheck,decideEnemyAction} from '../src/lib/combatEngine.ts';
import {INITIAL_SESSION_ONE} from '../src/data/initialCampaign.ts';
import {nativeEnemyDecisionRequest} from '../src/lib/rules/integration/enemyDecisionRequest.ts';
import {applyEnemyEscapeChange} from '../src/lib/rules/integration/enemyEscape.ts';
import {applyEquipmentChange} from '../src/lib/rules/integration/equipmentActions.ts';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData.ts';
import {initialCombatantSnapshot,previewBasicAction,dispatchCombatAction,resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions.ts';
import {replayRegenerationCheckpoint} from '../src/lib/rules/integration/regenerationCheckpointReplay.ts';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt.ts';
function rejectWithoutRoll(snapshot,request,geometry){
 const preview=previewBasicAction(snapshot,request,geometry);
 assert.equal(preview.route,'resolver');
 assert.equal(preview.result.allowed,false,JSON.stringify(preview.result));
 let rolls=0;
 const result=dispatchCombatAction(snapshot,request,snapshot.revision,geometry,{next:()=>{rolls++;throw Error('Rejected action rolled');}});
 assert.equal(result.route.route,'resolver');
 assert.equal(result.route.result.status,'rejected');
 assert.equal(rolls,0);
 assert.deepEqual(result.snapshot,snapshot);
}
const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',5),name:'Recovery target',attachCompanion:false});

 // Escape uses the existing source-backed restraint, consumes one action and
 // advances MAP on success AND failure; no unconditional condition clearing.
 {
  const encounter=INITIAL_SESSION_ONE.nodes['node-cairnlands-road-combat'].encounter;
  const bodies=initializeCombatants([sheet],encounter,[]);
  const origin=bodies.find(a=>a.sourceEnemyId==='causeway-arbalest'),target={...bodies.find(a=>a.side==='pc'),reactionAvailable:false,conditions:[]};
  const tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:origin.id}};
  const actor={...origin,actionsRemaining:3,attacksThisTurn:0,conditions:[{name:'Immobilized',spellDC:1},{name:'Frightened',value:1}]};
  const request=nativeEnemyDecisionRequest('escape',actor,{type:'escape'});
  assert.ok(request);
  const before=initialCombatantSnapshot([actor,target]);
  rejectWithoutRoll(initialCombatantSnapshot([{...actor,finisherUsed:true},target]),request,geometry);
  const result=dispatchCombatAction(before,request,0,geometry,{next:()=>0.99});
  assert.equal(result.route.route,'resolver');assert.equal(result.route.result.status,'completed',JSON.stringify(result.route));
  const next=result.snapshot.state.find(a=>a.id===actor.id);
  assert.equal(next.actionsRemaining,2);assert.equal(next.attacksThisTurn,1);
  assert.equal(next.conditions.some(c=>c.name==='Immobilized'),false);assert.equal(next.conditions.some(c=>c.name==='Frightened'),true);
  const hard={...actor,conditions:[{name:'Immobilized',spellDC:100}]};
  const failed=dispatchCombatAction(initialCombatantSnapshot([hard,target]),request,0,geometry,{next:()=>0.01});
  assert.equal(failed.route.result.status,'completed');
  const stuck=failed.snapshot.state.find(a=>a.id===actor.id);
  assert.equal(stuck.actionsRemaining,2);assert.equal(stuck.attacksThisTurn,1);assert.equal(stuck.escapeLockedThisTurn,true);assert.equal(stuck.conditions.some(c=>c.name==='Immobilized'),true);
  rejectWithoutRoll(failed.snapshot,{...request,id:'retry'},geometry);
  assert.deepEqual(dispatchCombatAction(result.snapshot,request,0,geometry,{next:()=>{throw Error('Replay rolled')}}).snapshot,result.snapshot);
  const receipt=result.snapshot.receipts.at(-1);
  const change=receipt.changes.find(c=>c.type==='enemy.escape');
  assert.ok(change);assert.throws(()=>applyEnemyEscapeChange([actor,target],{...change,data:{...change.data,dc:2}}));
  assert.throws(()=>applyEnemyEscapeChange([actor,target],{...change,data:{...change.data,total:change.data.total+1}}));
  assert.throws(()=>applyEnemyEscapeChange([actor,target],{...change,source:{...change.source,name:'Forged'}}));
  const prior={...actor,attacksThisTurn:1};
  const priorResult=dispatchCombatAction(initialCombatantSnapshot([prior,target]),{...request,id:'escape-map'},0,geometry,{next:()=>0.99});
  assert.equal(priorResult.route.result.status,'completed');
  const priorChange=priorResult.snapshot.receipts.at(-1).changes.find(c=>c.type==='enemy.escape');
  assert.equal(priorChange.data.total,change.data.total-5);assert.equal(priorResult.snapshot.state.find(a=>a.id===actor.id).attacksThisTurn,2);
  rejectWithoutRoll(before,request,{...geometry,strike:{...geometry.strike,turnOwnerId:target.id}});
  const source={...target,x:actor.x-1,y:actor.y,zFt:actor.zFt};
  const hold={name:'Restrained',sourceId:source.id,holdingReachFt:5};
  const separate={name:'Immobilized',sourceId:'independent-spell',spellDC:20};
  const held={...actor,skills:{...actor.skills,athletics:30,acrobatics:0},conditions:[hold,separate]};
  const live=initialCombatantSnapshot([held,source]);
  const choice=decideEnemyAction(held,live.state,encounter,tileMap,1,[],[],geometry);
  assert.equal(choice.type,'escape');
  const escape=nativeEnemyDecisionRequest('source-hold-escape',held,choice);
  assert.ok(escape);
  const escaped=dispatchCombatAction(live,escape,0,geometry,{next:()=>0.99});
  assert.equal(escaped.route.route,'resolver');assert.equal(escaped.route.result.status,'completed',JSON.stringify(escaped.route));
  const effect=escaped.snapshot.receipts.at(-1).changes.find(c=>c.type==='enemy.escape');
  assert.equal(effect.data.dc,10+resolveCombatSkillCheck(source,'athletics',[]).total);
  assert.deepEqual(escaped.snapshot.state.find(a=>a.id===held.id).conditions,[separate]);
  assert.ok(escaped.snapshot.receipts.at(-1).events.some(e=>e.type==='check.degree'&&e.data.mayStride===true));
  rejectWithoutRoll(initialCombatantSnapshot([{...held,conditions:[{name:'Restrained',sourceId:'absent-holder'}]},source]),{...escape,id:'unknown-dc'},geometry);
  // Critical Escape grants a subordinate Stride (not a Step), with no
  // second action debit. Remaining independent immobilization prevents it.
  const free={...held,actionsRemaining:1,conditions:[hold]},freeSnap=initialCombatantSnapshot([free,source]);
  const retreatRequest=nativeEnemyDecisionRequest('escape-retreat',free,decideEnemyAction(free,freeSnap.state,encounter,tileMap,1,[],[],geometry));
  assert.equal(retreatRequest.choices.escapeStride,true);
  const retreated=dispatchCombatAction(freeSnap,retreatRequest,0,geometry,{next:()=>0.99});
  assert.equal(retreated.route.route,'resolver');assert.equal(retreated.route.result.status,'completed',JSON.stringify(retreated.route));
  const moved=retreated.snapshot.state.find(a=>a.id===free.id);
  assert.equal(moved.actionsRemaining,0);assert.equal(moved.attacksThisTurn,1);
  assert.equal(retreated.snapshot.receipts.at(-1).changes.filter(c=>c.type==='ground.move').length,1);
  assert.ok(retreated.snapshot.receipts.at(-1).events.some(e=>e.type==='movement.leave'&&e.actionId==='basic:stride'));
  assert.ok(retreated.snapshot.receipts.at(-1).events.some(e=>e.type==='movement.enter'&&e.data.spentFt<=5));
  assert.deepEqual(dispatchCombatAction(retreated.snapshot,retreatRequest,0,geometry,{next:()=>{throw Error('Replay rolled')}}).snapshot,retreated.snapshot);
  assert.equal(escaped.snapshot.receipts.at(-1).changes.some(c=>c.type==='ground.move'),false);
  const hardHold={...free,conditions:[{...hold,spellDC:100}]};
  const failedRetreat=dispatchCombatAction(initialCombatantSnapshot([hardHold,source]),{...retreatRequest,id:'escape-no-retreat'},0,geometry,{next:()=>0.01});
  assert.equal(failedRetreat.route.result.status,'completed');
  assert.equal(failedRetreat.snapshot.receipts.at(-1).changes.some(c=>c.type==='ground.move'),false);
  console.log('NPC_ESCAPE_EXECUTION source DC, action, MAP, critical failure lock, subordinate Stride and replay');
 }

 // Abstract single-weapon NPC recovery goes through ordinary paid Interact.
 // Explicit physical ownership is never replaced with this compatibility route.
 {
  const encounter=INITIAL_SESSION_ONE.nodes['node-cairnlands-road-combat'].encounter;
  const bodies=initializeCombatants([sheet],encounter,[]);
  const origin=bodies.find(a=>a.sourceEnemyId==='causeway-arbalest'),target={...bodies.find(a=>a.side==='pc'),reactionAvailable:false,conditions:[]};
  const weapon=origin.weapons.find(w=>w.name==='Crossbow');
  const actor={...origin,heldWeaponHands:undefined,actionsRemaining:3,conditions:[{name:'Disarmed',value:2},{name:'Frightened',value:1}],weapons:[weapon]};
  const tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id}};
  const request=nativeEnemyDecisionRequest('recover',actor,{type:'regrip'});assert.ok(request);
  const before=initialCombatantSnapshot([actor,target]);
  const result=dispatchCombatAction(before,request,0,geometry,{next:()=>0.99});
  assert.equal(result.route.route,'resolver');assert.equal(result.route.result.status,'completed',JSON.stringify(result.route));
  const next=result.snapshot.state.find(a=>a.id===actor.id);
  assert.equal(next.actionsRemaining,2);assert.deepEqual(next.weapons,actor.weapons);
  assert.deepEqual(next.conditions,[{name:'Frightened',value:1}]);assert.equal(next.heldWeaponHands,undefined);
  for(const blocked of [{...actor,side:'pc'},{...actor,heldWeaponHands:{}},{...actor,weapons:[weapon,{...weapon,id:'different'}]},{...actor,conditions:[{name:'Disarmed',value:1}]}]){
   assert.equal(nativeEnemyDecisionRequest('blocked',blocked,{type:'regrip'}),undefined);
   rejectWithoutRoll(initialCombatantSnapshot([blocked,target]),request,geometry);
  }
  assert.deepEqual(dispatchCombatAction(result.snapshot,request,0,geometry,{next:()=>{throw Error('Replay rolled')}}).snapshot,result.snapshot);
  const grabbed={...actor,conditions:[...actor.conditions,{name:'Grabbed',spellDC:15}]};
  const disrupted=dispatchCombatAction(initialCombatantSnapshot([grabbed,target]),{...request,id:'recover-flat-fail'},0,geometry,{next:()=>0.01});
  assert.equal(disrupted.route.route,'resolver');
  const stillDisarmed=disrupted.snapshot.state.find(a=>a.id===actor.id);
  assert.equal(stillDisarmed.actionsRemaining,2);
  assert.equal(stillDisarmed.conditions.some(c=>c.name==='Disarmed'),true);
  assert.equal(disrupted.snapshot.receipts.at(-1).changes.some(c=>c.type==='equipment.change'),false);
  assert.ok(disrupted.snapshot.receipts.at(-1).events.some(e=>e.type==='check.after'&&e.data.kind==='flat'&&e.data.dc===5&&e.data.success===false));
  const change=result.snapshot.receipts.at(-1).changes.find(c=>c.type==='equipment.change');
  assert.ok(change);assert.throws(()=>applyEquipmentChange([actor,target],{...change,source:{...change.source,id:'other'}}));
  assert.throws(()=>applyEquipmentChange([actor,target],{...change,data:{...change.data,weaponId:'not-owned'}}));
  rejectWithoutRoll(before,request,{...geometry,strike:{...geometry.strike,turnOwnerId:target.id}});
  console.log('NPC_REGRIP_EXECUTION paid Interact, no fabricated ownership, Grabbed disruption');
 }

// A critical Escape departure is a real Stride reaction window. Both
// declining and accepting it resume the same paid parent, including save replay.
{
 const encounter={...INITIAL_SESSION_ONE.nodes['node-cairnlands-road-combat'].encounter,id:'escape-reaction-fixture',gridWidth:12,gridHeight:12,terrainTiles:[],ambientLight:'bright'};
 const bodies=initializeCombatants([sheet],encounter,[]);
 const origin=bodies.find(a=>a.sourceEnemyId==='causeway-arbalest');
 const sword={id:'escape-reactive-sword',name:'Sword',attackBonus:20,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:['Agile'],propertyRunes:[]};
 const source={id:'escape-reactor',name:'Reactor',side:'pc',x:4,y:5,zFt:0,level:1,actionsRemaining:3,currentHp:20,maxHp:20,tempHp:0,conditions:[],weapons:[sword],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:true,hasReactiveStrike:true,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:10};
 const actor={...origin,x:5,y:5,zFt:0,actionsRemaining:1,attacksThisTurn:0,currentHp:100,maxHp:100,ac:10,skills:{...origin.skills,athletics:30,acrobatics:0},conditions:[{name:'Restrained',sourceId:source.id,holdingReachFt:5,spellDC:1}]};
 const tileMap=new Map(),base={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id}};
 const grant={recipientId:actor.id,sourceId:'fixture:escape',amount:5,deactivationTypes:['slashing'],activation:'active'};
 const authority={encounterId:encounter.id,grants:[grant],recipientTurnIndices:new Map([[actor.id,1]])};
 const geometry={...base,strike:{...base.strike,regeneration:authority}};
 const initial=initialCombatantSnapshot([actor,source]),request=nativeEnemyDecisionRequest('regen-escape-retreat',actor,{type:'escape',escapeStride:true});
 const pending=dispatchCombatAction(initial,request,0,geometry,{next:()=>0.99});
 assert.ok(pending.snapshot.pending,JSON.stringify(pending.route));
 const saved=JSON.parse(JSON.stringify(pending.snapshot));
 assert.equal(saved.pending.workingState[0].actionsRemaining,0);
 assert.equal(saved.pending.workingState[0].attacksThisTurn,1);
 assert.equal(saved.pending.workingState[0].conditions.length,0);
 assert.equal(saved.pending.workingState[0].x,actor.x);
 const restore=s=>replayRegenerationCheckpoint(encounter.id,initial.state,[grant],{},s,actor.id,1,geometry);
 assert.equal(restore(saved).recipientTurnIndices.get(actor.id),1);
 const prompt=pendingCombatPrompt(saved);
 assert.equal(prompt.choices[0].actionId,'reaction:reactive-strike');
 const decline=combatPromptDecision(prompt,null),accept=combatPromptDecision(prompt,prompt.choices[0].id);
 const declined=resumeCombatAction(saved,decline,saved.revision,geometry,{next:()=>{throw Error('Declined Stride repeated the check')}});
 assert.equal(declined.route.result.status,'completed',JSON.stringify(declined.route));
 assert.equal(declined.snapshot.state[0].actionsRemaining,0);assert.equal(declined.snapshot.state[0].attacksThisTurn,1);
 assert.equal(declined.snapshot.state[0].currentHp,100);
 assert.equal(declined.snapshot.receipts.at(-1).changes.filter(c=>c.type==='enemy.escape').length,1);
 assert.equal(declined.snapshot.receipts.at(-1).changes.filter(c=>c.type==='ground.move').length,1);
 assert.equal(restore(declined.snapshot).committed.size,0);
 const hit=resumeCombatAction(saved,accept,saved.revision,geometry,{next:()=>0.99});
 assert.ok(['completed','disrupted'].includes(hit.route.result.status),JSON.stringify(hit.route));
 assert.ok(hit.snapshot.state.find(a=>a.id===actor.id).currentHp<100);
 assert.equal(hit.snapshot.state.find(a=>a.id===source.id).reactionAvailable,false);
 assert.equal(hit.snapshot.receipts.at(-1).changes.filter(c=>c.type==='enemy.escape').length,1);
 assert.equal(restore(hit.snapshot).committed.get(actor.id)?.suppressions[0].throughTurnEnd,2);
 const low=initialCombatantSnapshot([{...actor,currentHp:1},source]);
 const threatened=dispatchCombatAction(low,{...request,id:'escape-interrupted'},0,base,{next:()=>0.99});
 assert.ok(threatened.snapshot.pending,JSON.stringify(threatened.route));
 const window=pendingCombatPrompt(threatened.snapshot);
 const interrupted=resumeCombatAction(threatened.snapshot,combatPromptDecision(window,window.choices[0].id),threatened.snapshot.revision,base,{next:()=>0.99});
 assert.equal(interrupted.route.result.status,'disrupted',JSON.stringify(interrupted.route));
 const stopped=interrupted.snapshot.state.find(a=>a.id===actor.id);
 assert.equal(stopped.currentHp,0);assert.equal(stopped.x,actor.x);assert.equal(stopped.y,actor.y);
 assert.equal(interrupted.snapshot.receipts.at(-1).changes.filter(c=>c.type==='enemy.escape').length,1);
 assert.equal(interrupted.snapshot.receipts.at(-1).changes.filter(c=>c.type==='ground.move').length,0);
 console.log('NPC_ESCAPE_REACTION pending, decline, accept, disruption, regeneration replay');
}
