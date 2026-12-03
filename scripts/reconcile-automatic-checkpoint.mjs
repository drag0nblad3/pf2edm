// Only for the disposable combined checkout, not a general merge driver.
// Refuse all unexpected conflicts or changes to the reviewed blobs.
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const file='src/lib/rules/integration/encounterCheckpoint.ts';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'});
assert.equal(git('diff','--name-only','--diff-filter=U').trim(),file,'Unexpected conflicted paths');
const blob=n=>git('rev-parse',':'+n+':'+file).trim();
const read=n=>git('show',':'+n+':'+file);
const allowed=[
 ['737d57dd9ef67143c7c1a0c90256753945a8e03c','6fc8a6b7233fdac7a99f5000b6c162423f88aec2'],
 ['6fc8a6b7233fdac7a99f5000b6c162423f88aec2','03acda9e773fd4e9fb9607d2833c8c241132a8cb']
];
assert.ok(allowed.some(([base,theirs])=>blob(1)===base&&blob(3)===theirs),'Unreviewed checkpoint conflict');
const base=read(1),ours=read(2),theirs=read(3);
const add=(s,anchor,line)=>{
 assert.equal(s.split(anchor).length,2,'Expected unique reviewed insertion anchor');
 assert.ok(!s.includes(line),'Unexpected existing insertion');
 return s.replace(anchor,anchor+'\n'+line);
};
const withAbility=s=>{
 s=add(s,"import {validateLiveCompiledEffects} from './liveCompiledEffects';","import {validateAbilityResourceState} from './abilityResources';");
 const marker="   if(c.compiledEffects!==undefined){const issue=validateLiveCompiledEffects(c.compiledEffects,c.id,ids);if(issue)throw Error(issue);}";
 const guard="   if(c.abilityResources!==undefined){const issue=validateAbilityResourceState(c.abilityResources,c.id);if(issue)throw Error(issue);}";
 assert.equal(s.split(marker).length,2);
 return s.replace(marker,guard+'\n'+marker);
};
assert.equal(ours,withAbility(base),'Current checkpoint differs from reviewed ability-resource delta');
writeFileSync(file,withAbility(theirs));
git('add',file);
assert.equal(git('diff','--name-only','--diff-filter=U').trim(),'');
console.log('Retained reviewed ownership, compiled-effect and ability-resource validation in both committed and pending states.');
