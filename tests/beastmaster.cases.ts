import assert from 'node:assert/strict';
import type {CombatEncounterData,Combatant,CompanionProfile} from '../src/types/pf2e';
import {activeCompanion,advanceCompanion,callCompanion,canAdvanceCompanion,companionChoices,fieldedCompanions} from '../src/lib/activeCompanion';
import {createAnimalCompanion,rescaleCompanionToLevel} from '../src/lib/pf2eCompanions';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {dispatchCombatAction,initialCombatantSnapshot,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {l4ClassFeatRequest} from '../src/lib/rules/integration/l4ClassFeatActions';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {getConditionValue,hasCondition} from '../src/lib/rules/combat/conditionState';
import {applyCombatActionDebit,planCombatActionDebit} from '../src/lib/rules/integration/combatActionDebit';
import {naturesPrecisionDice,packFoes,packStrikeIssue,tenaciousEndurance} from '../src/lib/rules/integration/beastmasterFeats';
import {PACK_MOVEMENT} from '../src/lib/rules/integration/sustainedGifts';
import {SWIFT_GUARDIAN,TIMESTREAM,initiativeActionsFor,winsInitiativeTies} from '../src/lib/rules/integration/initiativeFreeActions';
import {initializeEncounterWithExploration} from '../src/lib/rules/combat/encounterInitialization';
import {enemy,geometry,hero} from './rules-atomic-strike.core-reactions-checkpoints.cases';

const feat=(name:string,level:number)=>({...classifyImportedFeat(name,'Archetype',level),slot:'Free Archetype '+level});
const root=feat('Beastmaster Dedication',2);

// Companions: one is active, each grows on its own, and Swift Guardian swaps them as the fight starts.
{
 const sheet={...buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',8)),feats:[root,feat('Mature Beastmaster Companion',4),feat('Swift Guardian',6)]};
 const beast=(subtype:string,extra:Partial<CompanionProfile>={})=>({...createAnimalCompanion(subtype,8,{isMature:true}),id:subtype,...extra});
 const pc={...sheet,companions:[beast('Wolf'),beast('Bear',{stabled:true})]};
 assert.deepEqual([activeCompanion(pc)?.id,companionChoices(pc).length,fieldedCompanions(pc).map(c=>c.id)],['Wolf',2,['Wolf']]);
 const called=callCompanion(pc,'Bear');
 assert.deepEqual(fieldedCompanions(called).map(c=>c.id),['Bear']);
 assert.deepEqual(fieldedCompanions({...pc,companions:pc.companions.map(c=>({...c,stabled:undefined}))}).map(c=>c.id),['Wolf'],'an older save brings only one');
 assert.deepEqual(fieldedCompanions({...pc,feats:[]}).map(c=>c.id),['Wolf'],'a companion left behind stays there');
 assert.equal(rescaleCompanionToLevel(pc.companions[1],9,80,25,true).stabled,true);
 assert.equal(canAdvanceCompanion(pc,pc.companions[0]),false);
 const grown={...pc,feats:[...pc.feats,feat('Incredible Beastmaster Companion',8)]},nimble=advanceCompanion(grown,'Wolf','Nimble');
 assert.equal(nimble.companions![0].animalAdvancement,'Nimble');
 // Player Core: +2 Dexterity and expert in unarmored defense.
 assert.equal(nimble.companions![0].ac,pc.companions[0].ac+4);
 assert.equal(advanceCompanion(grown,'Bear','Savage').companions![0].animalAdvancement,undefined);
 assert.equal(canAdvanceCompanion(nimble,nimble.companions![0]),false);
 const choice=initiativeActionsFor([pc]).find(a=>a.profile.key===SWIFT_GUARDIAN);
 assert.deepEqual(choice?.profile.options?.(pc).map(o=>o.id),['Bear']);
 const field={id:'field',title:'Field',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:2,y:2}],enemies:[]} as CombatEncounterData;
 const arrives=(entries:string[])=>initializeEncounterWithExploration([pc],field,[],'none',[],undefined,[],undefined,entries).combatants.filter(c=>c.companionKind==='animal_companion').map(c=>c.id);
 assert.deepEqual([arrives([]),arrives([SWIFT_GUARDIAN+':'+pc.id+'@Bear'])],[['comb-comp-Wolf'],['comb-comp-Bear']]);
 // Chronoskimmer: 10 instead of a roll, or a DC 11 flat check for 19 or 1.
 const skimmer={...sheet,feats:[feat('Chronoskimmer Dedication',2)],companions:[]};
 const die=(option:string,next:number)=>initializeEncounterWithExploration([skimmer],field,[],'none',[],{next:()=>next},[],undefined,option?[TIMESTREAM+':'+skimmer.id+'@'+option]:[]).initiativeObservations[0].die;
 assert.deepEqual([die('',.2),die('stabilize',.2),die('destabilize',.5),die('destabilize',.49)],[5,10,19,1]);
 assert.deepEqual([winsInitiativeTies(skimmer),winsInitiativeTies(sheet)],[true,false]);
}

