import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {readPack} from '../scripts/foundry-subclass-resource-review.mjs';
import {maneuverOperation,maneuverChecks} from '../scripts/foundry-passive-maneuver-review.mjs';
import {projectOwnedModifiers,reconcileOwnedStatistic} from '../src/lib/rules/core/runtimeOwnership';
const {composition:c}=JSON.parse(readFileSync(process.argv[2],'utf8'));
const dir=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)),archive=loadArchive(dir);
const raw=new Map(readPack(dir,archive,'feats').map(r=>[r.id,r]));
const truth=(p,option)=>typeof p==='string'?p===option:p.and?p.and.every(x=>truth(x,option)):p.or.some(x=>truth(x,option));
// Independent oracle for the seven actual board check routes.
const expectedPairs=[['trip','athletics'],['shove','athletics'],['grapple','athletics'],['disarm','athletics'],['demoralize','intimidation'],['feint','deception'],['battle-medicine','medicine']];
assert.deepEqual(Object.entries(maneuverChecks),expectedPairs);
const knownOptions=expectedPairs.map(([a])=>'action:'+a);
let cases=0,unknown=0,roots=new Set();
for(const n of c.nodes){
 const r=raw.get(n.id),owner='fixture:'+n.id;
 for(const o of n.operations.filter(x=>x.scope==='maneuver-check')){
  roots.add(n.id);const row=r.system.rules[Number(o.id.split(':').at(-1))];
  const wantedPairs=expectedPairs.filter(([a,s])=>[row.selector].flat().some(k=>k===s||k==='check'||k==='skill-check')&&row.predicate.every(p=>truth(p,'action:'+a))).map(([action,selector])=>({action,selector}));
  assert.deepEqual(o.allowedChecks,wantedPairs);
  for(const [action,selector] of [...expectedPairs,['strike','attack'],['seek','perception']]){
   const source=o.handoffs[0].occurrence.source;
   const acquisition={ownerId:owner,instanceId:'fixture',documentId:n.id,kind:'intrinsic',activation:'active'};
   const owned=o.handoffs.filter(h=>h.modifier.selector===selector).map(h=>({occurrence:h.occurrence,modifier:h.modifier,acquisition,ownership:'disjoint'}));
   const scope={context:{actorId:owner,targetIds:['target'],source,actionId:'fixture:'+action,traits:{},options:['action:'+action],facts:{},roll:{id:'roll',kind:'skill',selector,subjectId:owner}},selectors:[selector],knownOptions,completeTraits:[]};
   const expected=wantedPairs.some(p=>p.action===action&&p.selector===selector);
   const result=projectOwnedModifiers(scope,owned);
   assert.deepEqual(result.issues,[]);assert.deepEqual(result.candidates.map(x=>[x.type,x.value]),expected?[[row.type??'untyped',row.value]]:[]);
   const stacked=reconcileOwnedStatistic({kind:'unmodified',total:8},[{source:'fixture-map',type:'untyped',value:-5},{source:'fixture-guidance',type:'status',value:1}],result);assert.equal(stacked.ok,true);
   if(owned.length){const absent=projectOwnedModifiers({...scope,knownOptions:[],context:{...scope.context,options:[]}},owned);assert.ok(absent.issues.length);unknown++}
   cases++;
  }
 }
}
const doc={id:'feats:fixture',type:'feat',name:'Fixture',file:'fixture.json',revision:c.revision,sourceFingerprint:'a'.repeat(64),occurrenceIds:['feats:fixture/rule:0']};
const row={id:doc.occurrenceIds[0],sourceId:doc.id,index:0,key:'FlatModifier',rawFingerprint:'b'.repeat(64),stages:{translation:'translated-candidate'},reviewOperation:{status:'lowered-review'},raw:{key:'FlatModifier',selector:'skill-check',type:'circumstance',value:2,predicate:[{or:['action:trip','action:grapple']}]}};
assert.deepEqual(maneuverOperation(doc,row,c.revision).allowedChecks,[{action:'trip',selector:'athletics'},{action:'grapple',selector:'athletics'}]);
for(const extra of [{selector:'attack-roll'},{selector:'medicine'},{predicate:['action:unknown']},{predicate:[{not:'action:trip'}]},{value:'@actor.level'}])assert.equal(maneuverOperation(doc,{...row,raw:{...row.raw,...extra}},c.revision),null);
// Recount the exact action census independently from the original source rows.
const nodes=new Map(c.nodes.map(n=>[n.id,n])),groups=new Map();
const actions=x=>typeof x==='string'?(x.startsWith('action:')?[x]:[]):Array.isArray(x)?x.flatMap(actions):x&&typeof x==='object'?Object.values(x).flatMap(actions):[];
for(const root of c.records)for(const id of root.closure.documentIds){
 const n=nodes.get(id);if(!n)continue;
 for(const [i,r] of raw.get(id).system.rules.entries()){
  if(r.key!=='FlatModifier'||r.ignored===true)continue;
  const op=n.operations[i],keys=new Set(actions(r.predicate));
  if(!keys.size&&op.code==='action-check-context-unmapped')keys.add('[no-literal-action]');
  for(const action of keys){const status=op.kind==='modifier'?'shape-candidate':'blocked',key=JSON.stringify([action,status]),g=groups.get(key)??{roots:new Set(),rows:new Set()};g.roots.add(root.id);g.rows.add(id+'/rule:'+i);groups.set(key,g)}
 }
}
assert.equal(c.actionGaps.length,groups.size);
for(const g of c.actionGaps){const e=groups.get(JSON.stringify([g.action,g.status]));assert.deepEqual([g.uniqueRoots,g.uniqueOccurrences],[e.roots.size,e.rows.size])}
console.log(JSON.stringify({maneuverFixtureCases:cases,maneuverShapeRoots:roots.size,unknownContextRejections:unknown,actionGapGroups:groups.size,readinessPromotion:false}));
