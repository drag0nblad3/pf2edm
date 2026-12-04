// Isolated typed item shadow fixtures. Reuse the existing item review index
// and composition artifact; do not infer a physical instance or production policy.
import {createHash} from 'node:crypto';
import {buildItemHandoff} from './foundry-item-handoff.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const same=(a,b)=>digest(a)===digest(b);
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const index=(xs,key)=>{const m=new Map();for(const x of xs){const k=key(x);check(!m.has(k),'Duplicate identity '+k);m.set(k,x);}return m};
const group=(xs,key)=>{const m=new Map();for(const x of xs){const k=key(x),a=m.get(k)??[];a.push(x);m.set(k,a);}return m};
// Mirror the experimental typed value constraints in A's ownedItemAlterations.ts.
// No assumption that a source-selected armor/weapon is an actual owned item.
const common=['add','subtract','upgrade','downgrade','override'];
const policies={
 'check-penalty':{types:['armor'],min:-100,max:0,modes:common,bases:[-100,-3,-2,-1,0]},
 'speed-penalty':{types:['armor','shield'],min:-100,max:0,modes:common,bases:[-100,-10,-5,0]},
 'dex-cap':{types:['armor'],min:0,max:100,modes:common,bases:[0,1,2,4,100]},
 'runes-potency':{types:['weapon'],min:0,max:3,modes:['upgrade'],bases:[0,1,2,3]},
 'damage-dice':{types:['weapon'],min:1,max:64,modes:['upgrade'],bases:[1,2,3,4,64]}
};
export const itemShadowPolicyReference='2e472202ac49be17dff3a7a25213262ecdabe207:src/lib/rules/core/ownedItemAlterations.ts';
export function itemFixtureCases(property,type,mode,operand){
 const p=Object.hasOwn(policies,property)?policies[property]:null;
 if(!p||!p.types.includes(type)||!p.modes.includes(mode)||!Number.isSafeInteger(operand)||
  ['runes-potency','damage-dice'].includes(property)&&(operand<p.min||operand>p.max))return null;
 return p.bases.map(base=>{
  let expected=({add:()=>base+operand,subtract:()=>base-operand,upgrade:()=>Math.max(base,operand),downgrade:()=>Math.min(base,operand),override:()=>operand})[mode]();
  if(property==='check-penalty'||property==='speed-penalty')expected=Math.min(expected,0);
  if(property==='dex-cap')expected=Math.max(expected,0);
  return Number.isSafeInteger(expected)&&expected>=p.min&&expected<=p.max?{base,operand,expected}:{base,operand,expectedRejection:'invalid-item-result'};
 });
}
export function itemCandidateIdsFromComposition(packet){
 const c=packet?.composition??packet;
 check(c?.schemaVersion===1&&Array.isArray(c.records)&&Array.isArray(c.nodes)&&c.summary?.runtimeBound===0&&c.summary.executable===0&&c.summary.verified===0,'Invalid composition artifact');
 const nodes=index(c.nodes,n=>n.id);index(c.records,r=>r.id);
 // Only local roots with an item operation; no inferred grant-target ownership.
 return c.records.filter(r=>nodes.get(r.id)?.operations?.some(o=>o.kind==='item')).map(r=>r.id).sort(cmp);
}
export function buildIsolatedItemPolicyReview(archive,report,candidateIds){
 check(archive.integrityVerified===true&&archive.manifest.revision===report.revision,'Unverified archive revision');
 check(Array.isArray(candidateIds)&&new Set(candidateIds).size===candidateIds.length,'Duplicate candidate identity');
 const docs=index(report.documents,x=>x.id),entries=index(report.itemReview,x=>x.id),raw=index(archive.rules,x=>x.record.id),rows=group(report.occurrences,x=>x.sourceId),edges=group(report.dependencies,x=>x.sourceId);
 const records=[],readiness=()=>({runtimeBound:false,executable:false,verified:false});
 for(const id of [...candidateIds].sort(cmp)){
  const d=docs.get(id),r=raw.get(id)?.record,e=entries.get(id),rs=rows.get(id)??[],es=edges.get(id)??[];
  const blocked=code=>records.push({id,status:'blocked',code,readiness:readiness()});
  check(d&&!d.parentId&&d.type==='feat'&&id.startsWith('feats:')&&d.revision===report.revision&&d.archiveFingerprint===archive.documentFingerprints.get(id),'Invalid item candidate '+id);
  if(!r||r.system.actionType?.value!=='passive'||r.items?.length||es.length){blocked('non-independent-passive-root');continue;}
  check(Number.isSafeInteger(r.system.level?.value)&&r.system.level.value>=1&&r.system.level.value<=5,'Out-of-scope item candidate '+id);
  check(same(d.occurrenceIds,rs.map(x=>x.id))&&rs.length===r.system.rules.length&&same(d.dependencyIds,[]),'Incomplete item inventory '+id);
  for(const [i,row] of rs.entries())check(row.sourceId===id&&row.index===i&&row.id===id+'/rule:'+i&&same(row.raw,r.system.rules[i])&&row.rawFingerprint===digest(row.raw),'Stale item occurrence '+row.id);
  const active=rs.filter(x=>x.raw.ignored!==true);
  if(active.length!==1||active[0].key!=='ItemAlteration'){blocked('not-one-independent-item-operation');continue;}
  const row=active[0],c=e?.candidates?.find(x=>x.id===row.id);
  check(e&&e.revision===report.revision&&e.fingerprint===d.sourceFingerprint&&same(e.inventory,rs.map(x=>({id:x.id,rawFingerprint:x.rawFingerprint})))&&same(e.dependencyIds,d.dependencyIds),'Stale item review '+id);
  if(!c||e.issues.length||e.runic||row.raw.predicate!==undefined&&(!Array.isArray(row.raw.predicate)||row.raw.predicate.length)){blocked('unsupported-item-context');continue;}
  const fixtures=itemFixtureCases(c.nativeProperty,c.itemType,c.mode,c.value);
  if(!fixtures){blocked('unsupported-item-operand-or-policy');continue;}
  const target={ownerId:'fixture:owner',itemId:'fixture:item',type:c.itemType};
  const h=buildItemHandoff(d,row,e,{sourceFingerprint:d.sourceFingerprint,rawFingerprint:row.rawFingerprint,
   sourceProperty:c.sourceProperty,nativeProperty:c.nativeProperty,target,priority:c.sourcePriority??0,order:0,options:new Map(),numericFacts:new Map()});
  if(h.status!=='native-item-shape-review'){blocked(h.code);continue;}
  records.push({id,name:d.name,status:'isolated-item-shadow-draft',source:{documentId:id,revision:report.revision,fingerprint:d.sourceFingerprint,archiveFingerprint:d.archiveFingerprint},
   inventory:rs.map(x=>({id:x.id,rawFingerprint:x.rawFingerprint})),fixtureHandoff:h,fixtureCases:fixtures,
   policy:{reference:itemShadowPolicyReference,priorityOrigin:c.sourcePriority===null?'one-operation-fixture-only':'explicit-source',orderScope:'isolated occurrence only'},
   requires:['actual-owner-and-item-selection','fresh-native-item-base','native-overlap','complete-owner-order','source-prose-and-property-parity','independent-verification'],readiness:readiness()});
 }
 return {revision:report.revision,scope:'Isolated typed item projection fixture only; fixture target is never acquisition authority',records,
  summary:{inputRoots:records.length,shadowDrafts:records.filter(x=>x.status==='isolated-item-shadow-draft').length,blocked:records.filter(x=>x.status==='blocked').length,runtimeBound:0,executable:0,verified:0}};
}
