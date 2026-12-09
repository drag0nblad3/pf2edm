import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import catalog from '../src/data/compendium/runtime-monster-reload.json';
import {fileURLToPath} from 'node:url';
import {readSourcePacks} from '../scripts/audit-content-fidelity.mjs';
import {classifyReloadStock} from '../scripts/primitive-reload-stock-wiring.mjs';
import {publishedReloadSources,publishedReloadRequest,publishedReloadCheckpointIssue,publishedReloadHistoryIssue,projectPublishedReloadGrip} from '../src/lib/rules/integration/publishedReloadStock.ts';
import {instantiateCreature} from '../src/lib/bestiary.ts';
import {initializeCombatants} from '../src/lib/combatEngine.ts';
import {spawnEncounterEnemies} from '../src/lib/rules/combat/encounterEnemies.ts';
import {INITIAL_SESSION_ONE} from '../src/data/initialCampaign.ts';
import {guardRootId,reviewedGuardCrossbow,guardBoltIssue} from '../src/lib/rules/integration/guardWeapons.ts';
import {nativeEnemyDecisionRequest,enemyTurnIssues} from '../src/lib/rules/integration/enemyGreenlight.ts';
import {applyEnemyEscapeChange} from '../src/lib/rules/integration/enemyEscape.ts';
import {applyEquipmentChange} from '../src/lib/rules/integration/equipmentActions.ts';
import {canEnemyReload} from '../src/lib/rules/integration/equipmentActions.ts';
import {npcCombatInventory,npcStockKey} from '../src/lib/rules/integration/npcCombatInventory.ts';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData.ts';
import {initialCombatantSnapshot,previewBasicAction,dispatchCombatAction,strikeRequest,equipmentRequest} from '../src/lib/rules/integration/basicCombatActions.ts';
import {abilityResourceIssue,spendAbilityResource} from '../src/lib/rules/integration/abilityResources.ts';

