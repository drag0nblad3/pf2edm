import assert from 'node:assert/strict';
import catalog from '../src/data/compendium/runtime-monster-reload.json';
import pairs from '../src/data/compendium/runtime-monster-physical-modes.json';
import {classifyReloadStock,reviewReloadInventory,physicalStrikeCandidates,sharedPhysicalWeaponModes,recoverTraitOnlyThrownStrikes} from '../scripts/primitive-reload-stock-wiring.mjs';
import {traitOnlyThrownRange,convert} from '../scripts/build-pf2e-bestiary.mjs';
const doc=row=>({_id:row.sourceId,name:row.name,type:row.type,system:row.system,items:row.items?.map(doc)});
import {publishedReloadBinding,publishedReloadHistoryIssue} from '../src/lib/rules/integration/publishedReloadStock.ts';
import {ownsPhysicalRoot,physicalModeKey,physicalModeGripIssue,physicalModeReady,physicalModeStockIssue,spendPhysicalThrow,publishedPhysicalThrowBinding} from '../src/lib/rules/integration/physicalWeaponModes.ts';
import {PICKUP_PHYSICAL,projectExpendedPhysicalCopies,physicalPickupGeometryIssue} from '../src/lib/rules/integration/physicalGroundInventory.ts';
import {instantiateCreature} from '../src/lib/bestiary.ts';
import {initializeCombatants,decideEnemyAction} from '../src/lib/combatEngine.ts';
import {chooseEnemyPickup,chooseEnemyPickupApproach,enemyPickupGeometry,enemyPhysicalLanding} from '../src/lib/rules/integration/enemyPhysicalPickup.ts';
import {nativeEnemyDecisionRequest} from '../src/lib/rules/integration/enemyDecisionRequest.ts';
import {strikeWallRequest} from '../src/lib/rules/integration/battlefieldObjectStrike.ts';
import {wallThrowLanding} from '../src/lib/rules/integration/enemyPhysicalPickup.ts';
import {initialCombatantSnapshot,previewBasicAction,dispatchCombatAction,strikeRequest,equipmentRequest,moveRequest} from '../src/lib/rules/integration/basicCombatActions.ts';

