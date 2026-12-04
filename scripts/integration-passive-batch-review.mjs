// Independent batch census: do not import candidate planner or policy helpers.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {loadArchive} from './foundry-content-automation.mjs';
const [reportPath,pin,out]=process.argv.slice(2);
assert.match(pin,/^[a-f0-9]{40}$/);
const report=JSON.parse(readFileSync(reportPath,'utf8'));
const root=new URL('../data/pf2e-source/',import.meta.url),archive=loadArchive(fileURLToPath(root));
assert.equal(archive.integrityVerified,true);assert.equal(report.revision,archive.manifest.revision);
const canon=x=>Array.isArray(x)?x.map(canon):x!==null&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
const hash=x=>createHash('sha256').update(JSON.stringify(canon(x))).digest('hex');
const pack=archive.manifest.packs.find(p=>p.pack==='feats');
const raw=pack.source.files.flatMap(f=>readFileSync(new URL(f.file,root),'utf8').trim().split('\n').map(JSON.parse));
const expected=raw.filter(r=>r.type==='feat'&&!r.parentId&&r.system.actionType?.value==='passive'&&[1,2,3,4,5].includes(r.system.level?.value));
const index=new Map(report.records.map(r=>[r.id,r]));
assert.equal(index.size,report.records.length);assert.deepEqual([...index.keys()].sort(),expected.map(r=>r.id).sort());
const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
const blockers=new Map(),pairs=new Map(),scopes=new Map(),levels={},categories={};
const add=(m,k,id)=>{const s=m.get(k)??new Set();s.add(id);m.set(k,s)};
let complete=0,occurrences=0,handoffs=0,exact=0,disabled=0,partial=0;
for(const r of expected){
 const entry=index.get(r.id);assert.equal(entry.name,r.name);assert.equal(entry.level,r.system.level.value);
 assert.equal(entry.category,r.system.category??null);assert.deepEqual(entry.publication,r.publication);
 assert.equal(entry.source.documentId,r.id);assert.equal(entry.source.revision,report.revision);
 assert.equal(entry.source.archiveFingerprint,archive.documentFingerprints.get(r.id));
 assert.equal(entry.source.fingerprint,hash([archive.docs.get(r.id),archive.documentFingerprints.get(r.id),null,null]));
 assert.deepEqual(entry.readiness,{runtimeBound:false,executable:false,verified:false});
 assert.ok(!Object.hasOwn(entry,'reviewId'));
 assert.equal(new Set(entry.blockers).size,entry.blockers.length);
 const rules=r.system.rules??[],edges=new Set();
 for(const [i,rule] of rules.entries()){
  if(!rule||typeof rule!=='object'||rule.ignored===true)continue;
  const ref=at=>edges.add(r.id+'/rule:'+i+'/ref:'+JSON.stringify(at));
  function scan(v,at){
   if(typeof v==='string'&&v.startsWith('Compendium.')){ref(at);return}
   if(Array.isArray(v)){v.forEach((x,j)=>scan(x,[...at,j]));return}
   if(!v||typeof v!=='object')return;
   for(const [k,x] of Object.entries(v)){
    if(['uuid','itemUuid','effectUuid'].includes(k))ref([...at,k]);
    else scan(x,[...at,k]);
   }
  }
  scan(rule,[]);
  if(rule.key==='GrantItem'&&!Object.hasOwn(rule,'uuid'))ref(['uuid']);
 }
 // Reconstruct non-rule references directly from raw feat records. The
 // archive exposes sourceRelationships, not additionalReferencePaths.
 const relation=(at,value)=>{if(typeof value==='string'&&value.startsWith('Compendium.'))edges.add(r.id+'/relationship:'+JSON.stringify(at));};
 relation(['system','selfEffect','uuid'],r.system.selfEffect?.uuid);
 if(Array.isArray(r.system.subfeatures?.suppressedFeatures))r.system.subfeatures.suppressedFeatures.forEach((value,i)=>relation(['system','subfeatures','suppressedFeatures',i],value));
 assert.deepEqual([...entry.dependencyIds].sort(),[...edges].sort(),r.id+' dependency inventory');
 assert.equal(entry.occurrences.length,rules.length);
 let shaped=0;
 for(const [i,o] of entry.occurrences.entries()){
  const rule=rules[i];assert.equal(o.id,r.id+'/rule:'+i);assert.equal(o.rawFingerprint,hash(rule));
  if(o.status==='source-disabled'){assert.equal(rule.ignored,true);assert.deepEqual(o.handoffs,[]);disabled++;continue}
  if(o.status==='blocked'){assert.ok(entry.blockers.includes(o.code));assert.deepEqual(o.handoffs,[]);continue}
  assert.equal(o.status,'shape-candidate');assert.equal(rule.key,'FlatModifier');assert.ok(Number.isSafeInteger(rule.value)&&rule.value!==0);
  assert.notEqual(rule.ignored,true);
  const sel=Array.isArray(rule.selector)?rule.selector:[rule.selector],pred=rule.predicate??[];
  const ini=sel.every(s=>s==='initiative'),speed=sel.every(s=>s==='land-speed');
  const scope=ini?'initiative':speed?'derived-land-speed':'contextual-action-check';
  assert.equal(o.scope,scope);
  if(ini)assert.ok(pred.every(p=>['perception','stealth','check:statistic:base:perception','check:statistic:base:stealth'].includes(p)));
  else if(speed)assert.deepEqual(pred,[]);
  else {assert.equal(pred.length,1);assert.ok(['action:aid','action:climb','action:escape','action:tumble-through'].includes(pred[0]));assert.ok(sel.every(s=>['check','skill-check','attack','attack-roll',...skills].includes(s)))}
  const concrete=[...new Set(sel.flatMap(s=>s==='check'?['attack',...skills]:s==='skill-check'?skills:s==='attack-roll'?['attack']:[s]))].sort();
  assert.deepEqual(o.handoffs.map(h=>h.modifier.selector).sort(),concrete);
  for(const h of o.handoffs){
   assert.equal(h.status,'native-shape-review');assert.equal(h.occurrence.source.id,r.id);
   assert.equal(h.occurrence.revision,report.revision);assert.equal(h.occurrence.path,'system.rules.'+i);
   assert.equal(h.modifier.value,rule.value);assert.equal(h.modifier.type,rule.type??'untyped');
  }
  shaped++;
 }
 const isComplete=entry.status==='complete-structured-handoff-candidate';
 assert.equal(isComplete,entry.blockers.length===0);
 if(!isComplete){assert.equal(entry.status,'blocked');if(shaped)partial++}
 else{
  assert.ok(shaped>0);assert.equal(edges.size,0);assert.ok(!r.items?.length);assert.ok(['ORC','OGL'].includes(r.publication.license));
  assert.ok(entry.occurrences.every(o=>o.status!=='blocked'));
  assert.ok(entry.acquisitionBlockers.includes('explicit-owner-and-slot-or-grant-review'));
  complete++;occurrences+=shaped;handoffs+=entry.occurrences.reduce((n,o)=>n+o.handoffs.length,0);
  if(entry.printing.matchingIds.length===1&&entry.printing.matchingIds[0]===r.id)exact++;
  for(const o of entry.occurrences)if(o.scope)add(scopes,o.scope,r.id);
 }
 const k=String(entry.level),cat=entry.category??'unknown';
 for(const [map,key] of [[levels,k],[categories,cat]]){const n=map[key]??={total:0,candidates:0};n.total++;if(isComplete)n.candidates++}
 for(const b of entry.blockers)add(blockers,b,r.id);
 for(let i=0;i<entry.blockers.length;i++)for(let j=i+1;j<entry.blockers.length;j++)add(pairs,JSON.stringify([entry.blockers[i],entry.blockers[j]].sort()),r.id);
}
const rank=m=>[...m].map(([key,ids])=>({key,uniqueRoots:ids.size})).sort((a,b)=>b.uniqueRoots-a.uniqueRoots||(a.key<b.key?-1:a.key>b.key?1:0));
assert.deepEqual(report.summary,{passiveRoots:expected.length,completeStructuredHandoffCandidates:complete,blockedRoots:expected.length-complete,candidateOccurrences:occurrences,handoffs,exactPrintingCandidates:exact,scopes:rank(scopes),blockers:rank(blockers),runtimeBound:0,executable:0,verified:0});
// Marginal observed bottlenecks are not predictions of executable unlocks.
const marginal=rank(blockers).map(b=>({...b,soleObservedBlockerRoots:[...blockers.get(b.key)].filter(id=>index.get(id).blockers.length===1).length}));
const evidence={schemaVersion:1,candidateCommit:pin,revision:report.revision,summary:report.summary,partialRoots:partial,disabledOccurrences:disabled,levels,categories,marginal,cooccurrence:rank(pairs),limitation:'Observed report blockers only; clearing one does not imply acquisition, source prose, runtime binding or execution. No readiness promotion.'};
writeFileSync(out,JSON.stringify(evidence,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({...evidence,cooccurrence:evidence.cooccurrence.slice(0,10)}));
