// Exercise the real A ownership/projector and existing native contextual
// check settlement with controlled direct action evidence. This is NOT a
// live trusted action provider, nor a replacement for Agent C's executor.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import type {Combatant,ImportedFeat,SkillKey} from '../../src/types/pf2e';
import {bindCombatRuntimeContext} from '../../src/lib/rules/integration/combatRuntimeContext';
import {attachReviewedFeatSource,collectPersistedFeatSources,featSelectionKey} from '../../src/lib/rules/integration/persistedFeatSources';
import {projectOwnedModifiers,reconcileOwnedStatistic} from '../../src/lib/rules/core/runtimeOwnership';
import {resolveContextualFeatCheck,type ContextualFeatAction} from '../../src/lib/rules/imports/runtimeModifiers';
import {stackModifiers} from '../../src/lib/rules/resolution/modifiers';
import contextual from '../../src/data/compendium/runtime-contextual-feat-rules.json';
import checks from '../../src/data/compendium/runtime-check-feat-rules.json';
import {actionScopeEvidence} from './automatic-bridge-actions.mjs';
const [file,out]=process.argv.slice(2);assert.ok(file&&out);
const batch=JSON.parse(readFileSync(file,'utf8')).actions;
const reviewed=new Set(['eSP2938INGUG9b3w/0','cT18roxM5P5MWDRT/0','ARBIhYAREcytOIaL/0','AjdmoGFoSIyx1mxd/0','1XuytsxHDUMgyVH1/1','AlhyF8LCW011w9kq/0','aZIdjtIYlLtJJP3g/1','Hf57bgbPJMkPqsfq/0','lwLcUHQMOqfaNND4/0'].map(s=>'feats:'+s.replace('/','/rule:')));
const canonical=(x:any):any=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const seen=new Set<string>(),paritySources=new Set<string>(),applicableSources=new Set<string>();
let projected=0,applicable=0,unknownRejected=0,parityCases=0,negativeChecks=0;
for(const row of batch.bindings){
 const h=row.handoff,source=h.occurrence.source,action=row.action as ContextualFeatAction,selector=row.selector as SkillKey|'attack';
 assert.equal(row.activation,'none');assert.deepEqual(row.scope,actionScopeEvidence(action,selector));
 assert.ok(row.scope);
 const record=[...contextual.records,...checks.records].find(r=>r.id===row.sourceId);
 const audited=reviewed.has(row.occurrenceId);
 if(audited){
  assert.ok(record);
  const index=Number(row.occurrenceId.split('/rule:')[1]);
  assert.equal(createHash('sha256').update(JSON.stringify(canonical(record.system.rules[index]))).digest('hex'),row.rawFingerprint);
 }
 const plain:ImportedFeat={id:'fixture:'+row.sourceId,name:source.name,category:'General',level:row.level,summary:'Controlled direct action fixture',ruleStatus:'resolved',actions:'passive',...(record?{sourceBook:record.publication.title}:{})};
 const approval={documentId:row.sourceId,revision:batch.revision,fingerprint:row.sourceFingerprint,ownerId:'pc',acquisitionId:'fixture:'+row.sourceId,selectionKey:featSelectionKey(plain)};
 const feat=attachReviewedFeatSource(plain,approval.acquisitionId,approval);
 const actor={id:'pc',name:'PC',side:'pc',level:Math.max(1,row.level),x:0,y:0,zFt:0,currentHp:20,maxHp:20,conditions:[],weapons:[],feats:[feat]} as unknown as Combatant;
 const foe={...actor,id:'foe',side:'enemy',x:1,feats:[]} as Combatant;
 const restored=JSON.parse(JSON.stringify(actor)) as Combatant;
 const inventory=collectPersistedFeatSources(restored,[approval]);assert.deepEqual(inventory.issues,[]);assert.equal(inventory.sources.length,1);
 const owned={...h,acquisition:inventory.sources[0],ownership:'disjoint' as const};
 const base=bindCombatRuntimeContext([restored,foe],{action:{actorId:restored.id,targetIds:[foe.id],source,actionId:row.scope.actionId},roll:{id:'fixture:'+row.id,kind:selector==='attack'?'attack':'skill',selector,subjectId:restored.id,opposingId:foe.id}});
 assert.ok(base.ok);
 assert.ok(projectOwnedModifiers(base.scope,[owned]).issues.some(i=>i.code==='unknown-predicate'));unknownRejected++;
 // Explicit direct-action evidence supplied by this fixture, not from a
 // user request, action name inference or arbitrary absent option.
 assert.equal(base.scope.context.actionId,row.scope.actionId);
 const scope={...base.scope,knownOptions:[...base.scope.knownOptions,...row.scope.knownOptions],context:{...base.scope.context,options:[...base.scope.context.options,...row.scope.activeOptions]}};
 const result=projectOwnedModifiers(scope,[owned]);assert.deepEqual(result.issues,[]);assert.ok(result.candidates.length<=1);
 projected++;seen.add(row.occurrenceId);
 if(result.candidates.length){applicable++;applicableSources.add(row.sourceId);}
 assert.equal(projectOwnedModifiers(scope,[{...owned,acquisition:{...owned.acquisition,ownerId:'foe'}}]).candidates.length,0);
 assert.ok(projectOwnedModifiers(scope,[owned,owned]).issues.length);
 assert.equal(reconcileOwnedStatistic({kind:'unknown'},[],result).ok,false);negativeChecks+=3;
 for(const value of [0,1,2,4,-1]){
  const existing=[{source:'fixture:circumstance',type:'circumstance' as const,value},{source:'fixture:status',type:'status' as const,value:1}];
  const settled=reconcileOwnedStatistic({kind:'unmodified',total:7},existing,result);assert.ok(settled.ok);
  assert.equal(settled.total,7+stackModifiers([...existing,...result.candidates]).total);
  if(audited){
   const native=resolveContextualFeatCheck(restored,action,selector,7,existing);
   assert.deepEqual(native.issues,[]);
   const nativeRules=native.trace.map(t=>t.modifier).filter(m=>m.source===JSON.stringify([restored.id,row.sourceId,Number(row.occurrenceId.split('/rule:')[1])]));
   const shape=(rows:readonly {type:string;value:number}[])=>rows.map(({type,value})=>({type,value}));
   assert.deepEqual(shape(result.candidates),shape(nativeRules.filter(m=>m.applicable!==false)),row.id);
   // Single acquired source; all other native candidates must be existing
   // ones or exactly this occurrence. If sibling contributes, do not hide it.
   assert.equal(settled.total,native.total,row.id);
   parityCases++;paritySources.add(row.sourceId);
  }
 }
}
assert.ok(projected>0&&applicable>0&&parityCases>0);
const result={scope:'controlled direct-action evidence only, no live binding or activation',projected,applicable,reviewOccurrences:seen.size,applicableSources:applicableSources.size,unknownRejected,negativeChecks,parityCases,paritySources:paritySources.size,verified:false};
writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(result));
