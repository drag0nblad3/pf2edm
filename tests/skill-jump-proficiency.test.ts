import assert from 'node:assert/strict';
import { untrainedImprovisationBonus, skillProficiency, canAttemptTrainedAction } from '../src/lib/skillProficiency';
import { leapLimits, jumpLimits, jumpCells, jumpFallback, quickJump } from '../src/lib/skillMobility';
import type { Combatant, ImportedFeat, GridTile } from '../src/types/pf2e';

const feat=(name:string)=>({name}) as ImportedFeat;
const improvisation=[feat('Untrained Improvisation')];
assert.deepEqual([3,4,5,6,7,8].map(l=>untrainedImprovisationBonus(l,improvisation)),[1,2,4,5,7,8]);
assert.equal(untrainedImprovisationBonus(5,[]),0);
assert.equal(untrainedImprovisationBonus(5,[feat('Clever Improviser')]),4);
assert.equal(skillProficiency(5,0,4),4);
assert.equal(skillProficiency(5,2,4),7);
assert.equal(canAttemptTrainedAction(0,improvisation),false);
assert.equal(canAttemptTrainedAction(0,[feat('Clever Improviser')]),true);
assert.equal(canAttemptTrainedAction(2,[]),true);
const actor={id:'pc',x:2,y:2,zFt:0,speedFt:25,conditions:[],skillRanks:{athletics:4},feats:[feat('Quick Jump'),feat('Powerful Leap')]} as unknown as Combatant;
assert.deepEqual(leapLimits(actor),{horizontal:15,vertical:5,verticalHorizontal:10});
assert.deepEqual(leapLimits({...actor,feats:[]}),{horizontal:10,vertical:3,verticalHorizontal:5});
assert.equal(leapLimits({...actor,speedFt:10}).horizontal,0);
assert.equal(quickJump(actor),true);
assert.equal(quickJump({...actor,skillRanks:{athletics:0}}),false);
assert.equal(jumpLimits(actor,'quick_long_jump','success',19).horizontal,20);
assert.equal(jumpLimits(actor,'quick_long_jump','criticalSuccess',38).horizontal,25);
assert.equal(jumpLimits(actor,'quick_long_jump','failure',14).horizontal,15);
assert.equal(jumpLimits(actor,'quick_high_jump','success',30).vertical,5);
assert.equal(jumpLimits(actor,'quick_high_jump','criticalSuccess',40).vertical,8);
assert.equal(jumpLimits(actor,'quick_high_jump','criticalFailure',17).vertical,0);
const tiles=new Map<string,GridTile>([
 ['3,2',{x:3,y:2,terrain:'difficult'} as GridTile],
 ['4,2',{x:4,y:2,terrain:'open',elevationFt:5} as GridTile],
 ['2,3',{x:2,y:3,terrain:'wall'} as GridTile],
 ['2,1',{x:2,y:1,terrain:'water'} as GridTile],
]);
const cells=jumpCells(actor,leapLimits(actor),8,8,tiles,[actor]);
assert.equal(cells.get('3,2')?.cost,5);
assert.ok(cells.has('4,2'));
assert.ok(!cells.has('2,3'));
assert.ok(!cells.has('2,4'));
assert.ok(!cells.has('2,1'));
assert.ok(cells.has('2,0'));
assert.deepEqual(jumpFallback(actor,5,2,cells),{x:5,y:2});
assert.equal(jumpCells({...actor,conditions:[{name:'Prone'}]},leapLimits(actor),8,8,tiles,[actor]).size,0);
assert.ok(!jumpCells({...actor,feats:[]},leapLimits({...actor,feats:[]}),8,8,tiles,[actor]).has('4,2'));
console.log('Jump and untrained proficiency regressions passed');
