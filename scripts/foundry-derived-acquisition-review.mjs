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

// The ancestry document's exact name slug and its own trait must both
// agree before a direct route is proposed. Shared traits (humanoid, plant)
// must never silently grant all ancestries access.
const slug=n=>typeof n==='string'?n.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''):'';
export function ancestryAccessCandidates(featTraits,ancestries,heritages){
 const tags=new Set(featTraits),direct=[],heritage=[],unconfirmed=[];
 for(const a of ancestries){
  const identity=slug(a.name);
  if(!tags.has(identity))continue;
  const traits=a.system.traits?.value??[];
  if(traits.includes(identity))direct.push({tag:identity,documentId:a.id});
  else unconfirmed.push({tag:identity,documentId:a.id,reason:'ancestry-name-slug-only'});
 }
 for(const h of heritages){
  // The heritage's source trait is a possible route, not legal access.
  // For bound heritages retain the exact parent reference for reconciliation.
  const matches=(h.system.traits?.value??[]).filter(t=>tags.has(t));
  for(const tag of matches)heritage.push({tag,documentId:h.id,parentReference:h.system.ancestry?.uuid??null,parentName:h.system.ancestry?.name??null});
 }
 return {direct,heritage,unconfirmed};
}
export function buildDerivedAncestryAccessReview(root,archive,report,acquisition){
 check(archive.integrityVerified&&archive.manifest.revision===report.revision&&acquisition.revision===report.revision,'Unverified ancestry acquisition revision');
 check(acquisition.summary?.runtimeBound===0&&acquisition.summary.executable===0&&acquisition.summary.verified===0,'Invalid acquisition readiness');
 const ancestries=readPack(root,archive,'ancestries').filter(r=>r.type==='ancestry'&&!r.parentId);
 const heritages=readPack(root,archive,'heritages').filter(r=>r.type==='heritage'&&!r.parentId);
 const feats=readPack(root,archive,'feats'),raw=index([...ancestries,...heritages,...feats],r=>r.id),docs=index(report.documents,d=>d.id);
 const source=id=>{
  const d=docs.get(id),r=raw.get(id);
  check(d&&r&&!d.parentId&&d.revision===report.revision&&hash(d.sourceFingerprint)&&d.archiveFingerprint===archive.documentFingerprints.get(id),'Stale ancestry access source '+id);
  return {documentId:id,revision:report.revision,fingerprint:d.sourceFingerprint,archiveFingerprint:d.archiveFingerprint,name:r.name,publication:r.publication,rarity:r.system.traits?.rarity??null};
 };
 const records=[];
 for(const r of acquisition.records.filter(x=>x.route==='ancestry-or-heritage-slot')){
  const s=source(r.id),f=raw.get(r.id);
  check(r.source.fingerprint===s.fingerprint&&r.source.archiveFingerprint===s.archiveFingerprint&&same(r.traits,f.system.traits.value)&&same(r.prerequisites,f.system.prerequisites?.value??null),'Stale ancestry feat evidence '+r.id);
  const candidates=ancestryAccessCandidates(r.traits,ancestries,heritages);
  const direct=candidates.direct.map(x=>({...x,source:source(x.documentId),evidence:'exact-name-slug-and-own-source-trait'}));
  const heritage=candidates.heritage.map(x=>{
   const h=raw.get(x.documentId),p=x.parentReference;
   const match=typeof p==='string'&&/^Compendium\.pf2e\.ancestries\.Item\.([A-Za-z0-9]+)$/.exec(p);
   const parentId=match?'ancestries:'+match[1]:null;
   const parent=parentId&&raw.get(parentId)?.type==='ancestry'&&raw.get(parentId).name===x.parentName?source(parentId):null;
   return {...x,source:source(x.documentId),parentSource:parent,heritageKind:h.system.ancestry===null?'versatile-heritage-source':parent?'exact-parent-source':'unresolved-parent-source',evidence:'explicit-heritage-source-trait'};
  });
  const unconfirmed=candidates.unconfirmed.map(x=>({...x,source:source(x.documentId)}));
  const status=!r.printing.ownMatch?'printing-unresolved':direct.length===1&&!heritage.length&&!unconfirmed.length?'direct-ancestry-source-review':heritage.length||direct.length||unconfirmed.length?'alternative-access-policy-review':'no-exact-access-route';
  records.push({id:r.id,name:r.name,source:r.source,printing:r.printing,level:r.level,traits:r.traits,prerequisites:r.prerequisites,rarity:r.rarity,
   direct,heritage,unconfirmed,status,
   // Baseline ancestry slot schedule is a proposed policy, not a source field
   // or owner-specific assignment. No bonus/heritage grant inferred.
   slotPolicy:{baselineLevels:[1,5],status:'review-required',minFeatLevel:r.level},
   requires:['native-builder-ancestry-and-heritage-source-mapping','actual-historical-slot-assignment','access-and-prerequisite-review','repeatability-and-duplicate-ownership','native-proficiency-overlap','independent-verification'],
   readiness:{runtimeBound:false,executable:false,verified:false}});
 }
 const counts=status=>records.filter(r=>r.status===status).length;
 return {revision:report.revision,scope:'Exact archive ancestry/heritage access evidence; not legal acquisition or native builder support',records,
  summary:{inputRoots:records.length,directAncestryDrafts:counts('direct-ancestry-source-review'),alternativeAccessDrafts:counts('alternative-access-policy-review'),
   noExactAccessRoute:counts('no-exact-access-route'),printingUnresolved:counts('printing-unresolved'),runtimeBound:0,executable:0,verified:0}};
}

