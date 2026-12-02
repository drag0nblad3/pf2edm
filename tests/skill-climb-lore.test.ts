import assert from 'node:assert/strict';
import { climbDistance, climbCells, canClimbWithHands, combatClimber } from '../src/lib/skillMobility';
import { loreDegree, unmistakableLoreRank } from '../src/lib/skillLore';
import type { Combatant, GridTile, ImportedFeat } from '../src/types/pf2e';
import type { RecallSkillOption } from '../src/lib/enemyIntel';

const feat=(name:string)=>({name}) as ImportedFeat;
const actor={id:'pc',x:2,y:2,zFt:0,speedFt:25,conditions:[],freeHands:2,skillRanks:{athletics:2},feats:[]} as unknown as Combatant;
assert.equal(climbDistance(actor,'success'),5);
assert.equal(climbDistance(actor,'criticalSuccess'),10);
assert.equal(climbDistance({...actor,speedFt:40},'success'),10);
assert.equal(climbDistance({...actor,speedFt:15},'criticalSuccess'),10);
assert.equal(climbDistance(actor,'failure'),0);
assert.equal(canClimbWithHands({...actor,freeHands:1}),false);
const climber={...actor,freeHands:1,feats:[feat('Combat Climber')]};
assert.equal(combatClimber(climber),true);
assert.equal(canClimbWithHands(climber),true);
assert.equal(canClimbWithHands({...climber,freeHands:0}),false);
assert.equal(combatClimber({...climber,skillRanks:{athletics:0}}),false);
const tiles=new Map<string,GridTile>([
 ['3,2',{x:3,y:2,terrain:'open',elevationFt:5}],
 ['2,3',{x:2,y:3,terrain:'open',elevationFt:10}],
 ['1,2',{x:1,y:2,terrain:'open',elevationFt:15}],
 ['2,1',{x:2,y:1,terrain:'open',elevationFt:-5}],
]);
const normal=climbCells(climber,5,6,6,tiles,[climber]);
assert.equal(normal.get('3,2')?.cost,5);
assert.equal(normal.get('2,1')?.dropFt,undefined);
assert.ok(normal.has('2,1'));
assert.ok(!normal.has('2,3'));
assert.ok(!normal.has('1,2'));
assert.ok(climbCells(climber,10,6,6,tiles,[climber]).has('2,3'));
assert.equal(climbCells({...climber,freeHands:0},10,6,6,tiles,[climber]).size,0);
assert.equal(climbCells({...climber,conditions:[{name:'Prone'}]},10,6,6,tiles,[climber]).size,0);
assert.ok(!climbCells(climber,10,6,6,tiles,[climber,{...actor,id:'enemy',x:3,y:2}]).has('3,2'));

const scholar={...actor,feats:[feat('Unmistakable Lore')],lores:[{name:'Dragon Lore',modifier:8,profRank:4},{name:'Warfare Lore',modifier:6,profRank:2}]} as Combatant;
const option:RecallSkillOption={id:'lore:Dragon Lore',label:'Dragon Lore',modifier:8,dcAdjustment:-5};
assert.equal(unmistakableLoreRank(scholar,option),4);
assert.equal(loreDegree(scholar,option,'criticalFailure'),'failure');
assert.equal(loreDegree(scholar,{...option,id:'assurance:lore:Dragon Lore'},'criticalFailure'),'failure');
assert.equal(loreDegree(scholar,{...option,id:'lore:Warfare Lore'},'criticalFailure'),'failure');
assert.equal(loreDegree(scholar,{...option,id:'skill:arcana'},'criticalFailure'),'criticalFailure');
assert.equal(loreDegree(scholar,{...option,id:'lore:Unknown Lore'},'criticalFailure'),'criticalFailure');
assert.equal(loreDegree({...scholar,feats:[]},option,'criticalFailure'),'criticalFailure');
assert.equal(loreDegree(scholar,option,'criticalSuccess'),'criticalSuccess');
console.log('Climb and Unmistakable Lore regressions passed');
