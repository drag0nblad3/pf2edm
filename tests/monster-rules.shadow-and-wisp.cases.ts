import {elementalWispAidDegree} from '../src/lib/rules/integration/lowLevelMonsterPassives';
import {planPreparedAid,settlePreparedAid} from '../src/lib/rules/integration/preparedAid';
import {previewMovementRoute} from '../src/lib/rules/integration/boardActionPlanning';
import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {decideEnemyAction,buildTileMap} from '../src/lib/combatEngine';
import {spellEffectImmunity} from '../src/lib/rules/integration/spellDisruption';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import {strikeDamageSource,shadowStrikeLight} from '../src/lib/rules/integration/strikeDamageSource';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import { enemyAbilityIssue, spendEnemyAbility, enemyMendingTargets } from '../src/lib/rules/combat/enemyAbilityLimits';
import type { EnemyAbility } from '../src/types/pf2e';
import {hasReviewedWispImmunity,reviewedWispExceptionSource,wispSpellImmune} from '../src/lib/rules/integration/wispSpellImmunity';
import {resolveSpellEntry} from '../src/lib/compendium/spellRules';
import {computeReachableCells} from '../src/lib/rules/combat/reachability';
import {reviewedFlySpeed,reviewedHorizontalFlightCells} from '../src/lib/rules/combat/reachability';
import {planGroundMovement} from '../src/lib/rules/integration/groundMovement';
import {initialCombatantSnapshot,dispatchCombatAction,moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import {reviewedWispLights,wispFeedRequest,wispFeedIssue,hasReviewedWispGlow} from '../src/lib/rules/integration/wispAbilities';
import {foolObservers} from '../src/lib/rules/integration/keptAppearances';
import {openConditionResponses} from '../src/lib/rules/integration/conditionResponses';
import {settleCombatConditionGrants} from '../src/lib/rules/integration/combatConditionGrants';
import {l4ClassFeatRequest} from '../src/lib/rules/integration/l4ClassFeatActions';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {computeSquareLightLevel} from '../src/lib/rules/combat/visibility';
import {combatLightsForState,isReviewedWispShock} from '../src/lib/rules/integration/wispAbilities';
import {strikePilotIssues} from '../src/lib/rules/integration/atomicStrike';
import { ready, victim, state, encounter, defenseEncounter, defenseActor, shadow, reviewed, ordinary, automaton } from './monster-rules.traits-defenses-and-source-facts.cases';


// Authored frequency policies share the checkpoint-compatible resource ledger.
const limited:EnemyAbility={name:'Test canister',actions:2,type:'aoe',description:'Two uses',frequency:{kind:'scope',scope:'encounter',limit:2}};
const resourceActor={...ready,abilityResources:undefined};
export const use=(a:Combatant,ab:EnemyAbility,round:number,target='hero')=>spendEnemyAbility(a,ab,0,'balance-test',round,target,()=>3);
const firstLimitedUse=use(resourceActor,limited,1),secondLimitedUse=use(firstLimitedUse,limited,2);
assert.ok(enemyAbilityIssue(JSON.parse(JSON.stringify(secondLimitedUse)),limited,0,'balance-test',3,'hero'));
assert.equal(resourceActor.abilityResources,undefined);
export const cooldown:EnemyAbility={...limited,frequency:{kind:'recharge',delay:{kind:'die',sides:4}}};
const cooling=use(resourceActor,cooldown,2);
assert.ok(enemyAbilityIssue(cooling,cooldown,0,'balance-test',4,'hero'));
assert.equal(enemyAbilityIssue(cooling,cooldown,0,'balance-test',5,'hero'),undefined);
const hex:EnemyAbility={name:'Test hex',actions:1,type:'debuff',description:'Once per target',oncePerTargetPerEncounter:true};
const hexed=use(resourceActor,hex,1);
assert.ok(enemyAbilityIssue(hexed,hex,0,'balance-test',2,'hero'));
assert.equal(enemyAbilityIssue(hexed,hex,0,'balance-test',2,'other'),undefined);
const construct={...resourceActor,id:'construct',traits:['Construct'],currentHp:10,maxHp:40,x:2,y:1};
assert.equal(enemyMendingTargets(resourceActor,{...limited,type:'heal'},[resourceActor,construct,victim],new Map())[0]?.id,'construct');

const lightEncounter={...defenseEncounter('Shadow'),ambientLight:'dark' as const};
const litAttacker={id:'lit-attacker',x:2,y:2};
const lightBearer={id:'light-bearer',x:2,y:3};
const localLight={id:'test-light',x:7,y:7,brightRadiusFt:5,dimRadiusFt:10,magical:true as const,attachedToCombatantId:lightBearer.id};
const lightFact=(lights:Parameters<typeof shadowStrikeLight>[5],zones:Parameters<typeof shadowStrikeLight>[6]=[],target=shadow,tiles:Parameters<typeof shadowStrikeLight>[4]=new Map())=>shadowStrikeLight(litAttacker,target,[litAttacker,lightBearer],lightEncounter,tiles,lights,zones);
assert.equal(lightFact([localLight]),true,'live attached source location, not stale saved coordinates');
assert.equal(lightFact([{...localLight,magical:undefined}]),undefined,'unclassified light does not prove magical origin');
assert.equal(lightFact([]),false,'closed dark battlefield');
assert.equal(lightFact([localLight],[{id:'dark',x:2,y:2,radiusFt:5,level:'dark'}]),undefined,'overlapping darkness stays unresolved');
assert.equal(lightFact([localLight],[],automaton),undefined,'light vulnerability never changes ordinary creature damage provenance');
assert.equal(lightFact([localLight],[],{...shadow,monsterSaveRoot:undefined}),undefined,'no identity fallback');
assert.equal(lightFact([{...localLight,attachedToCombatantId:undefined,x:2,y:4}],[],shadow,new Map([['2,3',{x:2,y:3,terrain:'wall'}]])),undefined,'blocked light does not establish exposure');
assert.equal(reviewed(shadow,'slashing',strikeDamageSource({conditions:[]},ordinary,{magicalLight:lightFact([localLight])})),10);
assert.equal(reviewed(shadow,'slashing',strikeDamageSource({conditions:[]},ordinary,{magicalLight:lightFact([])})),5);
console.log('Shadow scoped magical illumination, unknown provenance, current bearer and damage resistance fixtures passed.');

export const wisp=defenseActor("Will-o'-Wisp");
assert.equal(hasReviewedWispImmunity(wisp),true);
const barrage=resolveSpellEntry('Force Barrage',1,'arcane',3);
assert.equal(barrage.publishedSpellSourceId,'spells:gKKqvLohtrSJj3BM');
assert.equal(wispSpellImmune(wisp,barrage),false);
for(const [name,rank] of [['Quandary',8],['Revealing Light',2]] as const){
 const exception=resolveSpellEntry(name,rank,'arcane',16);
 assert.equal(wispSpellImmune(wisp,exception),false,name);
}
assert.equal(wispSpellImmune(wisp,resolveSpellEntry('Force Bolt',1,'focus',3,true)),true);
assert.equal(wispSpellImmune(wisp,resolveSpellEntry('Electric Arc',0,'arcane',3)),true);
assert.equal(wispSpellImmune(wisp,{...barrage,publishedSpellSourceId:undefined}),true,'name is not provenance');
assert.equal(wispSpellImmune(wisp,{...barrage,ruleStatus:'custom'}),true,'custom definition is not a reviewed exception');
assert.equal(wispSpellImmune(wisp,{...barrage,name:'Magic Missile'}),true,'unreviewed legacy alias not automatically admitted');
assert.equal(reviewedWispExceptionSource({n:'Force Barrage',src:'Pathfinder Player Core',rm:1,r:1},'Magic Missile'),undefined);
assert.equal(wispSpellImmune({...wisp,monsterSaveRoot:undefined},barrage),false);
assert.equal(wispSpellImmune({...wisp,id:'foreign'},resolveSpellEntry('Electric Arc',0,'arcane',3)),false);
assert.deepEqual(spellEffectImmunity(wisp,resolveSpellEntry('Electric Arc',0,'arcane',3)),['spell-immunity']);
assert.deepEqual(spellEffectImmunity(wisp,barrage),[]);
assert.equal(resolveDamagePackets(wisp,[{type:'force',amount:10}],undefined,{magical:true,ghostTouch:false}).total,10,'ordinary damage is not a spell event');
assert.equal(wispSpellImmune(JSON.parse(JSON.stringify(wisp)),JSON.parse(JSON.stringify(barrage))),false);
console.log('Reviewed Wisp spell immunity and exact exception crosswalk passed.');

const routeActor={...ready,x:1,y:1,zFt:0,speedFt:25,conditions:[]};
const routeVictim={...victim,x:2,y:1,zFt:0};
const routeState=[routeActor,routeVictim];
const strideCells=computeReachableCells(routeActor,encounter,buildTileMap([]),routeState,'stride');
const tumbleCells=computeReachableCells(routeActor,encounter,buildTileMap([]),routeState,'tumble');
assert.equal(strideCells.get('3,0')?.cost,10,'ordinary short route avoids opponent');
const crossed=tumbleCells.get('3,0');
assert.ok(crossed,'more expensive Tumble Through path must not be discarded by ordinary route');
assert.equal(crossed.cost,15);
assert.equal(crossed.passedEnemyId,routeVictim.id);
assert.ok(crossed.path.includes('2,1'));
assert.equal(tumbleCells.has('2,1'),false,'cannot finish on an occupied square');
assert.equal(tumbleCells.has('1,1'),false,'cannot finish at starting square');
assert.equal(computeReachableCells({...routeActor,speedFt:10},encounter,buildTileMap([]),routeState,'tumble').has('3,0'),false,'must pay the full crossing cost');
assert.equal(computeReachableCells(routeActor,encounter,buildTileMap([]),[routeActor],'tumble').size,0,'no opponent to cross');
for(const name of ['Unconscious','Paralyzed','Petrified','Dying','Stunned'] as const){
 const blocked:Combatant={...ready,conditions:[{name,value:1}]};
 assert.equal(decideEnemyAction(blocked,[blocked,victim],encounter,buildTileMap([])).type,'end',name+' cannot select ordinary enemy action');
}
assert.equal(decideEnemyAction(ready,state,encounter,buildTileMap([])).type,'followup','legal follow-up remains available');
console.log('Movement search state and incapacitated enemy decisions passed.');

const corridor={...encounter,gridWidth:4,gridHeight:1};
const corridorActor={...routeActor,x:0,y:0,speedFt:25};
const firstOpponent={...routeVictim,x:1,y:0};
const secondOpponent={...routeVictim,id:'second-opponent',x:2,y:0};
const oneCross=computeReachableCells(corridorActor,corridor,buildTileMap([]),[corridorActor,firstOpponent],'tumble');
assert.equal(oneCross.get('3,0')?.cost,20,'one opponent and two clear squares');
const twoCross=computeReachableCells(corridorActor,corridor,buildTileMap([]),[corridorActor,firstOpponent,secondOpponent],'tumble');
assert.equal(twoCross.has('3,0'),false,'one action cannot cross two distinct opponents for a single check');

export const flyingWisp:Combatant={...wisp,x:0,y:0,zFt:0,actionsRemaining:3};
export const flightEncounter={...defenseEncounter("Will-o'-Wisp"),gridWidth:14,gridHeight:1};
const flightTiles=buildTileMap([{x:1,y:0,terrain:'greater_difficult'}]);
export const flightGeometry={encounter:flightEncounter,tileMap:flightTiles,strike:{encounter:flightEncounter,tileMap:flightTiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:flyingWisp.id}};
assert.equal(reviewedFlySpeed(flyingWisp),50);
assert.equal(reviewedFlySpeed({...flyingWisp,monsterSaveRoot:undefined}),undefined);
assert.equal(reviewedFlySpeed({...flyingWisp,id:'foreign'}),undefined);
assert.equal(reviewedFlySpeed({...flyingWisp,monsterSaveRoot:{...flyingWisp.monsterSaveRoot!,revision:'stale'}}),undefined);
assert.equal(computeReachableCells(flyingWisp,flightEncounter,flightTiles,[flyingWisp],'stride').size,0,'fly-only root cannot Stride');
const flightCells=reviewedHorizontalFlightCells(flyingWisp,flightEncounter,flightTiles,[flyingWisp]);
assert.equal(flightCells.get('10,0')?.cost,50,'fly Speed ignores ground difficult terrain');
assert.equal(previewMovementRoute(flyingWisp,'fly',flightCells.get('10,0')!,[flyingWisp],flightTiles).budgetFt,50);
assert.equal(flightCells.has('11,0'),false);
assert.equal(reviewedHorizontalFlightCells({...flyingWisp,conditions:[{name:'Grabbed'}]},flightEncounter,flightTiles,[]).size,0);
for(const terrain of [{x:1,y:0,terrain:'wall' as const},{x:1,y:0,terrain:'hazard' as const},{x:1,y:0,terrain:'open' as const,elevationFt:5}]){
 const blockedMap=buildTileMap([terrain]);
 assert.equal(reviewedHorizontalFlightCells(flyingWisp,flightEncounter,blockedMap,[flyingWisp]).has('2,0'),terrain.terrain!=='wall');
}
const flyingSnapshot=initialCombatantSnapshot([flyingWisp]);
const flightReq=moveRequest('flight-1',flyingWisp.id,'fly',10,0);
assert.equal(planGroundMovement(flyingSnapshot.state,flyingWisp.id,'fly',10,0,flightGeometry).route,'resolver');
const flown=dispatchCombatAction(flyingSnapshot,flightReq,0,flightGeometry,new SeededRandom(42));
assert.equal(flown.route.route,'resolver');
assert.equal(flown.snapshot.state[0].actionsRemaining,2);
assert.equal(flown.snapshot.state[0].x,10);
assert.equal(flown.snapshot.state[0].zFt,0);
const restoredFlight=JSON.parse(JSON.stringify(flown.snapshot)) as typeof flown.snapshot;
assert.equal(reviewedFlySpeed(restoredFlight.state[0]),50);
assert.equal(dispatchCombatAction(flyingSnapshot,flightReq,0,{...flightGeometry,strike:{...flightGeometry.strike,turnOwnerId:'other'}},new SeededRandom(42)).snapshot.revision,0);
const farFlightTarget={...victim,x:12,y:0,zFt:0};
assert.equal(decideEnemyAction(flyingWisp,[flyingWisp,farFlightTarget],flightEncounter,flightTiles,1).type,'fly');
console.log('Reviewed Wisp horizontal flight, range, legality, action debit and restoration passed.');

const unreviewedFly={...flyingWisp,monsterSaveRoot:undefined};
assert.equal(planGroundMovement([unreviewedFly],unreviewedFly.id,'fly',1,0,flightGeometry).route,'rejected','unreviewed actor cannot request reviewed Fly');
assert.equal(planGroundMovement([flyingWisp],flyingWisp.id,'fly',11,0,flightGeometry).route,'rejected','over-speed Fly rejected before payment');
assert.equal(planGroundMovement([flyingWisp],flyingWisp.id,'fly',1,0,{encounter:flightEncounter,tileMap:flightTiles}).route,'rejected','no authoritative turn or reaction geometry');

assert.equal(hasReviewedWispGlow(flyingWisp),true);
const glowMap={...flightEncounter,ambientLight:'dark' as const};
const glowLights=reviewedWispLights([flyingWisp]);
assert.equal(glowLights.length,1);
assert.equal(computeSquareLightLevel(4,0,glowMap,buildTileMap([]),glowLights,[]),'bright');
assert.equal(computeSquareLightLevel(5,0,glowMap,buildTileMap([]),glowLights,[]),'dark');
assert.equal(reviewedWispLights([{...flyingWisp,x:3}])[0].x,3);
assert.equal(reviewedWispLights([{...flyingWisp,defeated:true}]).length,0);
assert.equal(reviewedWispLights([{...flyingWisp,monsterSaveRoot:undefined}]).length,0);
assert.equal(glowLights[0].magical,undefined);
const hungry={...flyingWisp,currentHp:flyingWisp.maxHp-10};
export const afraid:Combatant={...victim,x:3,y:0,zFt:0,conditions:[{name:'Frightened',value:1}]};
const feedState=initialCombatantSnapshot([hungry,afraid]);
const feedClock={encounterId:flightEncounter.id,round:1};
assert.equal(wispFeedIssue(hungry,feedState.state,feedClock,flightTiles),undefined);
assert.ok(wispFeedIssue(hungry,[hungry,{...afraid,x:4}],feedClock,flightTiles));
assert.equal(wispFeedIssue({...hungry,x:5},[{...hungry,x:5},{...afraid,x:1,size:'Large'}],feedClock,flightTiles),undefined,'Feed measures from nearest occupied square');
assert.ok(wispFeedIssue(hungry,[hungry,{...afraid,conditions:[]}],feedClock,flightTiles));
// Fleeing is not always fear (a command to flee, for example). Both the
// authoritative condition traits and a mental save origin are live evidence.
assert.ok(wispFeedIssue(hungry,[hungry,{...afraid,conditions:[{name:'Fleeing'}]}],feedClock,flightTiles));
const fearFleeing:Combatant={...afraid,conditions:[{name:'Fleeing',effectSave:{dc:20,save:'will',traits:['mental','fear']}}]};
const taggedFear:Combatant={...afraid,conditions:[{name:'Fleeing',effectTraits:['fear']}]};
for(const subject of [fearFleeing,taggedFear]){
 assert.equal(wispFeedIssue(hungry,[hungry,subject],feedClock,flightTiles),undefined);
 assert.equal(decideEnemyAction(hungry,[hungry,subject],flightEncounter,flightTiles,1).type,'feed');
 assert.ok(wispFeedIssue(hungry,[hungry,foolObservers(subject,[hungry.id])],feedClock,flightTiles));
 const fed=dispatchCombatAction(initialCombatantSnapshot([hungry,subject]),wispFeedRequest('fear-effect-feed',hungry.id),0,flightGeometry,{next:()=>0});
 assert.equal(fed.snapshot.state[0].currentHp,hungry.currentHp+2);
 assert.equal(fed.snapshot.state[0].actionsRemaining,2);
 assert.ok(wispFeedIssue(hungry,[hungry,{...subject,conditions:[]}],feedClock,flightTiles));
}

assert.equal(wispFeedIssue(hungry,[hungry,{...afraid,currentHp:0,conditions:[{name:'Dying',value:1}]}],feedClock,flightTiles),undefined);
assert.ok(wispFeedIssue({...hungry,conditions:[{name:'Fascinated'}]},feedState.state,feedClock,flightTiles));
// Keep up Appearances: this wisp thinks the frightened hero is calm, so it cannot feed.
const composed=foolObservers(afraid,[hungry.id]);
assert.ok(wispFeedIssue(hungry,[hungry,composed],feedClock,flightTiles));
assert.equal(wispFeedIssue(hungry,[hungry,foolObservers(afraid,['another'])],feedClock,flightTiles),undefined,'only the creature that was fooled');
const actor={...afraid,level:3,feats:[{...classifyImportedFeat('Keep up Appearances','Ancestry',1),slot:'Test'}],playerAncestry:'Human',playerHeritage:'Skilled',reactionAvailable:true,conditions:[]} as Combatant;
const shaken=settleCombatConditionGrants([hungry,actor],actor.id,[{name:'Frightened',value:1}],{sourceId:hungry.id,applicationId:'boo'});
const asked=openConditionResponses(shaken,feedClock);
assert.deepEqual(asked.map(o=>o.name),['Keep up Appearances']);
const performed=(roll:number)=>dispatchCombatAction(initialCombatantSnapshot([...shaken].map(c=>c.id===actor.id?{...c,skills:{deception:20},skillRanks:{deception:4}}:c)),l4ClassFeatRequest('calm'+roll,actor.id,asked[0].actionId,[],{mode:'use'}),0,
 {encounter:flightEncounter,tileMap:flightTiles,strike:{encounter:flightEncounter,tileMap:flightTiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:hungry.id}},{next:()=>(roll-.5)/20}).snapshot.state;
for(const [roll,blocked] of [[19,true],[2,false]] as const){
 const after=performed(roll);
 assert.deepEqual([after.find(c=>c.id===actor.id)!.reactionAvailable,!!wispFeedIssue(hungry,after,feedClock,flightTiles)],[false,blocked]);
}
assert.equal(decideEnemyAction(hungry,feedState.state,flightEncounter,flightTiles,1).type,'feed');
const feedReq=wispFeedRequest('wisp-feed-1',hungry.id);
const fed=dispatchCombatAction(feedState,feedReq,0,flightGeometry,{next:()=>0});
assert.equal(fed.snapshot.state[0].currentHp,hungry.currentHp+2);
assert.equal(fed.snapshot.state[0].actionsRemaining,2);
const restoredFed=JSON.parse(JSON.stringify(fed.snapshot)) as typeof fed.snapshot;
assert.ok(wispFeedIssue(restoredFed.state[0],restoredFed.state,feedClock,flightTiles),'once per round');
assert.equal(wispFeedIssue(restoredFed.state[0],restoredFed.state,{...feedClock,round:2},flightTiles),undefined);
assert.equal(dispatchCombatAction(restoredFed,wispFeedRequest('wisp-feed-2',hungry.id),restoredFed.revision,flightGeometry,new SeededRandom(42)).snapshot.revision,restoredFed.revision);
console.log('Wisp Glow and bounded Feed on Fear source, healing, frequency, AI and persistence passed.');

const relocatedGlow=combatLightsForState(glowLights,[{...flyingWisp,x:8}]);
assert.equal(relocatedGlow.length,1,'no duplicated derived light');
assert.equal(computeSquareLightLevel(0,0,glowMap,buildTileMap([]),relocatedGlow,[]),'dark','stale aura removed');
assert.equal(computeSquareLightLevel(8,0,glowMap,buildTileMap([]),relocatedGlow,[]),'bright');
assert.equal(combatLightsForState(relocatedGlow,[{...flyingWisp,defeated:true}]).length,0);
const otherLight={id:'torch-test',x:0,y:0,brightRadiusFt:10,dimRadiusFt:20};
assert.deepEqual(combatLightsForState([otherLight,...glowLights],[]),[otherLight]);
export const shock=flyingWisp.weapons.find(w=>w.id==='2rAKighB6Ywhk5s3')!;
assert.ok(isReviewedWispShock(flyingWisp,shock));
assert.deepEqual(strikeDamageSource(flyingWisp,shock),{magical:true,ghostTouch:false,materials:[]});
// Damage mixed in from elsewhere may not be magical, but nothing about the wisp is of a special material.
assert.deepEqual(strikeDamageSource(flyingWisp,shock,{mixed:true}),{materials:[]});
assert.equal(isReviewedWispShock({...flyingWisp,monsterSaveRoot:undefined},shock),false);
assert.equal(isReviewedWispShock(flyingWisp,{...shock,id:'foreign'}),false);
assert.equal(isReviewedWispShock({...flyingWisp,weapons:[shock,shock]},shock),false);
assert.equal(isReviewedWispShock(flyingWisp,{...shock,traits:['magical','fire']}),false);
const shockTarget:Combatant={...victim,x:1,y:0,zFt:0,conditions:[],currentHp:100,maxHp:100,ac:20,reactionAvailable:false,heroPoints:0};
const shockState=[flyingWisp,shockTarget];
assert.deepEqual(strikePilotIssues(shockState,flyingWisp.id,shockTarget.id,shock.id,flightGeometry.strike,'ordinary',1),[]);
console.log('Wisp working-state illumination and reviewed magical Shock preflight passed.');

 // The real elemental wisp's owned passive affects ordinary prepared Aid,
 // not its other checks or the aided creature's degree.
 for(const name of ['Earth Wisp','Fire Wisp','Water Wisp']){
  const wisp=defenseActor(name);
  assert.equal(elementalWispAidDegree(wisp,'criticalFailure'),'failure');
  assert.equal(elementalWispAidDegree(wisp,'failure'),'failure');
  assert.equal(elementalWispAidDegree(wisp,'success'),'criticalSuccess');
  assert.equal(elementalWispAidDegree(wisp,'criticalSuccess'),'criticalSuccess');
  const ally={...defenseActor('Guard'),id:'aid-recipient'};
  const prepared={...wisp,preparedAidForId:ally.id,reactionAvailable:true};
  const without={...prepared,abilities:prepared.abilities?.filter(v=>v.name!=='In Concert')};
  const expected={criticalFailure:'failure',failure:'failure',success:'criticalSuccess',criticalSuccess:'criticalSuccess'};
  for(const natural of [1,10,20]){
   const normal=planPreparedAid([without,ally],ally,()=>natural);
   const concert=planPreparedAid([prepared,ally],ally,()=>natural);
   assert.ok(normal&&concert);
   assert.equal(concert.degree,expected[normal.degree]);
   assert.ok(concert.value>=normal.value);
  }
  const settled=settlePreparedAid([prepared,ally],ally.id,prepared.id)!;
  assert.equal(settled.find(c=>c.id===prepared.id)?.reactionAvailable,false);
  assert.equal(settled.find(c=>c.id===prepared.id)?.preparedAidForId,undefined);
  assert.equal(elementalWispAidDegree({...wisp,monsterSaveRoot:undefined},'success'),'success');
 }
 console.log('Elemental wisp In Concert and ordinary Aid reaction settlement passed.');
