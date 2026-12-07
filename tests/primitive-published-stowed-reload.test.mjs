import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import catalog from '../src/data/compendium/runtime-monster-reload.json';
import {readSourcePacks} from '../scripts/audit-content-fidelity.mjs';
import {classifyReloadStock,reviewReloadInventory,physicalStrikeCandidates,representedOptionalGrip,sharedPhysicalWeaponModes,recoverTraitOnlyThrownStrikes} from '../scripts/primitive-reload-stock-wiring.mjs';
import {traitOnlyThrownRange} from '../scripts/build-pf2e-bestiary.mjs';
import {publishedReloadRequest,publishedReloadHistoryIssue,publishedPhysicalWeaponIssue} from '../src/lib/rules/integration/publishedReloadStock.ts';
import {instantiateCreature,lookupCreature} from '../src/lib/bestiary.ts';
import {ownsPhysicalRoot,physicalModeKey,physicalModeGripIssue,physicalModeReady,physicalModeStockIssue,spendPhysicalThrow} from '../src/lib/rules/integration/physicalWeaponModes.ts';
import {initializeCombatants} from '../src/lib/combatEngine.ts';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData.ts';
import {initialCombatantSnapshot,previewBasicAction,dispatchCombatAction,strikeRequest,equipmentRequest} from '../src/lib/rules/integration/basicCombatActions.ts';
import {weaponHands} from '../src/lib/playerEquipmentRules.ts';
import {liveWeaponTraitProfile} from '../src/lib/rules/integration/weaponHistory.ts';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage.ts';

