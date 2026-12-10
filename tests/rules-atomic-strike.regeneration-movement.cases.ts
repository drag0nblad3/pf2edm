import assert from 'node:assert/strict';
import type {Combatant,GridTile} from '../src/types/pf2e';
import {initialCombatantSnapshot,dispatchCombatAction,resumeCombatAction,moveRequest,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {replayRegenerationCheckpoint} from '../src/lib/rules/integration/regenerationCheckpointReplay';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {executeEndTurn,endTurnRequest} from '../src/lib/rules/integration/nativeTurnBoundary';
import {ancestryFallingDamage} from '../src/lib/ancestryHeritageRules';
import {buildDrownedPactGrandMatTiles,buildAbyssalTrenchApproachFlipMatTiles,buildAbyssalPressureLockColossalMatTiles,buildVeiledMasterClimaxColossalMatTiles} from '../src/data/campaigns/starstone/sessionTwentyEncountersTerrain';
import {tileHazardProfile} from '../src/lib/rules/integration/movementEntryConsequences';
import {planGroundMovement} from '../src/lib/rules/integration/groundMovement';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {hero,enemy,foe,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';

// Exact entry settlement with explicit movement geometry, both direct hazard
// damage and the post-mitigation immunity case. The mover owns regeneration.
{
 const encounter={...geometry.encounter,id:'regen-move-hazard'};
 const tile:GridTile={x:0,y:1,terrain:'hazard',hazardDC:30,hazardDamage:'4',hazardKind:'environmental'};
 const tileMap=new Map([['0,1',tile]]);
 const actor:Combatant={...hero,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0}};
 const other={...enemy,x:5,y:5};
 const grant={recipientId:actor.id,sourceId:'fixture:move-hazard',amount:5,deactivationTypes:['force'],activation:'active' as const};
 const authority={encounterId:encounter.id,grants:[grant],recipientTurnIndices:new Map([[actor.id,1]])};
 const ground={encounter,tileMap,movementConsequences:{encounterLevel:1,hazardsDisabled:false,turnOwnerId:actor.id},strike:{...geometry.strike,encounter,tileMap,regeneration:authority}};
 const request=moveRequest('regen-hazard',actor.id,'stride',0,1,['0,0','0,1']);
 for(const immune of [false,true]){
  const initial=initialCombatantSnapshot([{...actor,immunities:immune?['force']:[]},other]);
  const moved=dispatchCombatAction(initial,request,0,ground,{next:()=>.1});
  assert.ok(moved.route.route==='resolver'&&moved.route.result.status==='completed',JSON.stringify(moved.route));
  const receipt=moved.snapshot.receipts[0];
  assert.equal(receipt.changes.find(c=>c.type==='movement.entry-damage')?.data.regenerationBound,true);
  assert.equal(moved.snapshot.state[0].y,1);
  assert.equal(moved.snapshot.state[0].currentHp,immune?100:92);
  const replay=replayRegenerationCheckpoint(encounter.id,initial.state,[grant],{},JSON.parse(JSON.stringify(moved.snapshot)),actor.id,1,ground);
  assert.deepEqual(replay.committed.get(actor.id)?.suppressions,immune?[]:[{recipientId:actor.id,sourceId:grant.sourceId,throughTurnEnd:2}]);
  const wrong={...moved.snapshot,receipts:[{...receipt,changes:receipt.changes.map(c=>c.type==='movement.entry-damage'?{...c,data:{...c.data,regenerationBound:false}}:c)}]};
  assert.throws(()=>replayRegenerationCheckpoint(encounter.id,initial.state,[grant],{},wrong,actor.id,1,ground),/native receipt differs/);
 }
}

// A genuine departure reaction uses the same typed Strike damage as an
// ordinary attack. Resume retains the grant/slot inventory even if the
// reaction is declined and no regeneration state has yet been created.
{
 const encounter={...geometry.encounter,id:'regen-move-reactive'};
 const actor={...hero,currentHp:100,maxHp:100};
 const grant={recipientId:actor.id,sourceId:'fixture:move-reaction',amount:5,deactivationTypes:['slashing'],activation:'active' as const};
 const authority={encounterId:encounter.id,grants:[grant],recipientTurnIndices:new Map([[actor.id,1]])};
 const ground={...geometry,encounter,strike:{...geometry.strike,encounter,regeneration:authority}};
 const initial=initialCombatantSnapshot([actor,foe]);
 const request=moveRequest('regen-move-reactive',actor.id,'stride',3,0);
 const offered=dispatchCombatAction(initial,request,0,ground,new SeededRandom(42));
 assert.ok(offered.snapshot.pending,JSON.stringify(offered.route));
 const saved=JSON.parse(JSON.stringify(offered.snapshot)) as typeof initial;
 const restore=(s:typeof initial)=>replayRegenerationCheckpoint(encounter.id,initial.state,[grant],{},s,actor.id,1,ground);
 assert.equal(restore(saved).recipientTurnIndices.get(actor.id),1);
 const prompt=pendingCombatPrompt(saved)!;
 assert.equal(prompt.choices[0].actionId,'reaction:reactive-strike');
 const accept=combatPromptDecision(prompt,prompt.choices[0].id),decline=combatPromptDecision(prompt,null);
 const missing={...ground,strike:{...ground.strike,regeneration:undefined}};
 assert.equal(resumeCombatAction(saved,decline,saved.revision,missing,new SeededRandom(1)).snapshot.revision,saved.revision);
 const blocked=resumeCombatAction(saved,decline,saved.revision,{...ground,strike:{...ground.strike,regeneration:{...authority,recipientTurnIndices:new Map([[actor.id,2]])}}},new SeededRandom(1));
 assert.equal(blocked.snapshot.revision,saved.revision);
 const hit=resumeCombatAction(saved,accept,saved.revision,ground,new SeededRandom(1));
 assert.ok(hit.route.route==='resolver'&&hit.route.result.status==='completed',JSON.stringify(hit.route));
 assert.ok(hit.snapshot.state[0].currentHp<100);
 assert.equal(hit.snapshot.receipts[0].changes.find(c=>c.type==='strike.damage')?.data.regenerationBound,true);
 assert.equal(restore(hit.snapshot).committed.get(actor.id)?.suppressions[0].throughTurnEnd,2);
 const plain=resumeCombatAction(saved,decline,saved.revision,ground,new SeededRandom(1));
 assert.ok(plain.route.route==='resolver'&&plain.route.result.status==='completed',JSON.stringify(plain.route));
 assert.equal(plain.snapshot.state[0].currentHp,100);
 assert.equal(restore(plain.snapshot).committed.size,0);
}
console.log('Native regeneration movement hazard, immunity, Reactive Strike and pending authority replay passed.');


// A native damage transaction can move a knocked-out PC immediately before
// the current owner. Replay uses that actually settled order, not the initial
// index list or an untrusted initiative event in the saved history.
{
 const encounter={...geometry.encounter,id:'regen-initiative-shift'};
 const attacker={...enemy,currentHp:100,maxHp:100};
 const knocked={...hero,currentHp:1,maxHp:100};
 const recipient={...enemy,id:'regen-other',x:5,y:5,currentHp:50,maxHp:100};
 const grant={recipientId:recipient.id,sourceId:'fixture:initiative-shift',amount:5,deactivationTypes:['fire'],activation:'active' as const};
 const authority={encounterId:encounter.id,grants:[grant],recipientTurnIndices:new Map([[recipient.id,0]])};
 const ground={...geometry,encounter,strike:{...geometry.strike,encounter,turnOwnerId:attacker.id,regeneration:authority}};
 const initial=initialCombatantSnapshot([attacker,knocked,recipient]);
 const hit=dispatchCombatAction(initial,strikeRequest('regen-initiative-hit',attacker.id,knocked.id,'sword'),0,ground,new SeededRandom(42));
 assert.ok(hit.route.route==='resolver'&&hit.route.result.status==='completed',JSON.stringify(hit.route));
 assert.deepEqual(hit.snapshot.state.map(a=>a.id),[knocked.id,attacker.id,recipient.id]);
 assert.ok(hit.snapshot.state[0].conditions.some(c=>c.name==='Dying'));
 const replay=(s:typeof initial,owner:string,round:number)=>replayRegenerationCheckpoint(encounter.id,initial.state,[grant],{},s,owner,round,ground);
 assert.equal(replay(hit.snapshot,attacker.id,1).recipientTurnIndices.get(recipient.id),0);
 const end=executeEndTurn(hit.snapshot,endTurnRequest('regen-initiative-end',attacker.id),{turnOwnerId:attacker.id,round:1,encounterId:encounter.id,regeneration:authority},hit.snapshot.revision,new SeededRandom(2));
 assert.equal(end.status,'completed',JSON.stringify(end));
 assert.equal(end.snapshot.state[2].currentHp,55);
 assert.equal(replay(end.snapshot,recipient.id,1).recipientTurnIndices.get(recipient.id),1);
 const changed={...end.snapshot,state:[...end.snapshot.state].reverse()};
 assert.throws(()=>replay(changed,recipient.id,1),/committed state differs/);
}
console.log('Regeneration checkpoint replay preserves independently settled Dying initiative reorder.');


// A fall uses its own damage type and heritage mitigation, and must never
// fall through to a legacy movement write in an authority-bound encounter.
{
 const encounter={...geometry.encounter,id:'regen-move-fall'};
 const tile:GridTile={x:0,y:0,terrain:'open',elevationFt:10};
 const tileMap=new Map([['0,0',tile]]);
 const actor={...hero,zFt:10,currentHp:100,maxHp:100};
 const other={...enemy,x:5,y:5};
 const grant={recipientId:actor.id,sourceId:'fixture:move-fall',amount:5,deactivationTypes:['bludgeoning'],activation:'active' as const};
 const authority={encounterId:encounter.id,grants:[grant],recipientTurnIndices:new Map([[actor.id,1]])};
 const ground={encounter,tileMap,movementConsequences:{encounterLevel:1,hazardsDisabled:false,turnOwnerId:actor.id},strike:{...geometry.strike,encounter,tileMap,regeneration:authority}};
 const initial=initialCombatantSnapshot([actor,other]);
 const request=moveRequest('regen-fall',actor.id,'stride',0,1,['0,0','0,1']);
 const legacy=planGroundMovement(initial.state,actor.id,'stride',0,1,{...ground,movementConsequences:undefined},['0,0','0,1']);
 assert.equal(legacy.route,'rejected');
 const moved=dispatchCombatAction(initial,request,0,ground,new SeededRandom(42));
 assert.ok(moved.route.route==='resolver'&&['completed','disrupted'].includes(moved.route.result.status),JSON.stringify(moved.route));
 const expected=ancestryFallingDamage(actor,10);
 assert.ok(expected>0);
 assert.equal(moved.snapshot.state[0].currentHp,100-expected);
 assert.equal(moved.snapshot.state[0].zFt,0);
 assert.ok(moved.snapshot.state[0].conditions.some(c=>c.name==='Prone'));
 const receipt=moved.snapshot.receipts[0];
 assert.ok(receipt.changes.some(c=>c.type==='movement.entry-damage'&&c.data.falling===true&&c.data.regenerationBound===true));
 assert.equal(replayRegenerationCheckpoint(encounter.id,initial.state,[grant],{},moved.snapshot,actor.id,1,ground).committed.get(actor.id)?.suppressions[0].throughTurnEnd,2);
}
console.log('Regeneration movement fall and legacy refusal passed.');

 // Actual authored Session 20 hazards retain their damage type and save.
{
 const builders=[buildAbyssalTrenchApproachFlipMatTiles,buildAbyssalPressureLockColossalMatTiles,buildDrownedPactGrandMatTiles,buildVeiledMasterClimaxColossalMatTiles];
 const types=['fire','bludgeoning','mental','force'];
 for(const [i,build] of builders.entries()){
  const tiles=build().filter(t=>t.terrain==='hazard');
  assert.ok(tiles.length);
  for(const tile of tiles){
   const profile=tileHazardProfile(tile,20)!;
   assert.equal(profile.damageType,types[i]);
   assert.equal(profile.saveType,i===2?'will':'reflex');
   assert.equal(profile.dc,i===3?38:37);
   assert.equal(profile.formula,i===2?'4d10':'4d12');
  }
 }
 const tile:GridTile={...builders[2]().find(t=>t.terrain==='hazard')!,x:0,y:1};
 const encounter={...geometry.encounter,id:'typed-mental-hazard'};
 const tileMap=new Map([['0,1',tile]]);
 const actor:Combatant={...hero,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:-10,will:26},conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const other={...enemy,x:5,y:5};
 const grant={recipientId:actor.id,sourceId:'fixture:typed-hazard',amount:5,deactivationTypes:['mental'],activation:'active' as const};
 const authority={encounterId:encounter.id,grants:[grant],recipientTurnIndices:new Map([[actor.id,1]])};
 const ground={encounter,tileMap,movementConsequences:{encounterLevel:20,hazardsDisabled:false,turnOwnerId:actor.id},strike:{...geometry.strike,encounter,tileMap,regeneration:authority}};
 const request=moveRequest('typed-hazard',actor.id,'stride',0,1,['0,0','0,1']);
 for(const immune of [false,true]){
  const initial=initialCombatantSnapshot([{...actor,immunities:immune?['mental']:[]},other]);
  let draws=0;
  const result=dispatchCombatAction(initial,request,0,ground,{next:()=>{draws++;return .5;}});
  assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
  assert.equal(draws,5);
  const receipt=result.snapshot.receipts[0];
  const save=receipt.events.find(e=>e.type==='check.degree'&&e.actionId==='movement:entry-consequence');
  assert.equal(save?.data.saveType,'will');
  assert.equal(save?.data.degree,'success');
  assert.equal(save?.data.total,37);
  assert.equal(receipt.changes.find(c=>c.type==='movement.entry-damage')?.data.damageType,'mental');
  assert.equal(result.snapshot.state[0].currentHp,immune?100:88);
  const replay=replayRegenerationCheckpoint(encounter.id,initial.state,[grant],{},result.snapshot,actor.id,1,ground);
  assert.equal(replay.committed.get(actor.id)?.suppressions.length??0,immune?0:1);
 }
 const initial=initialCombatantSnapshot([actor,other]);
 for(const invalid of [{...tile,hazardDamage:'4d10 bogus'},{...tile,hazardDamage:'4d10+invalid'},{...tile,hazardDC:0}]){
  const badTiles=new Map([['0,1',invalid]]);
  const bad={...ground,tileMap:badTiles,strike:{...ground.strike,tileMap:badTiles}};
  assert.equal(planGroundMovement(initial.state,actor.id,'stride',0,1,bad,['0,0','0,1']).route,'rejected');
  assert.equal(dispatchCombatAction(initial,request,0,bad,{next:()=>{throw Error('Invalid hazard must not roll');}}).snapshot.revision,0);
 }
}
console.log('Typed authored terrain hazards: actual Session 20 profiles, Will save, mental IWR, regeneration replay and invalid profile refusal passed.');

 // Legacy fallback remains available for safe ground only. Both PCs and
 // enemies must reject a hazardous route before a board can debit or move.
{
 const encounter={...geometry.encounter,id:'native-consequences-only'};
 const tile:GridTile={x:0,y:1,terrain:'hazard',hazardDamage:'2d6 fire',hazardDC:16};
 const tileMap=new Map([['0,1',tile]]);
 const ground={encounter,tileMap};
 for(const side of ['pc','enemy'] as const){
  const actor:Combatant={...hero,side,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0}};
  const other:Combatant={...enemy,side:side==='pc'?'enemy':'pc',x:5,y:5};
  const snapshot=initialCombatantSnapshot([actor,other]);
  assert.equal(planGroundMovement(snapshot.state,actor.id,'stride',0,2,ground,['0,0','0,1','0,2']).route,'rejected');
  assert.equal(dispatchCombatAction(snapshot,moveRequest('missing-authority:'+side,actor.id,'stride',0,2,['0,0','0,1','0,2']),0,ground,{next:()=>{throw Error('No legacy hazard roll');}}).snapshot.revision,0);
  const fleeing:Combatant={...actor,conditions:[{name:'Fleeing'}]};
  const safe={encounter,tileMap:new Map<string,GridTile>()};
  assert.equal(planGroundMovement([fleeing,other],actor.id,'stride',0,1,safe,['0,0','0,1']).route,'legacy');
  assert.equal(planGroundMovement([fleeing,other],actor.id,'stride',0,1,ground,['0,0','0,1']).route,'rejected');
  const active={...ground,movementConsequences:{encounterLevel:1,hazardsDisabled:false,turnOwnerId:actor.id}};
  assert.equal(planGroundMovement(snapshot.state,actor.id,'stride',0,2,active,['0,0','0,1','0,2']).route,'resolver');
  const disabled={...active,movementConsequences:{...active.movementConsequences,hazardsDisabled:true}};
  assert.equal(planGroundMovement([fleeing,other],actor.id,'stride',0,1,disabled,['0,0','0,1']).route,'legacy');
  const fallTiles=new Map<string,GridTile>([['0,0',{x:0,y:0,terrain:'open',elevationFt:10}]]);
  const elevated={...actor,zFt:10};
  assert.equal(planGroundMovement([elevated,other],actor.id,'stride',0,1,{encounter,tileMap:fallTiles},['0,0','0,1']).route,'rejected');
 }
}
console.log('Legacy ground movement cannot bypass native hazard or fall settlement.');

