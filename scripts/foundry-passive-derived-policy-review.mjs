// Isolated derived-root shadow handoffs, not a runtime registry. Input cohort
// is the coordinator's composition candidate IDs, never a new passive census.
import {createHash} from 'node:crypto';
import {derivedSlotEntries} from './foundry-derived-handoff.mjs';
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
// This immutable experimental cohort proves only the original native slots.
// New compiler-review slots remain visible in the composition census, but
// need a separately reviewed native base and policy before shadow execution.
const isolatedSlots=new Set(['dying:recovery-base','dying:max','rank:perception',
 ...['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery','fortitude','reflex','will'].map(k=>'rank:'+k)]);
export function supportsIsolatedShadowMutation(candidate){
 return Array.isArray(candidate?.slots)&&candidate.slots.length>0&&candidate.slots.every(slot=>isolatedSlots.has(slot))&&
  Object.hasOwn(isolatedShadowPolicy.priorities,candidate.mode)&&
  (candidate.sourcePhase===null||candidate.sourcePhase===isolatedShadowPolicy.phase);
}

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
  if(!supportsIsolatedShadowMutation(candidate)){blocked('native-shadow-scope-unavailable');continue;}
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

// Multiple unconditional rank floors commute: max(max(base,a),b).
// No inference of choice eligibility, other slots, or owner-wide ordering.
export function planRankFloorScenarios(operations,choices,{maxScenarios=128}={}){
 const reject=code=>({status:'blocked',code});
 if(!operations.length||operations.some(o=>o.mode!=='upgrade'||!Number.isSafeInteger(o.value)||o.value<0||o.value>4||!o.slots.length||o.slots.some(s=>!s.startsWith('rank:'))))return reject('noncommuting-or-nonrank-operation');
 const nativeSlots=new Map(derivedSlotEntries());
 const byChoice=new Map(choices.map(c=>[c.occurrenceId,c]));
 if(byChoice.size!==choices.length||choices.some(c=>!c.alternatives.length||new Set(c.alternatives).size!==c.alternatives.length))return reject('invalid-choice-inventory');
 const used=new Set();
 for(const o of operations){
  if(o.path.literal){if(o.slots.length!==1||nativeSlots.get(o.path.literal)!==o.slots[0])return reject('invalid-literal-slot');continue;}
  const c=byChoice.get(o.path.choiceOccurrenceId);
  if(!c||c.alternatives.length!==o.slots.length||c.alternatives.some((p,i)=>nativeSlots.get(p)!==o.slots[i]))return reject('unresolved-choice-slot');
  used.add(c.occurrenceId);
 }
 if(used.size!==choices.length)return reject('unused-choice');
 let selections=[[]];
 for(const c of choices){
  if(selections.length*c.alternatives.length>maxScenarios)return reject('choice-scenario-budget');
  selections=selections.flatMap(s=>c.alternatives.map((value,index)=>[...s,{occurrenceId:c.occurrenceId,value,index}]));
 }
 const scenarios=selections.map(selection=>{
  const floors=new Map();
  for(const o of operations){
   const i=o.path.literal?0:selection.find(s=>s.occurrenceId===o.path.choiceOccurrenceId).index;
   const slot=o.slots[i],operand=o.value*2;
   floors.set(slot,Math.max(floors.get(slot)??0,operand));
  }
  return {selection:selection.map(({occurrenceId,value})=>({occurrenceId,value})),slots:[...floors].sort(([a],[b])=>cmp(a,b)).map(([slot,floor])=>({slot,floor,fixtureCases:[0,2,4,6,8].map(base=>({base,expected:Math.max(base,floor)}))}))};
 });
 return {status:'commuting-rank-floor-shadow-review',scenarios};
}
export function buildRankFloorCompositionReview(archive,report,candidateIds){
 check(archive.integrityVerified===true&&archive.manifest.revision===report.revision,'Unverified archive revision');
 check(Array.isArray(candidateIds)&&new Set(candidateIds).size===candidateIds.length,'Duplicate candidate identity');
 const docs=index(report.documents,x=>x.id),entries=index(report.derivedReview,x=>x.id),raw=index(archive.rules,x=>x.record.id),rows=group(report.occurrences,x=>x.sourceId),edges=group(report.dependencies,x=>x.sourceId);
 const records=[];
 const readiness=()=>({runtimeBound:false,executable:false,verified:false});
 for(const id of [...candidateIds].sort(cmp)){
  const d=docs.get(id),r=raw.get(id)?.record,e=entries.get(id),rs=rows.get(id)??[],es=edges.get(id)??[];
  const blocked=code=>records.push({id,status:'blocked',code,readiness:readiness()});
  check(d&&!d.parentId&&d.type==='feat'&&id.startsWith('feats:')&&d.revision===report.revision&&d.archiveFingerprint===archive.documentFingerprints.get(id),'Invalid rank candidate '+id);
  if(!r||r.system.actionType?.value!=='passive'||r.items?.length||es.length){blocked('non-independent-passive-root');continue;}
  check(Number.isSafeInteger(r.system.level?.value)&&r.system.level.value>=1&&r.system.level.value<=5,'Out-of-scope candidate '+id);
  check(same(d.occurrenceIds,rs.map(x=>x.id))&&rs.length===r.system.rules.length&&same(d.dependencyIds,[]),'Incomplete rank inventory '+id);
  for(const [i,row] of rs.entries())check(row.sourceId===id&&row.index===i&&row.id===id+'/rule:'+i&&same(row.raw,r.system.rules[i])&&row.rawFingerprint===digest(row.raw),'Stale rank occurrence '+row.id);
  const active=rs.filter(x=>x.raw.ignored!==true),mutations=active.filter(x=>x.key==='ActiveEffectLike'),providers=active.filter(x=>x.key==='ChoiceSet');
  if(!mutations.length||mutations.length+providers.length!==active.length){blocked('unsupported-sibling');continue;}
  if(!e||e.revision!==report.revision||e.fingerprint!==d.sourceFingerprint||!same(e.inventory,rs.map(x=>({id:x.id,rawFingerprint:x.rawFingerprint})))||!same(e.dependencyIds,d.dependencyIds))throw Error('Stale rank review '+id);
  if(e.issues.length||e.candidates.length!==mutations.length||e.choices.length!==providers.length||
    active.some(x=>x.raw.predicate!==undefined&&(!Array.isArray(x.raw.predicate)||x.raw.predicate.length))){blocked('incomplete-or-conditional-derived-review');continue;}
  // Existing derived index intentionally has broader syntax support; refuse
  // alternate predicates or hidden choice fields here rather than dropping them.
  if(providers.some(p=>{
   const c=e.choices.find(c=>c.occurrenceId===p.id&&c.rawFingerprint===p.rawFingerprint);
   return !c||!Array.isArray(p.raw.choices)||p.raw.choices.some(a=>typeof a!=='string'&&(!a||typeof a!=='object'||Object.keys(a).some(k=>!['value','label'].includes(k))))||
    !same(c.alternatives,p.raw.choices.map(a=>typeof a==='string'?a:a.value));
  })){blocked('unsupported-choice-alternative-policy');continue;}
  if(mutations.some(row=>{
   const c=e.candidates.find(c=>c.id===row.id);
   return !c||c.rawFingerprint!==row.rawFingerprint||c.path.choiceOccurrenceId&&(!providers.some(p=>p.id===c.path.choiceOccurrenceId)||providers.find(p=>p.id===c.path.choiceOccurrenceId).index>=row.index);
  })){blocked('unresolved-or-late-choice-provider');continue;}
  if(e.candidates.some(c=>!supportsIsolatedShadowMutation(c))){blocked('native-shadow-scope-unavailable');continue;}
  const scenario=planRankFloorScenarios(e.candidates,e.choices);
  if(scenario.status==='blocked'){blocked(scenario.code);continue;}
  const handoffs=new Map();
  for(const row of mutations){
   const c=e.candidates.find(c=>c.id===row.id);
   const h=buildDerivedHandoff(d,row,e,{sourceFingerprint:d.sourceFingerprint,rawFingerprint:row.rawFingerprint,phase:isolatedShadowPolicy.phase,
    priority:c.sourcePriority??isolatedShadowPolicy.priorities[c.mode],order:row.index,options:new Map(),numericFacts:new Map()});
   if(h.status==='native-derived-shape-review')handoffs.set(row.id,h);
  }
  if(handoffs.size!==mutations.length){blocked('native-derived-handoff-rejected');continue;}
  records.push({id,name:d.name,status:'rank-floor-composition-shadow-draft',source:{id,kind:'feat',name:d.name,origin:'foundryvtt/pf2e@'+report.revision+':'+d.file},
   revision:report.revision,fingerprint:d.sourceFingerprint,archiveFingerprint:d.archiveFingerprint,
   inventory:rs.map(x=>({id:x.id,rawFingerprint:x.rawFingerprint})),
   rows:rs.map(row=>({id:row.id,rawFingerprint:row.rawFingerprint,...(row.raw.ignored===true?{disposition:'disabled'}:row.key==='ChoiceSet'?{choiceDraft:e.choices.find(c=>c.occurrenceId===row.id)}:{binding:handoffs.get(row.id).binding,ownership:'unresolved'})})),
   scenarios:scenario.scenarios,policy:{...isolatedShadowPolicy,orderScope:'within one root fixture only; commuting rank floors'},
   requires:['actual-owner-and-acquisition','reviewed-choice-eligibility','fresh-native-base','exclusive-native-provider','noncommuting-owner-wide-order','source-prose-and-parity'],readiness:readiness()});
 }
 return {revision:report.revision,scope:'Independent root commuting rank floors, explicit alternatives only; not approved runtime roots',records,
  summary:{inputRoots:records.length,shadowDrafts:records.filter(x=>x.status==='rank-floor-composition-shadow-draft').length,
   multiOperationDrafts:records.filter(x=>x.rows?.filter(r=>r.binding).length>1).length,choiceDrafts:records.filter(x=>x.rows?.some(r=>r.choiceDraft)).length,runtimeBound:0,executable:0,verified:0}};
}

// Reuse the already compiled composition artifact; no second archive compile.
export function buildDerivedPolicyFromComposition(archive,report,packet){
 const c=packet?.composition??packet;
 check(c?.revision===report.revision,'Composition revision mismatch');
 const ids=candidateIdsFromComposition(c);
 const isolated=buildIsolatedDerivedPolicyReview(archive,report,ids),rankFloors=buildRankFloorCompositionReview(archive,report,ids);
 const shadowIds=new Set([...isolated.records.filter(r=>r.status==='isolated-derived-shadow-draft'),...rankFloors.records.filter(r=>r.status==='rank-floor-composition-shadow-draft')].map(r=>r.id));
 return {revision:report.revision,scope:'Existing composition candidate cohort, isolated shadow policies only',candidateIds:ids,isolated,rankFloors,
  summary:{inputRoots:ids.length,uniqueShadowDraftRoots:shadowIds.size,unhandledRoots:ids.length-shadowIds.size,runtimeBound:0,executable:0,verified:0}};
}
