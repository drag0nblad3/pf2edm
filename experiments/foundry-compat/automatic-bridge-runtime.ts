// Combined checkout only: actual Agent A context/ownership providers and
// Agent B handoff shapes. Acquisitions and statistic bases are controlled
// fixtures, not assertions of legal character builds or live replacement.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import type {Combatant,ImportedFeat,WeaponAttack} from '../../src/types/pf2e';
import {attachReviewedFeatSource,collectPersistedFeatSources,featSelectionKey} from '../../src/lib/rules/integration/persistedFeatSources';
import {bindCombatRuntimeContext} from '../../src/lib/rules/integration/combatRuntimeContext';
import {projectOwnedModifiers,reconcileOwnedStatistic} from '../../src/lib/rules/core/runtimeOwnership';
import {isPredicate,matchesPredicate} from '../../src/lib/rules/core/predicates';
import {stackModifiers} from '../../src/lib/rules/resolution/modifiers';
const [bridgeFile,outFile]=process.argv.slice(2);
assert.ok(bridgeFile&&outFile);
const bridge=JSON.parse(readFileSync(bridgeFile,'utf8'));
assert.ok(bridge.pilot.summary.mapped>0&&bridge.batch.bindings.length>0);
const saves=new Set(['fortitude','reflex','will']);
const weapon={id:'test-weapon',name:'Fixture Weapon',traits:['Agile'],isRanged:false,damageDice:1} as WeaponAttack;
const issues=new Map<string,number>();
const observed=new Set<string>(),successfulSources=new Set<string>(),blocked=new Set<string>();
let completeTraitCases=0,unknownTraitCases=0,previouslyBlocked=0;
let cases=0,projected=0,applicable=0,rejected=0,negativeChecks=0;
for(const row of bridge.batch.bindings){
 const h=row.handoff,source=h.occurrence.source;
 assert.equal(h.status,'native-shape-review');assert.equal(row.activation,'none');assert.equal(row.acquisitionReviewRequired,true);
 const plain:ImportedFeat={id:'fixture:'+row.sourceId,name:source.name,category:'General',level:row.level,summary:'Controlled acquisition fixture, not a legal build',ruleStatus:'resolved',actions:'passive'};
 const review={documentId:row.sourceId,revision:bridge.batch.revision,fingerprint:row.sourceFingerprint,ownerId:'pc',acquisitionId:'fixture:'+row.sourceId,selectionKey:featSelectionKey(plain)};
 const feat=attachReviewedFeatSource(plain,review.acquisitionId,review);
 const kind=saves.has(row.selector)?'save':row.selector==='perception'?'perception':row.selector==='attack'?'attack':row.selector==='damage'?'damage':'skill';
 for(const level of [Math.max(1,row.level),5])for(const injured of [false,true]){
  const a={id:'encounter-pc',sourceCharacterId:'pc',name:'Controlled PC',side:'pc',level,x:0,y:0,zFt:0,currentHp:injured?10:20,maxHp:20,conditions:injured?[{name:'Frightened',value:1}]:[],weapons:[{...weapon,isRanged:injured}],feats:[feat]} as Combatant;
  const foe={...a,id:'foe',sourceCharacterId:undefined,side:'enemy',x:1,feats:[]} as Combatant;
  const restored=JSON.parse(JSON.stringify(a)) as Combatant;
  const inventory=collectPersistedFeatSources(restored,[review]);
  assert.deepEqual(inventory.issues,[]);assert.equal(inventory.sources.length,1);
  const owned={...h,acquisition:inventory.sources[0],ownership:'disjoint' as const};
  const scope=bindCombatRuntimeContext([restored,foe],{
   action:{actorId:kind==='save'?'foe':restored.id,targetIds:[kind==='save'?restored.id:foe.id],source,actionId:'fixture:review-roll'},
   roll:{id:'fixture:'+row.id,kind,selector:row.selector,subjectId:restored.id,opposingId:'foe'},
   ...(kind==='save'?{effectTraits:injured?row.fixtureEffectTraits.map((id:string)=>({id})):[]}:{}),
   ...(['attack','damage'].includes(kind)?{weaponId:weapon.id}:{})
  });
  assert.ok(scope.ok);
  assert.ok(isPredicate(h.modifier.predicate));
  const projection=projectOwnedModifiers(scope.scope,[owned]);
  if(row.traitBindingReview.length){
   assert.equal(kind,'save');
   const original=projectOwnedModifiers(scope.scope,[{...owned,modifier:{...owned.modifier,predicate:row.originalPredicate}}]);
   if(original.issues.length&&!projection.issues.length)previouslyBlocked++;
   // A complete, explicitly supplied effect trait list can prove absence;
   // missing trait context must never permit a negated predicate.
   const unknown={...scope.scope,completeTraits:scope.scope.completeTraits.filter(d=>d!=='effect')};
   const missing=projectOwnedModifiers(unknown,[owned]);
   assert.ok(missing.issues.some(i=>i.code==='unknown-predicate'));assert.deepEqual(missing.candidates,[]);unknownTraitCases++;
   if(!projection.issues.length){
    const comparisonContext={...scope.scope.context,options:[...scope.scope.context.options,...(injured?row.fixtureEffectTraits.map((t:string)=>'effect:trait:'+t):[])]};
    assert.equal(projection.candidates.length,Number(matchesPredicate(row.originalPredicate,comparisonContext)));completeTraitCases++;
   }
  }
  cases++;
  if(projection.issues.length){
   assert.deepEqual(projection.candidates,[]);
   for(const issue of projection.issues)issues.set(issue.code,(issues.get(issue.code)??0)+1);
   blocked.add(row.id);rejected++;continue;
  }
  projected++;observed.add(row.occurrenceId);successfulSources.add(row.sourceId);
  assert.ok(projection.candidates.length<=1);
  if(projection.candidates.length)applicable++;
  const baseline={kind:'unmodified' as const,total:7};
  const existing=[{source:'fixture:native-status',type:'status' as const,value:1}];
  const result=reconcileOwnedStatistic(baseline,existing,projection);
  assert.ok(result.ok);
  assert.equal(result.total,7+stackModifiers([...existing,...projection.candidates]).total);
  assert.equal(reconcileOwnedStatistic({kind:'unknown'},existing,projection).ok,false);
  assert.equal(projectOwnedModifiers(scope.scope,[{...owned,acquisition:{...owned.acquisition,ownerId:'foe'}}]).candidates.length,0);
  assert.ok(projectOwnedModifiers(scope.scope,[owned,owned]).issues.length);
  assert.ok(collectPersistedFeatSources(restored,[{...review,fingerprint:'0'.repeat(64)}]).issues.length);
  assert.equal(collectPersistedFeatSources({...restored,feats:[]},[review]).sources.length,0);
  if(projection.candidates.length)assert.equal(reconcileOwnedStatistic({kind:'baked',total:7,candidates:projection.candidates},existing,projection).ok,false);
  negativeChecks+=5+Number(projection.candidates.length>0);
 }
}
assert.ok(projected>0&&applicable>0);
const result={revision:bridge.batch.revision,scope:'controlled runtime projection fixtures only; no live acquisition, replacement, or RAW verification',cases,projected,applicable,rejected,negativeChecks,completeTraitCases,unknownTraitCases,previouslyBlocked,observedOccurrences:observed.size,observedSources:successfulSources.size,blockedBindings:blocked.size,issues:Object.fromEntries([...issues].sort()),runtimeBound:false,executable:false,verified:false};
writeFileSync(outFile,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(result));
