import assert from 'node:assert/strict';
import {initializeCombatants,decideEnemyAction} from '../src/lib/combatEngine.ts';
import {applyEnemyRetchChange} from '../src/lib/rules/integration/enemyRetch.ts';
import {planRetch} from '../src/lib/rules/integration/conditionRecoveryActions.ts';
import {INITIAL_SESSION_ONE} from '../src/data/initialCampaign.ts';
import {nativeEnemyDecisionRequest} from '../src/lib/rules/integration/enemyDecisionRequest.ts';
import {applyEnemyEscapeChange} from '../src/lib/rules/integration/enemyEscape.ts';
import {applyEquipmentChange} from '../src/lib/rules/integration/equipmentActions.ts';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData.ts';
import {initialCombatantSnapshot,previewBasicAction,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions.ts';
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
  assert.notEqual(previewBasicAction(failed.snapshot,{...request,id:'retry'},geometry).result?.allowed,true);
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
  assert.notEqual(previewBasicAction(before,request,{...geometry,strike:{...geometry.strike,turnOwnerId:target.id}}).result?.allowed,true);
  const finisherLocked=initialCombatantSnapshot([{...actor,finisherUsed:true},target]);
  assert.notEqual(previewBasicAction(finisherLocked,request,geometry).result?.allowed,true);
  assert.equal(dispatchCombatAction(finisherLocked,request,0,geometry,{next:()=>{throw Error('Locked Escape rolled')}}).snapshot.revision,0);
  console.log('NPC_ESCAPE_EXECUTION source DC, action, MAP, critical failure lock and replay');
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
   assert.notEqual(previewBasicAction(initialCombatantSnapshot([blocked,target]),request,geometry).result?.allowed,true);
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
  assert.notEqual(previewBasicAction(before,request,{...geometry,strike:{...geometry.strike,turnOwnerId:target.id}}).result?.allowed,true);
  console.log('NPC_REGRIP_EXECUTION paid Interact, no fabricated ownership, Grabbed disruption');
 }

 // Retch uses the same recovery result as the existing player/legacy planner,
 // but the transaction, not the condition outcome, owns its one-action debit.
 {
  const encounter=INITIAL_SESSION_ONE.nodes['node-cairnlands-road-combat'].encounter;
  const bodies=initializeCombatants([sheet],encounter,[]);
  const origin=bodies.find(a=>a.sourceEnemyId==='causeway-arbalest'),target={...bodies.find(a=>a.side==='pc'),reactionAvailable:false,conditions:[]};
  const actor={...origin,actionsRemaining:3,attacksThisTurn:1,conditions:[{name:'Sickened',value:2,spellDC:1},{name:'Frightened',value:1}]};
  const tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id}};
  const d=decideEnemyAction(actor,[actor,target],encounter,tileMap,1,[],[],geometry);
  assert.equal(d.type,'retch');
  const request=nativeEnemyDecisionRequest('retch',actor,d);assert.ok(request);
  const before=initialCombatantSnapshot([actor,target]);
  const result=dispatchCombatAction(before,request,0,geometry,{next:()=>0.99});
  assert.equal(result.route.route,'resolver');assert.equal(result.route.result.status,'completed',JSON.stringify(result.route));
  const next=result.snapshot.state.find(a=>a.id===actor.id),legacy=planRetch([actor,target],actor.id,actor.id,20).state.find(a=>a.id===actor.id);
  assert.equal(next.actionsRemaining,2);assert.equal(next.attacksThisTurn,1);
  assert.deepEqual(next.conditions,legacy.conditions);assert.deepEqual(next.conditions,[{name:'Frightened',value:1}]);
  const effect=result.snapshot.receipts.at(-1).changes.find(c=>c.type==='enemy.retch');
  assert.ok(effect);assert.throws(()=>applyEnemyRetchChange([actor,target],{...effect,data:{...effect.data,remaining:99}}));
  assert.deepEqual(dispatchCombatAction(result.snapshot,request,0,geometry,{next:()=>{throw Error('Replay rolled')}}).snapshot,result.snapshot);
  const hard={...actor,conditions:[{name:'Sickened',value:2,spellDC:100}]};
  const failed=dispatchCombatAction(initialCombatantSnapshot([hard,target]),{...request,id:'retch-fail'},0,geometry,{next:()=>0.01});
  assert.equal(failed.route.result.status,'completed');
  assert.equal(failed.snapshot.state[0].actionsRemaining,2);assert.deepEqual(failed.snapshot.state[0].conditions,hard.conditions);
  for(const blocked of [{...actor,side:'pc'},{...actor,actionsRemaining:0},{...actor,conditions:[{name:'Sickened',value:2}]},{...actor,conditions:[...actor.conditions,{name:'Evil Eye',sourceId:target.id}]},{...actor,conditions:[{name:'Sickened',value:2,spellDC:10},{name:'Sickened',value:2,spellDC:12}]}]){
   const snap=initialCombatantSnapshot([blocked,target]),preview=previewBasicAction(snap,request,geometry);
   assert.equal(preview.route,'resolver');assert.equal(preview.result.allowed,false);
   const rejected=dispatchCombatAction(snap,request,0,geometry,{next:()=>{throw Error('Rejected Retch rolled')}});
   assert.equal(rejected.route.route,'resolver');assert.equal(rejected.route.result.status,'rejected');assert.deepEqual(rejected.snapshot,snap);
  }
  console.log('NPC_RETCH_EXECUTION source DC, single action, no MAP, failure and replay');
 }
