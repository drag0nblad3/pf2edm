// Structured class and ancestry data, plus explicit progression source entries.
// This is source review evidence, not a character builder or progression engine.
import {createHash} from 'node:crypto';
import {buildGrantHandoff} from './foundry-grant-handoff.mjs';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const canonical=x=>Array.isArray(x)?x.map(canonical):obj(x)?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const lit=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&!/[{}@]/.test(x);
const rank=x=>Number.isSafeInteger(x)&&x>=0&&x<=4;
const level=x=>Number.isSafeInteger(x)&&x>=0&&x<=20;
const rankKeys=['fortitude','reflex','will'];
const attackKeys=['unarmed','simple','martial','advanced'];
const defenseKeys=['unarmored','light','medium','heavy'];
const scheduleKeys=['ancestryFeatLevels','classFeatLevels','generalFeatLevels','skillFeatLevels','skillIncreaseLevels'];
const fields=(s,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(s,k)).map(k=>[k,s[k]]));
export function collectProgressionSource(record){
 const s=record.system??{},kind=record.type;
 if(record.parentId||!['class','ancestry','heritage','background'].includes(kind))return null;
 // Store the exact progression objects, including unrecognized fields.
 // Exclude descriptions and unrelated item fields from this compact inventory.
 const progression=obj(s.items)?Object.entries(s.items).sort(([a],[b])=>cmp(a,b)).map(([key,item])=>({key,item,fingerprint:digest(item)})):[];
 const base=kind==='class'?fields(s,['hp','perception','savingThrows','attacks','defenses','spellcasting','trainedSkills','keyAbility',...scheduleKeys]):
  kind==='ancestry'?fields(s,['hp','speed','size','reach','vision','boosts','flaws','languages','additionalLanguages']):{};
 return {kind,base,progression,itemsShape:s.items===undefined?'absent':obj(s.items)?'object':'malformed'};
}
function classBase(raw){
 const issues=[],ranks={};
 if(!Number.isSafeInteger(raw.hp)||raw.hp<=0)issues.push('invalid-class-hp');
 if(rank(raw.perception))ranks.perception=raw.perception;else issues.push('invalid-class-perception');
 for(const k of rankKeys)if(rank(raw.savingThrows?.[k]))ranks[k]=raw.savingThrows[k];else issues.push('invalid-class-save:'+k);
 const weaponRanks={},armorRanks={};
 for(const k of attackKeys)if(rank(raw.attacks?.[k]))weaponRanks[k]=raw.attacks[k];else issues.push('invalid-class-attack:'+k);
 for(const k of defenseKeys)if(rank(raw.defenses?.[k]))armorRanks[k]=raw.defenses[k];else issues.push('invalid-class-defense:'+k);
 // Optional other weapon training is not one of the generic attack categories.
 const other=raw.attacks?.other;
 if(other!==undefined&&(!obj(other)||typeof other.name!=='string'||!rank(other.rank)))issues.push('invalid-class-other-attack');
 const schedules={};
 for(const k of scheduleKeys){
  const source=raw[k];if(source===undefined)continue;
  // The pinned archive uses an exact {value:[...]} schedule wrapper.
  const v=obj(source)&&Object.keys(source).length===1?source.value:null;
  if(Array.isArray(v)&&v.every(n=>level(n)&&n>=1)&&new Set(v).size===v.length)schedules[k]=[...v];
  else issues.push('invalid-class-schedule:'+k);
 }
 return {status:issues.length?'blocked':'structured-base-review',hpPerLevel:raw.hp??null,
  rankEncoding:'foundry-0-to-4',ranks,weaponRanks,armorRanks,
  ...(other!==undefined?{otherAttack:other}:{}),schedules,issues};
}
const identityKinds=new Set(['exact-id','reviewed-name','upstream-compiled-name']);
function stampedTarget(e,source,target){
 const proof=e?.identity?.evidence,identity=e?.identity?.disposition;
 if(!proof||!target||target.parentId||target.revision!==source.revision||
    !identityKinds.has(identity)||proof.revision!==source.revision||proof.edgeId!==e.id||
    proof.sourceId!==source.id||proof.targetId!==target.id||proof.reference!==e.reference||
    proof.originalStatus!==e.status||!hash(source.archiveFingerprint)||!hash(target.archiveFingerprint)||
    proof.sourceFingerprint!==source.archiveFingerprint||proof.targetFingerprint!==target.archiveFingerprint||
    !hash(source.sourceFingerprint)||!hash(target.sourceFingerprint))return null;
 const {fingerprint,...body}=proof;
 if(!hash(fingerprint)||createHash('sha256').update(JSON.stringify(body)).digest('hex')!==fingerprint)return null;
 if(identity==='exact-id'&&e.status!=='exact-source'||identity!=='exact-id'&&e.status!=='name-review')return null;
 if(identity==='reviewed-name'&&(typeof e.identity.reviewEvidence!=='string'||!e.identity.reviewEvidence.trim()))return null;
 if(identity==='upstream-compiled-name'&&(e.identity.upstream?.evidenceFingerprint!==fingerprint||e.identity.upstream?.upstreamRevision!==source.revision))return null;
 return {documentId:target.id,fingerprint:target.sourceFingerprint,referenceId:e.id,identity};
}
export function buildProgressionReviewIndex(documents,occurrences,dependencies,sourceRecords,grantReview,derivedReview){
 const docs=new Map(documents.map(d=>[d.id,d])),byEdge=new Map(dependencies.map(e=>[e.id,e]));
 const rows=new Map();for(const r of occurrences){const list=rows.get(r.sourceId)??[];list.push(r);rows.set(r.sourceId,list);}
 const grantById=new Map(grantReview.map(d=>[d.id,d])),derivedById=new Map(derivedReview.map(d=>[d.id,d]));
 const out=[];
 for(const [id,raw] of [...sourceRecords].sort(([a],[b])=>cmp(a,b))){
  const doc=docs.get(id);
  if(!doc||doc.parentId||doc.type!==raw.kind)throw Error('Progression source inventory mismatch: '+id);
  const issues=[],progression=[];
  if(raw.itemsShape==='malformed')issues.push({code:'malformed-progression-items'});
  for(const entry of raw.progression){
   const e=byEdge.get(id+'/progression:'+entry.key),item=entry.item;
   const targetDoc=docs.get(e?.targetId);
   const local=[];
   if(!obj(item)||!lit(entry.key)||!lit(item?.uuid)||!level(item?.level))local.push('invalid-progression-entry');
   if(!e||e.sourceId!==id||e.kind!=='progression'||e.reference!==(typeof item?.uuid==='string'?item.uuid:null)||e.level!==(item?.level??null)||
      JSON.stringify(e.path)!==JSON.stringify(['system','items',entry.key])||entry.fingerprint!==digest(item))local.push('progression-reference-mismatch');
   const target=stampedTarget(e,doc,targetDoc);
   if(!target)local.push('unresolved-progression-target');
   if(obj(item)&&Object.keys(item).some(k=>!['img','name','level','uuid'].includes(k)))local.push('unhandled-progression-fields');
   // Do not assume a level or name means a class feature is mechanically granted.
   if(targetDoc&&targetDoc.type!=='feat')local.push('unsupported-progression-target-kind');
   const targetRows=rows.get(targetDoc?.id)??[];
   const active=targetRows.filter(r=>r.stages.translation!=='disabled');
   const entryReview={referenceId:e?.id??id+'/progression:'+entry.key,sourcePath:['system','items',entry.key],
    rawFingerprint:entry.fingerprint,raw:item,level:level(item?.level)?item.level:null,target:target??null,
    status:local.length?'blocked':'progression-shape-review',issues:local,
    targetReview:targetDoc?{occurrenceIds:[...targetDoc.occurrenceIds],dependencyIds:[...targetDoc.dependencyIds],
     activeRuleFamilies:[...new Set(active.map(r=>r.key))].sort(cmp),
     evidence:active.length?'declarative-rules-present':'no-active-rule-elements',
     grantDraftStatus:grantById.get(targetDoc.id)?.status??null,derivedDraftStatus:derivedById.get(targetDoc.id)?.status??null}:null};
   progression.push(entryReview);
  }
  const inventoried=new Set(progression.map(p=>p.referenceId));
  const otherDependencyIds=doc.dependencyIds.filter(id=>!inventoried.has(id));
  const base=raw.kind==='class'?classBase(raw.base):null;
  const count=progression.filter(p=>p.status==='progression-shape-review').length;
  out.push({id,revision:doc.revision,fingerprint:doc.sourceFingerprint,kind:raw.kind,
   status:issues.length||base?.status==='blocked'||count!==progression.length?'blocked':'progression-shape-review',
   baseSource:raw.base,baseFingerprint:digest(raw.base),classBase:base,progression,issues,
   otherDependencyIds,occurrenceIds:[...doc.occurrenceIds],inventoryComplete:false,
   reviewRequired:['source-progression-path-contract','eligibility-and-acquisition','feature-mechanics','source-prose','native-baseline-and-overlap']});
 }
 return out;
}
export function summarizeProgressionReview(entries){
 const byKind={};
 for(const d of entries){
  const g=byKind[d.kind]??{documents:0,shapeCompatible:0,baseShapeCompatible:0,edges:0,edgeShapeCompatible:0,lowEdges:0,lowEdgeShapeCompatible:0,lowTargetsWithoutActiveRules:0};
  g.documents++;g.shapeCompatible+=Number(d.status==='progression-shape-review');g.baseShapeCompatible+=Number(d.classBase?.status==='structured-base-review');
  for(const e of d.progression){
   g.edges++;g.edgeShapeCompatible+=Number(e.status==='progression-shape-review');
   if(e.level!==null&&e.level<=5){g.lowEdges++;g.lowEdgeShapeCompatible+=Number(e.status==='progression-shape-review');
    g.lowTargetsWithoutActiveRules+=Number(e.targetReview?.evidence==='no-active-rule-elements');}
  }
  byKind[d.kind]=g;
 }
 return byKind;
}