// Match archive evidence to exposed builder options only. Exact display name
// equality here is not an independently reviewed archive source selection.
export function builderAncestryRouteObservations(access,builderAncestries){
 check(access.summary?.runtimeBound===0&&access.summary.executable===0&&access.summary.verified===0,'Invalid ancestry route readiness');
 const options=index(builderAncestries,a=>a.name);
 const records=access.records.map(r=>{
  const direct=r.direct.map(x=>({source:x.source,builderOption:options.has(x.source.name)?x.source.name:null}));
  const heritage=r.heritage.map(x=>({source:x.source,parentSource:x.parentSource,
   builderOptions:[...options.values()].filter(a=>a.heritages.some(h=>h.name===x.source.name)&&(!x.parentSource||x.parentSource.name===a.name)).map(a=>a.name).sort(cmp)}));
  const supported=direct.some(x=>x.builderOption)||heritage.some(x=>x.builderOptions.length);
  return {id:r.id,name:r.name,source:r.source,printing:r.printing,level:r.level,direct,heritage,unconfirmed:r.unconfirmed,
   prerequisites:r.prerequisites,rarity:r.rarity,status:supported?'builder-option-observed':'no-exact-builder-option-observed',
   requires:['explicit-reviewed-ancestry-source-mapping','historical-slot-and-eligibility','native-materialization-and-ownership'],
   readiness:{runtimeBound:false,executable:false,verified:false}};
 });
 return {records,summary:{inputRoots:records.length,rootsWithBuilderOption:records.filter(r=>r.status==='builder-option-observed').length,
  rootsWithoutBuilderOption:records.filter(r=>r.status==='no-exact-builder-option-observed').length,runtimeBound:0,executable:0,verified:0}};
}
export function buildDerivedArchetypeRouteReview(acquisition){
 check(acquisition.summary?.runtimeBound===0&&acquisition.summary.executable===0&&acquisition.summary.verified===0,'Invalid acquisition readiness');
 const records=acquisition.records.filter(r=>r.route==='archetype-slot-and-dedication').map(r=>{
  const dedication=r.traits.includes('dedication'),skill=r.category==='skill'||r.traits.includes('skill');
  const routes=skill?['skill-feat-slot-review']:['ordinary-class-feat-slot-review','optional-free-archetype-slot-review'];
  return {id:r.id,name:r.name,source:r.source,printing:r.printing,level:r.level,category:r.category,traits:r.traits,rarity:r.rarity,prerequisites:r.prerequisites,
   dedication,skill,routes,status:r.printing.ownMatch?'archetype-source-route-review':'printing-unresolved',
   requires:['explicit-variant-setting','historical-slot-and-level','prerequisite-and-access-review','dedication-lock-and-acquisition-history','native-materialization-and-ownership'],
   readiness:{runtimeBound:false,executable:false,verified:false}};
 });
 return {records,summary:{inputRoots:records.length,dedicationRoots:records.filter(r=>r.dedication).length,skillArchetypeRoots:records.filter(r=>r.skill).length,
  exactPrintingRoots:records.filter(r=>r.printing.ownMatch).length,runtimeBound:0,executable:0,verified:0}};
}

