import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData,GridTile} from '../src/types/pf2e';
import {initialCombatantSnapshot,dispatchCombatAction,moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import {computeReachableCells} from '../src/lib/rules/combat/reachability';
import {planGroundMovement} from '../src/lib/rules/integration/groundMovement';
const actor={id:'scout',sourceEnemyId:'scout-placement',side:'enemy',name:'Scout',x:0,y:0,zFt:0,size:'Medium',level:2,currentHp:30,maxHp:30,tempHp:0,actionsRemaining:3,attacksThisTurn:0,reactionAvailable:true,defeated:false,perception:12,vision:'darkvision',speedFt:20,ac:16,skills:{},saves:{fortitude:8,reflex:8,will:6},weapons:[],conditions:[],monsterSaveRoot:{parentId:'pathfinder-monster-core:qRUezfNovWdrZtdt',revision:'7d3884d3ef447afbb4434ec4d0802cceaa615ac7',actorId:'scout',placementId:'scout-placement'}} as unknown as Combatant;
const encounter={id:'swim',gridWidth:10,gridHeight:2,ambientLight:'bright',enemies:[]} as unknown as CombatEncounterData;
const tileMap=new Map<string,GridTile>(Array.from({length:9},(_,x)=>[x+',0',{x,y:0,terrain:'water'} as GridTile]));
const g={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true}};
const cells=computeReachableCells(actor,encounter,tileMap,[actor],'swim');
assert.equal(cells.get('8,0')?.cost,40);
assert.equal(cells.has('1,1'),false);
assert.equal(computeReachableCells({...actor,monsterSaveRoot:undefined},encounter,tileMap,[actor],'swim').size,0);
assert.equal(planGroundMovement([actor],actor.id,'swim',8,0,g).route,'resolver');
const start=initialCombatantSnapshot([actor]);
const done=dispatchCombatAction(start,moveRequest('swim',actor.id,'swim',8,0),0,g,{next:()=>0.5});
assert.equal(done.route.route,'resolver');
assert.equal(done.snapshot.state[0].x,8);
assert.equal(done.snapshot.state[0].actionsRemaining,2);
console.log('Ordinary native Swim passed');

import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {constructChoiceOptions,constructCombatFacts,createPrototypeConstruct,BREAKTHROUGH_INNOVATION,REVOLUTIONARY_INNOVATION} from '../src/lib/rules/integration/constructCompanion';
import {reviewedSwimSpeed} from '../src/lib/rules/combat/waterMovement';
import {directClassFeatureRecords} from '../src/lib/compendium/directClassFeatureGrants';
import {OFFENSIVE_BOOST} from '../src/lib/rules/integration/inventorOffensiveBoost';
for(const level of [1,7,15] as const){
 const draft=createRecommendedDraft('Inventor',1);
 const choice=constructChoiceOptions.find(c=>c.extra==='Medium:slashing:'+(level===1?'amphibious-construction':'accelerated-mobility'))!;
 assert.ok(choice);
 const picks=draft.taggedClassChoices!.map(c=>c.flag==='innovation'?{...c,value:choice.label}:c);
 const base=buildCharacterSheetFromDraft({...draft,taggedClassChoices:picks});
 const original=base.companions?.find(c=>c.constructPrototype);assert.ok(original);
 const selected=level===1?picks:[...picks,{sourceId:BREAKTHROUGH_INNOVATION,flag:'breakthroughModification',value:level===7?'Amphibious Construction':'Durable Construction'},...(level===15?[{sourceId:OFFENSIVE_BOOST,flag:'offensiveBoostDamage',value:'Ignition (fire)'},{sourceId:REVOLUTIONARY_INNOVATION,flag:'revolutionaryModification',value:'Amphibious Construction'}]:[])];
 const feats=directClassFeatureRecords('Inventor',level,selected).records;
 const prototype=createPrototypeConstruct(original.id,original.name,level,choice.choice,0,level===7?'amphibious-construction':level===15?'durable-construction':undefined,level===15,level===15?'amphibious-construction':undefined);
 const sheet={...base,level,feats,companions:[prototype]};
 const owner:Combatant={...actor,id:'comb-pc-'+sheet.id,side:'pc',className:'Inventor',level,feats:sheet.feats,monsterSaveRoot:undefined,sourceEnemyId:undefined,x:0,y:1};
 const construct:Combatant={...actor,...constructCombatFacts(sheet,prototype),id:'comb-comp-'+prototype.id,side:'pc',masterCombatantId:owner.id,companionKind:'minion',level,commandedThisTurn:true,actionsRemaining:2,monsterSaveRoot:undefined,sourceEnemyId:undefined,vision:prototype.vision,speedFt:prototype.speedFt,currentHp:prototype.maxHp,maxHp:prototype.maxHp};
 const geometry={...g,strike:{...g.strike,turnOwnerId:owner.id}};
 const state=[owner,construct];
 assert.equal(reviewedSwimSpeed(construct),25);
 if(level>1)assert.equal(reviewedSwimSpeed({...construct,level:level-1}),undefined);
 const cells=computeReachableCells(construct,encounter,tileMap,state,'swim');
 assert.equal(cells.get('5,0')?.cost,25);
 assert.equal(cells.has('6,0'),false);
 assert.equal(planGroundMovement(state,construct.id,'swim',5,0,geometry).route,'resolver');
 const request=moveRequest('construct-swim',construct.id,'swim',5,0);
 const done=dispatchCombatAction(initialCombatantSnapshot(state),request,0,geometry,{next:()=>0.5});
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 assert.equal(done.snapshot.state[0].actionsRemaining,3);
 assert.equal(done.snapshot.state[1].actionsRemaining,1);
 assert.equal(done.snapshot.state[1].x,5);
 for(const invalid of [{...construct,commandedThisTurn:false},{...construct,masterCombatantId:'other'}]){
  assert.equal(dispatchCombatAction(initialCombatantSnapshot([owner,invalid]),request,0,geometry,{next:()=>0.5}).snapshot.revision,0);
 }
}

