import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {readPack} from '../scripts/foundry-subclass-resource-review.mjs';
import {strikeTraits,strikeOperation,optionProducerDraft} from '../scripts/foundry-passive-strike-review.mjs';
import {projectOwnedModifiers,sourceOccurrenceId} from '../src/lib/rules/core/runtimeOwnership';
import {projectOwnedRollOptions} from '../src/lib/rules/core/runtimeRollOptions';
import {inheritedStrikeDamage} from '../src/lib/rules/imports/strikeFeatModifiers';
const {composition:c}=JSON.parse(readFileSync(process.argv[2],'utf8'));
const dir=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)),archive=loadArchive(dir);
const raw=new Map(readPack(dir,archive,'feats').map(r=>[r.id,r]));
const nodes=new Map(c.nodes.map(n=>[n.id,n]));
const truth=(p,opts)=>typeof p==='string'?opts.includes(p):p.and?p.and.every(x=>truth(x,opts)):p.or.some(x=>truth(x,opts));
let cases=0,parity=0,missingFact=0,notes=0;
for(const n of c.nodes){
 const r=raw.get(n.id),owner='fixture:'+n.id;
 const source={id:n.id,kind:'feat',name:n.name,edition:r.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+c.revision+':'+r.file};
 const acquisition={ownerId:owner,instanceId:'fixture',documentId:n.id,kind:'intrinsic',activation:'active'};
 for(const op of n.operations.filter(o=>o.scope==='strike-damage')){
  const row=r.system.rules[Number(op.id.split(':').at(-1))];
  if(op.kind==='note'){assert.equal(op.text,row.text);notes++;continue}
  for(const selector of ['weapon-damage','unarmed-damage'])for(const targetTraits of [[],...strikeTraits.map(t=>[t]),strikeTraits])for(const mode of ['melee','ranged'])for(const dice of [1,2,3,4]){
   if(selector==='unarmed-damage'&&mode==='ranged')continue;
   const frightened=targetTraits.includes('human')?1:0;
   const srcOptions=[...targetTraits.map(t=>'target:trait:'+t),...(targetTraits.includes('undead')?['target:mode:undead']:[]),'item:'+mode,...(frightened?['target:condition:frightened']:[])];
   const nativeOptions=[...targetTraits.map(t=>'target:trait:'+t),'weapon:'+mode,...(frightened?['target:condition:frightened']:[])];
   const scope={context:{actorId:owner,targetIds:['target'],source,actionId:'fixture:strike',traits:{},options:nativeOptions,facts:{'weapon:damage-dice':dice},roll:{id:'strike',kind:'damage',selector,subjectId:owner}},selectors:[selector],knownOptions:[...strikeTraits.map(t=>'target:trait:'+t),'weapon:melee','weapon:ranged','target:condition:frightened'],completeTraits:[]};
   const owned=op.handoffs.filter(h=>h.modifier.selector===selector).map(h=>({occurrence:h.occurrence,acquisition,modifier:h.modifier,ownership:'disjoint'}));
   const wanted=[row.selector].flat().some(s=>s===selector||s==='damage'||s==='strike-damage')&&row.predicate.every(p=>truth(p,srcOptions));
   const projected=projectOwnedModifiers(scope,owned);assert.deepEqual(projected.issues,[]);
   assert.deepEqual(projected.candidates.map(m=>[m.type,m.value]),wanted?[[row.type??'untyped',typeof row.value==='string'?dice:row.value]]:[]);
   if(wanted&&typeof row.value==='string'){const absent=projectOwnedModifiers({...scope,context:{...scope.context,facts:{}}},owned);assert.ok(absent.issues.length);missingFact++;}
   if(['feats:L7fhh2RTCq4FlVSN','feats:ng9H9flz4H6agiiV'].includes(n.id)){
    const actor={id:owner,feats:[{id:'feat',publishedFeatSourceId:n.id,name:n.name,sourceBook:r.publication.title,level:n.level,actions:'passive'}]};
    const target={id:'target',traits:targetTraits,conditions:frightened?[{name:'Frightened',value:1}]:[]};
    const weapon={id:'weapon',traits:selector==='unarmed-damage'?['unarmed']:[],isRanged:mode==='ranged',damageDice:dice};
    const native=inheritedStrikeDamage(actor,target,weapon);
    assert.deepEqual(native.issues,[]);assert.deepEqual(native.candidates.filter(m=>m.applicable!==false).map(m=>[m.type,m.value]),projected.candidates.map(m=>[m.type,m.value]));parity++;
   }
   cases++;
  }
 }
}
assert.ok(cases>0);
const expected=new Map();
for(const r of c.records)for(const id of r.closure.documentIds){
 if(!nodes.has(id))continue;
 for(const [i,row] of raw.get(id).system.rules.entries()){
  if(row.key!=='RollOption'||row.ignored===true)continue;
  const domain=typeof row.domain==='string'?row.domain:'[omitted-or-dynamic]',shape=row.toggleable===undefined||row.toggleable===false?'constant':row.toggleable===true?'explicit':'unsupported-toggle';
  const k=JSON.stringify([domain,shape]),e=expected.get(k)??{roots:new Set(),occurrences:new Set()};e.roots.add(r.id);e.occurrences.add(id+'/rule:'+i);expected.set(k,e);
 }
}
assert.equal(c.optionGaps.domains.length,expected.size);
for(const x of c.optionGaps.domains){const e=expected.get(JSON.stringify([x.domain,x.shape]));assert.deepEqual([x.uniqueRoots,x.uniqueOccurrences],[e.roots.size,e.occurrences.size]);}
for(const draft of c.optionGaps.drafts){
 const id=draft.handoff.occurrence.source.id,r=raw.get(id),row=r.system.rules[Number(draft.id.split(':').at(-1))];
 assert.equal(row.option,draft.sourceOption);assert.equal(row.domain,draft.sourceDomain);
 assert.ok(nodes.get(id).operations.find(o=>o.id===draft.id).kind==='blocked');
}
// Explicit producer census and toggle confirmation tested through actual
// native runtime in a synthetic fixture, never as an approved acquisition.
const doc={id:'feats:fixture',name:'Fixture',type:'feat',file:'fixture.json',revision:c.revision,sourceFingerprint:'a'.repeat(64),occurrenceIds:['feats:fixture/rule:0']};
const row={id:doc.occurrenceIds[0],sourceId:doc.id,index:0,key:'RollOption',rawFingerprint:'b'.repeat(64),stages:{translation:'translated-candidate'},reviewOperation:{status:'lowered-review'},raw:{key:'RollOption',domain:'initiative',option:'fixture-option',toggleable:true}};
const draft=optionProducerDraft(doc,row,c.revision);assert.ok(draft);
assert.equal(optionProducerDraft(doc,{...row,raw:{...row.raw,domain:'all'}},c.revision),null);
assert.equal(optionProducerDraft(doc,{...row,raw:{...row.raw,toggleable:'totm'}},c.revision),null);
const h=draft.handoff,acquisition={ownerId:'owner',instanceId:'fixture',documentId:doc.id,kind:'intrinsic',activation:'active'};
const scope={context:{actorId:'owner',targetIds:[],source:h.occurrence.source,actionId:'initiative',traits:{},options:[],facts:{},roll:{id:'roll',kind:'other',selector:'initiative',subjectId:'owner'}},selectors:['initiative'],knownOptions:[],completeTraits:[]};
const producer={occurrence:h.occurrence,acquisition,option:h.option,selectors:h.selectors,predicate:h.predicate,toggle:h.toggle,ownership:'disjoint'};
const occurrenceId=sourceOccurrenceId(h.occurrence,acquisition);
assert.ok(projectOwnedRollOptions(scope,[producer],[],[]).issues.length);
assert.ok(projectOwnedRollOptions(scope,[producer],[h.option],[]).issues.length);
for(const value of [true,false]){
 const result=projectOwnedRollOptions(scope,[producer],[h.option],[{ownerId:'owner',occurrenceId,value}]);
 assert.deepEqual(result.issues,[]);assert.equal(result.scope.context.options.includes(h.option),value);assert.ok(result.scope.knownOptions.includes(h.option));
}
console.log(JSON.stringify({strikeFixtureCases:cases,nativeParityCases:parity,missingFactRejections:missingFact,opaqueStrikeNotes:notes,literalProducerDrafts:c.optionGaps.drafts.length,readinessPromotion:false}));
