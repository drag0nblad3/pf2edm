import assert from 'node:assert/strict';
import {battleMapFocus,battleMapPresentation,mapTokenDetail} from '../src/lib/rules/integration/battleMapPresentation';
import {choiceGroups,choiceSquares,modeOptions,squareGroup,tapMapChoice} from '../src/lib/rules/integration/boardMapChoice';
assert.equal(battleMapFocus({}), 'idle');
assert.equal(battleMapFocus({movement:true,reposition:true,ability:true,spell:true}), 'spell');
assert.equal(battleMapFocus({movement:true,spell:true,fortune:true}), 'fortune');
assert.equal(battleMapFocus({movement:true,reaction:true,fortune:true}), 'reaction');
assert.equal(battleMapFocus({movement:true,reaction:true,resolving:true}), 'resolving');
for(const focus of ['movement','spell','ability','reposition','reaction','fortune','resolving'] as const){
 const p=battleMapPresentation(focus);
 assert.equal(p.showSecondary,false);
 assert.equal([p.showMovement,p.showArea,p.showReposition,p.showReaction,p.showFortune].filter(Boolean).length,focus==='resolving'?0:1);
}
assert.equal(battleMapPresentation('idle').showSecondary,true);
assert.equal(mapTokenDetail(24,false,false).badgeLimit,1);
assert.equal(mapTokenDetail(32,true,false).badgeLimit,2);
assert.equal(mapTokenDetail(32,false,false).showRole,false);
assert.equal(mapTokenDetail(32,false,true).showRole,true);

// Questions are answered on the map: squares light up one kind at a time and take a second tap, creatures take one.
{
 const step={x:3,y:4,group:'Step'},stride={x:3,y:4,group:'Stride'};
 const options=[{label:'Step to square 4, 5',square:step},{label:'Stride to square 4, 5',square:stride},{label:'Stride to square 6, 5',square:{x:5,y:4,group:'Stride'}},{label:'Stay'},{label:'Kyra',targetId:'kyra'}];
 assert.deepEqual(choiceGroups(options),['Step','Stride']);
 assert.deepEqual([...choiceSquares(options,'Stride')],[['3,4',1],['5,4',2]]);
 assert.deepEqual(tapMapChoice(options,'Stride',undefined,{at:{x:5,y:4}}),{aim:{x:5,y:4}});
 assert.deepEqual(tapMapChoice(options,'Stride',{x:5,y:4},{at:{x:5,y:4}}),{pick:2});
 assert.equal(tapMapChoice(options,'Step',undefined,{at:{x:5,y:4}}),undefined);
 assert.deepEqual(tapMapChoice(options,'Step',undefined,{at:{x:9,y:9},creatureIds:['kyra']}),{pick:4});
 // The same creature offered twice (two weapons, say) has to be told apart in the list.
 assert.equal(tapMapChoice([...options,{label:'Kyra with a mace',targetId:'kyra'}],'Step',undefined,{creatureIds:['kyra']}),undefined);
 assert.deepEqual(modeOptions([{key:'7,2',label:'7,2'},{key:'shield',label:'Shield'}],'Throw'),[{label:'7,2',square:{x:7,y:2,group:'Throw'}},{label:'Shield'}]);
 assert.equal(squareGroup('No Escape (Stride) to square 4, 5'),'No Escape (Stride)');
 assert.equal(squareGroup('Valeros — Stride to (4, 5) and intercept'),'Valeros — Stride and intercept');
}