import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {reviewedClimbSpeed} from '../src/lib/rules/combat/movementTraversal';
{
 const root=classifyImportedFeat('Undersea Privateer Dedication','Archetype',2);
 const trained=classifyImportedFeat('Trained Swimmer','Archetype',4);
 const fast=classifyImportedFeat('Fast Swimmer','Archetype',4);
 const pc:Combatant={...actor,side:'pc',level:4,monsterSaveRoot:undefined,sourceEnemyId:undefined,feats:[root,trained],conditions:[]};
 assert.equal(reviewedSwimSpeed(pc),15);
 assert.equal(movementAllowanceFt(pc,[pc],'swim'),15);
 assert.equal(computeReachableCells(pc,encounter,tileMap,[pc],'swim').get('3,0')?.cost,15);
 assert.equal(computeReachableCells(pc,encounter,tileMap,[pc],'swim').has('4,0'),false);
 const quick={...pc,feats:[root,trained,fast]};
 assert.equal(reviewedSwimSpeed(quick),20);
 assert.equal(computeReachableCells(quick,encounter,tileMap,[quick],'swim').get('4,0')?.cost,20);
 for(const feats of [[trained,fast],[root,fast],[root,trained,trained,fast]])assert.equal(reviewedSwimSpeed({...pc,feats}),undefined);
 assert.equal(reviewedSwimSpeed({...quick,level:3}),undefined);
 const vampire=classifyImportedFeat('Vampire Dedication','Archetype',2),clinging=classifyImportedFeat('Clinging Climber','Archetype',4);
 const climber={...pc,feats:[vampire,clinging]};
 assert.equal(reviewedClimbSpeed(climber),15);
 assert.equal(movementAllowanceFt(climber,[climber],'climb'),15);
 assert.equal(reviewedClimbSpeed({...climber,feats:[clinging]}),undefined);
 assert.equal(reviewedClimbSpeed({...climber,level:3}),undefined);
}


