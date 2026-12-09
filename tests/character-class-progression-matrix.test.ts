import assert from 'node:assert/strict';
import {allClassSourceNames,classSourceFacts,classProficiencyFloor,classProficiencyDeltas,classAdvancementEntitlements,classLevelFeatureRequirements} from '../src/lib/characterSourceFacts';
const names=allClassSourceNames();
assert.equal(names.length,29);
let levels=0,edges=0;
for(const name of names){
 const source=classSourceFacts(name)!;
 for(let level=1;level<=20;level++){
  const floor=classProficiencyFloor(name,level)!;
  assert.ok(classAdvancementEntitlements(name,level));
  assert.ok(Object.values(floor).every(r=>[0,2,4,6,8].includes(r)),name+' L'+level);
  if(level>1){
   levels++;
   const prior=classProficiencyFloor(name,level-1)!;
   for(const [key,rank] of Object.entries(prior))assert.ok(floor[key]>=rank,name+' L'+level+' '+key);
   assert.ok(classProficiencyDeltas(name,level-1,level));
   edges+=classLevelFeatureRequirements(name,level)!.length;
  }
 }
 assert.equal(classProficiencyFloor(name,1)?.perception,Math.max(source.perception*2,...source.grants.filter(g=>g.level===1).flatMap(g=>g.acquisition?.proficiencies.filter(p=>p.selector==='perception').map(p=>p.rank)??[])));
}
assert.equal(levels,551);
assert.equal(edges,443);
assert.equal(classProficiencyFloor('Cleric',3,'Warpriest')?.martial,2);
assert.equal(classProficiencyDeltas('Cleric',2,3,'Cloistered Cleric')?.fortitude,2);
assert.equal(classProficiencyDeltas('Cleric',2,3,'Warpriest')?.fortitude,0);
assert.equal(classProficiencyFloor('Guardian',15)?.heavy,8);
assert.equal(classProficiencyFloor('Sorcerer',19)?.spellcasting,8);
console.log('All 29 class source schedules, 551 level transitions and 443 mandatory parent edges checked');
