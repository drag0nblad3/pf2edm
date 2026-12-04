// Isolated derived-root shadow handoffs, not a runtime registry. Input cohort
// is the coordinator's composition candidate IDs, never a new passive census.
import {createHash} from 'node:crypto';
import {buildDerivedHandoff} from './foundry-derived-handoff.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const same=(a,b)=>digest(a)===digest(b);
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const index=(xs,key)=>{const m=new Map();for(const x of xs){const k=key(x);check(!m.has(k),'Duplicate identity '+k);m.set(k,x);}return m};
const group=(xs,key)=>{const m=new Map();for(const x of xs){const k=key(x),a=m.get(k)??[];a.push(x);m.set(k,a);}return m};
// Explicit *experimental shadow* policy from Agent A's ownedDerivedAlterations.ts
// at 2e472202ac49be17dff3a7a25213262ecdabe207, not asserted upstream defaults.
export const isolatedShadowPolicy=Object.freeze({id:'agent-a-isolated-derived-shadow-v1',
 reference:'2e472202ac49be17dff3a7a25213262ecdabe207:src/lib/rules/core/ownedDerivedAlterations.ts',
 phase:'applyAEs',priorities:Object.freeze({multiply:10,add:20,subtract:20,downgrade:30,upgrade:40,override:50})});
export function buildIsolatedDerivedPolicyReview(archive,report,candidateIds){
 check(archive.integrityVerified===true&&archive.manifest.revision===report.revision,'Unverified archive revision');
 check(Array.isArray(candidateIds)&&new Set(candidateIds).size===candidateIds.length,'Duplicate candidate identity');
 const docs=index(report.documents,x=>x.id),entries=index(report.derivedReview,x=>x.id);
 const raw=index(archive.rules,x=>x.record.id),rows=group(report.occurrences,x=>x.sourceId),edges=group(report.dependencies,x=>x.sourceId);
 const records=[];
 for(const id of [...candidateIds].sort(cmp)){
  const d=docs.get(id),r=raw.get(id)?.record,e=entries.get(id),sourceRows=rows.get(id)??[],sourceEdges=edges.get(id)??[];
  const blocked=code=>records.push({id,status:'blocked',code,readiness:{runtimeBound:false,executable:false,verified:false}});
  if(!d||d.parentId||d.type!=='feat'||!id.startsWith('feats:')||d.revision!==report.revision||d.archiveFingerprint!==archive.documentFingerprints.get(id))throw Error('Invalid candidate source '+id);
  if(!r||r.system.actionType?.value!=='passive'||r.items?.length){blocked('non-isolated-passive-source');continue;}
  const level=r.system.level?.value;
  check(Number.isSafeInteger(level)&&level>=1&&level<=5,'Out-of-scope candidate '+id);
  check(same(d.occurrenceIds,sourceRows.map(x=>x.id))&&sourceRows.length===r.system.rules.length&&same([...d.dependencyIds].sort(cmp),sourceEdges.map(x=>x.id).sort(cmp)),'Incomplete candidate inventory '+id);
  for(const [i,row] of sourceRows.entries())check(row.index===i&&row.id===id+'/rule:'+i&&same(row.raw,r.system.rules[i])&&row.rawFingerprint===digest(row.raw),'Stale candidate occurrence '+row.id);
  const active=sourceRows.filter(x=>x.raw.ignored!==true);
  if(sourceEdges.length||active.length!==1||active[0].key!=='ActiveEffectLike'){blocked('not-one-independent-derived-operation');continue;}
  const row=active[0],candidate=e?.candidates?.find(c=>c.id===row.id);
  if(!e||e.revision!==report.revision||e.fingerprint!==d.sourceFingerprint||!same(e.inventory,sourceRows.map(x=>({id:x.id,rawFingerprint:x.rawFingerprint})))||!same(e.dependencyIds,d.dependencyIds))throw Error('Stale derived inventory '+id);
  if(!candidate||e.issues.length||e.choices.length||!candidate.path.literal||!Number.isSafeInteger(candidate.value)||
    row.raw.predicate!==undefined&&(!Array.isArray(row.raw.predicate)||row.raw.predicate.length)){blocked('unsupported-isolated-derived-shape');continue;}
  const priority=candidate.sourcePriority??isolatedShadowPolicy.priorities[candidate.mode];
  const h=buildDerivedHandoff(d,row,e,{sourceFingerprint:d.sourceFingerprint,rawFingerprint:row.rawFingerprint,
   phase:isolatedShadowPolicy.phase,priority,order:0,options:new Map(),numericFacts:new Map()});
  if(h.status!=='native-derived-shape-review'){blocked(h.code);continue;}
  const slot=candidate.slots[0];
  // Independent native base scenarios; no claim that an actual sheet has
  // these values or that another modifier is absent in a real character.
  const baseCases=slot.startsWith('rank:')?[0,2,4,6,8]:slot==='dying:max'?[4]:[10];
  const apply=(base,value)=>({multiply:()=>base*value,add:()=>base+value,subtract:()=>base-value,downgrade:()=>Math.min(base,value),upgrade:()=>Math.max(base,value),override:()=>value})[candidate.mode]();
  const operand=slot.startsWith('rank:')?candidate.value*2:candidate.value;
  const fixtureCases=baseCases.map(base=>({base,operand,expected:apply(base,operand)}));
  records.push({id,name:d.name,status:'isolated-derived-shadow-draft',source:{id,kind:'feat',name:d.name,origin:'foundryvtt/pf2e@'+report.revision+':'+d.file,
   edition:d.publication?.remaster?'remaster':'legacy'},revision:report.revision,fingerprint:d.sourceFingerprint,archiveFingerprint:d.archiveFingerprint,
   inventory:sourceRows.map(x=>({id:x.id,rawFingerprint:x.rawFingerprint})),
   rows:sourceRows.map(x=>x.id===row.id?{id:x.id,rawFingerprint:x.rawFingerprint,binding:h.binding,ownership:'unresolved'}:{id:x.id,rawFingerprint:x.rawFingerprint,disposition:'disabled'}),
   slot,fixtureCases,policy:{...isolatedShadowPolicy,priorityOrigin:candidate.sourcePriority===null?'experimental-mode-policy':'explicit-source',phaseOrigin:candidate.sourcePhase===null?'experimental-shadow-phase':'explicit-source',orderScope:'one isolated occurrence only'},
   requires:['independent-source-prose-and-policy-review','actual-owner-and-acquisition','fresh-native-base','exclusive-native-provider','full-owner-composition-order','native-parity'],
   readiness:{runtimeBound:false,executable:false,verified:false}});
 }
 return {revision:report.revision,scope:'Explicit isolated experimental shadow policy; not upstream default parity or approved runtime roots',records,
  summary:{inputRoots:records.length,shadowDrafts:records.filter(x=>x.status==='isolated-derived-shadow-draft').length,blocked:records.filter(x=>x.status==='blocked').length,runtimeBound:0,executable:0,verified:0}};
}
export function candidateIdsFromComposition(packet){
 const c=packet?.composition??packet;
 check(c?.schemaVersion===1&&Array.isArray(c.records)&&c.summary?.runtimeBound===0&&c.summary.executable===0&&c.summary.verified===0,'Invalid composition artifact');
 const ids=c.records.filter(r=>r.status==='complete-operation-shape-candidate'&&r.baselineStatus==='blocked').map(r=>r.id);
 check(new Set(ids).size===ids.length&&ids.length===c.summary.additionalShapeCandidates,'Composition candidate census mismatch');
 return ids.sort(cmp);
}
