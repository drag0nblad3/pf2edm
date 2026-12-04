// Independent M4 composition census. Do not import the candidate planner,
// closure function, or gap analyzer.
import assert from 'node:assert/strict';
import {closureGapPriority} from './closure-gap-priority.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadArchive,resolveReference} from './foundry-content-automation.mjs';
const [packetPath,pin,out]=process.argv.slice(2);
const {baseline,gaps,composition}=JSON.parse(readFileSync(packetPath,'utf8'));
const root=new URL('../data/pf2e-source/',import.meta.url),archive=loadArchive(fileURLToPath(root));
assert.equal(archive.integrityVerified,true);
assert.equal(composition.revision,archive.manifest.revision);
const canon=x=>Array.isArray(x)?x.map(canon):x!==null&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
const hash=x=>createHash('sha256').update(JSON.stringify(canon(x))).digest('hex');
const pack=archive.manifest.packs.find(p=>p.pack==='feats');
const raw=pack.source.files.flatMap(f=>readFileSync(new URL(f.file,root),'utf8').trim().split('\n').map(JSON.parse));
const source=new Map(raw.map(r=>[r.id,r]));
const cohort=raw.filter(r=>r.type==='feat'&&!r.parentId&&r.system.actionType?.value==='passive'&&[1,2,3,4,5].includes(r.system.level?.value));
const sorted=x=>[...new Set(x)].sort();
const uniqueIndex=xs=>{const m=new Map(xs.map(x=>[x.id,x]));assert.equal(m.size,xs.length);return m};
const base=uniqueIndex(baseline.records),records=uniqueIndex(composition.records),nodes=uniqueIndex(composition.nodes);
assert.deepEqual([...records.keys()].sort(),cohort.map(r=>r.id).sort());
assert.deepEqual([...records.keys()].sort(),[...base.keys()].sort());
const families=new Map(),blockers=new Map(),bundles=new Map(),levelCounts={},newRoots=[];
const count=(m,k)=>m.set(k,(m.get(k)??0)+1);
const rank=m=>[...m].map(([key,uniqueRoots])=>({key,uniqueRoots})).sort((a,b)=>b.uniqueRoots-a.uniqueRoots||(a.key<b.key?-1:a.key>b.key?1:0));
const edgesByNode=new Map();
let localComplete=0,complete=0,added=0,operationChecks=0,edgeChecks=0,alternativeChecks=0,duplicateArcs=0,checkShapeCandidates=0;
for(const n of nodes.values()){
 const r=source.get(n.id);assert.ok(r&&!r.parentId&&r.type==='feat');
 assert.equal(n.name,r.name);assert.equal(n.source.documentId,r.id);assert.equal(n.source.revision,composition.revision);
 const fingerprint=archive.documentFingerprints.get(n.id);
 assert.equal(n.source.archiveFingerprint,fingerprint);assert.equal(n.source.fingerprint,hash([archive.docs.get(n.id),fingerprint,null,null]));
 assert.deepEqual(n.readiness,{runtimeBound:false,executable:false,verified:false});
 const rules=r.system.rules??[],edges=new Map();
 for(const [i,rule] of rules.entries()){
  if(!rule||typeof rule!=='object'||rule.ignored===true)continue;
  const ref=(at,v)=>edges.set(r.id+'/rule:'+i+'/ref:'+JSON.stringify(at),v);
  function scan(v,at){
   if(typeof v==='string'&&v.startsWith('Compendium.')){ref(at,v);return}
   if(Array.isArray(v)){v.forEach((x,j)=>scan(x,[...at,j]));return}
   if(!v||typeof v!=='object')return;
   for(const [k,x] of Object.entries(v)){
    if(['uuid','itemUuid','effectUuid'].includes(k))ref([...at,k],x);else scan(x,[...at,k]);
   }
  }
  scan(rule,[]);
  if(rule.key==='GrantItem'&&!Object.hasOwn(rule,'uuid'))ref(['uuid'],undefined);
 }
 const relation=(at,v)=>{if(typeof v==='string'&&v.startsWith('Compendium.'))edges.set(r.id+'/relationship:'+JSON.stringify(at),v)};
 relation(['system','selfEffect','uuid'],r.system.selfEffect?.uuid);
 if(Array.isArray(r.system.subfeatures?.suppressedFeatures))r.system.subfeatures.suppressedFeatures.forEach((v,i)=>relation(['system','subfeatures','suppressedFeatures',i],v));
 assert.deepEqual(n.dependencyIds.slice().sort(),[...edges.keys()].sort(),n.id);
 assert.deepEqual([...n.consumedDependencyIds,...n.remainingDependencyIds].sort(),[...edges.keys()].sort());
 assert.equal(n.operations.length,rules.length);
 assert.deepEqual(n.occurrenceIds,rules.map((_,i)=>n.id+'/rule:'+i));
 for(const [i,o] of n.operations.entries()){
  const rule=rules[i];assert.equal(o.id,n.occurrenceIds[i]);assert.equal(o.rawFingerprint,hash(rule));operationChecks++;
  if(o.kind==='disabled'){assert.equal(rule.ignored,true);continue}
  if(o.kind==='blocked'){assert.ok(n.blockers.includes(o.code));continue}
  assert.notEqual(rule.ignored,true);
  assert.equal(rule.key,({modifier:'FlatModifier',grant:'GrantItem',choice:'ChoiceSet',derived:'ActiveEffectLike',degree:'AdjustDegreeOfSuccess',note:'Note',item:'ItemAlteration',defense:rule.key})[o.kind]);
  if(o.kind==='modifier'||o.kind==='degree'||o.kind==='note'){
   const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
   if(o.scope==='maneuver-check'){
    const pairs={trip:'athletics',shove:'athletics',grapple:'athletics',disarm:'athletics',demoralize:'intimidation',feint:'deception','battle-medicine':'medicine'};
    const domain=sorted(Object.values(pairs));
    const concrete=sorted([rule.selector].flat().flatMap(k=>['check','skill-check'].includes(k)?domain:[k]));
    const valid=p=>typeof p==='string'?Object.hasOwn(pairs,p.replace(/^action:/,''))&&p.startsWith('action:'):p&&Object.keys(p).length===1&&['and','or'].some(k=>Array.isArray(p[k])&&p[k].length&&p[k].every(valid));
    const truth=(p,a)=>typeof p==='string'?p==='action:'+a:p.and?p.and.every(x=>truth(x,a)):p.or.some(x=>truth(x,a));
    assert.ok(rule.predicate.length&&rule.predicate.every(valid));
    assert.ok(Number.isSafeInteger(rule.value)&&rule.value!==0);
    assert.deepEqual(o.handoffs.map(h=>h.modifier.selector).sort(),concrete);
    assert.deepEqual(o.allowedChecks,Object.entries(pairs).filter(([a,k])=>concrete.includes(k)&&rule.predicate.every(p=>truth(p,a))).map(([action,selector])=>({action,selector})));
    assert.ok(o.allowedChecks.length);
    assert.ok(['actual-executing-action','exact-skill','fresh-check-baseline','native-overlap','ownership','source-prose'].every(k=>o.requiredPolicy.includes(k)));
   }else{
   const concrete=sorted([rule.selector].flat().flatMap(s=>s==='saving-throw'?['fortitude','reflex','will']:s==='damage'||s==='strike-damage'?['weapon-damage','unarmed-damage']:s==='check'?['attack',...skills]:s==='skill-check'?skills:s==='attack-roll'?['attack']:[s]));
   assert.deepEqual(o.kind==='modifier'?o.handoffs.map(h=>h.modifier.selector).sort():o.selectors.slice().sort(),concrete,o.id);
   }
   if(o.kind==='modifier')for(const h of o.handoffs){
    assert.equal(h.status,'native-shape-review');assert.equal(h.occurrence.source.id,n.id);
    assert.equal(h.occurrence.path,'system.rules.'+i);assert.equal(h.occurrence.revision,composition.revision);
    assert.equal(h.modifier.type,rule.type??'untyped');
    if(typeof rule.value==='number')assert.equal(h.modifier.value,rule.value);
    else {assert.equal(rule.value,'@weapon.system.damage.dice');assert.ok(o.requiredPolicy.includes('bounded-weapon-dice-fact'))}
   }
   if(o.kind==='degree'){
    assert.ok(Object.values(rule.adjustment).every(v=>v==='one-degree-better'));
    assert.deepEqual(o.adjustments,Object.keys(rule.adjustment).sort().map(from=>({from,shift:1})));
    assert.ok(o.requiredPolicy.includes('original-degree')&&o.requiredPolicy.includes('non-cascading-identical-improvements'));
   }
   if(o.kind==='note'){
    assert.equal(o.text,rule.text);assert.equal(o.title,rule.title??null);assert.deepEqual(o.outcomes,rule.outcome??null);
    assert.ok(o.requiredPolicy.includes('prose-mechanical-overlap'));
   }
  }
  if(o.kind==='item'){
   assert.equal(o.candidate.sourceProperty,rule.property);assert.equal(o.candidate.itemType,rule.itemType);
   assert.equal(o.candidate.mode,rule.mode);assert.equal(o.candidate.value,rule.value);
   assert.equal(o.candidate.rawFingerprint,o.rawFingerprint);assert.ok(Number.isSafeInteger(rule.value));assert.ok(!rule.predicate?.length);
   assert.ok(['physical-item-selection','fresh-native-item-base','ownership','native-overlap'].every(x=>o.requiredPolicy.includes(x)));
  }
  if(o.kind==='defense'){
   assert.ok(['Resistance','Weakness','Immunity'].includes(rule.key));
   assert.equal(o.family,({Resistance:'resistances',Weakness:'weaknesses',Immunity:'immunities'})[rule.key]);
   assert.deepEqual(o.types,sorted([rule.type].flat()));assert.equal(o.value,rule.value);
   assert.ok(rule.key==='Immunity'?rule.value===undefined:Number.isSafeInteger(rule.value)&&rule.value>0);
   assert.ok(!rule.exceptions?.length&&!rule.doubleVs?.length&&!rule.predicate?.length);
   assert.ok(o.requiredPolicy.includes('same-type-native-overlap'));
  }
  if(o.kind==='derived'){
   assert.equal(o.candidate.value,rule.value);assert.equal(o.candidate.mode,rule.mode);
   assert.ok(Number.isSafeInteger(rule.value));assert.ok(!rule.predicate?.length);
   assert.ok(['phase','priority','order','freshBase','ownership'].every(x=>o.requiredPolicy.includes(x)));
  }
  if(o.kind==='choice'){
   assert.ok(Array.isArray(rule.choices));assert.equal(o.definition.flag,rule.flag);
   assert.deepEqual(o.definition.alternatives.map(a=>a.value),rule.choices.map(a=>typeof a==='object'?a.value:a));
   alternativeChecks+=o.definition.alternatives.length;
  }
  if(o.kind==='grant')assert.ok(o.requiredPolicy.includes('lifecycle'));
 }
 for(const t of n.targets){
  assert.ok(n.consumedDependencyIds.includes(t.referenceId));assert.ok(edges.has(t.referenceId));
  assert.equal(resolveReference(edges.get(t.referenceId),archive).targetId,t.documentId);
  assert.equal(t.archiveFingerprint,archive.documentFingerprints.get(t.documentId));
  assert.equal(t.fingerprint,hash([archive.docs.get(t.documentId),t.archiveFingerprint,null,null]));edgeChecks++;
 }
 const targets=sorted(n.targets.map(t=>t.documentId));
 if(targets.length!==n.targets.length)duplicateArcs++;
 edgesByNode.set(n.id,targets);
 if(n.remainingDependencyIds.length)assert.ok(n.blockers.includes('unresolved-composition-dependency'));
 if(!n.operations.some(o=>!['blocked','disabled','note'].includes(o.kind)))assert.ok(n.blockers.includes('no-compatible-operation'));
 if(r.system.actionType?.value!=='passive')assert.ok(n.blockers.includes('active-target-execution-review'));
}
// Independent DFS cycle detection (candidate uses topological sorting).
function closure(rootId){
 const done=new Set(),active=new Set(),incoming=new Map(),b=new Set();
 function visit(id){
  if(active.has(id)){b.add('potential-composition-cycle');return}
  if(done.has(id))return;
  assert.ok(done.size<4096,'Independent graph exceeds declared scope');
  done.add(id);active.add(id);
  const n=nodes.get(id);
  if(!n)b.add('missing-closure-target');
  else{
   for(const reason of n.blockers)b.add(reason);
   if(id!==rootId&&n.choices.length)b.add('nested-choice-review-required');
   for(const target of edgesByNode.get(id)){
    count(incoming,target);visit(target);
   }
  }
  active.delete(id);
 }
 visit(rootId);
 if([...incoming.values()].some(n=>n>1))b.add('shared-target-ownership-review-required');
 return {documentIds:sorted(done),blockers:sorted(b)};
}
for(const r of records.values()){
 const n=nodes.get(r.id);assert.ok(n);
 assert.equal(r.baselineStatus,base.get(r.id).status);assert.deepEqual(r.localBlockers,n.blockers);
 assert.deepEqual(r.closure,closure(r.id),r.id);
 assert.deepEqual(r.readiness,{runtimeBound:false,executable:false,verified:false});
 const ok=r.closure.blockers.length===0;
 assert.equal(r.status,ok?'complete-operation-shape-candidate':'blocked-composition');
 if(!n.blockers.length)localComplete++;
 const l=levelCounts[r.level]??={total:0,complete:0,additional:0};l.total++;
 if(ok){complete++;l.complete++;if(r.closure.documentIds.some(id=>nodes.get(id).operations.some(o=>o.kind==='degree'||o.kind==='note'||o.scope==='effect-save')))checkShapeCandidates++;if(r.baselineStatus==='blocked'){added++;l.additional++;newRoots.push(r.id)}}
 if(r.baselineStatus==='complete-structured-handoff-candidate')assert.ok(ok);
 for(const b of r.closure.blockers)count(blockers,b);
 for(const k of new Set(n.operations.filter(o=>!['disabled','blocked'].includes(o.kind)).map(o=>o.kind)))count(families,k);
}
assert.deepEqual(composition.summary,{passiveRoots:cohort.length,localShapeCompleteRoots:localComplete,closureShapeCandidates:complete,additionalShapeCandidates:added,blockedRoots:cohort.length-complete,reachableDocuments:nodes.size,...(Object.hasOwn(composition.summary,'checkShapeCandidates')?{checkShapeCandidates}:{}),operationFamilies:rank(families),closureBlockers:rank(blockers),runtimeBound:0,executable:0,verified:0});
// Independently re-evaluate substantive blockers excluding the diagnostic
// no-compatible-handoff marker. Compare exact affected root identities.
const byGap=new Map();
for(const r of base.values()){
 if(r.status!=='blocked')continue;
 const substantive=sorted(r.blockers.filter(x=>x!=='no-compatible-handoff'));
 if(!substantive.length)substantive.push('unclassified-no-handoff');
 for(const key of substantive){
  const e=byGap.get(key)??{ids:[],sole:[]};e.ids.push(r.id);if(substantive.length===1)e.sole.push(r.id);byGap.set(key,e);
 }
 const key=JSON.stringify(substantive);const group=bundles.get(key)??[];group.push(r.id);bundles.set(key,group);
}
assert.equal(gaps.ranked.length,byGap.size);assert.equal(gaps.bundles.length,bundles.size);
for(const g of gaps.ranked){
 const e=byGap.get(g.key);assert.ok(e);assert.deepEqual(g.rootIds,sorted(e.ids));assert.deepEqual(g.soleBlockerRootIds,sorted(e.sole));
 assert.equal(g.uniqueRoots,e.ids.length);assert.equal(g.soleSubstantiveBlockerRoots,e.sole.length);
}
for(const g of gaps.bundles)assert.deepEqual(g.rootIds,sorted(bundles.get(JSON.stringify(g.blockers))));
// Reconstruct exact property, option and defense cohorts by reachable root.
const props=new Map(),options=new Map(),defenses=new Map();
function group(map,key,r,o,ok){
 const g=map.get(key)??{roots:new Set(),occurrences:new Set(),candidates:new Set(),blocked:new Set()};
 g.roots.add(r);g.occurrences.add(o);g[ok?'candidates':'blocked'].add(r);map.set(key,g);
}
const producers=new Map((composition.optionGaps?.drafts??[]).map(d=>[d.id,d]));
assert.equal(producers.size,composition.optionGaps?.drafts.length??0);
for(const r of records.values())for(const id of r.closure.documentIds){
 const n=nodes.get(id);if(!n)continue;
 for(const [i,raw] of (source.get(id).system.rules??[]).entries()){
  if(raw.ignored===true)continue;const o=n.operations[i];
  if(raw.key==='ItemAlteration')group(props,typeof raw.property==='string'?raw.property:'[missing-or-dynamic]',r.id,o.id,o.kind==='item');
  if(raw.key==='RollOption'){
   const domain=typeof raw.domain==='string'?raw.domain:'[omitted-or-dynamic]',shape=raw.toggleable===undefined||raw.toggleable===false?'constant':raw.toggleable===true?'explicit':'unsupported-toggle';
   const producer=producers.get(o.id);
   if(producer){assert.equal(producer.rawFingerprint,hash(raw));assert.equal(producer.sourceOption,raw.option);assert.equal(producer.sourceDomain,raw.domain);assert.equal(o.kind,'blocked');assert.equal(producer.handoff.occurrence.source.id,id);assert.ok(producer.requiredPolicy.includes('actual-toggle-confirmation'))}
   group(options,JSON.stringify([domain,shape]),r.id,o.id,!!producer);
  }
  if(['Resistance','Weakness','Immunity'].includes(raw.key)){
   const types=[raw.type].flat(),typeKey=types.length&&types.every(t=>typeof t==='string')?types.join('|'):'[dynamic-or-missing]';
   group(defenses,JSON.stringify([raw.key,typeKey,o.kind==='defense'?'shape-candidate':'blocked']),r.id,o.id,o.kind==='defense');
  }
 }
}
if(composition.itemGaps){
 assert.equal(composition.itemGaps.properties.length,props.size);
 for(const p of composition.itemGaps.properties){const g=props.get(p.property);assert.ok(g);assert.deepEqual([p.uniqueRoots,p.uniqueOccurrences,p.blockedRoots,p.shapeCandidateRoots],[g.roots.size,g.occurrences.size,g.blocked.size,g.candidates.size])}
 assert.equal(composition.itemGaps.readinessPromotion,false);
}
if(composition.optionGaps){
 assert.equal(composition.optionGaps.domains.length,options.size);
 for(const d of composition.optionGaps.domains){const g=options.get(JSON.stringify([d.domain,d.shape]));assert.ok(g);assert.deepEqual([d.uniqueRoots,d.uniqueOccurrences,d.shapeCandidateRoots],[g.roots.size,g.occurrences.size,g.candidates.size])}
 assert.equal(composition.optionGaps.readinessPromotion,false);
}
if(composition.defenseGaps){
 assert.equal(composition.defenseGaps.length,defenses.size);
 for(const d of composition.defenseGaps){const g=defenses.get(JSON.stringify([d.family,d.typeKey,d.status]));assert.ok(g);assert.deepEqual([d.uniqueRoots,d.uniqueOccurrences],[g.roots.size,g.occurrences.size])}
}
if(composition.actionGaps){
 const actionGroups=new Map();
 const collect=(p,set)=>{if(typeof p==='string'){if(p.startsWith('action:'))set.add(p)}else if(p&&typeof p==='object')for(const v of Object.values(p))collect(v,set)};
 for(const r of records.values())for(const id of r.closure.documentIds){
  const n=nodes.get(id);if(!n)continue;
  for(const [i,raw] of (source.get(id).system.rules??[]).entries()){
   if(raw.ignored===true||raw.key!=='FlatModifier')continue;
   const op=n.operations[i],actions=new Set();collect(raw.predicate,actions);
   if(!actions.size&&op.code==='action-check-context-unmapped')actions.add('[no-literal-action]');
   for(const action of actions)group(actionGroups,JSON.stringify([action,op.kind==='modifier'?'shape-candidate':'blocked']),r.id,op.id,op.kind==='modifier');
  }
 }
 assert.equal(composition.actionGaps.length,actionGroups.size);
 for(const g of composition.actionGaps){const expected=actionGroups.get(JSON.stringify([g.action,g.status]));assert.ok(expected);assert.deepEqual([g.uniqueRoots,g.uniqueOccurrences],[expected.roots.size,expected.occurrences.size]);}
}
const residual=closureGapPriority([...records.values()]);
const evidence={residual,candidateCommit:pin,revision:composition.revision,summary:composition.summary,levelCounts,newRoots:sorted(newRoots),completeRootIds:sorted([...records.values()].filter(r=>r.status==='complete-operation-shape-candidate').map(r=>r.id)),cohortIds:sorted(records.keys()),itemProperties:composition.itemGaps?.properties??[],optionDomains:composition.optionGaps?.domains??[],defenseGroups:composition.defenseGaps??[],actionGroups:composition.actionGaps??[],operationChecks,edgeChecks,alternativeChecks,duplicateArcs,priority:gaps.priority.map(({key,uniqueRoots,soleSubstantiveBlockerRoots})=>({key,uniqueRoots,soleSubstantiveBlockerRoots})),limitation:'Structural composition only. No runtime grants, phase ordering, actual choices, acquisition or mechanical readiness certified. Duplicate local arcs are diagnostic, not proof of distinct ownership.'};
writeFileSync(out,JSON.stringify(evidence,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({...evidence,residual:undefined,cohortIds:undefined,completeRootIds:undefined,newRoots:undefined}));
console.log(JSON.stringify({residualSummary:{total:residual.total,complete:residual.complete,blocked:residual.blocked,missingStructuredEvidence:residual.missingStructuredEvidence.roots,unclassified:residual.unclassified.roots,technicalReviewRoots:residual.technicalReviewRoots,ranked:residual.ranked.slice(0,15).map(({affectedIds,soleIds,...x})=>x),bestPairs:residual.bestPairs.slice(0,10).map(({ids,...x})=>x)}}));