import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {boneScavengerRootId} from '../src/lib/rules/integration/ruggedTravel';
import {applyMovementEntryDamage} from '../src/lib/rules/integration/movementEntryConsequences';
// Movement entry must invoke the same damage-triggered reaction even when
// there is no attacker, Strike, or spell. Replay derives the actual landing
// geometry and consumes exactly the recorded dice.
{
 const tile:GridTile={x:0,y:1,terrain:'hazard',hazardDamage:'1 bludgeoning',hazardDC:30};
 const tileMap=new Map([['0,1',tile]]);
 const enc={...geometry.encounter,id:'bone-armor-terrain',terrainTiles:[tile],pcSpawns:[],enemies:[instantiateCreature({compendiumId:boneScavengerRootId,id:'armor-terrain',spawnX:0,spawnY:0})]};
 const owned=initializeCombatants([],enc,[]).find(c=>c.side==='enemy')!;
 const actor={...owned,x:0,y:0,zFt:0,currentHp:100,maxHp:100,actionsRemaining:3,reactionAvailable:true,saves:{fortitude:0,reflex:0,will:0}};
 const target={...hero,x:1,y:1,zFt:0,currentHp:100,maxHp:100,reactionAvailable:false,saves:{fortitude:0,reflex:-20,will:0}};
 const ground={encounter:enc,tileMap,movementConsequences:{encounterLevel:1,hazardsDisabled:false,turnOwnerId:actor.id},strike:{...geometry.strike,encounter:enc,tileMap,turnOwnerId:actor.id}};
 const req=moveRequest('bone-armor-entry',actor.id,'stride',0,1,['0,0','0,1']);
 for(const immune of [false,true]){
  const initial=initialCombatantSnapshot([{...actor,immunities:immune?['bludgeoning']:[]},target]);
  const moved=dispatchCombatAction(initial,req,0,ground,{next:()=>0.1});
  assert.equal(moved.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(moved.route));
  const receipt=moved.snapshot.receipts.at(-1)!;
  const damage=receipt.changes.find(c=>c.type==='movement.entry-damage')!;
  assert.ok(damage?.data.boneArmor,'source-owned reaction plan must be bound to landed geometry');
  const a=moved.snapshot.state.find(c=>c.id===actor.id)!,t=moved.snapshot.state.find(c=>c.id===target.id)!;
  assert.equal(a.y,1);
  assert.equal(a.reactionAvailable,immune);
  assert.equal(a.currentHp,immune?100:98);
  assert.equal(t.currentHp,immune?100:96);
  assert.equal(receipt.events.some(e=>e.actionId==='creature:bone-armor'&&e.type==='damage.after'&&e.targetIds[0]===target.id),!immune);
  const landed=initial.state.map(c=>c.id===actor.id?{...c,y:1}:c);
  const replay=applyMovementEntryDamage(landed,JSON.parse(JSON.stringify(damage)),undefined,tileMap);
  assert.equal(replay.find(c=>c.id===target.id)?.currentHp,t.currentHp);
  const {boneArmor:omittedPlan,...withoutPlan}=damage.data;
  assert.ok(omittedPlan);
  assert.throws(()=>applyMovementEntryDamage(landed,{...damage,data:withoutPlan},undefined,tileMap),/retaliation plan differs/);
 }
}
console.log('Bone Armor shared damage-triggered retaliation from movement entry and mitigation passed.');
