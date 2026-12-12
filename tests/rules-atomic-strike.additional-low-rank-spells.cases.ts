import assert from 'node:assert/strict';
import programs from '../src/data/compendium/primitive-spell-actions.json';
import {hasPrimitiveTimedDefense} from '../src/lib/compendium/primitiveSpellDisplay';
const row=(name:string)=>{const r=programs.records.find(x=>x.name===name);assert.ok(r);return r;};
const profile=(name:string,rank:number)=>JSON.parse(JSON.stringify((row(name).profiles as Record<string,unknown>)[String(rank)]));
for(let rank=1;rank<=10;rank++){
 const frost=profile('Frostbite',rank);assert.equal(frost[0].input.statistic,'fortitude');assert.equal(frost[1].input.when.degree,'criticalFailure');assert.equal(frost[1].input.then[0].input.defenses[0].value,rank);assert.equal(frost[2].input.formula,(rank+1)+'d4');assert.equal(hasPrimitiveTimedDefense(frost),true);
 const brain=profile('Brain Drain',rank);assert.equal(brain[0].input.statistic,'will');assert.equal(brain[1].input.formula,rank+'d8');
}
for(let rank=3;rank<=10;rank++){
 const wave=profile('Crashing Wave',rank);assert.equal(wave[0].input.formula,(6+2*(rank-3))+'d6');assert.equal(wave[0].input.rollPolicy,'shared-action');assert.equal(wave[1].input.statistic,'reflex');assert.deepEqual(wave[2].input.branches.criticalSuccess,[]);assert.equal(wave[2].input.branches.success[0].input.multiplier,.5);
}
assert.ok(row('Brain Drain').manualFollowups?.length);assert.ok(row('Crashing Wave').manualFollowups?.length);
