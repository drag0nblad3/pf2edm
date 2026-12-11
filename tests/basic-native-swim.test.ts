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
import {constructChoiceOptions,constructCombatFacts} from '../src/lib/rules/integration/constructCompanion';
import {reviewedSwimSpeed} from '../src/lib/rules/combat/waterMovement';
{
 const draft=createRecommendedDraft('Inventor',1);
 const choice=constructChoiceOptions.find(c=>c.extra==='Medium:slashing:amphibious-construction')!;
 assert.ok(choice);
 const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value:choice.label}:c)});
 const prototype=sheet.companions?.find(c=>c.constructPrototype);assert.ok(prototype);
 const owner:Combatant={...actor,id:'comb-pc-'+sheet.id,side:'pc',className:'Inventor',level:1,feats:sheet.feats,monsterSaveRoot:undefined,sourceEnemyId:undefined,x:0,y:1};
 const construct:Combatant={...actor,...constructCombatFacts(sheet,prototype),id:'comb-comp-'+prototype.id,side:'pc',masterCombatantId:owner.id,companionKind:'minion',level:1,commandedThisTurn:true,actionsRemaining:2,monsterSaveRoot:undefined,sourceEnemyId:undefined,vision:prototype.vision,speedFt:prototype.speedFt,currentHp:prototype.maxHp,maxHp:prototype.maxHp};
 const geometry={...g,strike:{...g.strike,turnOwnerId:owner.id}};
 const state=[owner,construct];
 assert.equal(reviewedSwimSpeed(construct),25);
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
