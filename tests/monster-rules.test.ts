import assert from 'node:assert/strict';
import {publishedMonsterFeatures,followupAbility} from '../src/lib/monsterRules';
import {instantiateCreature,searchCreatures} from '../src/lib/bestiary';
import type {Combatant} from '../src/types/pf2e';
const enemy=(name:string)=>{const c=searchCreatures({query:name}).find(c=>c.name===name)!;return instantiateCreature({compendiumId:c.id,id:'test',spawnX:0,spawnY:0});};
const zombie=enemy('Zombie Shambler');
assert.equal(publishedMonsterFeatures(zombie.abilities).innateSlow,true);
assert.equal(publishedMonsterFeatures(zombie.abilities).voidHealing,true);
const wolf=enemy('Wolf');assert.equal(publishedMonsterFeatures(wolf.abilities).packAttackFormula,'1d4');
const w=wolf.weapons.find(w=>w.attackEffects?.includes('knockdown'))!;
assert.ok(w);
const target={id:'hero',conditions:[],defeated:false} as unknown as Combatant;
const c={...wolf,actionsRemaining:1,lastStrikeHit:{targetId:'hero',weaponId:w.id}} as unknown as Combatant;
assert.equal(followupAbility(c,target,w),'knockdown');
assert.equal(followupAbility({...c,lastStrikeHit:undefined},target,w),undefined);
assert.equal(followupAbility(c,{...target,conditions:[{name:'Prone'}]},w),undefined);
console.log('Published monster features passed.');

import {publishedEnemyCantrip} from '../src/lib/monsterSpells';
const adept=enemy('Adept');assert.ok(adept.abilities.some(a=>a.name==='Daze'&&a.type==='spell'&&a.dc===15));
assert.equal(publishedEnemyCantrip('Daze',1,['Manual spellcasting: Arcane (DC 16, attack 8).','Manual spellcasting: Occult (DC 15, attack 7).']),undefined);
assert.equal(publishedEnemyCantrip('Fireball',5,['Manual spellcasting: Arcane (DC 21, attack 11).']),undefined);

import {planCombatActionDebit,applyCombatActionDebit} from '../src/lib/rules/integration/combatActionDebit';
import {decideEnemyAction,buildTileMap} from '../src/lib/combatEngine';
import type {CombatEncounterData} from '../src/types/pf2e';
const ready={...c,side:'enemy' as const,actionsRemaining:3,attacksThisTurn:1,conditions:[],defeated:false,x:1,y:1,zFt:0};
const victim={...target,side:'pc' as const,x:2,y:1,zFt:0,currentHp:20,maxHp:20};
const state=[ready,victim];
const pay=(cost:number,attacks=0)=>{
 const debit=planCombatActionDebit(state,ready.id,cost,attacks);
 assert.ok(debit);
 return applyCombatActionDebit(state,debit)[0];
};
assert.equal(followupAbility(ready,victim,w),'knockdown');
assert.equal(pay(1).lastStrikeHit,undefined,'intervening action clears preceding hit');
assert.equal(pay(1,1).lastStrikeHit,undefined,'new Strike clears prior hit before any roll, including flat-check failure');
assert.equal(pay(1,1).attacksThisTurn,2);
assert.equal(pay(0).lastStrikeHit,ready.lastStrikeHit,'off-turn reaction payment does not grant or consume the preceding hit');
assert.equal(pay(1).attacksThisTurn,1,'follow-up action debit does not advance MAP');
assert.equal(followupAbility(pay(1),victim,w),undefined);
assert.equal(followupAbility({...ready,skills:{athletics:NaN}},victim,w),undefined);
assert.equal(followupAbility({...ready,conditions:[{name:'Restrained'}]},victim,w),undefined);
assert.equal(followupAbility({...ready,defeated:true},victim,w),undefined);
assert.equal(followupAbility(ready,victim,{...w,isRanged:true}),undefined);
assert.equal(followupAbility({...ready,abilities:[...ready.abilities!,...ready.abilities!]},victim,w),undefined);
const encounter={gridWidth:8,gridHeight:8,ambientLight:'bright'} as CombatEncounterData;
assert.equal(decideEnemyAction(ready,state,encounter,buildTileMap([])).type,'followup');
const longReach={...w,reachFt:10};
const longEnemy={...ready,weapons:[longReach]};
const farVictim={...victim,x:3};
const wall=buildTileMap([{x:2,y:1,terrain:'wall'}]);
assert.notEqual(decideEnemyAction(longEnemy,[longEnemy,farVictim],encounter,wall).type,'followup','blocked line of effect prevents follow-up');
assert.notEqual(decideEnemyAction(ready,[ready,{...victim,x:4}],encounter,buildTileMap([])).type,'followup','out of reach prevents follow-up');
console.log('Monster immediate-Strike follow-up, debit and geometry regressions passed.');

