// Exact printing and acquisition policy handoff for existing derived drafts.
// Never creates an approved owner source or legal selection.
import {createHash} from 'node:crypto';
import {readPack} from './foundry-subclass-resource-review.mjs';
import {comparePrinting,buildGeneralFeatSourceReview} from './foundry-general-feat-source-review.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const same=(a,b)=>digest(a)===digest(b);
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const norm=n=>n.trim().toLowerCase().replace(/[’‘`]/g,"'").replace(/[–—]/g,'-').replace(/\s+/g,' ');
const group=(xs,key)=>{const m=new Map();for(const x of xs){const k=key(x);const a=m.get(k)??[];a.push(x);m.set(k,a)}return m};
const index=(xs,key)=>{const m=new Map();for(const x of xs){const k=key(x);check(!m.has(k),'Duplicate identity '+k);m.set(k,x)}return m};
const hash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
export function acquisitionPolicyKind(category,traits,prerequisites,rarity){
 if(category==='general'&&traits.includes('general')&&!traits.includes('skill')&&Array.isArray(prerequisites)&&!prerequisites.length&&rarity==='common')return 'ordinary-general-slot';
 if(category==='ancestry')return 'ancestry-or-heritage-slot';
 if(category==='skill'||traits.includes('skill'))return 'skill-slot-and-proficiency';
 if(category==='archetype'||traits.includes('archetype'))return 'archetype-slot-and-dedication';
 if(category==='class')return 'class-slot-and-class-eligibility';
 return 'explicit-acquisition-policy-required';
}
export function buildDerivedAcquisitionReview(root,archive,report,compact,policy){
 check(archive.integrityVerified&&archive.manifest.revision===report.revision&&policy.revision===report.revision,'Unverified derived acquisition revision');
 check(policy.summary?.runtimeBound===0&&policy.summary.executable===0&&policy.summary.verified===0,'Invalid derived readiness');
 const drafts=[...policy.isolated.records.filter(r=>r.status==='isolated-derived-shadow-draft'),...policy.rankFloors.records.filter(r=>r.status==='rank-floor-composition-shadow-draft')];
 const byId=group(drafts,r=>r.id);
 check(byId.size===policy.summary.uniqueShadowDraftRoots,'Derived candidate census mismatch');
 const feats=readPack(root,archive,'feats'),raw=index(feats,r=>r.id),docs=index(report.documents,d=>d.id),byName=group(feats,r=>norm(r.name));
 const compactByName=group(Object.entries(compact).map(([key,entry])=>({key,entry})),x=>norm(x.entry.n));
 const general=buildGeneralFeatSourceReview(root,archive,report,compact),generalById=index(general.records,r=>r.source.documentId);
 const records=[];
 for(const [id,ds] of [...byId].sort(([a],[b])=>cmp(a,b))){
  const r=raw.get(id),d=docs.get(id);
  check(r&&d&&!d.parentId&&d.type==='feat'&&d.revision===report.revision&&hash(d.sourceFingerprint)&&d.archiveFingerprint===archive.documentFingerprints.get(id),'Invalid derived acquisition source '+id);
  const inventory=(r.system.rules??[]).map((rule,i)=>({id:id+'/rule:'+i,rawFingerprint:digest(rule)}));
  check(ds.every(x=>x.revision===report.revision&&x.fingerprint===d.sourceFingerprint&&x.archiveFingerprint===d.archiveFingerprint&&same(x.inventory,inventory)&&x.readiness?.runtimeBound===false&&x.readiness.executable===false&&x.readiness.verified===false),'Stale derived acquisition evidence '+id);
  const s=r.system,traits=s.traits?.value??[],rarity=s.traits?.rarity??null,prerequisites=s.prerequisites?.value??null;
  const entries=compactByName.get(norm(r.name))??[],printing=entries.length===1?comparePrinting(entries[0].entry,byName.get(norm(r.name))):{status:entries.length?'ambiguous-compact-key':'missing-compact-printing',matchingIds:[]};
  const exact=printing.matchingIds.length===1&&printing.matchingIds[0]===id;
  const route=acquisitionPolicyKind(s.category,traits,prerequisites,rarity);
  const g=generalById.get(id);
  const ordinary=route==='ordinary-general-slot'&&exact&&g?.ordinaryGeneralShape&&g.printing.ownMatch&&g.printing.compactFingerprint===printing.compactFingerprint;
  // Candidate materialization input only, never an approval. Current
  // general slot adapter admits only independently pinned pilot IDs.
  const source={documentId:id,revision:report.revision,fingerprint:d.sourceFingerprint,archiveFingerprint:d.archiveFingerprint};
  records.push({id,name:r.name,source,inventory,publication:r.publication,level:s.level?.value,category:s.category,traits,rarity,prerequisites,
   printing:{...printing,compactKey:entries.length===1?entries[0].key:null,ownMatch:exact},route,
   status:ordinary?'ordinary-general-materialization-review':exact?'exact-printing-route-review':'printing-unresolved',
   ...(ordinary?{generalSlotDraft:{documentId:id,revision:report.revision,sourceFingerprint:d.sourceFingerprint,compactFingerprint:printing.compactFingerprint,compactKey:entries[0].key,minLevel:s.level.value,slotSchedules:general.classSchedules.map(c=>({classSource:c.source,lowLevelSlots:c.lowLevelSlots}))}}:{}),
   derivedDraftKinds:ds.map(x=>x.status).sort(cmp),
   choiceRequirements:ds.flatMap(x=>x.rows.filter(y=>y.choiceDraft).map(y=>({occurrenceId:y.id,rawFingerprint:y.rawFingerprint,alternatives:y.choiceDraft.alternatives}))),
   requires:['independent-exact-source-review','actual-owner-and-slot-or-grant','historical-acquisition-and-prerequisites','access-and-edition','fresh-native-base','exclusive-provider-and-source-prose','independent-verification'],
   readiness:{runtimeBound:false,executable:false,verified:false}});
 }
 const routes=[...group(records,r=>r.route)].map(([route,rs])=>({route,uniqueRoots:rs.length,exactPrintingRoots:rs.filter(r=>r.printing.ownMatch).length})).sort((a,b)=>b.uniqueRoots-a.uniqueRoots||cmp(a.route,b.route));
 return {revision:report.revision,scope:'Exact derived cohort printing and acquisition-route review only; no approval, legal eligibility or runtime activation',
  records,summary:{inputRoots:records.length,exactPrintingRoots:records.filter(r=>r.printing.ownMatch).length,ordinaryGeneralDrafts:records.filter(r=>r.generalSlotDraft).length,routes,runtimeBound:0,executable:0,verified:0}};
}
