import assert from 'node:assert/strict';
import {importEnemyCasting,canCastEnemySpell,spendEnemySpell,scaleEnemyCasting} from '../src/lib/enemySpellcasting';
import type {CompendiumSourceRecord} from '../src/types/pf2e';
const raw:CompendiumSourceRecord={system:{},items:[
 {id:'caster',type:'spellcastingEntry',system:{prepared:{value:'prepared'},spelldc:{dc:23,value:15},slots:{slot3:{max:2,prepared:[{id:'ball'},{id:'ball'}]},slot0:{max:1,prepared:[{id:'arc'}]}}}},
 {id:'ball',type:'spell',name:'Fireball',system:{location:{value:'caster'},level:{value:3},time:{value:'2'},traits:{value:['fire']},range:{value:'500 feet'},area:{type:'burst',value:20},defense:{save:{basic:true,statistic:'reflex'}},damage:{a:{formula:'6d6',type:'fire',kinds:['damage']}}}},
 {id:'arc',type:'spell',name:'Electric Arc',system:{location:{value:'caster'},level:{value:1},time:{value:'2'},traits:{value:['cantrip']},range:{value:'30 feet'},defense:{save:{basic:true,statistic:'reflex'}},damage:{a:{formula:'2d4',type:'electricity',kinds:['damage']}},heightening:{type:'interval',interval:1,damage:{a:'1d4'}}}},
 {id:'unknown',type:'spell',name:'Not Prepared',system:{location:{value:'caster'},level:{value:3}}},
 {id:'unprepared-cantrip',type:'spell',name:'Electric Arc',system:{location:{value:'caster'},level:{value:1},traits:{value:['cantrip']},time:{value:'2'},range:{value:'30 feet'},defense:{save:{basic:true,statistic:'reflex'}},damage:{a:{formula:'2d4',type:'electricity',kinds:['damage']}},heightening:{type:'interval',interval:1,damage:{a:'1d4'}}}}
]};
const state=importEnemyCasting(raw,5);
assert.equal(state.options.length,3);
const balls=state.options.filter(o=>o.name==='Fireball');assert.equal(balls.length,2);
assert.notEqual(balls[0].resourceKey,balls[1].resourceKey);
const spent=spendEnemySpell(state,balls[0]);assert.equal(canCastEnemySpell(spent,balls[0],3),false);assert.equal(canCastEnemySpell(spent,balls[1],3),true);
assert.equal(canCastEnemySpell(state,balls[0],1),false);
const arc=state.options.find(o=>o.name==='Electric Arc')!;assert.equal(arc.rank,3);assert.equal(arc.damage[0].formula,'2d4+1d4+1d4');assert.equal(arc.targetCount,2);assert.equal(spendEnemySpell(state,arc),state);
assert.equal(scaleEnemyCasting(state,2)?.options[0].dc,25);
console.log('Enemy spell resource and heightening regression tests passed');