import {explicitConditionImmunity,explicitEffectTraitImmunities} from '../src/lib/rules/integration/creatureImmunity';
import {spellEffectImmunity} from '../src/lib/rules/integration/spellDisruption';
import {applySpellOutcomeConditions} from '../src/lib/rules/integration/spellSaveOutcomes';
for(const name of ['Shadow','Brine Shark','Living Waterfall','Mist Stalker']){
 const actor={...ready,...enemy(name),conditions:[]} as unknown as Combatant;
 assert.deepEqual(spellEffectImmunity(actor,{id:'poison-effect',traits:['poison']}),['poison'],name);
 assert.deepEqual(spellEffectImmunity(actor,{id:'poison-name-only'}),[],name+' unknown trait');
 assert.deepEqual(spellEffectImmunity(actor,{id:'unrelated',traits:['fire']}),[],name+' damage resistance is not effect immunity');
 assert.equal(explicitConditionImmunity(actor,{name:'Paralyzed'}),'paralyzed',name);
 assert.equal(explicitConditionImmunity(actor,{name:'Persistent Damage',damageType:'bleed',damageFormula:'1d4'}),'bleed',name);
 const result=applySpellOutcomeConditions(actor,[{name:'Paralyzed'},{name:'Clumsy',value:1}]);
 assert.deepEqual(result.conditions,[{name:'Clumsy',value:1}],name);
 assert.deepEqual(actor.conditions,[],name+' immutable input');
 const restored=JSON.parse(JSON.stringify(actor)) as Combatant;
 assert.equal(explicitConditionImmunity(restored,{name:'Paralyzed'}),'paralyzed',name+' JSON restore');
 if(name==='Shadow'){
  assert.deepEqual(explicitEffectTraitImmunities(actor,['death','disease','poison']),['poison','disease','death-effects']);
  assert.equal(explicitConditionImmunity(actor,{name:'Unconscious'}),'unconscious');
 }else{
  assert.deepEqual(explicitEffectTraitImmunities(actor,['sleep']),['sleep']);
  assert.equal(explicitConditionImmunity(actor,{name:'Unconscious'}),undefined,'sleep immunity is not unconditional unconscious immunity');
 }
}
assert.deepEqual(explicitEffectTraitImmunities({immunities:['mental','poison']},['mental','poison','poison']),['mental','poison']);
assert.deepEqual(explicitEffectTraitImmunities({immunities:['disease']},undefined),[]);
assert.equal(explicitConditionImmunity({immunities:['poison']},{name:'Sickened',value:2}),undefined,'condition does not prove poison origin');
assert.equal(explicitConditionImmunity({immunities:['mental']},{name:'Frightened',value:1}),undefined,'condition does not prove mental origin');
console.log('Exact creature condition and trait immunities passed.');