// Student of Water contributes standard cover through the ordinary AC and
// area-save cover owners. Geometry remains observer-relative and nonstacking.
import {getEffectiveAC,getAreaCoverBonus} from '../src/lib/rules/combat/statistics';
import {studentWaterCover,submergedWaterFootprint} from '../src/lib/rules/combat/waterMovement';
const studentFeat=classifyImportedFeat('Student of Water','Class',2);
assert.equal(studentFeat.publishedFeatSourceId,'feats:WHplmUTHN8L6q1b2');
const student={...actor,id:'student',side:'pc' as const,className:'Monk',level:2,x:1,y:0,monsterSaveRoot:undefined,feats:[studentFeat],conditions:[]};
const landFoe={...actor,id:'shore',x:1,y:1};
const waterFoe={...actor,id:'water-foe',x:2,y:0};
const shallow=new Map(tileMap);shallow.set('1,0',{x:1,y:0,terrain:'water',shallowWater:true});
assert.equal(submergedWaterFootprint(student,tileMap),true);
assert.equal(submergedWaterFootprint(student,shallow),false);
assert.equal(studentWaterCover(student,landFoe,tileMap),2);
assert.equal(studentWaterCover(student,waterFoe,tileMap),0);
assert.equal(studentWaterCover(student,landFoe,shallow),0);
assert.equal(studentWaterCover({...student,feats:[]},landFoe,tileMap),0);
assert.equal(studentWaterCover({...student,className:'Fighter'},landFoe,tileMap),0);
assert.equal(studentWaterCover({...student,level:1},landFoe,tileMap),0);
assert.equal(studentWaterCover({...student,conditions:[{name:'Flying'}]},landFoe,tileMap),0);
assert.equal(studentWaterCover({...student,size:'Large'},landFoe,tileMap),0);
assert.equal(studentWaterCover(student,{...waterFoe,conditions:[{name:'Flying'}]},tileMap),2);
assert.equal(getEffectiveAC(student,landFoe,[student,landFoe],tileMap,{ranged:true}).coverBonus,2);
assert.equal(getEffectiveAC(student,waterFoe,[student,waterFoe],tileMap,{ranged:true}).coverBonus,0);
assert.equal(getEffectiveAC({...student,conditions:[{name:'Taking Cover'}]},landFoe,[student,landFoe],tileMap,{ranged:true}).coverBonus,4);
assert.equal(getAreaCoverBonus(student,1,1,tileMap),2);
assert.equal(getAreaCoverBonus(student,2,0,tileMap),0);
assert.equal(getAreaCoverBonus(student,1,1,shallow),0);

import {classFeatSkillGrantRecords} from '../src/lib/classFeatSkillGrants';
const studentParent={...studentFeat,slot:'Class Feat 2'};
const studentGrants=(level:number,rank:0|2|4|6|8)=>classFeatSkillGrantRecords('Monk',level,[studentParent],{athletics:{profRank:rank}});
assert.equal(studentGrants(2,0).length,0);
assert.deepEqual(studentGrants(2,2).map(f=>f.publishedFeatSourceId),['feats:iOY6YfGBaOvMNAor']);
assert.deepEqual(studentGrants(6,6).map(f=>f.publishedFeatSourceId),['feats:iOY6YfGBaOvMNAor']);
assert.deepEqual(studentGrants(7,4).map(f=>f.publishedFeatSourceId),['feats:iOY6YfGBaOvMNAor']);
assert.deepEqual(studentGrants(7,6).map(f=>[f.publishedFeatSourceId,f.level]),[['feats:iOY6YfGBaOvMNAor',2],['feats:MTO0spetPKyIa4sT',7]]);