const beastmaster=(names:[string,number][],extra:Partial<Combatant>={})=>({...hero,level:8,x:0,y:2,feats:[root,...names.map(([n,l])=>feat(n,l))],flourishUsed:false,...extra}) as Combatant;
const fang={...hero.weapons[0],id:'jaws',name:'Jaws',traits:['finesse'],attackAttribute:'dex' as const};
const wolf=(extra:Partial<Combatant>={})=>({...hero,id:'wolf',name:'Wolf',size:'Large',companionKind:'animal_companion',masterCombatantId:'hero',feats:[],weapons:[fang],heldWeaponHands:undefined,x:0,y:4,maxHp:60,currentHp:60,actionsRemaining:0,...extra}) as unknown as Combatant;
const foe={...enemy,id:'e1',x:1,y:2,maxHp:200,currentHp:200,size:'Medium',conditions:[]} as Combatant;

// Nature's Precision and Tenacious Endurance belong to the companion of someone who owns them.
{
 const owner=beastmaster([["Nature's Precision",6],['Tenacious Endurance',6]]),pup=wolf();
 assert.deepEqual([naturesPrecisionDice([owner,pup],pup,fang,true),naturesPrecisionDice([owner,pup],pup,fang,false),naturesPrecisionDice([owner,pup],pup,{...fang,traits:[]},true),naturesPrecisionDice([beastmaster([]),pup],pup,fang,true)],[1,0,0,0]);
 const bitten=(feats:Combatant)=>applyCombatDamage([feats,pup,foe],{targetId:'wolf',rawDamage:70,damageType:'slashing',isCrit:false} as never,'e1',()=>10).state.find(c=>c.id==='wolf')!;
 assert.deepEqual([bitten(owner).currentHp,getConditionValue(bitten(owner),'Wounded'),bitten(beastmaster([])).currentHp],[1,1,0]);
}

// Bestial Protection: a smaller foe beside the companion is frightened before it rolls.
{
 const attack=(beast:Combatant,names:[string,number][]=[['Bestial Protection',6]])=>{
  const g={...geometry,strike:{...geometry.strike,turnOwnerId:'e1'}},start=initialCombatantSnapshot([beastmaster(names),beast,{...foe,actionsRemaining:3}]);
  const done=dispatchCombatAction(start,strikeRequest('bite','e1','hero',foe.weapons[0].id),0,g,{next:()=>.5});
  const r=done.snapshot.receipts[0]??done.snapshot.pending;
  assert.ok(r,JSON.stringify(done.route).slice(0,400));
  return getConditionValue(done.snapshot.state.find(c=>c.id==='e1')!,'Frightened');
 };
 assert.deepEqual([attack(wolf({x:1,y:3})),attack(wolf({x:1,y:3,size:'Medium'})),attack(wolf({x:1,y:9})),attack(wolf({x:1,y:3}),[])],[1,0,0,0]);
}

// Pack Movement: two free moves, then a free Strike each against a creature both can reach.
{
 const owner=beastmaster([['Pack Movement',8]],{x:0,y:2,actionsRemaining:3}),target={...foe,x:3,y:2};
 const act=(s:ReturnType<typeof initialCombatantSnapshot>,r:Parameters<typeof dispatchCombatAction>[1])=>{
  const done=dispatchCombatAction(s,r,s.revision,geometry,{next:()=>.6});
  assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',r.id+' '+JSON.stringify('result' in done.route&&'issues' in done.route.result?done.route.result.issues:done.route).slice(0,500));
  return done.snapshot;
 };
 const at=(s:ReturnType<typeof initialCombatantSnapshot>,id:string)=>s.state.find(c=>c.id===id)!;
 let s=act(initialCombatantSnapshot([owner,wolf({x:0,y:4,size:'Medium'}),target]),l4ClassFeatRequest('pack','hero',PACK_MOVEMENT));
 assert.deepEqual([at(s,'hero').actionsRemaining,at(s,'hero').flourishUsed],[1,true]);
 const move=(id:string,who:string,x:number,y:number)=>({id,actorId:who,actionId:'basic:stride',targetIds:[],choices:{x,y}});
 s=act(s,move('h','hero',2,2));
 assert.equal(packFoes(s.state,at(s,'hero')).length,0,'the companion has not moved');
 s=act(s,move('w','wolf',2,3));
 assert.deepEqual(packFoes(s.state,at(s,'hero')).map(c=>c.id),['e1']);
 s=act(s,strikeRequest('hs','hero','e1',owner.weapons[0].id));
 // The board settles a companion's own Strike through the shared payment.
 const pays=()=>planCombatActionDebit(s.state,'wolf',1,1,'strike','jaws');
 assert.deepEqual([pays()?.regularCost,packStrikeIssue(s.state,at(s,'wolf'),'e1',fang),!!packStrikeIssue([...s.state,{...target,id:'e2',x:9,y:9}],at(s,'wolf'),'e2',fang)],[0,undefined,true]);
 const spent=applyCombatActionDebit(s.state,pays()!);
 assert.deepEqual([at(s,'hero').actionsRemaining,planCombatActionDebit(spent,'wolf',1,1,'strike','jaws')],[1,null],'one Strike each, and nothing more was paid');
 assert.ok(!spent.some(c=>hasCondition(c,'Sustained Gift')));
}
console.log('Beastmaster: active companion, growth, Swift Guardian, and its level 6 and 8 feats passed.');
