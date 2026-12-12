import assert from 'node:assert/strict';
import programs from '../src/data/compendium/primitive-spell-actions.json';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
const row=programs.records.find(r=>r.name==='Chilling Spray');assert.ok(row);
for(let rank=1;rank<=10;rank++){
 const steps=(row.profiles as Record<string,unknown>)[String(rank)] as any[];
 assert.equal(steps[0].input.formula,2*rank+'d4');
 assert.equal(steps[1].input.statistic,'reflex');assert.equal(steps[1].input.basic,false);
 const branches=steps[2].input.branches;
 for(const [degree,multiplier,penalty] of [['criticalFailure',2,-10],['failure',1,-5],['success',.5,0],['criticalSuccess',0,0]] as const){
  const leaves=branches[degree];assert.equal(leaves.find((x:any)=>x.primitive==='damage.combat-application')?.input.multiplier??0,multiplier);
  const modifier=leaves.find((x:any)=>x.primitive==='effect.check-modifier');assert.equal(modifier?.input.value??0,penalty);
  if(modifier)assert.deepEqual(modifier.input.duration,{value:2,unit:'round'});
 }
 const compiled=compilePrimitiveSteps(steps);assert.equal(compiled.status,'compiled-unbound');assert.equal(compiled.issues.length,0);
 const modifiers=compiled.operations.filter((o:any)=>o.type==='modifier.timed');assert.equal(modifiers.length,2);
 for(const mod of modifiers){assert.deepEqual(mod.data.selectors,['all-speeds']);assert.equal(mod.data.rounds,2);}
}
