import {coverageFromInventory} from '../src/lib/rules/diagnostics/coverageFromInventory';
import type {InventoryRow,SourceEvidence} from '../src/lib/rules/diagnostics/coverageFromInventory';
import assert from 'node:assert/strict';
import {reportCoverage,lowLevelGaps} from '../src/lib/rules/diagnostics/coverage';
import type {CoverageSource,CoverageRegistry} from '../src/lib/rules/diagnostics/coverage';
import {computeMAP,evaluateDegreeOfSuccess} from '../src/lib/pf2eRules';

const registry: CoverageRegistry = {
  traits:{attack:'implemented',agile:'implemented',arcane:'classification',manipulate:'partial',flourish:'unsupported'},
  rules:{map:'implemented',damage:'implemented',target:'partial',adjudication:'manual'}
};
const base: CoverageSource = {
  kind:'basic-action',id:'strike',name:'Strike',level:0,traits:['attack','agile'],
  requiredRules:['map','damage'],reviewed:true,
  requiredPaths:['player','ai','simulator'],verifiedPaths:['player','ai','simulator']
};
const make = (patch:Partial<CoverageSource>) => ({...base,...patch});
const report = reportCoverage([
  base,
  make({kind:'spell',id:'bolt',name:'Bolt',traits:['attack','arcane'],reviewed:false}),
  make({kind:'feat',id:'feat',traits:['attack','attack','manipulate'],requiredRules:['map','target','adjudication']}),
  make({kind:'item',id:'item',traits:['unknown','flourish'],requiredRules:['missing'],unsupportedElements:['X','X']}),
  make({kind:'creature',id:'creature',verifiedPaths:['ai']}),
  make({kind:'basic-action',id:'duplicate',handlers:[
    {rule:'map',scope:'strike',implementation:'legacy',active:true},
    {rule:'map',scope:'strike',implementation:'resolver',active:true}
  ]}),
  make({kind:'basic-action',id:'retired',handlers:[
    {rule:'map',scope:'strike',implementation:'legacy',active:false},
    {rule:'map',scope:'strike',implementation:'resolver',active:true},
    {rule:'map',scope:'subordinate-strike',implementation:'resolver',active:true}
  ]}),
  make({kind:'spell',id:'same-id',level:undefined}),
  make({kind:'feat',id:'same-id',level:8,reviewed:false})
],registry);
const get = (kind:string,id:string) => report.rows.find(row=>row.key===JSON.stringify([kind,id]))!;
assert.deepEqual(report.summary,{complete:3,partial:1,unverified:3,blocked:2});
assert.equal(get('spell','bolt').recognizedTraits,2);
assert.equal(get('spell','bolt').implementedTraits,1);
assert.equal(get('spell','bolt').classificationTraits,1);
assert.equal(get('spell','bolt').automation,'unverified');
assert.equal(get('feat','feat').recognizedTraits,2);
assert.equal(get('feat','feat').automation,'partial');
assert.equal(get('item','item').automation,'blocked');
assert.equal(get('item','item').issues.filter(i=>i.code==='unsupported-element').length,1);
assert.equal(get('creature','creature').issues.filter(i=>i.code==='unverified-path').length,2);
assert.ok(get('basic-action','duplicate').issues.some(i=>i.code==='duplicate-handler'));
assert.equal(get('basic-action','retired').automation,'complete');
assert.ok(!lowLevelGaps(report.rows,4).some(r=>r.key===JSON.stringify(['feat','same-id'])));
assert.equal(reportCoverage([base,base],registry).summary.blocked,2);
assert.equal(reportCoverage([make({requiredPaths:[],verifiedPaths:[]})],registry).summary.unverified,1);
assert.equal(reportCoverage([make({traits:['toString']})],registry).summary.blocked,1);
assert.equal(reportCoverage([make({traits:[],requiredRules:[],reviewed:false})],registry).summary.unverified,1);