import {initializeCombatants} from '../src/lib/combatEngine';
import {expectedMonsterSaveRoots,monsterSaveOwnershipIssue} from '../src/lib/rules/imports/monsterSaveModifiers';
import {resolveReviewedMonsterDamage} from '../src/lib/rules/imports/monsterDamageDefenses';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
const defenseEncounter=(name:string,flag=false):CombatEncounterData=>({
 id:'defense',title:'Defense fixture',subtitle:'test',description:'test',severity:'Low',xpReward:0,gridWidth:8,gridHeight:8,
 ambientLight:'bright',terrainTiles:[],pcSpawns:[],enemies:[enemy(name)],
 flagEffects:flag?[{flag:'suppress',description:'Fixture',effectType:'remove_construct_resistance'}]:[]
});
const defenseActor=(name:string,flags:string[]=[],flag=false)=>initializeCombatants([],defenseEncounter(name,flag),flags).find(a=>a.side==='enemy')!;
const shadow=defenseActor('Shadow'),automaton=defenseActor('Stalker Automaton'),soldier=defenseActor('Clockwork Soldier');
const mundane={magical:false,ghostTouch:false,materials:[]};
const magic={magical:true,ghostTouch:false,materials:[]};
const one=(type:string,amount=15)=>[{type,amount}];
const reviewed=(a:Combatant,type:string,ctx:Parameters<typeof resolveReviewedMonsterDamage>[2],amount=15)=>{
 const result=resolveReviewedMonsterDamage(a,one(type,amount),ctx);
 assert.ok(result,a.name+' '+type+' expected reviewed settlement');
 return result.total;
};
assert.equal(reviewed(shadow,'fire',magic),10);
assert.equal(reviewed(shadow,'slashing',mundane),5);
assert.equal(reviewed(shadow,'slashing',{...magic,ghostTouch:true}),15);
for(const type of ['force','vitality','spirit'])assert.equal(reviewed(shadow,type,undefined),15);
assert.equal(resolveReviewedMonsterDamage(shadow,one('fire'),undefined),undefined,'unknown magic is not nonmagical');
assert.equal(resolveReviewedMonsterDamage(shadow,one('fire'),{magical:true}),undefined,'unknown ghost touch is not false');
assert.equal(resolveReviewedMonsterDamage(shadow,one('fire'),{ghostTouch:false}),undefined,'unknown magical light context stays unresolved');
const mixed=resolveReviewedMonsterDamage(shadow,[{type:'fire',amount:12},{type:'cold',amount:8}],magic)!;
assert.equal(mixed.total,15,'one application of broad resistance per effect');
assert.equal(mixed.resistances.length,1);
assert.equal(resolveReviewedMonsterDamage(shadow,[{type:'piercing',amount:15,precision:5}],mundane)?.total,0);
assert.equal(reviewed(automaton,'slashing',mundane),10);
assert.equal(reviewed(automaton,'slashing',{...mundane,materials:['adamantine']}),15);
assert.equal(reviewed(soldier,'slashing',{...mundane,materials:['orichalcum']}),20);
assert.equal(reviewed(soldier,'electricity',undefined),20);
assert.equal(resolveReviewedMonsterDamage(soldier,one('slashing'),{magical:false}),undefined,'unknown material is not ordinary material');
const suppressed=defenseActor('Clockwork Soldier',['suppress'],true);
assert.equal(suppressed.monsterSaveRoot?.resistanceSuppressed,true);
assert.equal(reviewed(suppressed,'slashing',mundane),15);
assert.equal(reviewed(suppressed,'slashing',{...mundane,materials:['orichalcum']}),20);
const expected=expectedMonsterSaveRoots(defenseEncounter('Clockwork Soldier',true).enemies,['suppress'],defenseEncounter('Clockwork Soldier',true).flagEffects);
assert.equal(monsterSaveOwnershipIssue(suppressed,expected),undefined);
assert.ok(monsterSaveOwnershipIssue({...suppressed,monsterSaveRoot:{...suppressed.monsterSaveRoot!,resistanceSuppressed:undefined}},expected));
assert.equal(resolveReviewedMonsterDamage({...shadow,monsterSaveRoot:undefined},one('fire'),magic),undefined,'legacy remains inert');
assert.equal(resolveReviewedMonsterDamage({...shadow,monsterSaveRoot:{...shadow.monsterSaveRoot!,revision:'old'}},one('fire'),magic),undefined);
assert.equal(resolveReviewedMonsterDamage({...shadow,id:'other'},one('fire'),magic),undefined);
assert.equal(resolveDamagePackets(shadow,one('fire'),undefined,magic).total,10);
const hit=applyCombatDamage([shadow],{targetId:shadow.id,rawDamage:15,damageType:'fire',extra:{damageSource:magic}},undefined,()=>1);
assert.equal(hit.damage,10);
assert.equal(hit.state[0].currentHp,shadow.currentHp-10);
console.log('Reviewed monster damage contexts, resistance exceptions, suppression and HP settlement passed.');

