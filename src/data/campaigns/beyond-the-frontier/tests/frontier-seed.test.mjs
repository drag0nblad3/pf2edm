import test from 'node:test';
import assert from 'node:assert/strict';
import { validateFrontierSeed, readFrontierSeed } from '../tools/validate-frontier-seed.mjs';

test('frontier draft cross references and draft XP supply',()=>assert.deepEqual(validateFrontierSeed(...readFrontierSeed()).errors,[]));
const cases=[
 ['bad edge', (m,r,s,o)=>{r.edges[0].to='missing'}, /invalid endpoints/],
 ['disconnected site', (m,r,s,o)=>{r.sites.push({...r.sites[0],id:'orphan'})}, /unreachable site orphan/],
 ['bad capability',(m,r,s,o)=>{s.buildingFamilies[0].requiredCapability='missing'}, /unavailable capability/],
 ['negative stock',(m,r,s,o)=>{s.initialStock.materials=-1}, /invalid resource/],
 ['cyclic quest',(m,r,s,o)=>{o.opening[0].prerequisiteIds=[o.opening[1].id]}, /unreachable opportunity/],
 ['selectable placeholder',(m,r,s,o)=>{m.selectable=true}, /non-selectable/],
];
for(const [name,mutate,expected] of cases)test(name,()=>{const data=readFrontierSeed();mutate(...data);assert.ok(validateFrontierSeed(...data).errors.some(e=>expected.test(e)))});

test('reject mismatched source-backed creature budget',()=>{const data=readFrontierSeed();data[3].opening[0].encounters[0].enemies[0].count++;assert.ok(validateFrontierSeed(...data).errors.some(e=>e.includes('combat XP mismatch')))});
test('reject fictitious hazard source',()=>{const data=readFrontierSeed();const e=[...data[3].opening,...data[3].sideOpportunities].flatMap(q=>q.encounters??[]).find(e=>e.kind==='hazard');e.hazard.sourceId='hazards:missing';assert.ok(validateFrontierSeed(...data).errors.some(e=>e.includes('invalid hazard source')))});

test('reject broken specialist alternative',()=>{const data=readFrontierSeed();data[2].specialists[0].alternativeOpportunityIds=['missing'];assert.ok(validateFrontierSeed(...data).errors.some(e=>e.includes('unknown alternative recruitment')))});
test('reject dangling dungeon encounter',()=>{const data=readFrontierSeed();data[4].dungeons.dungeons[0].nodes[0].encounterIds.push('missing');assert.ok(validateFrontierSeed(...data).errors.some(e=>e.includes('invalid dungeon encounter')))});
test('reject compulsory legendary project',()=>{const data=readFrontierSeed();data[4].systems.legendaryProjects[0].optional=false;assert.ok(validateFrontierSeed(...data).errors.some(e=>e.includes('invalid legendary project')))});

test('reject map spawn on blocking terrain',()=>{const data=readFrontierSeed();const m=data[4].maps.maps[0];m.partySpawns[0]={x:m.terrain.find(t=>t.type==='blocking').x,y:m.terrain.find(t=>t.type==='blocking').y};assert.ok(validateFrontierSeed(...data).errors.some(e=>e.includes('invalid map spawn')))});
