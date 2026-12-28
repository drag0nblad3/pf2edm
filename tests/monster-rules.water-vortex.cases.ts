import assert from 'node:assert/strict';
import type {Combatant,GridTile} from '../src/types/pf2e';
import {initializeCombatants,buildTileMap} from '../src/lib/combatEngine';
import {defenseEncounter} from './monster-rules.traits-defenses-and-source-facts.cases';
import {waterAuraDifficultKeys} from '../src/lib/rules/integration/monsterTerrain';
import {computeReachableCells} from '../src/lib/rules/combat/reachability';
import {planGroundMovement} from '../src/lib/rules/integration/groundMovement';

const water:GridTile[]=[
 ...Array.from({length:16},(_,x)=>({x,y:0,terrain:'water' as const})),
 ...[1,2,3].flatMap(y=>[2,3].map(x=>({x,y,terrain:'water' as const}))),
 {x:2,y:5,terrain:'water'},
];
const arena={...defenseEncounter('Living Waterfall'),gridWidth:16,gridHeight:8,terrainTiles:water};
const origin={...initializeCombatants([],arena,[])[0],x:2,y:2,zFt:0,conditions:[]};
const swimmer:Combatant={...origin,id:'swimmer',side:'pc',x:0,y:0,size:'Medium',spaceSquares:undefined,traits:['humanoid'],monsterSaveRoot:undefined,abilities:[],alternateSpeeds:{swim:30},conditions:[],actionsRemaining:3};
const tiles=buildTileMap(water);
const state=[origin,swimmer];
const keys=waterAuraDifficultKeys(swimmer,state,tiles);
assert.ok(keys?.has('2,0'),'connected water in range');
assert.ok(!keys?.has('2,5'),'separate pool');
assert.ok(!keys?.has('15,0'),'out of range');
assert.equal(waterAuraDifficultKeys({...swimmer,traits:['water']},state,tiles),undefined);
assert.equal(waterAuraDifficultKeys(swimmer,[{...origin,defeated:true},swimmer],tiles),undefined);
assert.equal(waterAuraDifficultKeys(swimmer,[{...origin,abilities:[]},swimmer],tiles),undefined);
const cells=computeReachableCells(swimmer,arena,tiles,state,'swim');
assert.equal(cells.get('3,0')?.cost,30);
assert.ok(!cells.has('4,0'));
const immune={...swimmer,traits:['water']};
assert.equal(computeReachableCells(immune,arena,tiles,[origin,immune],'swim').get('6,0')?.cost,30);
const strike={encounter:arena,tileMap:tiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:swimmer.id};
const geometry={encounter:arena,tileMap:tiles,strike,movementConsequences:{encounterLevel:5,hazardsDisabled:false,turnOwnerId:swimmer.id}};
const plan=planGroundMovement(state,swimmer.id,'swim',3,0,geometry);
assert.ok(plan.route==='resolver'&&plan.cost===30);
assert.equal(planGroundMovement(state,swimmer.id,'swim',4,0,geometry).route,'rejected');
console.log('Living Waterfall Vortex: connected water, trait exemption, live movement cost.');

// The live terrain owner also informs tactical destinations. Waterbound should
// not be bypassed by virtual AI states or by an arbitrary movement preference.
import {enemyAIProfile} from '../src/lib/rules/combat/enemyCognition';
import {evaluateDestinationTacticalDelta} from '../src/lib/rules/combat/enemyTacticalAppraisal';
import {reconcileWaterbound} from '../src/lib/rules/integration/monsterWaterbound';
{
 const actor=reconcileWaterbound(origin,tiles),profile=enemyAIProfile(actor);
 const score=(a:Combatant,x:number,y:number)=>evaluateDestinationTacticalDelta({enemy:a,cx:x,cy:y,cz:0,nearestPc:swimmer,hostiles:[swimmer],allies:[],allCombatants:[a,swimmer],tileMap:tiles,profile,memory:undefined,meleeWeapon:undefined,rangedWeapon:undefined}).scoreDelta;
 const dry={...actor,x:7,y:5};
 assert.equal(score(actor,2,2)-score(actor,7,5),35,'ordinary wet-to-dry movement loses next-turn action and reaction access');
 const dryActor=reconcileWaterbound(dry,tiles);
 assert.equal(score(dryActor,2,2)-score(dryActor,7,5),35,'returning to water improves next-turn economy');
 const unowned={...actor,monsterSaveRoot:undefined};
 assert.equal(score(unowned,2,2),score(unowned,7,5),'a creature without this rule has no water-contact penalty');
 const independentlySlowed:Combatant={...actor,conditions:[{name:'Slowed',value:2,sourceId:'another-source'}]};
 assert.equal(score(independentlySlowed,2,2)-score(independentlySlowed,7,5),10,'do not double-count an independent stronger Slowed condition');
 assert.equal(actor.conditions.length,0,'virtual scoring does not mutate the source actor');
}