const archive=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)),manifest=JSON.parse(readFileSync(new URL('../data/pf2e-source/manifest.json',import.meta.url),'utf8'));
const roots=readSourcePacks(archive,manifest,['pathfinder-monster-core']);
const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',5),name:'Reload target',attachCompanion:false});
const verified=[];
for(const [id,weaponId,carriedId,ammoId,quantity,hands] of publishedReloadSources.filter(([,weaponId])=>catalog.records.some(r=>r.weaponId===weaponId&&r.physicalItems.some(i=>i.strikeId===weaponId&&i.initialHands>0)))){
 const root=roots.find(r=>r.sourceId===id);assert.ok(root);
 const source=root.items.find(i=>i.sourceId===weaponId),carried=root.items.find(i=>i.sourceId===carriedId);
 const row=classifyReloadStock(root,source);assert.equal(row.stage,'stock-binding-candidate');
 assert.equal(row.weaponId,carried.id);assert.equal(row.ammoId,root.id+'/item:'+ammoId);assert.equal(row.quantity,quantity);assert.equal(carried.system.equipped.handsHeld,hands);
 const enemy=instantiateCreature({compendiumId:root.id,id:'reload',spawnX:1,spawnY:1});
 const encounter={id:'reload:'+id,title:'Fixture',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:16,gridHeight:16,terrainTiles:[],pcSpawns:[{x:5,y:1}],ambientLight:'bright',enemies:[enemy]};
 const actors=initializeCombatants([sheet],encounter,[]),origin=actors.find(a=>a.sourceEnemyId==='reload'),target={...actors.find(a=>a.side==='pc'),reactionAvailable:false,currentHp:1000,maxHp:1000};
 const weapon=origin.weapons.find(w=>w.id===weaponId);assert.ok(weapon);
 const profile=catalog.records.find(r=>r.parentId===root.id);assert.ok(profile);
 const sourceHeld=root.items.filter(i=>i.system?.equipped?.carryType==='held').map(i=>[i.sourceId,i.system.equipped.handsHeld]).sort();
 assert.deepEqual(profile.physicalItems.filter(i=>i.initialHands>0).map(i=>[i.itemId,i.initialHands]).sort(),sourceHeld);
 for(const item of profile.physicalItems){const carried=root.items.find(i=>i.sourceId===item.itemId);assert.ok(carried);assert.equal(carried.system.equipped.handsHeld,item.initialHands);if(item.strikeId){const strike=root.items.find(i=>i.sourceId===item.strikeId);assert.equal(strike.name,carried.name);assert.equal(item.hands,carried.system.usage.value==='held-in-two-hands'?2:1);}}
 if(profile.physicalItems.some(i=>!i.strikeId)){assert.equal(origin.heldWeaponHands,undefined);assert.equal(projectPublishedReloadGrip(origin,encounter),undefined);}
 else{const expected=Object.fromEntries(profile.physicalItems.filter(i=>i.initialHands).map(i=>[i.strikeId,i.initialHands]));assert.deepEqual(origin.heldWeaponHands,expected);assert.equal(origin.freeHands,2-Object.values(expected).reduce((n,h)=>n+h,0));assert.equal(projectPublishedReloadGrip(origin,encounter),undefined);}
 // Explicit synthetic current grip, not a claim that NPC acquisition
 // projects the Foundry held inventory or that a prior draw was automated.
 const actor={...origin,heldWeaponHands:{[weaponId]:hands},shieldHeld:false,freeHands:2-hands,actionsRemaining:3,attacksThisTurn:0};
 const tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id}};
 const before=initialCombatantSnapshot([actor,target]),strike=strikeRequest('first:'+id,actor.id,target.id,weaponId),reload=publishedReloadRequest('reload:'+id,actor,weaponId);
 assert.ok(reload);
 const allowed=(snapshot,request)=>{const p=previewBasicAction(snapshot,request,geometry);return p.route==='resolver'&&p.result.allowed;};
 assert.equal(allowed(before,reload),false);
 if(origin.heldWeaponHands&&hands===1&&origin.freeHands===0){
  const sourceActor={...origin,actionsRemaining:3,attacksThisTurn:0};const sourceBefore=initialCombatantSnapshot([sourceActor,target]);
  const shot=dispatchCombatAction(sourceBefore,strikeRequest('source-shot:'+id,actor.id,target.id,weaponId),0,geometry,{next:()=>0.01});assert.equal(shot.route.result.status,'completed');
  assert.equal(allowed(shot.snapshot,reload),false);
  const sibling=Object.keys(origin.heldWeaponHands).find(w=>w!==weaponId);assert.ok(sibling);
  const stow=equipmentRequest('source-stow:'+id,actor.id,'basic:stow',{kind:'weapon',weaponId:sibling});assert.equal(allowed(shot.snapshot,stow),true,JSON.stringify(previewBasicAction(shot.snapshot,stow,geometry)));
  const stowed=dispatchCombatAction(shot.snapshot,stow,shot.snapshot.revision,geometry,{next:()=>{throw Error('Unexpected stow roll');}});assert.equal(stowed.route.result.status,'completed');
  const afterStow=stowed.snapshot.state.find(a=>a.id===actor.id);assert.equal(afterStow.freeHands,1);assert.equal(afterStow.actionsRemaining,1);
  assert.equal(allowed(stowed.snapshot,equipmentRequest('bypass:'+id,actor.id,'basic:reload',{kind:'weapon',weaponId})),false);
  const reloaded=dispatchCombatAction(stowed.snapshot,reload,stowed.snapshot.revision,geometry,{next:()=>{throw Error('Unexpected reload roll');}});assert.equal(reloaded.route.result.status,'completed');
  const done=reloaded.snapshot.state.find(a=>a.id===actor.id);assert.equal(done.actionsRemaining,0);assert.equal(done.weapons.find(w=>w.id===weaponId).loaded,true);assert.equal(publishedReloadHistoryIssue(reloaded.snapshot,encounter,1),undefined);
 }
 assert.equal(allowed(initialCombatantSnapshot([{...actor,heldWeaponHands:undefined},target]),strike),false);
 assert.equal(allowed(initialCombatantSnapshot([{...actor,monsterSaveRoot:undefined},target]),strike),false);
 assert.equal(allowed(before,strike),true,JSON.stringify(previewBasicAction(before,strike,geometry)));
 const fired=dispatchCombatAction(before,strike,0,geometry,{next:()=>0.01});
 assert.equal(fired.route.route,'resolver');assert.equal(fired.route.result.status,'completed',JSON.stringify(fired.route));
 const after=fired.snapshot.state.find(a=>a.id===actor.id),stock=after.abilityResources.entries.find(e=>e.key===row.ammoId);
 assert.equal(after.weapons.find(w=>w.id===weaponId).loaded,false);assert.equal(stock.uses.length,1);assert.equal(after.actionsRemaining,2);assert.equal(after.attacksThisTurn,1);
 assert.equal(fired.snapshot.receipts.at(-1).changes.filter(c=>c.type==='strike.carried-ammo').length,1);
 assert.equal(allowed(fired.snapshot,strikeRequest('unloaded:'+id,actor.id,target.id,weaponId)),false);
 assert.deepEqual(dispatchCombatAction(fired.snapshot,strike,0,geometry,{next:()=>{throw Error('Replay rolled');}}).snapshot,fired.snapshot);
 if(hands===1){
  const full={...after,shieldHeld:true,freeHands:0};assert.equal(allowed({...fired.snapshot,state:[full,target]},reload),false);
 }
 assert.equal(allowed(fired.snapshot,reload),true,JSON.stringify(previewBasicAction(fired.snapshot,reload,geometry)));
 const loaded=dispatchCombatAction(fired.snapshot,reload,fired.snapshot.revision,geometry,{next:()=>{throw Error('Reload rolled');}});
 assert.equal(loaded.route.route,'resolver');assert.equal(loaded.route.result.status,'completed',JSON.stringify(loaded.route));
 const ready=loaded.snapshot.state.find(a=>a.id===actor.id);
 assert.equal(ready.actionsRemaining,1);assert.equal(ready.attacksThisTurn,1);assert.equal(ready.weapons.find(w=>w.id===weaponId).loaded,true);
 assert.equal(ready.abilityResources.entries.find(e=>e.key===row.ammoId).uses.length,1);
 assert.deepEqual(dispatchCombatAction(loaded.snapshot,reload,fired.snapshot.revision,geometry,{next:()=>{throw Error('Replay rolled');}}).snapshot,loaded.snapshot);
 const last=dispatchCombatAction(loaded.snapshot,strikeRequest('second:'+id,actor.id,target.id,weaponId),loaded.snapshot.revision,geometry,{next:()=>0.99});
 assert.equal(last.route.route,'resolver');assert.equal(last.route.result.status,'completed');
 const final=last.snapshot.state.find(a=>a.id===actor.id);assert.equal(final.actionsRemaining,0);assert.equal(final.attacksThisTurn,2);
 assert.equal(final.abilityResources.entries.find(e=>e.key===row.ammoId).uses.length,2);assert.equal(publishedReloadCheckpointIssue(final),undefined);
 assert.equal(publishedReloadHistoryIssue(fired.snapshot,encounter,1),undefined);
 assert.equal(publishedReloadHistoryIssue(loaded.snapshot,encounter,1),undefined);
 assert.equal(publishedReloadHistoryIssue(last.snapshot,encounter,1),undefined);
 assert.ok(publishedReloadHistoryIssue(last.snapshot,undefined,1));
 const missingLedger={...last.snapshot,state:last.snapshot.state.map(a=>a.id===actor.id?{...a,abilityResources:undefined}:a)};
 assert.ok(publishedReloadHistoryIssue(missingLedger,encounter,1));
 const stripped=structuredClone(last.snapshot);stripped.receipts[0].changes=stripped.receipts[0].changes.filter(c=>c.type!=='strike.carried-ammo');assert.ok(publishedReloadHistoryIssue(stripped,encounter,1));
 const freeReload=structuredClone(last.snapshot);freeReload.receipts.splice(1,1);assert.ok(publishedReloadHistoryIssue(freeReload,encounter,1));
 const forgedReady={...last.snapshot,state:last.snapshot.state.map(a=>a.id===actor.id?{...a,weapons:a.weapons.map(w=>w.id===weaponId?{...w,loaded:true}:w)}:a)};
 assert.ok(publishedReloadHistoryIssue(forgedReady,encounter,1));
 const foreign=structuredClone(last.snapshot);foreign.receipts[0].changes.find(c=>c.type==='strike.carried-ammo').data.encounterId='foreign';assert.ok(publishedReloadHistoryIssue(foreign,encounter,1));
 const clock={encounterId:encounter.id,round:1};let exhausted=final.abilityResources;
 for(let i=2;i<quantity;i++)exhausted=spendAbilityResource(exhausted,actor.id,row.ammoId,row.policy,clock);
 assert.ok(abilityResourceIssue(exhausted,actor.id,row.ammoId,row.policy,clock));
 const depleted={...final,actionsRemaining:1,abilityResources:exhausted};
 assert.equal(allowed(initialCombatantSnapshot([depleted,target]),publishedReloadRequest('depleted:'+id,depleted,weaponId)),true);
 const forged={...depleted,weapons:depleted.weapons.map(w=>w.id===weaponId?{...w,loaded:true}:w)};
 assert.equal(publishedReloadCheckpointIssue(forged),undefined);assert.ok(publishedReloadCheckpointIssue({...depleted,monsterSaveRoot:undefined}));
 const extraStart=initialCombatantSnapshot([{...depleted,actionsRemaining:2,attacksThisTurn:0},target]);
 const extraReload=dispatchCombatAction(extraStart,publishedReloadRequest('extra-reload:'+id,depleted,weaponId),0,geometry,{next:()=>{throw Error('Reload rolled');}});
 assert.equal(extraReload.route.result.status,'completed');
 const extraShot=dispatchCombatAction(extraReload.snapshot,strikeRequest('extra-shot:'+id,actor.id,target.id,weaponId),extraReload.snapshot.revision,geometry,{next:()=>0.01});
 assert.equal(extraShot.route.result.status,'completed');
 const extraActor=extraShot.snapshot.state.find(a=>a.id===actor.id);
 assert.equal(extraActor.actionsRemaining,0);assert.equal(extraActor.weapons.find(w=>w.id===weaponId).loaded,false);
 assert.equal(extraActor.abilityResources.entries.find(e=>e.key===row.ammoId).uses.length,quantity);
 verified.push(id);
}
assert.equal(verified.length,5);
console.log('PUBLISHED_RELOAD_EXECUTION '+JSON.stringify({verified,scope:'Explicit fixture current grip; native Strike/reload/Strike payment and replay, no production acquisition claim'}));

 // Custom campaign crossbows use the existing native equipment action,
 // not an invented ammunition catalog row or direct board mutation.
 for(const placementId of ['aspis-sapper','causeway-arbalest']){
  const encounter=Object.values(INITIAL_SESSION_ONE.nodes).find(n=>n.type==='combat'&&n.encounter?.enemies.some(e=>e.id===placementId)).encounter;
  const bodies=initializeCombatants([sheet],encounter,[]);
  const origin=bodies.find(a=>a.sourceEnemyId===placementId),w=origin.weapons.find(w=>w.name==='Crossbow');
  assert.equal(w.reload,1);
  const actor={...origin,x:0,y:0,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
  const target={...bodies.find(a=>a.side==='pc'),x:4,y:0,zFt:0,conditions:[],currentHp:1000,maxHp:1000,reactionAvailable:false};
  const tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id}};
  let snapshot=initialCombatantSnapshot([actor,target]);
  const reload=equipmentRequest('authored-reload:'+placementId,actor.id,'basic:reload',{kind:'weapon',weaponId:w.id});
  assert.equal(previewBasicAction(snapshot,reload,geometry).result?.allowed,false);
  for(const request of [strikeRequest('authored-first:'+placementId,actor.id,target.id,w.id),reload,strikeRequest('authored-second:'+placementId,actor.id,target.id,w.id)]){
   const result=dispatchCombatAction(snapshot,request,snapshot.revision,geometry,{next:()=>0.01});
   assert.equal(result.route.route,'resolver',JSON.stringify(result.route));assert.equal(result.route.result.status,'completed');
   snapshot=result.snapshot;
  }
  const done=snapshot.state.find(a=>a.id===actor.id);
  assert.equal(done.actionsRemaining,0);assert.equal(done.attacksThisTurn,2);assert.equal(done.weapons.find(v=>v.id===w.id).loaded,false);
  assert.deepEqual(done.abilityResources,actor.abilityResources);
 }

 // Independently exercise the older Guard route in this focused CI suite,
 // without relying on the broad monster-rules suite to reach the fixture.
 {
  const enemy=instantiateCreature({compendiumId:guardRootId,id:'unlimited-guard',spawnX:1,spawnY:1});
  const encounter={id:'guard-unlimited',title:'Guard reload fixture',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:16,gridHeight:16,terrainTiles:[],pcSpawns:[{x:5,y:1}],ambientLight:'bright',enemies:[enemy]};
  const bodies=initializeCombatants([sheet],encounter,[]);
  const origin=bodies.find(a=>a.sourceEnemyId===enemy.id),weapon=reviewedGuardCrossbow(origin);
  assert.ok(weapon);
  const target={...bodies.find(a=>a.side==='pc'),conditions:[],currentHp:1000,maxHp:1000,reactionAvailable:false};
  let snapshot=initialCombatantSnapshot([origin,target]);
  for(let round=1;round<=12;round++){
   snapshot={...snapshot,state:snapshot.state.map(a=>a.id===origin.id?{...a,actionsRemaining:3,attacksThisTurn:0}:a)};
   const tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round,turnOwnerId:origin.id}};
   const current=()=>snapshot.state.find(a=>a.id===origin.id);
   if(round>1){
    const request=nativeEnemyDecisionRequest('guard-reload:'+round,current(),{type:'reload',weapon:reviewedGuardCrossbow(current())});
    assert.ok(request);
    const result=dispatchCombatAction(snapshot,request,snapshot.revision,geometry,{next:()=>0.01});
    assert.equal(result.route.route,'resolver');assert.equal(result.route.result.status,'completed',JSON.stringify(result.route));
    snapshot=result.snapshot;
    assert.equal(current().actionsRemaining,2);assert.equal(reviewedGuardCrossbow(current()).loaded,true);
   }
   const result=dispatchCombatAction(snapshot,strikeRequest('guard-shot:'+round,origin.id,target.id,weapon.id),snapshot.revision,geometry,{next:()=>0.01});
   assert.equal(result.route.route,'resolver');assert.equal(result.route.result.status,'completed',JSON.stringify(result.route));
   snapshot=result.snapshot;
   assert.equal(current().actionsRemaining,round===1?2:1);assert.equal(reviewedGuardCrossbow(current()).loaded,false);
   assert.equal(guardBoltIssue(current(),{encounterId:encounter.id,round}),undefined);
   assert.deepEqual(npcCombatInventory(current(),encounter.id),[]);
   assert.equal(current().abilityResources.entries.find(e=>e.key===npcStockKey('bolt')).uses.length,Math.min(round,10));
  }
  console.log('GUARD_UNLIMITED_AMMO_EXECUTION 12 shots with paid reload and saturated legacy ledger');
 }

 // Synthetic ordinary Reload 2: isolate native action cost and readiness.
 {
  const encounter=Object.values(INITIAL_SESSION_ONE.nodes).find(n=>n.type==='combat'&&n.encounter?.enemies.some(e=>e.id==='causeway-arbalest')).encounter;
  const bodies=initializeCombatants([sheet],encounter,[]);
  const origin=bodies.find(a=>a.sourceEnemyId==='causeway-arbalest');
  const source=origin.weapons.find(w=>w.name==='Crossbow'),weapon={...source,reload:2,loaded:false,traits:['Range Increment 120','Reload 2']};
  const actor={...origin,actionsRemaining:3,attacksThisTurn:0,conditions:[],weapons:[weapon]};
  const target={...bodies.find(a=>a.side==='pc'),reactionAvailable:false,conditions:[]};
  const tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id}};
  const request=nativeEnemyDecisionRequest('reload-two',actor,{type:'reload',weapon});
  assert.ok(request);assert.equal(request.actionId,'basic:enemy-reload-two');
  const before=initialCombatantSnapshot([actor,target]);
  assert.equal(canEnemyReload([actor,target],actor,weapon,geometry),true);
  for(const blocked of [{...actor,actionsRemaining:1},{...actor,heldWeaponHands:{}},{...actor,conditions:[{name:'Confused'}]}]){
   assert.equal(canEnemyReload([blocked,target],blocked,weapon,geometry),false);
  }
  const special={...weapon,traits:[...weapon.traits,'repeating']},specialActor={...actor,weapons:[special]};
  assert.equal(canEnemyReload([specialActor,target],specialActor,special,geometry),false);
  const cheap=equipmentRequest('cheap-reload',actor.id,'basic:reload',{kind:'weapon',weaponId:weapon.id});
  assert.notEqual(previewBasicAction(before,cheap,geometry).result?.allowed,true);
  const short=initialCombatantSnapshot([{...actor,actionsRemaining:1},target]);
  assert.notEqual(previewBasicAction(short,request,geometry).result?.allowed,true);
  const pc=initialCombatantSnapshot([{...actor,side:'pc'},target]);
  assert.notEqual(previewBasicAction(pc,request,geometry).result?.allowed,true);
  const result=dispatchCombatAction(before,request,0,geometry,{next:()=>0.01});
  assert.equal(result.route.route,'resolver');assert.equal(result.route.result.status,'completed',JSON.stringify(result.route));
  const next=result.snapshot.state.find(a=>a.id===actor.id);
  assert.equal(next.actionsRemaining,1);assert.equal(next.weapons[0].loaded,true);assert.equal(next.attacksThisTurn,0);
  assert.deepEqual(next.abilityResources,actor.abilityResources);
  assert.notEqual(previewBasicAction(result.snapshot,{...request,id:'already-loaded'},geometry).result?.allowed,true);
  assert.deepEqual(dispatchCombatAction(result.snapshot,request,0,geometry,{next:()=>{throw Error('Replay rolled')}}).snapshot,result.snapshot);
  console.log('NPC_RELOAD_TWO_EXECUTION paid two actions, no stock, no player bypass');
 }

 // Run the complete campaign AI and persistence path in focused CI, not only
 // the broad atomic-strike suite (which can be blocked by unrelated tests).
 {
  const encounter=INITIAL_SESSION_ONE.nodes['node-cairnlands-road-combat'].encounter;
  const bodies=[];
  spawnEncounterEnemies(bodies,encounter,[],new Set(),new Map(),'none',undefined,undefined,()=>10);
  const arbalest=bodies.find(a=>a.sourceEnemyId==='causeway-arbalest');
  assert.ok(arbalest);
  assert.deepEqual(enemyTurnIssues(arbalest,encounter),{ai:[],persistence:[]});
  assert.equal(nativeEnemyDecisionRequest('unbound',arbalest,{type:'ability',abilityIndex:0}),undefined);
  for(const type of ['heft-crate','command','pike','followup'])assert.equal(nativeEnemyDecisionRequest('missing',arbalest,{type}),undefined,type);
  console.log('CAMPAIGN_ARBALEST_AI_CHECKPOINT native decisions and checkpoint replay');
 }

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
