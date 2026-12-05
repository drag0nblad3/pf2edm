// General feat source/printing census, offline review only.
// Compact equality is not proof of provenance or legal acquisition.
import {createHash} from 'node:crypto';
import {projectCompactFeat} from './foundry-compact-feat-projection.mjs';
import {readPack} from './foundry-subclass-resource-review.mjs';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const normalize=n=>n.trim().toLowerCase().replace(/[’‘`]/g,"'").replace(/[–—]/g,'-').replace(/\s+/g,' ');
const pilotIds=new Set(['feats:2kwXTUjYYhoAGySr','feats:jM72TjJ965jocBV8']);
const requireShape=(ok,reason)=>{if(!ok)throw Error(reason);};
export function comparePrinting(compact,records){
 if(!compact||typeof compact.n!=='string')return {status:'missing-compact-printing',matchingIds:[]};
 // Include non-general archived collisions before deciding whether a
 // display record uniquely corresponds to any one archived projection.
 const {sourceId,...display}=compact;
 const matches=records.filter(r=>r.type==='feat'&&(sourceId===undefined||sourceId===r.id)&&equal(projectCompactFeat(r),display)).map(r=>r.id).sort(cmp);
 return {status:matches.length===1?'unique-projection-candidate':matches.length?'ambiguous-projection':'projection-mismatch',matchingIds:matches,compactFingerprint:digest(compact)};
}
export function buildGeneralFeatSourceReview(root,archive,report,compact){
 requireShape(archive.integrityVerified&&archive.manifest.revision===revision&&report.revision===revision,'Pinned general feat revision mismatch');
 requireShape(compact&&typeof compact==='object'&&!Array.isArray(compact),'Missing compact feat catalog');
 const feats=readPack(root,archive,'feats'),classes=readPack(root,archive,'classes');
 const docs=new Map(report.documents.map(d=>[d.id,d])),progression=new Map(report.progressionReview.map(d=>[d.id,d]));
 const stamp=id=>{
  const d=docs.get(id);
  requireShape(d&&!d.parentId&&d.revision===revision&&d.archiveFingerprint===archive.documentFingerprints.get(id),'Missing or stale general feat document '+id);
  return {documentId:id,revision,fingerprint:d.sourceFingerprint,archiveFingerprint:d.archiveFingerprint};
 };
 const byName=new Map(),compactByName=new Map();
 for(const r of feats){
  const k=normalize(r.name);if(!byName.has(k))byName.set(k,[]);byName.get(k).push(r);
 }
 for(const [key,entry] of Object.entries(compact)){
  requireShape(typeof entry?.n==='string','Invalid compact record '+key);
  const k=normalize(entry.n);if(!compactByName.has(k))compactByName.set(k,[]);compactByName.get(k).push({key,entry});
 }
 const records=[];
 for(const r of feats){
  const s=r.system,traits=s.traits?.value??[],level=s.level?.value;
  if(r.type!=='feat'||!traits.includes('general')&&s.category!=='general'||!Number.isInteger(level)||level<1||level>5)continue;
  const key=normalize(r.name),entries=compactByName.get(key)??[],candidates=byName.get(key);
  const comparison=entries.length===1?comparePrinting(entries[0].entry,candidates):{status:entries.length?'ambiguous-compact-key':'missing-compact-printing',matchingIds:[]};
  const ownMatch=comparison.matchingIds.length===1&&comparison.matchingIds[0]===r.id;
  const prerequisites=s.prerequisites?.value;
  const ordinaryGeneralShape=s.category==='general'&&traits.includes('general')&&!traits.includes('skill')&&s.traits.rarity==='common'&&Array.isArray(prerequisites)&&prerequisites.length===0;
  const explicitlyPinnedPilot=pilotIds.has(r.id);
  if(explicitlyPinnedPilot){
   requireShape(ownMatch&&ordinaryGeneralShape&&level===1&&r.publication.remaster===true&&r.publication.title==='Pathfinder Player Core','Pinned pilot printing changed '+r.id);
   requireShape(r.id==='feats:2kwXTUjYYhoAGySr'?equal(s.rules,[{key:'FlatModifier',selector:'initiative',type:'circumstance',value:2}]):equal(s.rules,[])&&s.actionType.value==='reaction','Pinned pilot rule shape changed '+r.id);
  }
  records.push({source:stamp(r.id),name:r.name,publication:r.publication,category:s.category,level,traits,rarity:s.traits?.rarity??null,prerequisites:prerequisites??null,
   actionType:s.actionType?.value??null,occurrenceIds:[...docs.get(r.id).occurrenceIds],dependencyIds:[...docs.get(r.id).dependencyIds],
   printing:{...comparison,compactKey:entries.length===1?entries[0].key:null,ownMatch,explicitlyPinnedPilot},
   ordinaryGeneralShape,status:explicitlyPinnedPilot?'pinned-pilot-printing-review':'source-inventory-only',
   requires:['authoritative-explicit-source-selection','general-slot-budget','acquisition-history','access-and-prerequisite-review','native-provider-overlap']});
 }
 records.sort((a,b)=>cmp(a.source.documentId,b.source.documentId));
 requireShape(records.filter(x=>x.printing.explicitlyPinnedPilot).length===pilotIds.size,'Pilot inventory incomplete');
 const classSchedules=classes.filter(r=>r.type==='class').map(r=>{
  const p=progression.get(r.id),levels=r.system.generalFeatLevels?.value;
  requireShape(p?.classBase?.status==='structured-base-review'&&Array.isArray(levels)&&equal(levels,p.classBase.schedules.generalFeatLevels),'Class general slot schedule mismatch '+r.id);
  return {source:stamp(r.id),name:r.name,sourcePath:['system','generalFeatLevels','value'],levels,
   lowLevelSlots:levels.filter(n=>n<=5),requires:['class-acquisition','historical-slot-assignment','separate-ancestry-and-bonus-grants']};
 }).sort((a,b)=>cmp(a.source.documentId,b.source.documentId));
 return {schemaVersion:1,revision,inventoryComplete:false,scope:'Source review only; no legal selection, sourceLink, approval or runtime registration.',records,classSchedules,
  summary:{generalTraitRecords:records.length,uniqueOwnProjectionCandidates:records.filter(r=>r.printing.ownMatch).length,
   pinnedPilotPrintings:records.filter(r=>r.printing.explicitlyPinnedPilot).length,ordinaryGeneralShape:records.filter(r=>r.ordinaryGeneralShape).length,
   classSchedules:classSchedules.length,runtimeBound:0,executable:0,verified:0}};
}
