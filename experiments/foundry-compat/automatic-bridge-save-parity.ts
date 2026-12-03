// Compare actual audited native save modifier path with the proposed
// compiled shape. Only occurrences already present in both reviewed sets
// participate; do not claim sibling or whole-feat parity.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import type {Combatant,ImportedFeat,SaveKey} from '../../src/types/pf2e';
import {bindCombatRuntimeContext} from '../../src/lib/rules/integration/combatRuntimeContext';
import {attachReviewedFeatSource,collectPersistedFeatSources,featSelectionKey} from '../../src/lib/rules/integration/persistedFeatSources';
import {projectOwnedModifiers,reconcileOwnedStatistic} from '../../src/lib/rules/core/runtimeOwnership';
import {inheritedEffectSaveModifiers} from '../../src/lib/rules/imports/inheritedCheckEffects';
import {stackModifiers} from '../../src/lib/rules/resolution/modifiers';
import catalog from '../../src/data/compendium/runtime-check-feat-rules.json';
import {reviewedSaveTraits} from './automatic-bridge-domains.mjs';
const [bridgeFile,outFile]=process.argv.slice(2);
assert.ok(bridgeFile&&outFile);
const bridge=JSON.parse(readFileSync(bridgeFile,'utf8'));
const reviewed=new Set(['1RygexXEjCKuR3Ps','AogIo1gHLdz7DyHx','CWt2iIVRra0K3vT7','arR15QoJH3xokw12','eEVZ19G2BAnHQZpa','g3oJlWGHc74qX2z5','gJDTS7eeIxZws5Lr','ojykhaQkT8IU7ouc','aJUXbe9HJVvv0Mxa'].map(id=>'feats:'+id+'/rule:0'));
const canonical=(x:any):any=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
let cases=0,withBonus=0,unknown=0;
const sources=new Set<string>(),occurrences=new Set<string>(),testedBindings=new Set<string>();
for(const row of bridge.batch.bindings){
 if(!reviewed.has(row.occurrenceId)||!['fortitude','reflex','will'].includes(row.selector))continue;
 const source=catalog.records.find(r=>r.id===row.sourceId)!;
 assert.ok(source&&catalog.revision===bridge.batch.revision);
 assert.equal(createHash('sha256').update(JSON.stringify(canonical(source.system.rules[0]))).digest('hex'),row.rawFingerprint,'Native catalog source occurrence differs');
 assert.ok(row.traitBindingReview.length>0);
 const h=row.handoff;
 const plain:ImportedFeat={id:'fixture:'+source.id,name:source.name,category:'General',level:row.level,sourceBook:source.publication.title,summary:'Controlled reviewed save parity',ruleStatus:'resolved',actions:'passive'};
 const approval={documentId:source.id,revision:catalog.revision,fingerprint:row.sourceFingerprint,ownerId:'pc',acquisitionId:'fixture:'+source.id,selectionKey:featSelectionKey(plain)};
 const feat=attachReviewedFeatSource(plain,approval.acquisitionId,approval);
 const a={id:'pc',name:'Fixture PC',side:'pc',level:5,x:0,y:0,zFt:0,currentHp:20,maxHp:20,conditions:[],weapons:[],feats:[feat]} as unknown as Combatant;
 const foe={...a,id:'foe',side:'enemy',x:1,feats:[]} as Combatant;
 const restored=JSON.parse(JSON.stringify(a)) as Combatant;
 const inventory=collectPersistedFeatSources(restored,[approval]);assert.deepEqual(inventory.issues,[]);assert.equal(inventory.sources.length,1);
 const owned={...h,acquisition:inventory.sources[0],ownership:'disjoint' as const};
 const input={action:{actorId:foe.id,targetIds:[restored.id],source:h.occurrence.source,actionId:'fixture:save'},roll:{id:'fixture:'+row.id,kind:'save' as const,selector:row.selector,subjectId:restored.id,opposingId:foe.id}};
 const missing=bindCombatRuntimeContext([restored,foe],input);assert.ok(missing.ok);
 assert.ok(projectOwnedModifiers(missing.scope,[owned]).issues.length);unknown++;
 for(let mask=0;mask<2**reviewedSaveTraits.length;mask++){
  const traits=reviewedSaveTraits.filter((_,i)=>(mask&(1<<i))!==0);
  const ctx=bindCombatRuntimeContext([restored,foe],{...input,effectTraits:traits.map(id=>({id}))});
  assert.ok(ctx.ok);
  const native=inheritedEffectSaveModifiers(restored,row.selector as SaveKey,traits);
  assert.deepEqual(native.issues,[]);
  const projection=projectOwnedModifiers(ctx.scope,[owned]);assert.deepEqual(projection.issues,[]);
  const shape=(rows:readonly {type:string;value:number}[])=>rows.map(({type,value})=>({type,value}));
  // Native trace retains inapplicable candidates; A emits applicable ones only.
  assert.deepEqual(shape(projection.candidates),shape(native.candidates.filter(m=>m.applicable!==false)),row.id+' '+JSON.stringify(traits));
  if(projection.candidates.length)withBonus++;
  for(const value of [0,1,2,-1]){
   const existing=[{source:'fixture:circumstance',type:'circumstance' as const,value},{source:'fixture:status',type:'status' as const,value:1}];
   const translated=reconcileOwnedStatistic({kind:'unmodified',total:7},existing,projection);
   assert.ok(translated.ok);assert.equal(translated.total,7+stackModifiers([...existing,...native.candidates]).total);
   cases++;
  }
 }
 sources.add(source.id);occurrences.add(row.occurrenceId);testedBindings.add(row.id);
}
assert.ok(sources.size>0&&cases>0&&withBonus>0);
const result={scope:'existing audited save modifier candidates only, controlled acquisitions and unmodified baseline, no activation or complete RAW claim',sources:sources.size,occurrences:occurrences.size,bindings:testedBindings.size,traitContexts:cases/4,stackingComparisons:cases,withBonus,missingContextRejected:unknown,unmatchedReviewedOccurrences:[...reviewed].filter(id=>!occurrences.has(id)).sort(),verified:false};
writeFileSync(outFile,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(result));
