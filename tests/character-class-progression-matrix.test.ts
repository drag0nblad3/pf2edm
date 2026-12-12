import assert from 'node:assert/strict';
import {allClassSourceNames,classSourceFacts,classProficiencyFloor,classProficiencyDeltas,classAdvancementEntitlements,classLevelFeatureRequirements} from '../src/lib/characterSourceFacts';
const names=allClassSourceNames();
assert.ok(names.length > 0);
assert.equal(new Set(names).size,names.length);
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

assert.equal(classProficiencyFloor('Cleric',3,'Warpriest')?.martial,2);
assert.equal(classProficiencyDeltas('Cleric',2,3,'Cloistered Cleric')?.fortitude,2);
assert.equal(classProficiencyDeltas('Cleric',2,3,'Warpriest')?.fortitude,0);
assert.equal(classProficiencyFloor('Guardian',15)?.heavy,8);
assert.equal(classProficiencyFloor('Sorcerer',19)?.spellcasting,8);
console.log(`${names.length} class source schedules, ${levels} level transitions and ${edges} mandatory parent edges checked`);

import {classLiteralActionGrantTargets} from '../src/lib/characterSourceFacts';
const grants=[
 ['Magus',19,'class-features:VmPIJomEdmgGrCMS','actions:ip3twMLbinlNAl64'],
 ['Rogue',9,'class-features:9SruVg2lZpNaYLOB','actions:bp0Up04x3dzGK5bB'],
 ['Rogue',19,'class-features:SUUdWG0t33VKa5q4','actions:Rlp7ND33yYfxiEWi'],
 ['Kineticist',3,'class-features:jyCEC3eC4B6YaGoy','actions:low5ORd87QeA9Oug'],
 ['Swashbuckler',3,'class-features:Jtn7IugykXDlIoZq','actions:EfjoIuDmtUn4yiow'],
 ['Necromancer',3,'class-features:lnWtf7Pm9mfDNbdu','actions:9KkkDjNz5HMtutwA'],
 ['Thaumaturge',9,'class-features:VdwNvQwq9sHflEwe','actions:HAmGozJwLAal5v82'],
] as const;
for(const [name,level,parent,child] of grants){
 assert.equal(classLiteralActionGrantTargets(name,level,parent)?.[0]?.childId,child);
 assert.equal(classLiteralActionGrantTargets(name,level-1,parent),undefined);
}
assert.equal(classLiteralActionGrantTargets('Gunslinger',9,'class-features:3JLW5vPshsJf3nCY'),undefined);
assert.equal(classLiteralActionGrantTargets('Ranger',17,'class-features:RVZC4wVy5B5W2OeS'),undefined);
