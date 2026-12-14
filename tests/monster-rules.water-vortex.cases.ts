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