// Bounded prerequisite evidence for the actual dedication cohort. Retains
// raw clauses, does not translate arbitrary prose or approve access.
const skillNames=new Set(['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery']);
const attrNames={strength:'str',dexterity:'dex',constitution:'con',intelligence:'int',wisdom:'wis',charisma:'cha'};
const rankValues={trained:2,expert:4,master:6,legendary:8};
export function dedicationPrerequisiteShape(clause){
 const text=typeof clause==='string'?clause.trim():'';
 const rank=/^(trained|expert|master|legendary) in (.+)$/i.exec(text);
 if(rank){
  const parts=rank[2].toLowerCase().split(/\s+and\s+/);
  if(parts.every(x=>skillNames.has(x))&&new Set(parts).size===parts.length)
   return {kind:'skill-rank-all',skills:parts,minRank:rankValues[rank[1].toLowerCase()]};
  return {kind:'unresolved',reason:'unsupported-rank-expression'};
 }
 const attr=/^(strength|dexterity|constitution|intelligence|wisdom|charisma) \+([0-4])$/i.exec(text);
 if(attr)return {kind:'attribute-minimum',attribute:attrNames[attr[1].toLowerCase()],minimum:Number(attr[2])};
 return {kind:'unresolved',reason:'explicit-source-or-prose-review'};
}
export function buildDerivedDedicationPrerequisiteReview(root,archive,report,compact,archetypeRoutes){
 check(archive.integrityVerified===true&&archive.manifest.revision===report.revision,'Unverified dedication archive');
 check(archetypeRoutes.summary?.runtimeBound===0&&archetypeRoutes.summary.executable===0&&archetypeRoutes.summary.verified===0,'Invalid archetype readiness');
 const feats=readPack(root,archive,'feats'),raw=index(feats,r=>r.id),byName=group(feats,r=>norm(r.name)),docs=index(report.documents,d=>d.id);
 const compactByName=group(Object.entries(compact).map(([key,entry])=>({key,entry})),x=>norm(x.entry.n));
 const stamp=id=>{
  const d=docs.get(id),r=raw.get(id);
  check(d&&r&&!d.parentId&&d.type==='feat'&&d.revision===report.revision&&hash(d.sourceFingerprint)&&d.archiveFingerprint===archive.documentFingerprints.get(id),'Stale prerequisite source '+id);
  return {documentId:id,revision:report.revision,fingerprint:d.sourceFingerprint,archiveFingerprint:d.archiveFingerprint};
 };
 const records=[];
 for(const r of archetypeRoutes.records){
  const f=raw.get(r.id),source=stamp(r.id);
  check(same(r.source,source)&&same(r.prerequisites,f.system.prerequisites?.value??null)&&same(r.traits,f.system.traits.value),'Stale dedication route '+r.id);
  const clauses=(r.prerequisites??[]).map((p,index)=>{
   const shape=dedicationPrerequisiteShape(p.value);
   if(shape.kind!=='unresolved')return {index,raw:p,shape};
   // Exact normalized feat name is a lookup, not proof of acquired ownership.
   const key=typeof p.value==='string'?norm(p.value):'',entries=compactByName.get(key)??[],candidates=byName.get(key)??[];
   if(entries.length===1&&candidates.length){
    const printing=comparePrinting(entries[0].entry,candidates);
    if(printing.matchingIds.length===1)return {index,raw:p,shape:{kind:'exact-feat-printing-required',source:stamp(printing.matchingIds[0]),name:entries[0].entry.n,printing:{...printing,compactKey:entries[0].key}}};
   }
   return {index,raw:p,shape};
  });
  const complete=Array.isArray(r.prerequisites)&&clauses.every(c=>c.shape.kind!=='unresolved');
  records.push({id:r.id,name:r.name,source,printing:r.printing,level:r.level,rarity:r.rarity,clauses,
   status:complete?'bounded-prerequisite-fixture-review':'unresolved-prerequisite-prose',
   requiredPolicy:['historical-pre-acquisition-snapshot','complete-authoritative-prerequisite-facts','exact-feat-ownership','access-and-rarity','dedication-lock-and-slot-budget','variant-setting','native-provider-ownership'],
   readiness:{runtimeBound:false,executable:false,verified:false}});
 }
 return {revision:report.revision,records,summary:{inputRoots:records.length,boundedPrerequisiteRoots:records.filter(r=>r.status==='bounded-prerequisite-fixture-review').length,
  unresolvedRoots:records.filter(r=>r.status==='unresolved-prerequisite-prose').length,exactFeatPrerequisiteClauses:records.flatMap(r=>r.clauses).filter(c=>c.shape.kind==='exact-feat-printing-required').length,
  runtimeBound:0,executable:0,verified:0}};
}
