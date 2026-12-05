import test from 'node:test';
import assert from 'node:assert/strict';
import {projectCompactSpell,legacySpellHeightening} from '../scripts/foundry-compact-spell-projection.mjs';
const spell=heightening=>({name:'Test',system:{level:{value:1},traits:{value:[]},damage:{xyz:{formula:'1d6',type:'fire'},abc:{formula:'1d4',type:'cold'}},heightening}});
test('interval damage heightening uses exact base component position rather than source UUID',()=>{
 const s=spell({type:'interval',interval:1,damage:{xyz:'1d6',abc:'1d4'}});
 assert.deepEqual(legacySpellHeightening(s),{i:1,dmg:{xyz:'1d6',abc:'1d4'}});
 assert.deepEqual(projectCompactSpell(s).hi,{i:1,dmg:{0:'1d6',1:'1d4'}});
});
test('fixed heightening preserves supported positions without guessing new component identity',()=>{
 const s=spell({type:'fixed',levels:{3:{damage:{xyz:{formula:'3d6'},new:{formula:'1d4'}}}}});
 assert.deepEqual(legacySpellHeightening(s),{fixed:{3:{xyz:'3d6',new:'1d4'}}});
 assert.deepEqual(projectCompactSpell(s).hi,{fixed:{3:{0:'3d6'}}});
});
