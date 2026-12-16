import assert from 'node:assert/strict';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants,buildTileMap} from '../src/lib/combatEngine';
import {dispatchCombatAction,initialCombatantSnapshot,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {bindPublishedMonsterSave,choosePublishedMonsterSave} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {abilityResourceIssue,spendAbilityResource,resetCoolingAbilityResource,validateAbilityResourceState,abilityResourceCheckpointIssue} from '../src/lib/rules/integration/abilityResources';
import {planPublishedCriticalRecharge,applyPublishedCriticalRecharge,STRIKE_CRITICAL_RECHARGE,freshlyRechargedBreath} from '../src/lib/rules/integration/publishedCriticalRecharge';
import {hero,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';

for(const [root,key,item] of [
 ['pathfinder-monster-core:5lbXQ6MSn4AndglU','poison-breath','XhU4mCNUkX4dqLS7'],
 ['pathfinder-monster-core:ioi5L2CAM6q9aWKJ','poison-breath','XhU4mCNUkX4dqLS7'],
 ['pathfinder-monster-core:DZoKH4IXR4zeNxoa','poison-breath','XhU4mCNUkX4dqLS7'],
 ['pathfinder-monster-core:CXoAvRxBt3bJ5IZQ','avalanche-breath','EkcaWZenNTH0adjS'],
 ['pathfinder-monster-core:hybmXlTxljL9L1dW','avalanche-breath','EkcaWZenNTH0adjS'],
 ['pathfinder-monster-core:KdUMMd6ol83JpP62','avalanche-breath','EkcaWZenNTH0adjS'],
 ['pathfinder-monster-core-2:X4zhNBhgxE74TPb5','cogitation-breath','gnFWINeBp8o39lnC'],
 ['pathfinder-monster-core-2:0CCsMvCrYxTCMYrh','cogitation-breath','gnFWINeBp8o39lnC'],
 ['pathfinder-monster-core-2:XOmx4kDjRW47dc9Z','cogitation-breath','gnFWINeBp8o39lnC'],
] as const){
 const placed=instantiateCreature({compendiumId:root,id:'momentum-dragon',spawnX:3,spawnY:3});
 const encounter={...geometry.encounter,id:'momentum:'+root,enemies:[placed],terrainTiles:[],pcSpawns:[],flagEffects:[],gridWidth:14,gridHeight:14,ambientLight:'bright' as const};
 const actor=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!;
 const tileMap=buildTileMap([]),ground={encounter,tileMap,strike:{encounter,tileMap,round:1,turnOwnerId:actor.id,lightSources:[],darknessZones:[],defensiveWindows:true,outcomeWindows:true}};
 const g=ground.strike,clock={encounterId:encounter.id,round:1},id='monster-save:'+root+'/'+key;
 const def=bindPublishedMonsterSave(actor,id,g);
 assert.ok(def,root+' compiled breath');
 const first=spendAbilityResource(undefined,actor.id,id,def.frequency,clock,4);
 const other={kind:'scope',scope:'encounter',limit:1} as const;
 const cooling={...actor,abilityResources:spendAbilityResource(first,actor.id,'unrelated',other,clock)};
 assert.equal(abilityResourceIssue(cooling.abilityResources,actor.id,id,def.frequency,clock),'Ability is recharging');
 assert.equal(resetCoolingAbilityResource(cooling.abilityResources,actor.id,'unrelated',other,clock),undefined);
 assert.equal(planPublishedCriticalRecharge(actor,g),undefined);
 assert.equal(planPublishedCriticalRecharge(cooling,{...g,round:5}),undefined);
 assert.equal(planPublishedCriticalRecharge(cooling,{...g,encounter:{...encounter,enemies:[{...placed,compendiumId:undefined}]}}),undefined);
 assert.equal(planPublishedCriticalRecharge({...cooling,abilities:cooling.abilities!.filter(a=>a.ruleSlug!=='draconic-momentum')},g),undefined);
 const delta=planPublishedCriticalRecharge(cooling,g);
 assert.deepEqual(delta,{rootId:root,sourceId:root+'/item:'+item,...clock});
 const receipt={id:'critical:'+STRIKE_CRITICAL_RECHARGE,type:STRIKE_CRITICAL_RECHARGE,entityId:actor.id,source:{id:'basic:strike',kind:'basic' as const,name:'Strike'},data:delta!};
 const restored=applyPublishedCriticalRecharge([cooling],JSON.parse(JSON.stringify(receipt)))[0];
 assert.equal(abilityResourceIssue(restored.abilityResources,actor.id,id,def.frequency,clock),undefined);
 assert.equal(abilityResourceIssue(restored.abilityResources,actor.id,'unrelated',other,clock),abilityResourceIssue(cooling.abilityResources,actor.id,'unrelated',other,clock));
 assert.throws(()=>applyPublishedCriticalRecharge([restored],receipt));
 assert.throws(()=>applyPublishedCriticalRecharge([cooling],{...receipt,data:{...delta!,sourceId:'foreign'}}));
 // All compiled breath cohorts inherit both the encounter-level and the
 // session-wide template; the reset uses the unchanged resource policy.
 for(const template of ['weak','elite'] as const){
  const scaled=initializeCombatants([],encounter,[],template).find(c=>c.side==='enemy')!;
  const scaledG={...g,turnOwnerId:scaled.id};
  const bound=bindPublishedMonsterSave(scaled,id,scaledG);
  assert.ok(bound);
  assert.deepEqual(bound.frequency,def.frequency);
  const scaledCooling={...scaled,abilityResources:spendAbilityResource(undefined,scaled.id,id,bound.frequency,clock,4)};
  const reset=planPublishedCriticalRecharge(scaledCooling,scaledG);
  assert.deepEqual(reset,delta);
  const next=applyPublishedCriticalRecharge([scaledCooling],{...receipt,entityId:scaled.id,data:reset!})[0];
  assert.equal(abilityResourceIssue(next.abilityResources,scaled.id,id,bound.frequency,clock),undefined);
  assert.equal(planPublishedCriticalRecharge({...scaledCooling,effectiveCreatureTemplate:template==='weak'?'elite':'weak'},scaledG),undefined);
 }


 if(root!=='pathfinder-monster-core:CXoAvRxBt3bJ5IZQ')continue;
 // Actual published breath use, then ordinary native Strike on the same
 // turn: a critical hit resets the timer even though the two actions spent
 // on breath remain spent. A miss must leave the timer unchanged.
 const t={...hero,id:'momentum-target',x:actor.x-1,y:actor.y,currentHp:999,maxHp:999,ac:8,reactionAvailable:false,heroPoints:0,conditions:[],weapons:[],saves:{fortitude:0,reflex:0,will:0}};
 const start=initialCombatantSnapshot([actor,t]);
 const breath=choosePublishedMonsterSave(start,actor.id,'actual-breath',g);
 assert.equal(breath?.actionId,id);
 assert.ok(breath);
 const cast=routeNativeDamageRequest(start,breath,g,{next:()=>.99});
 assert.ok(cast?.route.kind==='native'&&cast.route.result.status==='completed');
 const snapshot=cast.route.result.snapshot;
 assert.equal(snapshot.state[0].actionsRemaining,1);
 assert.equal(abilityResourceIssue(snapshot.state[0].abilityResources,actor.id,id,def.frequency,clock),'Ability is recharging');
 const tail=actor.weapons.find(w=>w.name==='Tail')!;
 const req=strikeRequest('critical-tail',actor.id,t.id,tail.id);
 const done=dispatchCombatAction(snapshot,req,snapshot.revision,ground,{next:()=>.99});
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 const after=done.snapshot.state[0];
 assert.equal(after.actionsRemaining,0);
 assert.equal(after.attacksThisTurn,1);
 assert.equal(abilityResourceIssue(after.abilityResources,actor.id,id,def.frequency,clock),undefined);
 assert.equal(done.snapshot.receipts.at(-1)!.changes.filter(c=>c.type===STRIKE_CRITICAL_RECHARGE).length,1);
 const miss=dispatchCombatAction(snapshot,strikeRequest('miss-tail',actor.id,t.id,tail.id),snapshot.revision,ground,{next:()=>0});
 assert.ok(miss.route.route==='resolver'&&miss.route.result.status==='completed');
 assert.equal(abilityResourceIssue(miss.snapshot.state[0].abilityResources,actor.id,id,def.frequency,clock),'Ability is recharging');
 // Start a later turn while breath is still cooling, then land a critical
 // first Strike. With two actions left the native selector must consider
 // the actual recharged breath, not any unrelated save ability.
 const nextGeometry={...g,round:2};
 const nextGround={...ground,strike:nextGeometry};
 const readyActor={...cooling,actionsRemaining:3,attacksThisTurn:0};
 const nextStart=initialCombatantSnapshot([readyActor,t]);
 const critical=dispatchCombatAction(nextStart,strikeRequest('first-critical',actor.id,t.id,tail.id),nextStart.revision,nextGround,{next:()=>.99});
 assert.ok(critical.route.route==='resolver'&&critical.route.result.status==='completed');
 const recharged=critical.snapshot.state.find(a=>a.id===actor.id)!;
 assert.equal(recharged.actionsRemaining,2);
 assert.equal(recharged.attacksThisTurn,1);
 assert.equal(freshlyRechargedBreath(recharged,nextGeometry),id);
 assert.equal(freshlyRechargedBreath(recharged,{...nextGeometry,round:3}),undefined);
 assert.equal(freshlyRechargedBreath({...recharged,abilities:[]},nextGeometry),undefined);
 const again=choosePublishedMonsterSave(critical.snapshot,actor.id,'recharged-breath',nextGeometry);
 assert.ok(again);
 assert.equal(again.actionId,id);
 const recast=routeNativeDamageRequest(critical.snapshot,again,nextGeometry,{next:()=>.99});
 assert.ok(recast?.route.kind==='native'&&recast.route.result.status==='completed');
 const spent=recast.route.result.snapshot.state.find(a=>a.id===actor.id)!;
 assert.equal(spent.actionsRemaining,0);
 assert.equal(freshlyRechargedBreath(spent,nextGeometry),undefined);
 assert.equal(choosePublishedMonsterSave(recast.route.result.snapshot,actor.id,'no-extra-breath',nextGeometry),undefined);
 const ordinary=dispatchCombatAction(nextStart,strikeRequest('first-miss',actor.id,t.id,tail.id),nextStart.revision,nextGround,{next:()=>0});
 assert.ok(ordinary.route.route==='resolver'&&ordinary.route.result.status==='completed');
 assert.equal(choosePublishedMonsterSave(ordinary.snapshot,actor.id,'still-cooling',nextGeometry),undefined);
}
// Reset keeps the original debit and its authoritative clock even when it
// is the only entry. Test both native recharge clock kinds independently.
{
 const owner='ledger-owner',key='breath',encounterId='ledger-encounter';
 const roundPolicy={kind:'recharge',clock:'round',delay:{kind:'fixed',rounds:4}} as const;
 const start=spendAbilityResource(undefined,owner,key,roundPolicy,{encounterId,round:2},4)!;
 const reset=resetCoolingAbilityResource(start,owner,key,roundPolicy,{encounterId,round:3})!;
 assert.equal(reset.entries[0].lastRound,2);
 assert.equal(reset.entries[0].readyRound,6);
 assert.deepEqual(reset.entries[0].reset,{round:3});
 assert.equal(validateAbilityResourceState(JSON.parse(JSON.stringify(reset)),owner),undefined);
 assert.equal(abilityResourceCheckpointIssue(reset,owner,2,encounterId),'Ability resource debit is after the checkpoint round');
 assert.equal(abilityResourceIssue(reset,owner,key,roundPolicy,{encounterId,round:2}),'Reversed encounter resource clock');
 const other={kind:'scope',scope:'encounter',limit:1} as const;
 assert.throws(()=>spendAbilityResource(reset,owner,'other',other,{encounterId,round:2}));
 assert.equal(abilityResourceIssue(reset,owner,key,roundPolicy,{encounterId,round:3}),undefined);
 assert.equal(resetCoolingAbilityResource(reset,owner,key,roundPolicy,{encounterId,round:3}),undefined);
 assert.equal(validateAbilityResourceState({...reset,entries:[{...reset.entries[0],reset:{round:6}}]},owner),'Invalid round recharge reset');
 const next=spendAbilityResource(reset,owner,key,roundPolicy,{encounterId,round:3},4)!;
 assert.equal(next.entries[0].reset,undefined);
 assert.equal(next.entries[0].readyRound,7);
 assert.equal(abilityResourceIssue(next,owner,key,roundPolicy,{encounterId,round:3}),'Ability is recharging');
 // Same-round early recharge is legal and does not grant an additional action.
 const same=resetCoolingAbilityResource(start,owner,key,roundPolicy,{encounterId,round:2})!;
 assert.equal(abilityResourceIssue(same,owner,key,roundPolicy,{encounterId,round:2}),undefined);
 assert.equal(validateAbilityResourceState(same,owner),undefined);

 const actorPolicy={kind:'recharge',delay:{kind:'die',sides:6}} as const;
 const clock={encounterId,round:2,actorTurnIndex:5};
 const initial=spendAbilityResource(undefined,owner,key,actorPolicy,clock,4)!;
 const later={encounterId,round:3,actorTurnIndex:6};
 const early=resetCoolingAbilityResource(initial,owner,key,actorPolicy,later)!;
 assert.deepEqual(early.entries[0].reset,{round:3,actorTurnIndex:6});
 assert.equal(early.entries[0].timers[0].readyTurn,9);
 assert.equal(validateAbilityResourceState(early,owner),undefined);
 assert.equal(abilityResourceIssue(early,owner,key,actorPolicy,{...later,actorTurnIndex:5}),'Reversed encounter resource clock');
 assert.equal(abilityResourceIssue(early,owner,key,actorPolicy,later),undefined);
 assert.equal(validateAbilityResourceState({...early,entries:[{...early.entries[0],reset:{round:3,actorTurnIndex:9}}]},owner),'Invalid actor-turn recharge reset');
 const again=spendAbilityResource(early,owner,key,actorPolicy,later,2)!;
 assert.equal(again.entries[0].reset,undefined);
 assert.equal(again.entries[0].timers[0].readyTurn,8);
 assert.equal(abilityResourceIssue(again,owner,key,actorPolicy,later),'Ability is recharging');
}
console.log('Published critical Strike recharge uses the native breath resource ledger.');
