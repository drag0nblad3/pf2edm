// Selected query-root review packets, not trusted manifests or runtime choices.
// Full archived feat cohort evidence is computed offline from hash-checked
// pack rows, never from the name-deduplicated compact catalog.
import {createHash} from 'node:crypto';
import {readSourcePacks} from './audit-content-fidelity.mjs';
import {inspectChoiceQuery,buildOwnedWeaponChoiceDraft} from './foundry-choice-query-review.mjs';
import {buildGrantHandoff,buildGrantReviewIndex} from './foundry-grant-handoff.mjs';
import {translatePredicate} from '../src/lib/rules/imports/foundryTranslation.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const canonical=x=>Array.isArray(x)?x.map(canonical):obj(x)?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const rawDigest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const slug=x=>typeof x==='string'&&/^[a-z][a-z0-9-]*$/.test(x);
const featId=x=>typeof x==='string'&&/^feats:[A-Za-z0-9]+$/.test(x);
const sameList=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&new Set(a).size===a.length&&new Set(b).size===b.length&&a.every(x=>b.includes(x));
const reject=code=>({status:'blocked',code});
const categories=new Set(['class','ancestry','skill','general','bonus','archetype','classfeature','ancestryfeature','deity','pfsboon','curse']);
const rarities=new Set(['common','uncommon','rare','unique']);
const level=x=>Number.isSafeInteger(x)&&x>=0&&x<=20;
function validOccurrence(doc,row){
 return !!row&&row.sourceId===doc.id&&Number.isSafeInteger(row.index)&&row.index>=0&&row.id===doc.id+'/rule:'+row.index&&doc.occurrenceIds.includes(row.id)&&hash(row.rawFingerprint)&&digest(row.raw)===row.rawFingerprint&&row.key===row.raw?.key;
}
function queryFilter(row){
 if(row?.key!=='ChoiceSet'||row.reviewOperation?.status!=='lowered-review'||row.raw?.ignored===true)return null;
 const q=inspectChoiceQuery(row.raw);return q.issues.length?null:q.filter;
}
// Includes every possible actor level. A negative or unknown source property
// is not inferred from the compact record. Nonmatching raw roots are accounted
// for; malformed potentially matching roots block the whole cohort.
function featFacts(source){
 const s=source.system;
 if(!featId(source.id)||source.pack!=='feats'||source.parentId!==null||source.type!=='feat'||!obj(s)||
  !categories.has(s.category)||!level(s.level?.value)||!Array.isArray(s.traits?.value)||!s.traits.value.every(slug)||
  new Set(s.traits.value).size!==s.traits.value.length||!rarities.has(s.traits.rarity))return null;
 // The upstream option provider also adds configured trait keys. Raw
 // configured traits are retained separately; native compact traits need
 // independent parity before any such candidate can be selected.
 const config=s.traits.config??{};
 if(!obj(config)||!Object.keys(config).every(slug))return null;
 return {category:s.category,level:s.level.value,traits:[...new Set([...s.traits.value,...Object.keys(config)])].sort(cmp),
  rawTraits:[...s.traits.value].sort(cmp),rarity:s.traits.rarity,slug:s.slug??null,maxTakable:s.maxTakable??null,configuredTraits:Object.keys(config).sort(cmp)};
}
function matches(f,facts){
 return (!f.categories||f.categories.includes(facts.category))&&(!f.rarities||f.rarities.includes(facts.rarity))&&
  (f.minLevel===undefined||facts.level>=f.minLevel)&&(typeof f.maxLevel!=='number'||facts.level<=f.maxLevel)&&
  (f.maxLevel!=='actor-level'||facts.level>=1&&facts.level<=20)&&(!f.allTraits||f.allTraits.every(t=>facts.traits.includes(t)))&&
  (!f.anyTraits||f.anyTraits.some(t=>facts.traits.includes(t)))&&(!f.excludedTraits||f.excludedTraits.every(t=>!facts.traits.includes(t)));
}
// sources must be the entire verified pack inventory, not a filtered subset.
// The caller wrapper reads the hash-checked archive. This pure join also
// independently checks the exact archive ID/hash inventory against documents.
export function inspectFeatChoiceCohort(document,row,archive,documents,sources){
 const filter=queryFilter(row);
 if(!filter||filter.kind!=='reviewed-feat-cohort'||!validOccurrence(document,row)||archive?.integrityVerified!==true||
  document.revision!==archive.manifest?.revision||document.archiveFingerprint!==archive.documentFingerprints?.get(document.id)||
  archive.collections?.get('pf2e.feats-srd')!=='feats'||!Array.isArray(sources)||!Array.isArray(documents))return reject('stale-or-unverified-feat-cohort');
 const pack=archive.manifest.packs?.find(p=>p.pack==='feats'),expected=[...archive.docs.values()].filter(d=>d.pack==='feats'&&!d.parentId).map(d=>d.id);
 if(!pack||sources.length!==pack.rootDocuments||!sameList(sources.map(s=>s.id),expected))return reject('incomplete-feat-pack-inventory');
 const byId=new Map(documents.map(d=>[d.id,d]));
 if(byId.size!==documents.length||byId.get(document.id)?.sourceFingerprint!==document.sourceFingerprint)return reject('ambiguous-compiler-document-inventory');
 const candidates=[],issues=[],excluded=[],nonFeats=[];
 for(const source of sources.slice().sort((a,b)=>cmp(a.id,b.id))){
  const rawHash=rawDigest(source),d=byId.get(source.id);
  if(rawHash!==archive.documentFingerprints.get(source.id)||!d||d.archiveFingerprint!==rawHash||d.revision!==document.revision||
    d.parentId||d.type!==source.type||d.pack!=='feats'||!hash(d.sourceFingerprint))return reject('stale-feat-cohort-source');
  if(source.type!=='feat'){nonFeats.push(source.id);continue;}
  const facts=featFacts(source);
  if(!facts){issues.push({sourceId:source.id,code:'unsupported-feat-query-source-facts'});continue;}
  if(!matches(filter,facts)){excluded.push(source.id);continue;}
  const links=d.sourceSupplement?.kind==='feat'&&d.sourceSupplement.archiveFingerprint===rawHash&&hash(d.sourceSupplement.recordFingerprint)&&Array.isArray(d.sourceSupplement.compactLinks)?d.sourceSupplement.compactLinks:[];
  const link=links.length===1&&hash(links[0].projectionFingerprint)?links[0]:null;
  const localIssues=[];
  if(!link)localIssues.push('missing-or-ambiguous-compact-source-link');
  if(facts.configuredTraits.length)localIssues.push('configured-trait-option-parity');
  if(facts.level===0&&(filter.minLevel!==undefined||filter.maxLevel!==undefined))localIssues.push('level-zero-option-parity');
  // Reference ID denotes a derived cohort candidate, not an actual raw UUID
  // reference. C must validate this distinct reference namespace.
  candidates.push({target:{documentId:d.id,fingerprint:d.sourceFingerprint,referenceId:row.id+'/cohort:'+d.id,identity:'exact-id'},
   archiveFingerprint:rawHash,facts,compactLink:link,issues:localIssues});
 }
 const report={status:issues.length||candidates.some(c=>c.issues.length)||!candidates.length||candidates.length>4096?'blocked':'feat-cohort-shape-review',
  revision:document.revision,sourceId:document.id,sourceFingerprint:document.sourceFingerprint,occurrenceId:row.id,rawFingerprint:row.rawFingerprint,
  filter,pack:'feats',packRoots:expected.length,excluded,nonFeats,candidates,issues,inventoryComplete:false,
  reviewRequired:['exact-pinned-candidate-cohort','source-option-parity','maximum-feat-takability','pending-acquisition-parity','world-item-scope','choice-consumer-binding','compact-link-and-native-filter-parity']};
 return {...report,cohortFingerprint:digest(report)};
}
export function readFeatChoiceCohort(document,row,archive,documents,archiveRoot){
 return inspectFeatChoiceCohort(document,row,archive,documents,readSourcePacks(archiveRoot,archive.manifest,['feats']));
}
// Owned weapons are a current-owner query, not a GrantItem target. Retain
// the exact root inventory, including disabled rows and all source dependencies,
// but do not claim that every sibling has been independently verified.
export function buildOwnedWeaponChoiceRootHandoff(document,entry,rows,dependencies,binding){
 if(!document||!entry||!Array.isArray(rows)||!Array.isArray(dependencies)||!binding||!hash(document.sourceFingerprint)||
  entry.id!==document.id||entry.revision!==document.revision||entry.fingerprint!==document.sourceFingerprint||
  binding.sourceFingerprint!==document.sourceFingerprint||entry.status!=='blocked'||!sameList(entry.occurrenceIds,document.occurrenceIds)||
  !sameList(entry.dependencyIds,document.dependencyIds)||!sameList(rows.map(r=>r.id),document.occurrenceIds)||
  !sameList(dependencies.map(d=>d.id),document.dependencyIds)||rows.some(r=>!validOccurrence(document,r))||
  dependencies.some(e=>e.sourceId!==document.id))return reject('stale-or-incomplete-owned-choice-root');
 const active=rows.filter(r=>r.stages?.translation!=='disabled'),queries=active.filter(r=>queryFilter(r)?.kind==='owned-weapon-cohort');
 if(!queries.length||!sameList(entry.unresolvedIds,queries.map(r=>r.id))||
  !Array.isArray(entry.issues)||entry.issues.length!==queries.length||
  entry.issues.some(i=>i.code!=='unsupported-choice-shape'||!queries.some(r=>r.id===i.occurrenceId)))return reject('unsupported-owned-choice-root-operations');
 const flags=[...entry.choices.map(c=>c.flag),...queries.map(r=>r.raw.flag)];
 if(new Set(flags).size!==flags.length)return reject('duplicate-root-choice-flag');
 const ids=new Set(queries.map(r=>r.id));
 // Literal choices/grants remain exactly as reviewed; the query cannot
 // supply a target for any grant. The unresolved grant check above catches
 // dynamic GrantItem consumers of an owned selection.
 if(entry.edges.some(e=>ids.has(e.target.choiceOccurrenceId)))return reject('owned-choice-cannot-grant-item');
 const literal=buildGrantHandoff(document,{...entry,status:'grant-shape-review',issues:[]},binding);
 if(literal.status!=='native-grant-shape-review')return literal;
 const choices=[];
 for(const r of queries){
  const b=binding.queryBindings instanceof Map?binding.queryBindings.get(r.id):null;
  if(!b)return reject('explicit-owned-query-binding-required');
  const draft=buildOwnedWeaponChoiceDraft(document,r,{...b,sourceFingerprint:document.sourceFingerprint});
  if(draft.status!=='native-owned-weapon-choice-shape-review')return draft;
  choices.push(draft.choice);
 }
 if(binding.queryBindings.size!==queries.length)return reject('unexpected-owned-query-binding');
 const siblingIds=active.filter(r=>!['GrantItem','ChoiceSet'].includes(r.key)).map(r=>r.id).sort(cmp);
 if(!sameList(siblingIds,literal.siblingIds))return reject('incomplete-owned-query-sibling-inventory');
 return {status:'native-owned-weapon-root-shape-review',literalDraft:literal.draft,queryChoices:choices,
  occurrenceInventory:rows.map(r=>({id:r.id,key:r.key,rawFingerprint:r.rawFingerprint,disabled:r.stages?.translation==='disabled'})).sort((a,b)=>cmp(a.id,b.id)),
  dependencyInventory:dependencies.map(e=>({id:e.id,kind:e.kind,targetId:e.targetId??null,identity:e.identity?.disposition??null})).sort((a,b)=>cmp(a.id,b.id)),
  siblingIds:literal.siblingIds,otherDependencyIds:literal.otherDependencyIds,inventoryComplete:false,
  reviewRequired:[...literal.reviewRequired,'exact-native-weapon-inventory','pending-and-nested-inventory-parity','source-choice-value-parity','choice-consumer-binding']};
}
