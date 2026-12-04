// Exact lexical tag-option references and description source inventory.
// No claim of actual native producers, semantic equivalence, or inert prose.
import {createHash} from 'node:crypto';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const canonical=x=>Array.isArray(x)?x.map(canonical):obj(x)?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const same=(a,b)=>digest(a)===digest(b);
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const ordered=xs=>[...new Set(xs)].sort(cmp);
const index=(xs,key)=>{const m=new Map();for(const x of xs){const k=key(x);check(!m.has(k),'Duplicate identity '+k);m.set(k,x);}return m};
const slug=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9-]*$/.test(x);
// A literal token in an explicitly delimited tag/other-tag namespace is
// a lexical join candidate, not proof of the source or producer semantics.
export function tagOptionToken(option){
 if(typeof option!=='string')return null;
 const parts=option.split(':');
 if(parts.length<3||parts.some(x=>!slug(x))||!['tag','other-tag','other-tags'].includes(parts.at(-2)))return null;
 return {token:parts.at(-1),namespace:parts.slice(0,-1).join(':')};
}
// Retain unsupported predicate syntax in a separate count. Search its raw
// strings only as unparsed evidence; never derive predicate truth from them.
function rawStrings(value){
 if(typeof value==='string')return [value];
 if(Array.isArray(value))return value.flatMap(rawStrings);
 if(obj(value))return Object.values(value).flatMap(rawStrings);
 return [];
}
export function indexTagPredicateConsumers(occurrences){
 const result=new Map();
 for(const row of occurrences){
  if(!obj(row.raw)||row.raw.ignored===true||!Object.hasOwn(row.raw,'predicate'))continue;
  const p=row.syntax?.predicate,syntax=p?.status==='syntax-only';
  const options=ordered(syntax?p.requiredOptions??[]:rawStrings(row.raw.predicate));
  for(const option of options){
   const parsed=tagOptionToken(option);if(!parsed)continue;
   const items=result.get(parsed.token)??[];
   items.push({id:row.id,sourceId:row.sourceId,rawFingerprint:row.rawFingerprint,option,namespace:parsed.namespace,
    evidence:syntax?'compiled-predicate-option':'unparsed-predicate-string',predicate:syntax?p:row.raw.predicate});
   result.set(parsed.token,items);
  }
 }
 return result;
}
export function describeDescriptionShape(raw){
 const val=raw?.value;
 const type=x=>x===null?'null':Array.isArray(x)?'array':typeof x;
 const entryFields=Array.isArray(val)?ordered(val.flatMap(x=>obj(x)?Object.keys(x):[])):obj(val)?Object.keys(val).sort(cmp):[];
 const strings=rawStrings(val);
 // Preserve the exact archive payload separately; these markers only help
 // route review work and do not determine that a change is mechanically inert.
 const indicators=ordered(strings.flatMap(s=>[
  ...(/@(?:UUID|Compendium)\[|Compendium\./.test(s)?['source-reference']:[]),
  ...(/@(?:Check|Damage|Template|Roll|Localize)\[/.test(s)?['inline-directive']:[]),
  ...(/\{(?:actor|item|rule)\||@(?:actor|item)\./.test(s)?['contextual-interpolation']:[]),
  ...(/<[^>]+>/.test(s)?['markup']:[])
 ]));
 return {mode:raw?.mode??null,itemType:raw?.itemType??null,valueType:type(val),entryFields,indicators,
  disposition:'presentation-or-source-prose-review-required',mechanicallyInert:false};
}
export function buildItemConsumerReview(archive,report,packet,setReview){
 const c=packet?.composition??packet;
 check(archive.integrityVerified===true&&archive.manifest.revision===report.revision&&c?.revision===report.revision&&setReview?.revision===report.revision,'Item consumer revision mismatch');
 check(c.summary?.runtimeBound===0&&c.summary.executable===0&&c.summary.verified===0&&setReview.summary?.runtimeBound===0&&setReview.summary.executable===0&&setReview.summary.verified===0,'Invalid readiness claims');
 const docs=index(report.documents,x=>x.id),rows=index(report.occurrences,x=>x.id),raw=index(archive.rules,x=>x.record.id),roots=index(c.records,x=>x.id),nodes=index(c.nodes,x=>x.id);
 const verified=new Map();
 function verify(id){
  if(verified.has(id))return verified.get(id);
  const row=rows.get(id),d=docs.get(row?.sourceId),rec=raw.get(row?.sourceId)?.record;
  check(row&&d&&rec&&d.revision===report.revision&&d.archiveFingerprint===archive.documentFingerprints.get(d.id)&&/^[a-f0-9]{64}$/.test(d.sourceFingerprint)&&
    row.id===d.id+'/rule:'+row.index&&d.occurrenceIds.includes(id)&&same(row.raw,rec.system.rules[row.index])&&row.rawFingerprint===digest(row.raw),'Stale item consumer occurrence '+id);
  const value={row,source:{id:d.id,fingerprint:d.sourceFingerprint,archiveFingerprint:d.archiveFingerprint}};
  verified.set(id,value);return value;
 }
 const consumers=indexTagPredicateConsumers(report.occurrences),tags=[];
 for(const r of setReview.records.filter(r=>r.shape.property==='other-tags')){
  const {row,source}=verify(r.id);
  check(row.raw.property==='other-tags'&&r.rawFingerprint===row.rawFingerprint&&same(r.raw,row.raw)&&same(r.source,source),'Stale tag mutation '+r.id);
  const matches=slug(row.raw.value)?(consumers.get(row.raw.value)??[]):[];
  const links=matches.map(m=>{
   const checked=verify(m.id);
   const sharedRootIds=r.rootIds.filter(id=>roots.get(id)?.closure.documentIds.includes(m.sourceId));
   return {...m,source:checked.source,relation:m.sourceId===source.id?'same-source':sharedRootIds.length?'shared-composition-closure':'other-archive-source',sharedRootIds:ordered(sharedRootIds)};
  }).sort((a,b)=>cmp(a.id,b.id)||cmp(a.option,b.option));
  tags.push({id:r.id,source,rawFingerprint:r.rawFingerprint,rootIds:r.rootIds,mode:row.raw.mode,token:row.raw.value,
   sourceShape:r.shape.status,links,status:links.length?'lexical-consumer-candidates':'no-explicit-tag-namespace-match',
   requires:['native-tag-option-producer-contract','actual-selected-item','predicate-domain-and-phase','ownership-and-lifecycle','independent-verification']});
 }
 const descriptions=[];
 const reached=new Set(c.records.flatMap(r=>r.closure.documentIds));
 for(const n of c.nodes){
  if(!reached.has(n.id))continue;
  for(const op of n.operations){
   const row=rows.get(op.id);
   if(row?.raw?.key!=='ItemAlteration'||row.raw.property!=='description'||row.raw.ignored===true)continue;
   const {source}=verify(op.id);
   check(op.rawFingerprint===row.rawFingerprint,'Stale description operation '+op.id);
   const rootIds=c.records.filter(r=>r.closure.documentIds.includes(n.id)).map(r=>r.id);
   const shape=describeDescriptionShape(row.raw);
   descriptions.push({id:row.id,source,rawFingerprint:row.rawFingerprint,rootIds:ordered(rootIds),shape,
    raw:row.raw,dependencyIds:[...row.dependencyIds],requires:['source-prose-and-inline-directive-review','actual-item-selection','presentation-policy','mechanical-overlap-review']});
  }
 }
 const expectedDescriptions=ordered(c.itemGaps.combinations.filter(x=>x.property==='description').flatMap(x=>x.occurrenceIds));
 check(same(ordered(descriptions.map(x=>x.id)),expectedDescriptions),'Description census mismatch');
 const linked=tags.filter(x=>x.links.length),compiled=tags.filter(x=>x.links.some(l=>l.evidence==='compiled-predicate-option'));
 const descriptionsByShape=new Map();
 for(const r of descriptions){
  const key=JSON.stringify([r.shape.mode,r.shape.itemType,r.shape.valueType,r.shape.entryFields,r.shape.indicators]);
  const e=descriptionsByShape.get(key)??{shape:r.shape,ids:[],roots:new Set()};e.ids.push(r.id);for(const id of r.rootIds)e.roots.add(id);descriptionsByShape.set(key,e);
 }
 return {revision:report.revision,scope:'Lexical tag consumer candidates and exact description source review only; not native producer mappings or inert-rule decisions',
  tags:tags.sort((a,b)=>cmp(a.id,b.id)),descriptions:descriptions.sort((a,b)=>cmp(a.id,b.id)),
  descriptionShapes:[...descriptionsByShape.values()].map(e=>({shape:e.shape,uniqueOccurrences:e.ids.length,uniqueRoots:e.roots.size,occurrenceIds:ordered(e.ids)})).sort((a,b)=>b.uniqueRoots-a.uniqueRoots||cmp(JSON.stringify(a.shape),JSON.stringify(b.shape))),
  summary:{tagOccurrences:tags.length,tagOccurrencesWithLinks:linked.length,tagAffectedRootsWithLinks:ordered(linked.flatMap(x=>x.rootIds)).length,
   tagOccurrencesWithCompiledLinks:compiled.length,distinctConsumerOccurrences:ordered(linked.flatMap(x=>x.links.map(l=>l.id))).length,
   descriptionOccurrences:descriptions.length,descriptionAffectedRoots:ordered(descriptions.flatMap(r=>r.rootIds)).length,
   descriptionsWithIndicators:descriptions.filter(r=>r.shape.indicators.length).length,mechanicallyInertApproved:0,runtimeBound:0,executable:0,verified:0}};
}
