// Exact Fleet printing and passive derived statistic draft. Not acquisition,
// a persisted registry, a native baseline, or approval to replace a provider.
import {createHash} from 'node:crypto';
import {buildGeneralFeatSourceReview} from './foundry-general-feat-source-review.mjs';
import {buildNativeHandoff} from './foundry-native-handoff.mjs';
const id='feats:Ux73dmoF8KnavyUD',revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const requireShape=(ok,msg)=>{if(!ok)throw Error('Fleet source review: '+msg);};
export function buildFleetSourceReview(root,archive,report,compact){
 const general=buildGeneralFeatSourceReview(root,archive,report,compact);
 requireShape(general.revision===revision,'revision changed');
 const records=general.records.filter(r=>r.source.documentId===id);
 const r=records[0],docs=report.documents.filter(d=>d.id===id),d=docs[0];
 requireShape(records.length===1&&docs.length===1&&r.name==='Fleet'&&r.level===1&&r.actionType==='passive'&&
  r.publication.title==='Pathfinder Player Core'&&r.publication.remaster===true&&r.publication.license==='ORC'&&
  r.ordinaryGeneralShape&&r.printing.status==='unique-projection-candidate'&&r.printing.ownMatch&&
  equal(r.printing.matchingIds,[id])&&r.printing.compactKey&&r.printing.compactFingerprint&&
  digest(compact[r.printing.compactKey])===r.printing.compactFingerprint,'exact printing changed or ambiguous');
 requireShape(d.type==='feat'&&d.pack==='feats'&&!d.parentId&&d.revision===revision&&d.sourceFingerprint===r.source.fingerprint&&
  /^[a-f0-9]{64}$/.test(d.sourceFingerprint)&&d.archiveFingerprint===archive.documentFingerprints.get(id)&&d.archiveFingerprint===r.source.archiveFingerprint,'source identity changed');
 const raw=archive.rules.filter(x=>x.record.id===id),expected={key:'FlatModifier',selector:'land-speed',value:5};
 const rows=report.occurrences.filter(x=>x.sourceId===id||x.id===id+'/rule:0'),row=rows[0];
 requireShape(raw.length===1&&equal(raw[0].record.system.rules,[expected])&&rows.length===1&&
  row.id===id+'/rule:0'&&row.index===0&&row.sourceId===id&&equal(row.raw,expected)&&row.rawFingerprint===digest(expected)&&
  equal(d.occurrenceIds,[row.id])&&equal(r.occurrenceIds,[row.id])&&
  !d.dependencyIds.length&&!r.dependencyIds.length&&!row.dependencyIds.length&&!report.dependencies.some(e=>e.sourceId===id),'rule or dependency inventory changed');
 const modifierDraft=buildNativeHandoff(d,row,revision,{sourceFingerprint:d.sourceFingerprint,rawFingerprint:row.rawFingerprint,
  options:new Map(),selectors:new Map([['land-speed',['land-speed']]]),rollSelector:'land-speed'});
 requireShape(modifierDraft.status==='native-shape-review'&&modifierDraft.modifier.id===row.id&&modifierDraft.modifier.selector==='land-speed'&&
  modifierDraft.modifier.type==='untyped'&&modifierDraft.modifier.value===5&&equal(modifierDraft.modifier.predicate,{all:[]}),'native shape changed');
 return {schemaVersion:1,status:'review-only',source:r.source,name:r.name,publication:r.publication,category:r.category,
  minLevel:r.level,traits:r.traits,rarity:r.rarity,prerequisites:r.prerequisites,actionType:r.actionType,printing:r.printing,
  occurrences:[{id:row.id,rawFingerprint:row.rawFingerprint}],dependencyIds:[],modifierDraft,classSchedules:general.classSchedules,
  requires:[...r.requires,'authoritative-unmodified-builder-speed','exclusive-baked-fleet-replacement','imported-baseline-rejection','independent-verification'],
  readiness:{runtimeBound:0,executable:0,verified:0}};
}