import {aquaticOffGuard,aquaticAttackModifiers,aquaticRangeIncrement,ownsUnderwaterMarauder} from '../src/lib/rules/combat/waterMovement';
const marauderFeat=studentGrants(2,2)[0];
const trainedStudent:Combatant={...student,feats:[studentParent,marauderFeat],skillRanks:{athletics:2}};
const meleeSlash={isRanged:false,damageType:'slashing' as const};
assert.equal(ownsUnderwaterMarauder(trainedStudent),true);
assert.equal(aquaticOffGuard(student,tileMap),true);
assert.equal(aquaticOffGuard(trainedStudent,tileMap),false);
assert.equal(aquaticOffGuard(actor,tileMap),false,'reviewed native swim Speed');
assert.equal(aquaticOffGuard(student,shallow),false);
assert.equal(getEffectiveAC(student,landFoe,[student,landFoe],tileMap,{ranged:true}).isOffGuard,true);
assert.equal(getEffectiveAC(trainedStudent,landFoe,[trainedStudent,landFoe],tileMap,{ranged:true}).isOffGuard,false);
assert.equal(getEffectiveAC({...trainedStudent,conditions:[{name:'Prone'}]},landFoe,[trainedStudent,landFoe],tileMap,{ranged:true}).isOffGuard,true);
assert.equal(aquaticAttackModifiers(student,landFoe,meleeSlash,tileMap)[0]?.value,-2);
assert.equal(aquaticAttackModifiers(trainedStudent,landFoe,meleeSlash,tileMap).length,0);
assert.equal(aquaticAttackModifiers(trainedStudent,landFoe,{...meleeSlash,isRanged:true},tileMap)[0]?.value,-2);
assert.equal(aquaticAttackModifiers(landFoe,trainedStudent,meleeSlash,tileMap)[0]?.value,-2);
assert.equal(aquaticAttackModifiers(student,landFoe,meleeSlash,tileMap,'piercing').length,0);
assert.equal(aquaticAttackModifiers(student,landFoe,meleeSlash,shallow).length,0);
assert.equal(aquaticRangeIncrement(landFoe,trainedStudent,30,tileMap),15);
assert.equal(aquaticRangeIncrement(student,landFoe,30,shallow),30);

import {waterSprintSurfaceStep,waterSprintRank} from '../src/lib/rules/combat/waterSprint';
const sprintGrant=studentGrants(7,6)[1];
const sprinter:Combatant={...student,level:7,x:0,y:1,speedFt:30,skillRanks:{athletics:6},feats:[studentParent,sprintGrant]};
const sprintEncounter={...encounter,gridWidth:10,gridHeight:3};
const sprintTiles=new Map<string,GridTile>([['3,1',{x:3,y:1,terrain:'water'}],['4,1',{x:4,y:1,terrain:'water'}],['4,2',{x:4,y:2,terrain:'water'}]]);
const straight=['0,1','1,1','2,1','3,1','4,1','5,1'];
// Three dry squares after departure are needed at Speed 30.
const longTiles=new Map(sprintTiles);longTiles.delete('3,1');longTiles.set('5,1',{x:5,y:1,terrain:'water'});
const run=['0,1','1,1','2,1','3,1','4,1','5,1','6,1'];
assert.equal(waterSprintRank(sprinter),6);
assert.equal(waterSprintSurfaceStep(sprinter,sprintTiles,straight,3,30,0),false);
assert.equal(waterSprintSurfaceStep(sprinter,longTiles,run,4,30,0),true);
assert.equal(waterSprintSurfaceStep(sprinter,longTiles,['0,1','1,1','2,1','3,1','4,1','4,2'],4,30,0),false);
assert.equal(waterSprintSurfaceStep({...sprinter,level:15,skillRanks:{athletics:8}},sprintTiles,['0,1','1,1','2,1','3,1','4,2'],4,30,0),true);
assert.equal(waterSprintRank({...sprinter,feats:[studentParent]}),0);
assert.equal(computeReachableCells(sprinter,sprintEncounter,longTiles,[sprinter],'stride').get('6,1')?.cost,30);
assert.equal(computeReachableCells(sprinter,sprintEncounter,longTiles,[sprinter],'stride',undefined,false,run).get('6,1')?.cost,30);
assert.equal(computeReachableCells({...sprinter,feats:[]},sprintEncounter,longTiles,[sprinter],'stride',undefined,false,run).has('6,1'),false);
const sprintGeometry={...g,encounter:sprintEncounter,tileMap:longTiles,strike:{...g.strike,encounter:sprintEncounter,tileMap:longTiles,turnOwnerId:sprinter.id},movementConsequences:{encounterLevel:7,hazardsDisabled:false,turnOwnerId:sprinter.id}};
const sprintDone=dispatchCombatAction(initialCombatantSnapshot([sprinter]),moveRequest('water-sprint',sprinter.id,'stride',6,1),0,sprintGeometry,{next:()=>0.5});
assert.equal(sprintDone.snapshot.state[0].x,6);
assert.equal(sprintDone.snapshot.state[0].actionsRemaining,2);
