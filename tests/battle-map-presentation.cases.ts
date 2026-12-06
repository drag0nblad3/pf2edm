import assert from 'node:assert/strict';
import {battleMapFocus,battleMapPresentation,mapTokenDetail} from '../src/lib/rules/integration/battleMapPresentation';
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