// Existing pure mechanics: baseline before agents migrate callers.
// These fixtures exercise the shared helper, not live player/AI/simulator parity.
for(const [count,normal,agile] of [[0,0,0],[1,-5,-4],[2,-10,-8],[3,-10,-8]]) {
  assert.equal(computeMAP(count,[]),normal);
  assert.equal(computeMAP(count,['agile']),agile);
}
assert.equal(computeMAP(1,['agile'],true),-2);
assert.equal(computeMAP(2,[],true),-6);
for(const [natural,total,dc,degree] of [
  [10,30,20,'criticalSuccess'],[10,20,20,'success'],[10,19,20,'failure'],
  [10,10,20,'criticalFailure'],[20,19,20,'success'],[1,20,20,'failure'],
  [20,9,20,'failure'],[1,30,20,'success'],[20,30,20,'criticalSuccess'],
  [1,9,20,'criticalFailure']
] as const) assert.equal(evaluateDegreeOfSuccess(natural,total,dc),degree);

 // Imported-source evidence is opt-in: raw tags alone never certify automation.
 const inventoryRow: InventoryRow = {
   key:'snapshot:spell:bolt',kind:'spell',id:'bolt',name:'Bolt',level:0,levelKind:'rank',
   traitState:'present',rawTraits:['Attack'],flags:[]
 };
 const normalize = (_row:InventoryRow, raw:string) => raw==='Attack'?'attack':undefined;
 const verified = new Map<string,SourceEvidence>([[inventoryRow.key,{
   requiredRules:['map'],requiredPaths:['player','ai','simulator'],
   verifiedPaths:['player','ai','simulator'],reviewed:true
 }]]);
 assert.equal(coverageFromInventory([inventoryRow],registry,normalize).summary.unverified,1);
 assert.equal(coverageFromInventory([inventoryRow],registry,normalize,verified).summary.complete,1);
 assert.equal(coverageFromInventory([{...inventoryRow,traitState:'absent',rawTraits:[]}],registry,normalize,verified).summary.blocked,1);
 assert.equal(coverageFromInventory([{...inventoryRow,rawTraits:['Unknown']}],registry,normalize,verified).summary.blocked,1);
 assert.ok(coverageFromInventory([{...inventoryRow,flags:['known-import-trait-filter']}],registry,normalize,verified).rows[0].issues.some(i=>i.code==='source-data-gap'));

console.log('Rules coverage and numerical baseline fixtures passed');

import {readFileSync,existsSync} from 'node:fs';
import {mechanicalConcepts,mechanicalIndex,compareMechanicalRequirements,mechanicalCoverageRegistry,buildMechanicalIndex} from '../src/lib/rules/diagnostics/mechanicalConceptRegistry';
import {coverageFromMechanicalInventory} from '../src/lib/rules/diagnostics/coverageFromInventory';
assert.ok(mechanicalConcepts.length >= 100);
for(const c of mechanicalConcepts) {
  if(c.implementation) assert.match(readFileSync(c.implementation.path,'utf8'),new RegExp('export\\s+(?:function|class|const)\\s+'+c.implementation.symbol+'\\b'));
  if(c.testCandidate) assert.ok(existsSync(c.testCandidate),c.testCandidate);
}
assert.deepEqual(compareMechanicalRequirements(['check.flat','action.ready','unknown.rule','check.flat']),[
  {id:'action.ready',stage:'defined'},{id:'check.flat',stage:'implemented'},{id:'unknown.rule',stage:'unknown'}
]);
assert.equal(mechanicalCoverageRegistry({}).rules['check.flat'],'partial');
assert.equal(mechanicalCoverageRegistry({}).rules['action.ready'],'unsupported');
assert.throws(()=>buildMechanicalIndex([mechanicalConcepts[0],mechanicalConcepts[0]]));
assert.throws(()=>buildMechanicalIndex([{id:'test.invalid',stage:'verified',implementation:{path:'x',symbol:'x'}}]));
const coreReview = new Map<string,SourceEvidence>([[inventoryRow.key,{requiredRules:['check.flat','unknown.rule'],requiredPaths:['player'],verifiedPaths:['player'],reviewed:true}]]);
assert.equal(coverageFromMechanicalInventory([inventoryRow],registry.traits,normalize,coreReview).summary.blocked,1);
coreReview.set(inventoryRow.key,{requiredRules:['check.flat'],requiredPaths:['player'],verifiedPaths:['player'],reviewed:true});
assert.equal(coverageFromMechanicalInventory([inventoryRow],registry.traits,normalize,coreReview).summary.partial,1);
assert.equal(coverageFromMechanicalInventory([inventoryRow],registry.traits,normalize).summary.unverified,1);

import {assessMechanicalDependencies} from '../src/lib/rules/diagnostics/coverageFromInventory';
const secondRow:InventoryRow={...inventoryRow,key:'snapshot:spell:second',id:'second',level:4};
const deps=assessMechanicalDependencies([inventoryRow,secondRow],new Map([
  [inventoryRow.key,{requiredRules:['check.flat','check.flat','unknown.rule'],requiredPaths:['player'],verifiedPaths:[],reviewed:true}],
  [secondRow.key,{requiredRules:['check.flat'],requiredPaths:[],verifiedPaths:[],reviewed:false}],
  ['obsolete',{requiredRules:['action.ready'],requiredPaths:[],verifiedPaths:[],reviewed:true}]
]));
assert.equal(deps.declaredSourceCount,2);
assert.deepEqual(deps.dependencies[0],{id:'check.flat',stage:'implemented',reviewedSources:[inventoryRow.key],provisionalSources:[secondRow.key],lowLevelSources:[inventoryRow.key],affectedCount:2});
assert.equal(deps.dependencies[1].stage,'unknown');
assert.deepEqual(deps.unreviewed,[secondRow.key]);
assert.deepEqual(deps.staleEvidenceKeys,['obsolete']);
assert.equal(deps.unresolved.length,2);
assert.throws(()=>assessMechanicalDependencies([inventoryRow,inventoryRow]));