const archive=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
const manifest=JSON.parse(readFileSync(new URL('../data/pf2e-source/manifest.json',import.meta.url),'utf8'));
assert.equal(manifest.revision,catalog.revision);
const roots=readSourcePacks(archive,manifest,['pathfinder-monster-core','pathfinder-monster-core-2','pathfinder-npc-core']);
const strikeCounts=new Map();
for(const root of roots)for(const item of root.items??[])if(item.type==='melee')strikeCounts.set(item.sourceId,(strikeCounts.get(item.sourceId)??0)+1);
const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',5),name:'Stowed reload target',attachCompanion:false});
const cases=catalog.records.filter(r=>r.physicalItems.some(i=>i.strikeId===r.weaponId&&i.initialHands===0));
assert.equal(cases.length,19);
// Exact alias with independently represented optional grip rule pair.
const abbot=roots.find(r=>r.id==='pathfinder-npc-core:oAKCSQ9z2bLTO9sr');assert.ok(abbot);
const cane=abbot.items.find(i=>i.sourceId==='i8T4igNA9npQP3pv');
const alias=physicalStrikeCandidates(abbot,cane);assert.deepEqual(alias.map(i=>i.sourceId),['YS9jVkfYN5LbkJiC']);
assert.deepEqual(alias[0].system.rules.map(r=>r.key),['RollOption','DamageAlteration']);
assert.deepEqual(physicalStrikeCandidates(abbot,{...cane,system:{...cane.system,baseItem:'wrong-base'}}),[]);
assert.deepEqual(physicalStrikeCandidates(abbot,{...cane,system:{...cane.system,damage:{...cane.system.damage,damageType:'fire'}}}),[]);
assert.deepEqual(physicalStrikeCandidates(abbot,{...cane,name:'Griffon Cane (Similar to a Staff)'}),[]);
const abbotCandidate=classifyReloadStock(abbot,abbot.items.find(i=>i.sourceId==='w6s4FoI4lqBRww84'));
const abbotReview=reviewReloadInventory(abbot,abbotCandidate,strikeCounts);
assert.deepEqual(abbotReview.blockers,[]);
assert.equal(representedOptionalGrip(alias[0]),true);
const wrongRule=structuredClone(alias[0]);wrongRule.system.rules[1].value=12;
assert.equal(representedOptionalGrip(wrongRule),false);
const wrongPredicate=structuredClone(alias[0]);wrongPredicate.system.rules[1].predicate.push('other-condition');
assert.equal(representedOptionalGrip(wrongPredicate),false);
const wrongSelector=structuredClone(alias[0]);wrongSelector.system.rules[1].selectors=['damage'];
assert.equal(representedOptionalGrip(wrongSelector),false);
assert.equal(catalog.records.some(r=>r.parentId===abbot.id),true);
// Exact paired modes share one source item. The current compact importer
// drops trait-only thrown range; do not promote either profile by ignoring it.
for(const [parentId,physicalId,meleeId,thrownId] of [
 ['pathfinder-npc-core:FBq4bqtKUBpJUCMU','s67Nnro2zsvUm1Io','WOzz2GaTFiLGMKlV','8qgPSrq5yQ1u9viJ'],
 ['pathfinder-npc-core:MNb1Hjd2gKimnfvV','Q5SFRwPF55cicZ7k','nFYahNWZUkU0gnJ9','6sHclJAOjSOIHd1o'],
]){
 const root=roots.find(r=>r.id===parentId);assert.ok(root);
 const item=root.items.find(i=>i.sourceId===physicalId);
 const candidate=classifyReloadStock(root,root.items.find(i=>i.sourceId==='WFByucZQz0Q9slLk'));
 assert.equal(candidate.stage,'stock-binding-candidate');
 const review=reviewReloadInventory(root,candidate,strikeCounts);
 const modes=review.mapping.find(i=>i.itemId===physicalId).sharedModes;
 assert.equal(modes.rangeIncrementFt,10);
 const recovered=recoverTraitOnlyThrownStrikes(root).filter(row=>row.strikeId===parentId+'/item:'+thrownId);
 assert.equal(recovered.length,1);
 const thrownSource=root.items.find(i=>i.sourceId===thrownId);
 assert.equal(recovered[0].strike.rangeIncrementFt,10);
 assert.equal(recovered[0].strike.isRanged,true);
 assert.equal(recovered[0].strike.attackBonus,thrownSource.system.bonus.value);
 assert.deepEqual(recovered[0].strike.damageComponents,Object.values(thrownSource.system.damageRolls).map(p=>({formula:p.damage,type:p.damageType,category:p.category})));
 assert.equal(recovered[0].productionActivated,false);
 assert.equal(traitOnlyThrownRange({...thrownSource.system,range:{increment:20}}),undefined);
 assert.equal(traitOnlyThrownRange({...thrownSource.system,traits:{value:['thrown-10','thrown-20']}}),undefined);
 assert.equal(traitOnlyThrownRange({...thrownSource.system,traits:{value:['thrown-10','range-increment-20']}}),undefined);
 assert.equal(traitOnlyThrownRange({...thrownSource.system,traits:{value:['thrown-0']}}),undefined);
 assert.deepEqual(modes.modes.map(m=>[m.kind,m.strikeId,m.imported]),[['melee',meleeId,true],['thrown',thrownId,false]]);
 assert.ok(review.blockers.some(b=>b.reason==='shared-physical-weapon-mode-owner'));
 assert.ok(review.blockers.some(b=>b.reason==='missing-runtime-strike-mode'));
 assert.ok(review.blockers.some(b=>b.reason==='global-strike-id-collision'));
 assert.equal(review.physicalItems,undefined);
 assert.equal(catalog.records.some(r=>r.parentId===parentId),false);
 const matches=physicalStrikeCandidates(root,item);
 const wrong=structuredClone(matches);wrong.find(i=>i.sourceId===thrownId).system.traits.value=wrong.find(i=>i.sourceId===thrownId).system.traits.value.map(v=>v==='thrown-10'?'thrown-20':v);
 assert.equal(sharedPhysicalWeaponModes(root,item,wrong,[]),undefined);
 assert.equal(sharedPhysicalWeaponModes(root,item,[...matches,matches[0]],[]),undefined);
 const wrongDamage=structuredClone(matches);Object.values(wrongDamage[0].system.damageRolls)[0].damageType='fire';
 assert.equal(sharedPhysicalWeaponModes(root,item,wrongDamage,[]),undefined);
 // A reviewed source pair has one canonical grip. This fixture uses the
 // recovered exact profile but does not register an unauthorized live root.
 const enemy=instantiateCreature({compendiumId:parentId,id:'mode-fixture',spawnX:1,spawnY:1});
 const encounter={id:'mode:'+parentId,title:'Fixture',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:16,gridHeight:16,terrainTiles:[],pcSpawns:[{x:5,y:1}],ambientLight:'bright',enemies:[enemy]};
 const origin=initializeCombatants([sheet],encounter,[]).find(a=>a.sourceEnemyId==='mode-fixture');
 assert.ok(origin);
 const thrown={...recovered[0].strike,group:'other',propertyRunes:[],loaded:true};
 const melee=origin.weapons.find(w=>w.id===meleeId);assert.ok(melee);
 const owner={...origin,monsterSaveRoot:{revision:catalog.revision,parentId,actorId:origin.id,placementId:origin.sourceEnemyId},
  weapons:[...origin.weapons,thrown],heldWeaponHands:{[meleeId]:1},shieldHeld:false,freeHands:1};
 const binding={parentId,revision:catalog.revision,itemId:physicalId,meleeId,thrownId,quantity:1,explicitGrip:true};
 const clock={encounterId:encounter.id,round:1};
 assert.equal(ownsPhysicalRoot(owner,binding),true);
 assert.equal(physicalModeKey(binding),item.id);
 assert.equal(physicalModeGripIssue(owner,binding),undefined);
 assert.equal(physicalModeStockIssue(owner,binding,clock),undefined);
 assert.equal(physicalModeReady(owner,binding,melee),true);
 assert.equal(physicalModeReady(owner,binding,thrown),true);
 assert.equal(physicalModeReady({...owner,heldWeaponHands:{}},binding,melee),false);
 assert.ok(physicalModeGripIssue({...owner,heldWeaponHands:{[meleeId]:1,[thrownId]:1}},binding));
 assert.ok(physicalModeGripIssue({...owner,heldWeaponHands:{[meleeId]:1,WFByucZQz0Q9slLk:1},shieldHeld:true},binding));
 const foreign={...binding,parentId:parentId==='pathfinder-npc-core:FBq4bqtKUBpJUCMU'?'pathfinder-npc-core:MNb1Hjd2gKimnfvV':'pathfinder-npc-core:FBq4bqtKUBpJUCMU'};
 assert.equal(ownsPhysicalRoot(owner,foreign),false);
 assert.throws(()=>spendPhysicalThrow(owner,foreign,clock));
 assert.throws(()=>spendPhysicalThrow({...owner,weapons:[...owner.weapons,thrown]},binding,clock));
 const spent=spendPhysicalThrow(owner,binding,clock);
 assert.deepEqual(spent.heldWeaponHands,{});
 assert.equal(spent.freeHands,2);
 assert.equal(spent.abilityResources.entries.find(e=>e.key===item.id).uses.length,1);
 assert.equal(physicalModeReady(spent,binding,melee),false);
 assert.equal(physicalModeReady(spent,binding,thrown),false);
 assert.ok(physicalModeStockIssue(spent,binding,clock));
 const forged={...spent,heldWeaponHands:{[meleeId]:1},weapons:spent.weapons.map(w=>w.id===thrownId?{...w,loaded:true}:w)};
 assert.equal(physicalModeReady(forged,binding,melee),false);
 assert.throws(()=>spendPhysicalThrow(forged,binding,clock));
 assert.equal(owner.weapons.find(w=>w.id===thrownId).loaded,true);
 assert.equal(owner.abilityResources,undefined);
}
// Verify the whole pinned low-level recovery cohort, independently of the
// two paired-mode examples. The runtime snapshot must remain unchanged.
const recoveredCohort=roots.filter(r=>r.type==='npc'&&Number.isInteger(r.system?.details?.level?.value)&&r.system.details.level.value<=6).flatMap(recoverTraitOnlyThrownStrikes);
assert.equal(recoveredCohort.length,143);
assert.equal(new Set(recoveredCohort.map(r=>r.strikeId)).size,143);
const recoveredByPack={};
for(const row of recoveredCohort){
 const pack=row.parentId.split(':')[0];recoveredByPack[pack]=(recoveredByPack[pack]??0)+1;
 const runtime=lookupCreature(row.parentId);assert.ok(runtime);
 assert.equal(runtime.strikes.some(s=>s.id===row.strike.id),false,row.strikeId);
 assert.equal(row.strike.isRanged,true);assert.ok(row.strike.rangeIncrementFt>0);
 assert.equal(row.productionActivated,false);
}
assert.deepEqual(recoveredByPack,{'pathfinder-monster-core':39,'pathfinder-monster-core-2':22,'pathfinder-npc-core':82});
console.log('REVIEW_THROWN_SOURCE_RECOVERY '+JSON.stringify({count:recoveredCohort.length,byPack:recoveredByPack,productionActivated:false}));
const verified=[],gripVerified=[];
for(const profile of cases){
 const {parentId,weaponId,carriedId,ammoId,quantity,hands}=profile;
 const root=roots.find(r=>r.id===parentId);assert.ok(root);
 const source=root.items.find(i=>i.sourceId===weaponId),carried=root.items.find(i=>i.sourceId===carriedId);
 const candidate=classifyReloadStock(root,source);
 assert.equal(candidate.stage,'stock-binding-candidate',parentId);
 assert.equal(candidate.initialReadiness,'requires-draw');assert.equal(candidate.requiredHands,hands);
 assert.equal(candidate.weaponId,carried.id);assert.equal(candidate.ammoId,parentId+'/item:'+ammoId);assert.equal(candidate.quantity,quantity);
 assert.equal(roots.flatMap(r=>r.items??[]).filter(i=>i.type==='melee'&&i.sourceId===weaponId).length,1);
 // Do not fabricate free hands or drop ambiguous physical items.
 const physical=root.items.filter(i=>i.type==='weapon'||i.type==='shield'||i.system?.equipped?.carryType==='held');
 assert.deepEqual(profile.physicalItems.map(i=>i.itemId).sort(),physical.map(i=>i.sourceId).sort());
 for(const item of profile.physicalItems){
  const v=physical.find(i=>i.sourceId===item.itemId);assert.equal(v.type,'weapon');
  assert.equal(v.system.quantity,1);
  assert.equal(v.system.equipped.handsHeld,item.initialHands);
  assert.equal(v.system.equipped.carryType,item.initialHands?'held':'worn');
  assert.equal(v.system.usage.value,item.hands===2?'held-in-two-hands':'held-in-one-hand');
  assert.deepEqual(physicalStrikeCandidates(root,v).map(i=>i.sourceId),[item.strikeId]);
 }
 const review=reviewReloadInventory(root,candidate,strikeCounts);
 assert.deepEqual(review.blockers,[],parentId);
 assert.equal(review.productionActivated,false);
 assert.deepEqual([...review.physicalItems].sort((a,b)=>a.itemId.localeCompare(b.itemId)),[...profile.physicalItems].sort((a,b)=>a.itemId.localeCompare(b.itemId)));
 const collision=new Map(strikeCounts);collision.set(weaponId,2);
 assert.ok(reviewReloadInventory(root,candidate,collision).blockers.some(b=>b.reason==='global-strike-id-collision'));
 const altered=structuredClone(root);
 altered.items.push({id:parentId+'/item:fixture-tool',parentId,sourceId:'fixture-tool',name:'Fixture tool',type:'equipment',system:{quantity:1,containerId:null,equipped:{carryType:'held',handsHeld:1},usage:{value:'held-in-one-hand'}}});
 assert.throws(()=>reviewReloadInventory(altered,candidate,strikeCounts),/Stale/);
 const alteredCandidate=classifyReloadStock(altered,source);
 const blocked=reviewReloadInventory(altered,alteredCandidate,strikeCounts);
 assert.ok(blocked.blockers.some(b=>b.reason==='nonweapon-held-item'));
 assert.equal(blocked.physicalItems,undefined);
 const enemy=instantiateCreature({compendiumId:parentId,id:'stowed',spawnX:1,spawnY:1});
 const encounter={id:'stowed:'+parentId,title:'Fixture',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:16,gridHeight:16,terrainTiles:[],pcSpawns:[{x:5,y:1}],ambientLight:'bright',enemies:[enemy]};
 const actors=initializeCombatants([sheet],encounter,[]),origin=actors.find(a=>a.sourceEnemyId==='stowed'),target={...actors.find(a=>a.side==='pc'),reactionAvailable:false,currentHp:1000,maxHp:1000};
 const expected=Object.fromEntries(profile.physicalItems.filter(i=>i.initialHands).map(i=>[i.strikeId,i.initialHands]));
 assert.deepEqual(origin.heldWeaponHands,expected,parentId);
 assert.equal(origin.freeHands,2-Object.values(expected).reduce((n,h)=>n+h,0));assert.equal(origin.shieldHeld,false);
 for(const item of profile.physicalItems){const w=origin.weapons.find(w=>w.id===item.strikeId);assert.ok(w);assert.equal(weaponHands(w),item.hands,parentId);}
 const actor={...origin,actionsRemaining:3,attacksThisTurn:0};
 const tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id}};
 // Independently exercise the actual source optional-grip path, not a
 // synthetic weapon or a new creature-specific damage rule.
 for(const item of profile.physicalItems){
  const pinned=root.items.find(i=>i.sourceId===item.strikeId);
  if(!representedOptionalGrip(pinned))continue;
  const weapon=actor.weapons.find(w=>w.id===item.strikeId);
  const close={...target,x:2,y:1};
  let grip=initialCombatantSnapshot([actor,close]);
  const owner=()=>grip.state.find(a=>a.id===actor.id);
  const act=(id,actionId)=>{
   const req=equipmentRequest(id+':'+parentId,actor.id,actionId,{kind:'weapon',weaponId:weapon.id});
   const result=dispatchCombatAction(grip,req,grip.revision,geometry,{next:()=>{throw Error('Unexpected grip roll');}});
   assert.equal(result.route.route,'resolver',JSON.stringify(result.route));
   assert.equal(result.route.result.status,'completed',JSON.stringify(result.route));
   grip=result.snapshot;
  };
  if(!item.initialHands)act('grip-draw','basic:draw');
  const one=owner(),oneSnapshot=grip;
  assert.equal(one.heldWeaponHands[weapon.id],1);
  assert.equal(publishedPhysicalWeaponIssue(one,weapon),undefined);
  assert.equal(liveWeaponTraitProfile(one,weapon,close.id).normalDie,4);
  act('grip-two','basic:grip-two');
  const two=owner(),twoSnapshot=grip;
  assert.equal(two.actionsRemaining,one.actionsRemaining-1);
  assert.equal(two.heldWeaponHands[weapon.id],2);assert.equal(two.freeHands,0);
  assert.equal(publishedPhysicalWeaponIssue(two,weapon),undefined);
  assert.equal(liveWeaponTraitProfile(two,weapon,close.id).normalDie,8);
  assert.ok(publishedPhysicalWeaponIssue({...two,heldWeaponHands:{...two.heldWeaponHands,[weaponId]:hands}},weapon));
  const damage=(a)=>planStrikeDamage(a,close,weapon,[a,close],1,false,false,false,undefined,sides=>sides).baseDmg;
  assert.equal(damage(two)-damage(one),4);
  const strike=strikeRequest('grip-strike:'+parentId,actor.id,close.id,weapon.id);
  for(const state of [oneSnapshot,twoSnapshot]){
   const p=previewBasicAction(state,strike,geometry);assert.equal(p.route==='resolver'&&p.result.allowed,true,JSON.stringify(p));
   const result=dispatchCombatAction(state,strike,state.revision,geometry,{next:()=>0.01});
   assert.equal(result.route.route,'resolver');assert.equal(result.route.result.status,'completed',JSON.stringify(result.route));
  }
  act('grip-release','basic:release-grip');
  assert.equal(owner().actionsRemaining,two.actionsRemaining);assert.equal(owner().heldWeaponHands[weapon.id],1);
  gripVerified.push({parentId,weaponId:weapon.id});
 }
 let snapshot=initialCombatantSnapshot([actor,target]),actions=3;
 const current=()=>snapshot.state.find(a=>a.id===actor.id);
 const allowed=(request)=>{const p=previewBasicAction(snapshot,request,geometry);return p.route==='resolver'&&p.result.allowed;};
 const take=(request,random={next:()=>{throw Error('Unexpected equipment roll');}})=>{
  assert.equal(allowed(request),true,JSON.stringify({parentId,request,preview:previewBasicAction(snapshot,request,geometry)}));
  const rev=snapshot.revision;
  const result=dispatchCombatAction(snapshot,request,rev,geometry,random);
  assert.equal(result.route.route,'resolver');assert.equal(result.route.result.status,'completed',JSON.stringify(result.route));
  snapshot=result.snapshot;actions--;assert.equal(current().actionsRemaining,actions);
  assert.deepEqual(dispatchCombatAction(snapshot,request,rev,geometry,{next:()=>{throw Error('Replay rolled');}}).snapshot,snapshot);
 };
 const shot=strikeRequest('shot:'+parentId,actor.id,target.id,weaponId);
 const reload=publishedReloadRequest('reload:'+parentId,actor,weaponId);
 const draw=equipmentRequest('draw:'+parentId,actor.id,'basic:draw',{kind:'weapon',weaponId});
 assert.ok(reload);assert.equal(allowed(shot),false);assert.equal(allowed(reload),false);
 const needsStow=origin.freeHands<hands;
 if(needsStow){
  assert.equal(allowed(draw),false);
  for(const sibling of Object.keys(expected))take(equipmentRequest('stow:'+sibling,actor.id,'basic:stow',{kind:'weapon',weaponId:sibling}));
 }
 take(draw);assert.equal(current().heldWeaponHands[weaponId],hands);
 assert.equal(current().weapons.find(w=>w.id===weaponId).loaded,true); // Existing initial-loaded NPC convention, not a source fact.
 assert.equal(current().abilityResources?.entries.some(e=>e.key===candidate.ammoId)??false,false);
 take(shot,{next:()=>0.01});
 assert.equal(current().attacksThisTurn,1);assert.equal(current().weapons.find(w=>w.id===weaponId).loaded,false);
 assert.equal(current().abilityResources.entries.find(e=>e.key===candidate.ammoId).uses.length,1);
 assert.equal(publishedReloadHistoryIssue(snapshot,encounter,1),undefined);
 assert.equal(allowed(strikeRequest('unloaded:'+parentId,actor.id,target.id,weaponId)),false);
 if(actions===0){
  assert.equal(allowed(reload),false);
  // Advance the fixture turn budget explicitly; the ammunition history remains
  // intact. Do not grant an extra action to complete the original turn.
  snapshot={...snapshot,state:snapshot.state.map(a=>a.id===actor.id?{...a,actionsRemaining:3,attacksThisTurn:0}:a)};
  actions=3;geometry.strike.round=2;
 }
 assert.equal(allowed(equipmentRequest('bypass:'+parentId,actor.id,'basic:reload',{kind:'weapon',weaponId})),false);
 take(reload);assert.equal(current().weapons.find(w=>w.id===weaponId).loaded,true);
 assert.equal(current().abilityResources.entries.find(e=>e.key===candidate.ammoId).uses.length,1);
 assert.equal(publishedReloadHistoryIssue(snapshot,encounter,geometry.strike.round),undefined);
 verified.push({parentId,weaponId,needsStow,hands});
}
assert.equal(gripVerified.length,3);
console.log('PUBLISHED_OPTIONAL_GRIP_EXECUTION '+JSON.stringify(gripVerified));
console.log('PUBLISHED_STOWED_RELOAD_EXECUTION '+JSON.stringify({count:verified.length,verified,scope:'Source-acquired grip; paid draw/stow/Strike/Reload, stock and receipt consistency, no complete creature promotion'}));
