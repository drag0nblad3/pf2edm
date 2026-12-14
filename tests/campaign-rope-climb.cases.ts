import assert from 'node:assert/strict';
import {createStarterRoster} from '../src/data/characterBuilder/iconics/roster/starter';
import {ensureCharacterInventory} from '../src/lib/inventorySynthesis';
import {infiltrationApproachCheck,rollChaseApproach,rollInfiltrationApproach} from '../src/lib/campaigns/infiltrationSkillChecks';
import {ropeClimbPlan} from '../src/lib/rules/exploration/ropeClimb';
import {nodes} from '../src/data/campaigns/starstone/sessionTwoNodes03';
import type {CharacterSheet} from '../src/types/pf2e';
const template=createStarterRoster(1)[0];
const pc={...template,source:'pathbuilder',level:2,currentHp:20,persistentConditions:[],feats:[],skills:{...template.skills,athletics:{profRank:2,modifier:7}},attributes:{...template.attributes,str:3,dex:4},sheetDetails:{...template.sheetDetails,proficiencies:{...template.sheetDetails?.proficiencies,weapons:{...template.sheetDetails?.proficiencies?.weapons,simple:2}}},equipment:["Adventurer's Kit"],inventory:undefined} as CharacterSheet;
const scene=nodes['node-s2-alley-chase'];if(scene.type!=='chase')throw Error('Expected chase');
const approaches=scene.obstacles.flatMap(o=>o.approaches),fixed=approaches.find(a=>a.id==='obs-s2-1-rope')!,hook=approaches.find(a=>a.id==='obs-s2-3-hook')!;
assert.ok(ropeClimbPlan(pc,fixed.ropeClimb!));assert.ok(ropeClimbPlan(pc,hook.ropeClimb!));
const native=ropeClimbPlan({...pc,source:'builder',className:'Fighter',sheetDetails:undefined},hook.ropeClimb!);
assert.equal(native?.kind,'thrown-hook');if(native?.kind==='thrown-hook')assert.equal(native.check.baseModifier,10);
assert.equal(ropeClimbPlan({...pc,sheetDetails:undefined},hook.ropeClimb!),undefined);
assert.ok(ensureCharacterInventory(pc).some(i=>i.equipmentSourceId==='equipment:campaign-adventurers-kit'));
const without={...pc,equipment:[],inventory:undefined};
assert.equal(infiltrationApproachCheck(fixed,[without],[pc.id]),undefined);
const dropped={...pc,inventory:ensureCharacterInventory(pc).map(i=>i.equipmentSourceId==='equipment:campaign-adventurers-kit'?{...i,carryState:'dropped' as const}:i)};
assert.equal(infiltrationApproachCheck(fixed,[dropped],[pc.id]),undefined);assert.equal(infiltrationApproachCheck(hook,[dropped],[pc.id]),undefined);
assert.equal(ropeClimbPlan(pc,{...hook.ropeClimb!,requiredRopeFt:51}),undefined);
assert.equal(ropeClimbPlan(pc,{...hook.ropeClimb!,maxDropFt:10}),undefined);
const fail=rollChaseApproach(hook,[pc],[pc.id],pc.id,()=>1)!;
assert.equal(fail.kind,'anchor-failure');assert.equal(fail.degree,'criticalFailure');assert.ok(!('natural' in fail));
let rolls=[12,10];const pass=rollChaseApproach(hook,[pc],[pc.id],pc.id,()=>rolls.shift()!)!;
assert.equal(pass.kind,'skill');assert.equal(pass.degree,'success');assert.equal(rolls.length,0);
let count=0;const reroll=rollChaseApproach(hook,[pc],[pc.id],pc.id,()=>{count++;return 10;},true)!;
assert.equal(reroll.kind,'skill');assert.equal(count,1);
assert.equal(rollInfiltrationApproach(hook,[pc],[pc.id],pc.id,()=>{throw Error('Cannot bypass anchor');}),undefined);
assert.equal(rollChaseApproach(fixed,[pc],[pc.id],pc.id,()=>10)?.degree,'success');
console.log('Early chase: accessible 50-ft rope, fixed and secret thrown anchor, native Climb, revealed failure and public reroll without rerolling anchor.');

// A single accessible kit grants both ordinary components without separate inventory rows.
{
 const kit={...pc,equipment:["Adventurer's Kit"],inventory:undefined};
 assert.ok(ropeClimbPlan(kit,fixed.ropeClimb!));assert.ok(ropeClimbPlan(kit,hook.ropeClimb!));
 const entries=ensureCharacterInventory(kit);const entry=entries.find(i=>i.equipmentSourceId==='equipment:campaign-adventurers-kit')!;
 assert.equal(entry.category,'adventuring');assert.equal(entry.carryState,'stowed');assert.equal(entry.bulk,2);
 assert.ok(!entries.some(i=>i.equipmentSourceId==='equipment:fyYnQf1NAx9fWFaS'||i.equipmentSourceId==='equipment:6DCy7tEF1cxaIJMy'));
 const unavailable={...kit,inventory:entries.map(i=>i.id===entry.id?{...i,carryState:'dropped' as const}:i)};
 assert.equal(ropeClimbPlan(unavailable,fixed.ropeClimb!),undefined);assert.equal(ropeClimbPlan(unavailable,hook.ropeClimb!),undefined);
 assert.equal(ropeClimbPlan(kit,{...hook.ropeClimb!,requiredRopeFt:51}),undefined);
}

const components={...pc,equipment:['Rope','Grappling Hook'],inventory:undefined};
assert.equal(ropeClimbPlan(components,fixed.ropeClimb!),undefined);
assert.equal(ropeClimbPlan(components,hook.ropeClimb!),undefined);