// Compose an exact structured progression packet with the root's literal
// draft. C's literal-only manifest intentionally cannot accept this packet as
// an already reviewed root. Its independent progression approval and root
// review must bind the complete combined inventory atomically.
export function buildProgressionRootHandoff(document,entry,packet,binding){
 const reject=code=>({status:'blocked',code});
 const prefix=packet?.kind==='class'?'classes:':packet?.kind==='ancestry'?'ancestries:':packet?.kind==='heritage'?'heritages:':null;
 if(!prefix||!document||!entry||!binding||!document.id.startsWith(prefix)||!(/^[A-Za-z0-9]+$/.test(document.id.slice(prefix.length)))||
  document.type!==packet.kind||document.parentId||packet.id!==document.id||entry.id!==document.id||packet.revision!==document.revision||
  packet.fingerprint!==document.sourceFingerprint||binding.sourceFingerprint!==document.sourceFingerprint||
  !hash(packet.fingerprint)||packet.status!=='progression-shape-review'||packet.inventoryComplete!==false||
  !Array.isArray(packet.issues)||packet.issues.length||!Array.isArray(packet.progression)||!packet.progression.length||packet.progression.length>4096||
  !Array.isArray(entry.issues)||entry.issues.length!==1||entry.issues[0].code!=='progression-contract-requires-source-path')
  return reject('stale-or-blocked-progression-root');
 const listed=entry.issues[0].dependencyIds;
 const ids=new Set(),targetIds=new Set(),structuredEdges=[];
 for(const row of packet.progression){
  const p=row.sourcePath,key=p?.[2],raw=row.raw,t=row.target;
  if(row.status!=='progression-shape-review'||!Array.isArray(row.issues)||row.issues.length||!Array.isArray(p)||p.length!==3||p[0]!=='system'||p[1]!=='items'||
   typeof key!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(key)||['__proto__','constructor','prototype'].includes(key)||
   row.referenceId!==document.id+'/progression:'+key||ids.has(row.referenceId)||!document.dependencyIds.includes(row.referenceId)||
   !obj(raw)||Object.keys(raw).some(k=>!['uuid','level','name','img'].includes(k))||!lit(raw.uuid)||!level(row.level)||raw.level!==row.level||
   row.rawFingerprint!==digest(raw)||!t||Object.keys(t).length!==4||!(/^(class-features|ancestry-features|feats):[A-Za-z0-9]+$/.test(t.documentId))||
   t.referenceId!==row.referenceId||!hash(t.fingerprint)||!identityKinds.has(t.identity))
   return reject('invalid-progression-root-entry');
  if(targetIds.has(t.documentId))return reject('possible-duplicate-progression-target');
  ids.add(row.referenceId);targetIds.add(t.documentId);
  structuredEdges.push({occurrenceId:row.referenceId,sourcePath:[...p],rawFingerprint:row.rawFingerprint,minLevel:row.level,lifecycle:'derived-cascade-no-duplicates',target:{...t}});
 }
 // Nested/additional progression is intentionally not a top-level schedule.
 if(!Array.isArray(listed)||listed.length!==ids.size||new Set(listed).size!==listed.length||listed.some(id=>!ids.has(id))||
  packet.otherDependencyIds.some(id=>ids.has(id))||[...ids].some(id=>!entry.otherDependencyIds.includes(id)))
  return reject('incomplete-progression-root-inventory');
 const literal=buildGrantHandoff(document,{...entry,status:'grant-shape-review',issues:[]},binding);
 if(literal.status!=='native-grant-shape-review')return literal;
 for(const e of literal.draft.edges){
  const potential=e.target.documentId?[e.target.documentId]:literal.draft.choices.find(c=>c.occurrenceId===e.target.choiceOccurrenceId)?.alternatives.map(a=>a.target?.documentId)??[];
  if(potential.some(id=>targetIds.has(id)))return reject('possible-duplicate-literal-progression-target');
 }
 // Explicit distinct status; never disguise this combined shape as the
 // currently literal-only C manifest input or manufacture a reviewId.
 return {status:'native-progression-root-shape-review',literalDraft:literal.draft,progressionPacket:packet,structuredEdges,
  inventoryComplete:false,siblingIds:literal.siblingIds,otherDependencyIds:literal.otherDependencyIds,
  reviewRequired:[...literal.reviewRequired,'independent-progression-schedule-approval','combined-grant-root-and-target-review']};
}
