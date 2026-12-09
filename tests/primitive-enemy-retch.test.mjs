import assert from 'node:assert/strict';
import {initializeCombatants,decideEnemyAction} from '../src/lib/combatEngine.ts';
import {applyEnemyRetchChange} from '../src/lib/rules/integration/enemyRetch.ts';
import {planRetch} from '../src/lib/rules/integration/conditionRecoveryActions.ts';
import {replayRegenerationCheckpoint} from '../src/lib/rules/integration/regenerationCheckpointReplay.ts';
import {INITIAL_SESSION_ONE} from '../src/data/initialCampaign.ts';
import {nativeEnemyDecisionRequest} from '../src/lib/rules/integration/enemyDecisionRequest.ts';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData.ts';
import {initialCombatantSnapshot,previewBasicAction,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions.ts';
const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',5),name:'Recovery target',attachCompanion:false});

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
  for(const blocked of [{...actor,side:'pc'},{...actor,actionsRemaining:0},{...actor,conditions:[{name:'Sickened',value:2}]},{...actor,conditions:[{name:'Sickened',value:2,spellDC:10},{name:'Sickened',value:2,spellDC:12}]}]){
   const snap=initialCombatantSnapshot([blocked,target]),preview=previewBasicAction(snap,request,geometry);
   assert.equal(preview.route,'resolver');assert.equal(preview.result.allowed,false);
   const rejected=dispatchCombatAction(snap,request,0,geometry,{next:()=>{throw Error('Rejected Retch rolled')}});
   assert.equal(rejected.route.route,'resolver');assert.equal(rejected.route.result.status,'rejected');assert.deepEqual(rejected.snapshot,snap);
  }
  // Visible Evil Eye caps recovery at 1, even on a critical success.
  const eye={name:'Evil Eye',sourceId:target.id},sickened={name:'Sickened',value:2,spellDC:1,sourceId:target.id};
  const witch={...target,x:actor.x-1,y:actor.y,zFt:actor.zFt,vision:'darkvision'};
  const cursed={...actor,conditions:[sickened,eye]};
  const bound=dispatchCombatAction(initialCombatantSnapshot([cursed,witch]),{...request,id:'retch-eye'},0,geometry,{next:()=>0.99});
  assert.equal(bound.route.route,'resolver');assert.equal(bound.route.result.status,'completed',JSON.stringify(bound.route));
  const remaining=bound.snapshot.state.find(a=>a.id===actor.id);
  assert.deepEqual(remaining.conditions,[{...sickened,value:1},eye]);
  const receipt=bound.snapshot.receipts.at(-1).changes.find(c=>c.type==='enemy.retch');
  assert.equal(receipt.data.floor,1);
  assert.throws(()=>applyEnemyRetchChange([cursed,witch],receipt));
  assert.throws(()=>applyEnemyRetchChange([cursed,witch],{...receipt,data:{...receipt.data,floor:0}},geometry.strike));
  const still=previewBasicAction(bound.snapshot,{...request,id:'retch-floor'},geometry);
  assert.equal(still.route,'resolver');assert.equal(still.result.allowed,false);
  const blinded={...witch,conditions:[{name:'Blinded'}]};
  const released=dispatchCombatAction(initialCombatantSnapshot([cursed,blinded]),{...request,id:'retch-blind'},0,geometry,{next:()=>0.99});
  assert.equal(released.route.result.status,'completed');
  assert.deepEqual(released.snapshot.state.find(a=>a.id===actor.id).conditions,[eye]);
  // Regeneration-bound encounters journal recovery without changing HP,
  // suppression state or the recipient's turn clock.
  const grant={recipientId:actor.id,sourceId:'fixture:recovery',amount:5,deactivationTypes:['fire'],activation:'active'};
  const authority={encounterId:encounter.id,grants:[grant],recipientTurnIndices:new Map([[actor.id,1]])};
  const ground={...geometry,strike:{...geometry.strike,regeneration:authority}};
  for(const [kind,conditions] of [['retch',actor.conditions],['escape',[{name:'Immobilized',spellDC:1}]],['regrip',[{name:'Disarmed',value:2}]]]){
   const recovering={...actor,conditions,heldWeaponHands:undefined};
   const initial=initialCombatantSnapshot([recovering,target]);
   const req=nativeEnemyDecisionRequest('regen-'+kind,recovering,{type:kind});
   assert.ok(req,kind);
   const settled=dispatchCombatAction(initial,req,0,ground,{next:()=>0.99});
   assert.equal(settled.route.route,'resolver',kind);
   assert.equal(settled.route.result.status,'completed',JSON.stringify(settled.route));
   const after=settled.snapshot.state.find(a=>a.id===actor.id);
   assert.equal(after.actionsRemaining,2,kind);
   assert.equal(after.currentHp,recovering.currentHp,kind);
   assert.deepEqual(after.regenerationState,recovering.regenerationState,kind);
   assert.equal(replayRegenerationCheckpoint(encounter.id,initial.state,[grant],{},settled.snapshot,actor.id,1,ground).committed.size,0,kind);
  }
  console.log('NPC_RETCH_EXECUTION source DC, single action, no MAP, failure, replay, Evil Eye floor and regeneration');
 }