export function verifyPhysicalModes(roots,strikeCounts,sheet){
 const verified=[];
 for(const pair of pairs.records){
  const {parentId,itemId:physicalId,melee:{id:meleeId},thrown:{id:thrownId,rangeIncrementFt:range}}=pair;
  const stock=catalog.records.find(r=>r.parentId===parentId),standalone=pair.initialHands!==undefined;
  assert.equal(!!stock,!standalone,parentId);
  const reloadId=stock?.weaponId;
  const root=roots.find(r=>r.id===parentId);assert.ok(root);
  const item=root.items.find(i=>i.sourceId===physicalId);assert.ok(item);
  const projected=convert(doc(root),root.pack).strikes;
  const modes=sharedPhysicalWeaponModes(root,item,physicalStrikeCandidates(root,item),projected,{allowStack:pair.quantity>1});
  assert.ok(modes,parentId);
  const initialHands=pair.initialHands??0;
  const extras=pair.extraItems??[];
  let otherHeld=Object.fromEntries(extras.filter(i=>i.initialHands).map(i=>[i.profile.id,i.initialHands]));
  let otherHands=Object.values(otherHeld).reduce((n,h)=>n+h,0);
  if(standalone){
   const physical=root.items.filter(i=>i.type==='weapon'||i.type==='shield'||i.system?.equipped?.carryType==='held');
   assert.deepEqual(physical.map(i=>i.sourceId).sort(),[physicalId,...extras.map(i=>i.itemId)].sort());assert.equal(item.system.quantity,pair.quantity);
   for(const extra of extras){
    const carried=physical.find(i=>i.sourceId===extra.itemId),matches=physicalStrikeCandidates(root,carried);
    assert.equal(carried.type,'weapon');assert.equal(carried.system.quantity,1);assert.equal(carried.system.containerId,null);
    assert.equal(carried.system.usage.value,extra.hands===1?'held-in-one-hand':'held-in-two-hands');
    assert.equal(carried.system.equipped.carryType==='worn'?0:carried.system.equipped.handsHeld,extra.initialHands);assert.equal(carried.system.equipped.carryType,extra.initialHands?'held':'worn');
    assert.equal(matches.length,1);assert.equal(matches[0].sourceId,extra.profile.id);assert.equal(strikeCounts.get(extra.profile.id),1);
    assert.deepEqual(extra.profile,JSON.parse(JSON.stringify(projected.find(w=>w.id===extra.profile.id))));
    assert.equal(matches[0].system.description.value,'');assert.equal(matches[0].system.rules.length,0);assert.equal(matches[0].system.attackEffects.value.length,0);
   }
   assert.equal(item.system.containerId,null);assert.equal(item.system.equipped.carryType==='worn'?0:item.system.equipped.handsHeld,initialHands);
   assert.equal(item.system.equipped.carryType,initialHands?'held':'worn');
   assert.equal(strikeCounts.get(meleeId),1);assert.equal(strikeCounts.get(thrownId),1);
  }else{
   const candidate=classifyReloadStock(root,root.items.find(i=>i.sourceId===reloadId));
   assert.equal(candidate.stage,'stock-binding-candidate');
   const review=reviewReloadInventory(root,candidate,strikeCounts),mapping=review.mapping.find(i=>i.itemId===physicalId);
   assert.deepEqual(review.blockers,[],parentId);assert.equal(mapping.approvedModeSupplement,true);
   assert.ok(review.physicalItems.some(i=>i.itemId===physicalId&&i.strikeId===meleeId));
   const wrongCount=new Map(strikeCounts);wrongCount.set(reloadId,(strikeCounts.get(reloadId)??0)+1);
   assert.ok(reviewReloadInventory(root,candidate,wrongCount).blockers.some(b=>b.reason==='global-strike-id-collision'));
  }
  const stripUndefined=o=>JSON.parse(JSON.stringify(o));
  assert.deepEqual(pair.melee,stripUndefined(projected.find(w=>w.id===meleeId)));
  assert.equal(modes.rangeIncrementFt,range);
  const recovered=recoverTraitOnlyThrownStrikes(root).filter(row=>row.strikeId===parentId+'/item:'+thrownId);
  assert.equal(recovered.length,1);
  const thrownSource=root.items.find(i=>i.sourceId===thrownId);
  assert.equal(recovered[0].strike.rangeIncrementFt,range);
  assert.equal(recovered[0].strike.isRanged,true);
  assert.equal(recovered[0].strike.attackBonus,thrownSource.system.bonus.value);
  assert.deepEqual(recovered[0].strike.damageComponents,Object.values(thrownSource.system.damageRolls).map(p=>({formula:p.damage,type:p.damageType,category:p.category})));
  assert.equal(recovered[0].productionActivated,false);
  assert.equal(traitOnlyThrownRange({...thrownSource.system,range:{increment:20}}),undefined);
  assert.equal(traitOnlyThrownRange({...thrownSource.system,traits:{value:['thrown-10','thrown-20']}}),undefined);
  assert.equal(traitOnlyThrownRange({...thrownSource.system,traits:{value:['thrown-10','range-increment-20']}}),undefined);
  assert.equal(traitOnlyThrownRange({...thrownSource.system,traits:{value:['thrown-0']}}),undefined);
  assert.deepEqual(modes.modes.map(m=>[m.kind,m.strikeId,m.imported]),[['melee',meleeId,true],['thrown',thrownId,false]]);
  assert.deepEqual(pair.thrown,stripUndefined(recovered[0].strike));
  const matches=physicalStrikeCandidates(root,item),wrong=structuredClone(matches);
  wrong.find(i=>i.sourceId===thrownId).system.traits.value=wrong.find(i=>i.sourceId===thrownId).system.traits.value.map(v=>v==='thrown-'+range?'thrown-'+(range+5):v);
  assert.equal(sharedPhysicalWeaponModes(root,item,wrong,[],{allowStack:pair.quantity>1}),undefined);
  assert.equal(sharedPhysicalWeaponModes(root,item,[...matches,matches[0]],[],{allowStack:pair.quantity>1}),undefined);
  const wrongDamage=structuredClone(matches);Object.values(wrongDamage[0].system.damageRolls)[0].damageType='fire';
  assert.equal(sharedPhysicalWeaponModes(root,item,wrongDamage,[],{allowStack:pair.quantity>1}),undefined);
  // Actual acquired root and paid canonical draw, no fixture-stamped source.
  const enemy=instantiateCreature({compendiumId:parentId,id:'mode-fixture',spawnX:1,spawnY:1});
  const encounter={id:'mode:'+parentId,title:'Fixture',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:16,gridHeight:16,terrainTiles:[],pcSpawns:[{x:5,y:1}],ambientLight:'bright',enemies:[enemy]};
  const actors=initializeCombatants([sheet],encounter,[]),origin=actors.find(a=>a.sourceEnemyId==='mode-fixture');
  assert.ok(origin);assert.deepEqual(origin.heldWeaponHands,{...otherHeld,...(initialHands?{[meleeId]:1}:{})});assert.equal(origin.freeHands,2-otherHands-initialHands);
  const thrown=origin.weapons.find(w=>w.id===thrownId),melee=origin.weapons.find(w=>w.id===meleeId);assert.ok(melee&&thrown);
  assert.equal(thrown.attackBonus,thrownSource.system.bonus.value);
  if(stock)assert.equal(publishedReloadBinding(origin,reloadId).parentId,parentId);
  const target={...actors.find(a=>a.side==='pc'),x:2,y:1,reactionAvailable:false,currentHp:1000,maxHp:1000};
  const actor={...origin,actionsRemaining:3,attacksThisTurn:0};
  const tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id}};
  let snapshot=initialCombatantSnapshot([actor,target]);
  const allowed=request=>{const p=previewBasicAction(snapshot,request,geometry);return p.route==='resolver'&&p.result.allowed;};
  const take=(request,random={next:()=>{throw Error('Unexpected draw roll');}})=>{
   assert.equal(allowed(request),true,JSON.stringify(previewBasicAction(snapshot,request,geometry)));
   const before=snapshot.revision,result=dispatchCombatAction(snapshot,request,before,geometry,random);
   assert.equal(result.route.route,'resolver');assert.equal(result.route.result.status,'completed',JSON.stringify(result.route));
   snapshot=result.snapshot;assert.deepEqual(dispatchCombatAction(snapshot,request,before,geometry,{next:()=>{throw Error('Replay rolled');}}).snapshot,snapshot);
  };
  const meleeRequest=strikeRequest('melee:'+parentId,actor.id,target.id,meleeId),thrownBase=strikeRequest('throw:'+parentId,actor.id,target.id,thrownId);
  const landing=enemyPhysicalLanding(actor,thrown,target,geometry);
  if(standalone){
   assert.deepEqual(landing,{x:2,y:1,zFt:0});
   assert.equal(enemyPhysicalLanding(actor,thrown,{...target,zFt:15},geometry),undefined);
   assert.deepEqual(nativeEnemyDecisionRequest('throw:'+parentId,actor,{type:'strike',weapon:thrown,targetId:target.id,groundLanding:landing}),{...thrownBase,choices:{...thrownBase.choices,groundLanding:landing}});
  }
  const thrownRequest=pair.quantity>1?nativeEnemyDecisionRequest('throw:'+parentId,actor,{type:'strike',weapon:thrown,targetId:target.id,groundLanding:landing}):thrownBase;
  const draw=equipmentRequest('draw-mode:'+parentId,actor.id,'basic:draw',{kind:'weapon',weaponId:meleeId});
  assert.equal(allowed(meleeRequest),!!initialHands);assert.equal(allowed(thrownRequest),!!initialHands);
  assert.equal(allowed(equipmentRequest('alias-draw:'+parentId,actor.id,'basic:draw',{kind:'weapon',weaponId:thrownId})),false);
  if(!initialHands&&otherHands===2){
   assert.equal(allowed(draw),false);
   const twoHand=extras.find(i=>i.initialHands===2);assert.ok(twoHand);
   take(equipmentRequest('stow-before-stack:'+parentId,actor.id,'basic:stow',{kind:'weapon',weaponId:twoHand.profile.id}));
   assert.equal(snapshot.state.find(a=>a.id===actor.id).actionsRemaining,2);
   otherHeld={};otherHands=0;
   snapshot={...snapshot,state:snapshot.state.map(a=>a.id===actor.id?{...a,actionsRemaining:3}:a)};
  }
  if(!initialHands)take(draw);
  else assert.equal(allowed(draw),false);
  const owner=snapshot.state.find(a=>a.id===actor.id);assert.equal(owner.actionsRemaining,2+initialHands);assert.deepEqual(owner.heldWeaponHands,{...otherHeld,[meleeId]:1});
  const binding={parentId,revision:catalog.revision,itemId:physicalId,meleeId,thrownId,quantity:pair.quantity,explicitGrip:true};
  const clock={encounterId:encounter.id,round:1};
  assert.deepEqual(publishedPhysicalThrowBinding(owner),binding);
  assert.equal(ownsPhysicalRoot(owner,binding),true);assert.equal(physicalModeKey(binding),item.id);
  assert.equal(physicalModeGripIssue(owner,binding),undefined);assert.equal(physicalModeStockIssue(owner,binding,clock),undefined);
  assert.equal(physicalModeReady(owner,binding,melee),true);assert.equal(physicalModeReady(owner,binding,thrown),true);
  for(const extra of extras){
   const id=extra.profile.id;
   const held=!!owner.heldWeaponHands[id];
   assert.equal(allowed(equipmentRequest('extra:'+parentId,actor.id,held?'basic:stow':'basic:draw',{kind:'weapon',weaponId:id})),held||owner.freeHands>=extra.hands);
   assert.equal(publishedPhysicalThrowBinding({...owner,weapons:owner.weapons.map(w=>w.id===id?{...w,attackBonus:w.attackBonus+1}:w)}),undefined);
  }
  assert.equal(physicalModeReady({...owner,heldWeaponHands:{}},binding,melee),false);
  assert.ok(physicalModeGripIssue({...owner,heldWeaponHands:{[meleeId]:1,[thrownId]:1}},binding));
  assert.ok(physicalModeGripIssue({...owner,heldWeaponHands:{[meleeId]:1,[reloadId]:1},shieldHeld:true},binding));
  const foreign={...binding,parentId:parentId==='pathfinder-npc-core:FBq4bqtKUBpJUCMU'?'pathfinder-npc-core:MNb1Hjd2gKimnfvV':'pathfinder-npc-core:FBq4bqtKUBpJUCMU'};
  assert.equal(ownsPhysicalRoot(owner,foreign),false);assert.throws(()=>spendPhysicalThrow(owner,foreign,clock));
  assert.throws(()=>spendPhysicalThrow({...owner,weapons:[...owner.weapons,thrown]},binding,clock));
  assert.equal(publishedPhysicalThrowBinding({...owner,weapons:owner.weapons.map(w=>w.id===thrownId?{...w,attackBonus:w.attackBonus+1}:w)}),undefined);
  const spent=spendPhysicalThrow(owner,binding,clock);
  assert.deepEqual(spent.heldWeaponHands,otherHeld);assert.equal(spent.freeHands,2-otherHands);
  assert.equal(spent.abilityResources.entries.find(e=>e.key===item.id).uses.length,1);
  assert.equal(physicalModeReady(spent,binding,melee),false);assert.equal(physicalModeReady(spent,binding,thrown),false);
  assert.equal(!!physicalModeStockIssue(spent,binding,clock),pair.quantity===1);
  const forged={...spent,heldWeaponHands:{[meleeId]:1},weapons:spent.weapons.map(w=>w.id===thrownId?{...w,loaded:true}:w)};
  if(pair.quantity===1){assert.equal(physicalModeReady(forged,binding,melee),false);assert.throws(()=>spendPhysicalThrow(forged,binding,clock));}
  assert.equal(owner.weapons.find(w=>w.id===thrownId).loaded,true);assert.equal(owner.abilityResources,undefined);
  take(meleeRequest,{next:()=>0.01});
  const afterMelee=snapshot.state.find(a=>a.id===actor.id);
  assert.equal(afterMelee.actionsRemaining,1+initialHands);assert.equal(afterMelee.abilityResources,undefined);
  assert.equal(physicalModeReady(afterMelee,binding,thrown),true);
  assert.equal(allowed({...thrownRequest,id:'bad-landing:'+parentId,choices:{...thrownRequest.choices,groundLanding:{x:-1,y:1,zFt:0}}}),false);
  { // Thrown at a wall of the map, it leaves the hand, is counted, and lies at the wall's foot to be picked up.
   const wall={x:actor.x,y:actor.y+2,terrain:'wall',label:'Interior Timber Partition'},walled={...encounter,terrainTiles:[...(encounter.terrainTiles??[]),wall]},tiles=new Map([...tileMap,[wall.x+','+wall.y,wall]]);
   const g={...geometry,encounter:walled,tileMap:tiles,strike:{...geometry.strike,encounter:walled,tileMap:tiles}},owner=snapshot.state.find(a=>a.id===actor.id);
   const foot=wallThrowLanding(owner,owner.weapons.find(w=>w.id===thrownId),{x:wall.x,y:wall.y},g),throwAt=strikeWallRequest('wall:'+parentId,actor.id,wall.x,wall.y,3,thrownId);
   const thrownAt=dispatchCombatAction(snapshot,foot?{...throwAt,choices:{...throwAt.choices,groundLanding:{...foot}}}:throwAt,snapshot.revision,g,{next:()=>0.5});
   assert.equal(thrownAt.route.result?.status,'completed',parentId+JSON.stringify(thrownAt.route));
   assert.deepEqual(thrownAt.snapshot.state.find(a=>a.id===actor.id).heldWeaponHands,otherHeld);
   assert.equal(publishedReloadHistoryIssue(thrownAt.snapshot,walled,1),undefined);
   const lying=projectExpendedPhysicalCopies(thrownAt.snapshot,walled,1);assert.equal(lying.length,1);
   assert.deepEqual(lying[0].landing,foot??null);if(standalone)assert.deepEqual([foot?.x,foot?.y],[wall.x,wall.y-1]);
  }
  take(thrownRequest,{next:()=>0.01});
  const afterThrow=snapshot.state.find(a=>a.id===actor.id);
  assert.equal(afterThrow.actionsRemaining,initialHands);assert.equal(afterThrow.attacksThisTurn,2);
  assert.deepEqual(afterThrow.heldWeaponHands,otherHeld);assert.equal(afterThrow.freeHands,2-otherHands);
  assert.equal(afterThrow.abilityResources.entries.find(e=>e.key===item.id).uses.length,1);
  assert.equal(snapshot.receipts.at(-1).changes.filter(c=>c.type==='strike.physical-throw').length,1);
  assert.equal(publishedReloadHistoryIssue(snapshot,encounter,1),undefined);
  const copies=projectExpendedPhysicalCopies(snapshot,encounter,1);assert.equal(copies.length,1);assert.equal(copies[0].sourceItemId,item.id);assert.equal(copies[0].ordinal,1);
  assert.deepEqual(copies[0].landing,pair.quantity>1?{x:2,y:1,zFt:0}:null);
  assert.equal(!!physicalPickupGeometryIssue(afterThrow,copies[0],encounter,tileMap),pair.quantity===1);
  assert.ok(physicalPickupGeometryIssue({...afterThrow,x:12,y:12},copies[0],encounter,tileMap));
  assert.ok(publishedReloadHistoryIssue(snapshot,undefined,1));
  const erased=structuredClone(snapshot);erased.receipts.at(-1).changes=erased.receipts.at(-1).changes.filter(c=>c.type!=='strike.physical-throw');
  assert.ok(publishedReloadHistoryIssue(erased,encounter,1));
  snapshot={...snapshot,state:snapshot.state.map(a=>a.id===actor.id?{...a,actionsRemaining:3}:a)};
  assert.equal(allowed({...meleeRequest,id:'spent-melee:'+parentId}),false);
  assert.equal(allowed({...thrownRequest,id:'spent-throw:'+parentId}),false);
  assert.equal(allowed({...draw,id:'spent-draw:'+parentId}),pair.quantity>1);
  if(pair.quantity>1){
   const forgedGrip={...snapshot,state:snapshot.state.map(a=>a.id===actor.id?{...a,heldWeaponHands:{[meleeId]:1},freeHands:1}:a)};
   assert.ok(publishedReloadHistoryIssue(forgedGrip,encounter,1));
   for(let n=2;n<=pair.quantity;n++){
    assert.equal(allowed({...thrownRequest,id:'without-draw:'+n}),false);
    take({...draw,id:'draw-stack:'+parentId+':'+n});
    assert.equal(publishedReloadHistoryIssue(snapshot,encounter,1),undefined);
    const erasedDraw=structuredClone(snapshot);erasedDraw.receipts.at(-1).changes=erasedDraw.receipts.at(-1).changes.filter(c=>c.type!=='equipment.change');
    assert.ok(publishedReloadHistoryIssue(erasedDraw,encounter,1));
    take({...thrownRequest,id:'throw-stack:'+parentId+':'+n},{next:()=>0.01});
    const next=snapshot.state.find(a=>a.id===actor.id);
    assert.equal(next.actionsRemaining,1);assert.equal(next.abilityResources.entries.find(e=>e.key===item.id).uses.length,n);
    assert.equal(next.weapons.find(w=>w.id===thrownId).loaded,n<pair.quantity);
    assert.deepEqual(next.heldWeaponHands,otherHeld);assert.equal(publishedReloadHistoryIssue(snapshot,encounter,1),undefined);
    const ground=projectExpendedPhysicalCopies(snapshot,encounter,1);assert.equal(ground.length,n);assert.equal(new Set(ground.map(c=>c.id)).size,n);assert.deepEqual(ground.map(c=>c.ordinal),Array.from({length:n},(_,i)=>i+1));
    snapshot={...snapshot,state:snapshot.state.map(a=>a.id===actor.id?{...a,actionsRemaining:3,attacksThisTurn:0}:a)};
   }
   assert.equal(allowed({...draw,id:'exhausted:'+parentId}),false);
   const beforeGround=projectExpendedPhysicalCopies(snapshot,encounter,1),selected=beforeGround[0];
   const exhausted=snapshot.state.find(a=>a.id===actor.id);
   const projected=enemyPickupGeometry(snapshot,exhausted,geometry);
   const candidate=chooseEnemyPickup(exhausted,snapshot.state,projected);
   assert.equal(candidate?.type,'pickup',parentId);assert.equal(candidate.groundItemId,selected.id);
   assert.equal(chooseEnemyPickup(exhausted,snapshot.state,geometry),undefined);
   const distant={...exhausted,x:12,y:12};
   assert.equal(chooseEnemyPickup(distant,snapshot.state.map(a=>a.id===distant.id?distant:a),projected),undefined);
   // Isolated recovery approach from a square outside reach.
   const approaching={...exhausted,x:4,y:1};
   const approachSnapshot={...snapshot,state:snapshot.state.map(a=>a.id===approaching.id?approaching:a)};
   const approachGeometry=enemyPickupGeometry(approachSnapshot,approaching,geometry);
   assert.equal(chooseEnemyPickup(approaching,approachSnapshot.state,approachGeometry),undefined);
   const approach=chooseEnemyPickupApproach(approaching,approachSnapshot.state,approachGeometry);
   assert.equal(approach?.type,'move',parentId);
   assert.equal(chooseEnemyPickupApproach(approaching,approachSnapshot.state,geometry),undefined);
   const immobilized={...approaching,conditions:[{name:'Immobilized',spellDC:15}]};
   assert.equal(chooseEnemyPickupApproach(immobilized,approachSnapshot.state.map(a=>a.id===immobilized.id?immobilized:a),approachGeometry),undefined);
   const move=decideEnemyAction(approaching,approachSnapshot.state,encounter,tileMap,1,[],[],approachGeometry);
   assert.deepEqual(move,approach);
   const stepped=dispatchCombatAction(approachSnapshot,moveRequest('recover-approach:'+parentId,actor.id,'stride',move.destX,move.destY),approachSnapshot.revision,geometry,{next:()=>0.5});
   assert.equal(stepped.route.route,'resolver');assert.equal(stepped.route.result.status,'completed',JSON.stringify(stepped.route));
   const moved=stepped.snapshot.state.find(a=>a.id===actor.id);
   assert.equal(moved.actionsRemaining,2);
   const movedGeometry=enemyPickupGeometry(stepped.snapshot,moved,geometry);
   assert.equal(movedGeometry.physicalGroundCopies.length,beforeGround.length);
   const collect=decideEnemyAction(moved,stepped.snapshot.state,encounter,tileMap,1,[],[],movedGeometry);
   assert.equal(collect.type,'pickup');
   const collected=dispatchCombatAction(stepped.snapshot,nativeEnemyDecisionRequest('recover-after-approach:'+parentId,moved,collect),stepped.snapshot.revision,geometry,{next:()=>0.5});
   assert.equal(collected.route.route,'resolver');assert.equal(collected.route.result.status,'completed',JSON.stringify(collected.route));
   assert.equal(collected.snapshot.state.find(a=>a.id===actor.id).actionsRemaining,1);
   assert.equal(projectExpendedPhysicalCopies(collected.snapshot,encounter,1).length,beforeGround.length-1);
   assert.equal(publishedReloadHistoryIssue(collected.snapshot,encounter,1),undefined);
   // Two Strides followed by a distinct paid pickup; a 5-ft speed forces
   // the lookahead even though the ground copy itself is unchanged.
   const slow={...exhausted,x:5,y:1,speedFt:5};
   let journey={...snapshot,state:snapshot.state.map(a=>a.id===slow.id?slow:a)};
   for(let step=0;step<3;step++){
    const active=journey.state.find(a=>a.id===slow.id),g=enemyPickupGeometry(journey,active,geometry);
    const choice=decideEnemyAction(active,journey.state,encounter,tileMap,1,[],[],g);
    assert.equal(choice.type,step<2?'move':'pickup',parentId);
    const req=step<2?moveRequest('slow-recovery:'+parentId+':'+step,active.id,'stride',choice.destX,choice.destY):nativeEnemyDecisionRequest('slow-recovery:'+parentId+':'+step,active,choice);
    const result=dispatchCombatAction(journey,req,journey.revision,geometry,{next:()=>0.5});
    assert.equal(result.route.route,'resolver');assert.equal(result.route.result.status,'completed',JSON.stringify(result.route));
    journey=result.snapshot;
    assert.equal(journey.state.find(a=>a.id===slow.id).actionsRemaining,2-step);
    assert.equal(projectExpendedPhysicalCopies(journey,encounter,1).length,beforeGround.length-(step===2?1:0));
   }
   assert.equal(publishedReloadHistoryIssue(journey,encounter,1),undefined);
   const decision=decideEnemyAction(exhausted,snapshot.state,encounter,tileMap,1,[],[],projected);
   assert.equal(decision.type,'pickup',parentId);
   const pickup=nativeEnemyDecisionRequest('pickup:'+parentId,exhausted,decision);
   assert.deepEqual(pickup,equipmentRequest('pickup:'+parentId,actor.id,PICKUP_PHYSICAL,{kind:'weapon',weaponId:meleeId,groundItemId:selected.id}));
   assert.equal(allowed({...pickup,id:'unknown-pickup:'+parentId,choices:{...pickup.choices,groundItemId:'foreign'}}),false);
   take(pickup);const recoveredOwner=snapshot.state.find(a=>a.id===actor.id);
   assert.equal(recoveredOwner.actionsRemaining,2);assert.equal(recoveredOwner.abilityResources.entries.find(e=>e.key===item.id).uses.length,pair.quantity);
   assert.equal(recoveredOwner.weapons.find(w=>w.id===thrownId).loaded,true);assert.equal(projectExpendedPhysicalCopies(snapshot,encounter,1).length,pair.quantity-1);
   assert.equal(allowed({...pickup,id:'duplicate-pickup:'+parentId}),false);
   const erasedPickup=structuredClone(snapshot);erasedPickup.receipts.at(-1).changes=erasedPickup.receipts.at(-1).changes.filter(c=>c.type!=='equipment.change');
   assert.ok(publishedReloadHistoryIssue(erasedPickup,encounter,1));
   take({...thrownRequest,id:'rethrow:'+parentId},{next:()=>0.01});
   const again=projectExpendedPhysicalCopies(snapshot,encounter,1),reused=again.find(c=>c.id===selected.id);
   assert.equal(again.length,pair.quantity);assert.ok(reused);assert.notEqual(reused.dropId,selected.dropId);assert.equal(reused.ordinal,selected.ordinal);
   assert.equal(snapshot.state.find(a=>a.id===actor.id).abilityResources.entries.find(e=>e.key===item.id).uses.length,pair.quantity);
   assert.equal(publishedReloadHistoryIssue(snapshot,encounter,1),undefined);
  }
  verified.push({parentId,physicalId,meleeId,thrownId});
 }
 assert.equal(verified.length,44);
 console.log('PUBLISHED_PHYSICAL_MODE_EXECUTION '+JSON.stringify(verified));
}
