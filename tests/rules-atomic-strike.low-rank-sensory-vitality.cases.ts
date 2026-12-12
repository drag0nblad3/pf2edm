import assert from 'node:assert/strict';
import programs from '../src/data/compendium/primitive-spell-actions.json';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
for(const name of ['False Vitality','Briny Bolt','Slime Spit','Dazzling Flash']){
 const row=programs.records.find(r=>r.name===name);assert.ok(row,name);
 if(name==='False Vitality')assert.ok(row.manualFollowups?.length,name);
 for(let rank=row.baseRank;rank<=10;rank++){
  const steps=(row.profiles as Record<string,unknown>)[String(rank)] as any[];
  const compiled=compilePrimitiveSteps(steps);assert.equal(compiled.status,'compiled-unbound',name+': '+JSON.stringify(compiled.issues));assert.equal(compiled.issues.length,0);
  if(name==='False Vitality'){
   assert.equal(steps[0].input.formula,String(10+3*(rank-2)));assert.equal(compiled.operations[0].data.rounds,4800);
  }else if(name==='Dazzling Flash'){
   const spell=resolveSpellEntry(name,rank,'divine',rank*2-1,true);assert.equal(spell.areaRadiusFt,rank>=3?30:15);assert.equal(spell.saveOutcomes?.criticalFailure.conditions.find(c=>c.name==='Dazzled')?.durationRounds,600);
  }else{
   const branches=steps[1].input.branches;const damage=branches.criticalSuccess[0]??branches.criticalFailure[0];assert.equal(damage.input.packets[0].formula,2*rank+'d6');
   if(name==='Slime Spit'){
    assert.equal(branches.criticalFailure[2].input.duration,null);assert.equal(branches.criticalFailure[2].input.interactRecovery,'self');assert.equal(branches.success[1].input.interactRecovery,'self');assert.equal(branches.failure[1].input.interactRecovery,undefined);assert.equal(branches.failure[1].input.duration.boundary,'end');
   }else assert.deepEqual(branches.criticalSuccess.slice(1).map((c:any)=>[c.input.name,c.input.duration.value]),[['Blinded',1],['Dazzled',10]]);
  }
 }
}