import {strikeDamageSource,shadowStrikeLight} from '../src/lib/rules/integration/strikeDamageSource';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {finishStrikeDamage,applyStrikeChange} from '../src/lib/rules/integration/atomicStrike';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
const weaponDraft=createRecommendedDraft('Fighter',2);
const weaponSheet=buildCharacterSheetFromDraft({...weaponDraft,level:2,primaryWeaponId:'longsword'});
const sourceWeapon=weaponSheet.weapons.find(w=>w.id==='wpn-b-longsword')!;
assert.ok(sourceWeapon);
assert.deepEqual(strikeDamageSource({conditions:[]},sourceWeapon),{magical:true,ghostTouch:false,materials:[]});
const ordinary={...sourceWeapon,potency:0 as const,striking:0 as const};
assert.deepEqual(strikeDamageSource({conditions:[]},ordinary),{ghostTouch:false,materials:[]});
assert.deepEqual(strikeDamageSource({conditions:[]},ordinary,{magicalLight:false}),mundane);
assert.equal(strikeDamageSource({conditions:[]},{...ordinary,damageSourceInventory:undefined}),undefined);
assert.deepEqual(strikeDamageSource({conditions:[]},{...ordinary,name:'Ghost Touch Adamantine Sword'}),{ghostTouch:false,materials:[]});
const ghost={...ordinary,propertyRunes:[{name:'Ghost Touch'}]};
assert.deepEqual(strikeDamageSource({conditions:[]},ghost),{magical:true,ghostTouch:true,materials:[]});
const adamantine={...ordinary,damageSourceInventory:{materials:['adamantine'],propertyRunesKnown:true as const}};
assert.equal(reviewed(automaton,'slashing',strikeDamageSource({conditions:[]},adamantine)),15);
assert.equal(reviewed(automaton,'slashing',strikeDamageSource({conditions:[]},ordinary)),10);
assert.equal(reviewed(shadow,'slashing',strikeDamageSource({conditions:[]},sourceWeapon)),10);
assert.equal(reviewed(shadow,'slashing',strikeDamageSource({conditions:[]},ghost)),15);
assert.equal(strikeDamageSource({conditions:[]},sourceWeapon,{mixed:true}),undefined);
assert.equal(strikeDamageSource({conditions:[]},{...sourceWeapon,isRanged:true}),undefined);
assert.equal(strikeDamageSource({conditions:[{name:'Runic Weapon',weaponId:'other'}]},ordinary)?.magical,undefined);
assert.equal(strikeDamageSource({conditions:[{name:'Runic Weapon',weaponId:ordinary.id}]},ordinary)?.magical,true);
assert.deepEqual(strikeDamageSource({conditions:[]},JSON.parse(JSON.stringify(sourceWeapon))),strikeDamageSource({conditions:[]},sourceWeapon));
const strikeState=[shadow];
const strikePlan={targetId:shadow.id,damageType:'slashing',packets:one('slashing'),persistent:[],critical:false,attackerId:'fixture-weapon-owner',turnOwnerId:'fixture-weapon-owner',damageSource:strikeDamageSource({conditions:[]},sourceWeapon)};
const actionInstance={id:'defense-strike',rootId:'defense-strike',actorId:'fixture-weapon-owner',actionId:'basic:strike',mode:'ordinary' as const};
const settlement=finishStrikeDamage(strikeState,actionInstance,strikePlan,new SeededRandom(42));
assert.equal(settlement.state[0].currentHp,shadow.currentHp-10);
const restoredDelta=JSON.parse(JSON.stringify(settlement.changes[0]));
assert.deepEqual(applyStrikeChange(strikeState,restoredDelta),settlement.state,'replayed Strike retains contextual mitigation');
console.log('Weapon source facts, actual native builder inventory, unknown/mixed source gates and deterministic Strike replay passed.');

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

import {hasReviewedWispImmunity,reviewedWispExceptionSource,wispSpellImmune} from '../src/lib/rules/integration/wispSpellImmunity';
import {resolveSpellEntry} from '../src/lib/compendium/spellRules';
const wisp=defenseActor("Will-o'-Wisp");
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

import {computeReachableCells} from '../src/lib/rules/combat/reachability';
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

import {reviewedFlySpeed,reviewedHorizontalFlightCells} from '../src/lib/rules/combat/reachability';
import {planGroundMovement} from '../src/lib/rules/integration/groundMovement';
import {initialCombatantSnapshot,dispatchCombatAction,moveRequest} from '../src/lib/rules/integration/basicCombatActions';
const flyingWisp:Combatant={...wisp,x:0,y:0,zFt:0,actionsRemaining:3};
const flightEncounter={...defenseEncounter("Will-o'-Wisp"),gridWidth:14,gridHeight:1};
const flightTiles=buildTileMap([{x:1,y:0,terrain:'greater_difficult'}]);
const flightGeometry={encounter:flightEncounter,tileMap:flightTiles,strike:{encounter:flightEncounter,tileMap:flightTiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:flyingWisp.id}};
assert.equal(reviewedFlySpeed(flyingWisp),50);
assert.equal(reviewedFlySpeed({...flyingWisp,monsterSaveRoot:undefined}),undefined);
assert.equal(reviewedFlySpeed({...flyingWisp,id:'foreign'}),undefined);
assert.equal(reviewedFlySpeed({...flyingWisp,monsterSaveRoot:{...flyingWisp.monsterSaveRoot!,revision:'stale'}}),undefined);
assert.equal(computeReachableCells(flyingWisp,flightEncounter,flightTiles,[flyingWisp],'stride').size,0,'fly-only root cannot Stride');
const flightCells=reviewedHorizontalFlightCells(flyingWisp,flightEncounter,flightTiles,[flyingWisp]);
assert.equal(flightCells.get('10,0')?.cost,50,'fly Speed ignores ground difficult terrain');
assert.equal(flightCells.has('11,0'),false);
assert.equal(reviewedHorizontalFlightCells({...flyingWisp,conditions:[{name:'Grabbed'}]},flightEncounter,flightTiles,[]).size,0);
for(const terrain of [{x:1,y:0,terrain:'wall' as const},{x:1,y:0,terrain:'hazard' as const},{x:1,y:0,terrain:'open' as const,elevationFt:5}]){
 const blockedMap=buildTileMap([terrain]);
 assert.equal(reviewedHorizontalFlightCells(flyingWisp,flightEncounter,blockedMap,[flyingWisp]).has('2,0'),false);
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
