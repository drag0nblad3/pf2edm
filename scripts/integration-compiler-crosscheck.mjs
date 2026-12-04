// Independently reconcile Agent B's review-only report against the pinned archive.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadArchive,resolveReference} from './foundry-content-automation.mjs';

const cmp=(a,b)=>a<b?-1:a>b?1:0;
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const canonical=x=>Array.isArray(x)?x.map(canonical):object(x)?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const hashRaw=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const eq=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const unique=xs=>[...new Set(xs)].sort(cmp);
/** The pinned Foundry pack conversion also visits several non-rule fields.
 * These are separate coverage opportunities, not missing declared rule edges.
 * The checker retains paths/IDs only; no prose is emitted. */
export function additionalReferencePaths(record){
 const result=[],s=record.system??{};
 const add=(at,value,kind)=>{if(typeof value==='string'&&value.startsWith('Compendium.'))result.push({sourceId:record.id,path:at,reference:value,kind});};
 if(record.type==='feat'&&Array.isArray(s.subfeatures?.suppressedFeatures))
  s.subfeatures.suppressedFeatures.forEach((value,i)=>add(['system','subfeatures','suppressedFeatures',i],value,'suppressed-feature'));
 if(['feat','action'].includes(record.type)&&s.selfEffect)
  add(['system','selfEffect','uuid'],s.selfEffect.uuid,'self-effect');
 if(['ancestry','background','class','kit'].includes(record.type)&&object(s.items)){
  for(const [k,item] of Object.entries(s.items)){
   // Top-level root class/ancestry/background progression is already audited.
   if(record.type==='kit'||record.parentId)add(['system','items',k,'uuid'],item?.uuid,'additional-progression');
   if(object(item?.items))for(const [j,sub] of Object.entries(item.items))add(['system','items',k,'items',j,'uuid'],sub?.uuid,'nested-progression');
  }
 }
 if(record.type==='deity'&&object(s.spells))
  for(const [k,value] of Object.entries(s.spells))add(['system','spells',k],value,'deity-spell');
 return result;
}
export function crosscheckUnifiedReport(archive,report){
 if(report.schemaVersion!==1||report.revision!==archive.manifest.revision||!hex(report.compiler))throw Error('Compiler report schema, revision or identity mismatch');
 const issues=[];
 const issue=(code,id,detail)=>issues.push({code,id,detail});
 const idx=(items,label)=>{
  if(!Array.isArray(items))throw Error('Missing '+label+' list');
  const m=new Map();
  for(const row of items){if(typeof row?.id!=='string'||!row.id||m.has(row.id))issue('duplicate-or-invalid-'+label,String(row?.id),'ID must be unique');else m.set(row.id,row);}
  return m;
 };
 const docs=idx(report.documents,'document'),rows=idx(report.occurrences,'occurrence'),edges=idx(report.dependencies,'dependency'),defs=idx(report.definitions,'definition');
 const expectedRows=new Map(),expectedEdges=new Map(),bySource=new Map(),byRule=new Map();
 const identityMode=report.dependencies.some(e=>e.identity!==undefined)||report.documents.some(d=>d.revision!==undefined);
 const relationshipMode=report.summary?.relationshipCounts!==undefined||report.dependencies.some(e=>e.id?.includes('/relationship:'));
 const identityCounts={},identityRoots=new Map(),namePackCounts=new Map();
 const archiveFingerprints=archive.documentFingerprints;
 const packByCollection=new Map((archive.manifest.packs??[]).map(p=>[p.collection,p]));
 const names=new Map(),duplicateNamePacks=new Set();
 for(const m of archive.docs.values())if(!m.parentId){const key=JSON.stringify([m.pack,m.name]);const list=names.get(key)??[];list.push(m);names.set(key,list);if(list.length>1)duplicateNamePacks.add(m.pack);}
 const recordIdentity=(kind,id)=>{identityCounts[kind]=(identityCounts[kind]??0)+1;let m=archive.docs.get(id);while(m?.parentId)m=archive.docs.get(m.parentId);if(m){const set=identityRoots.get(kind)??new Set();set.add(m.id);identityRoots.set(kind,set);}};
 const addEdge=(id,sourceId,kind,at,value,ruleId=null)=>{
  const resolved=resolveReference(value,archive);
  expectedEdges.set(id,{id,sourceId,kind,path:at,reference:typeof value==='string'?value:null,status:resolved.status,targetId:resolved.targetId,reason:resolved.reason,ruleId,upstreamNameField:ruleId?typeof value==='string'&&value.startsWith('Compendium.'):['class','ancestry','background'].includes(archive.docs.get(sourceId)?.type)});
 };
 for(const {record:r} of archive.rules){
  for(const [i,raw] of (r.system.rules??[]).entries()){
   const id=r.id+'/rule:'+i;
   expectedRows.set(id,{id,sourceId:r.id,index:i,key:typeof raw?.key==='string'?raw.key:'<malformed>',raw});
   if(!object(raw)||raw.ignored===true)continue;
   const add=(at,value,kind)=>addEdge(id+'/ref:'+JSON.stringify(at),r.id,kind,at,value,id);
   const walk=(v,at)=>{
    if(Array.isArray(v)){v.forEach((x,j)=>walk(x,[...at,j]));return;}
    if(identityMode&&typeof v==='string'&&v.startsWith('Compendium.')){add(at,v,raw.key==='ChoiceSet'&&at[0]==='choices'?'choice':'reference');return;}
    if(!object(v))return;
    for(const [k,x] of Object.entries(v)){
     const p=[...at,k];
     if(['uuid','itemUuid','effectUuid'].includes(k))add(p,x,raw.key==='GrantItem'&&!at.length&&k==='uuid'?'grant':raw.key==='Aura'?'aura':'reference');
     else if(raw.key==='ChoiceSet'&&k==='value'&&typeof x==='string'&&x.startsWith('Compendium.'))add(p,x,'choice');
     else walk(x,p);
    }
   };
   walk(raw,[]);
   if(raw.key==='GrantItem'&&!Object.hasOwn(raw,'uuid'))add(['uuid'],undefined,'grant');
   if(!identityMode&&raw.key==='ChoiceSet'&&Array.isArray(raw.choices))raw.choices.forEach((x,j)=>{if(typeof x==='string'&&x.startsWith('Compendium.'))add(['choices',j],x,'choice');});
  }
  if(!r.parentId&&['class','ancestry','heritage','background'].includes(r.type)){
   for(const [key,item] of Object.entries(r.system.items??{}))addEdge(r.id+'/progression:'+key,r.id,'progression',['system','items',key],item?.uuid);
  }
 }
 // New compiler relationship inventory is required when declared. Older
 // pinned reports remain usable as a diagnostic baseline.
 const expectedRelationships=new Map(),relationshipCounts={};
 for(const raw of archive.additionalReferencePaths??[]){
  const id=raw.sourceId+'/relationship:'+JSON.stringify(raw.path);
  if(expectedRelationships.has(id))throw Error('Duplicate archived relationship path: '+id);
  expectedRelationships.set(id,raw);
  relationshipCounts[raw.kind]=(relationshipCounts[raw.kind]??0)+1;
  if(relationshipMode){
   addEdge(id,raw.sourceId,raw.kind,raw.path,raw.reference);
   expectedEdges.get(id).upstreamNameField=true;
  }
 }
 const group=(m,k,v)=>{const a=m.get(k)??[];a.push(v);m.set(k,a);};
 const expectedByDoc=new Map(),expectedByRule=new Map();
 for(const r of expectedRows.values())group(expectedByDoc,r.sourceId,r.id);
 for(const e of expectedEdges.values())if(e.ruleId)group(expectedByRule,e.ruleId,e.id);
 // Independent identity audit: do not import B's identity reviewer or let a
 // review report grant itself approvals. Fingerprints are recomputed from
 // verified archive bytes by the CLI; legacy reports still use the old audit.
 function auditIdentity(e,expected){
  const id=e.id,identity=e.identity,target=archive.docs.get(e.targetId),source=archive.docs.get(e.sourceId);
  if(!identity||!object(identity)){issue('missing-reference-identity',id,'No identity disposition');return;}
  const disposition=identity.disposition;
  recordIdentity(disposition,e.sourceId);
  const exact=e.status==='exact-source',candidate=e.status==='name-review';
  const hasEvidence=(exact||candidate)&&target&&source&&archiveFingerprints?.has(e.sourceId)&&archiveFingerprints.has(e.targetId);
  if(hasEvidence){
   const stamp={revision:archive.manifest.revision,edgeId:id,sourceId:e.sourceId,sourceFingerprint:archiveFingerprints.get(e.sourceId),reference:e.reference,targetId:e.targetId,targetFingerprint:archiveFingerprints.get(e.targetId),originalStatus:e.status};
   if(!eq(identity.evidence,{...stamp,fingerprint:hashRaw(stamp)}))issue('reference-evidence-mismatch',id,'Source/target fingerprint or reference stamp mismatch');
  }else if(identity.evidence!==undefined)issue('unverifiable-reference-evidence',id,'No independent source/target fingerprint');
  const match=typeof e.reference==='string'&&/^Compendium\.(pf2e\.[^.]+)\.Item\.(.+)$/.exec(e.reference);
  const pack=match?packByCollection.get(match[1]):null;
  const eligible=Boolean(candidate&&hasEvidence&&expected?.upstreamNameField&&match&&pack&&
   archive.manifest.upstream==='foundryvtt/pf2e'&&archive.manifest.revision==='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'&&
   archive.integrityVerified===true&&pack.type==='Item'&&pack.exclusions===0&&pack.rejects?.count===0&&
   pack.inputFiles===pack.rootDocuments&&pack.source?.count===pack.rootDocuments&&archive.collections.get(match[1])===pack.pack&&
   !target.parentId&&target.pack===pack.pack&&target.name===match[2]&&/^[A-Za-z0-9]{16}$/.test(target.sourceId)&&
   target.id===pack.pack+':'+target.sourceId&&(names.get(JSON.stringify([pack.pack,match[2]]))??[]).length===1&&
   (!archive.docs.has(pack.pack+':'+match[2])||archive.docs.get(pack.pack+':'+match[2]).id===target.id));
  if(expected&&e.upstreamNameField!==expected.upstreamNameField)issue('reference-field-provenance-mismatch',id,'Unexpected upstream name field flag');
  if(disposition==='reviewed-name'){
   issue('unapproved-manual-reference',id,'No external approval manifest was supplied to this checker');
  }else{
   const expectedDisposition=exact?'exact-id':eligible?'upstream-compiled-name':candidate?'unique-name-candidate':'unresolved';
   if(disposition!==expectedDisposition)issue('reference-disposition-mismatch',id,expectedDisposition);
  }
  if(identity.upstream!==undefined||disposition==='upstream-compiled-name'){
   const expectedUpstream=eligible?{method:'pinned-foundry-pack-name-to-id',upstreamRevision:archive.manifest.revision,upstreamFile:'build/lib/compendium-pack.ts',compiledUuid:'Compendium.'+match[1]+'.Item.'+target.sourceId,evidenceFingerprint:identity.evidence?.fingerprint}:null;
   if(!eligible||!eq(identity.upstream,expectedUpstream))issue('upstream-conversion-mismatch',id,'Not justified by exact pack and source path');
   if(eligible){
    namePackCounts.set(pack.pack,(namePackCounts.get(pack.pack)??0)+1);
    if(duplicateNamePacks.has(pack.pack))issue('upstream-pack-duplicate-name',id,'Upstream pack constructor rejects duplicate names in the target pack');
    if(e.reference.replace(match[2],target.sourceId)!==expectedUpstream.compiledUuid)issue('upstream-uuid-replacement-mismatch',id,'Pinned build string replacement would differ from proposed UUID');
   }
  }
 }
 for(const [id,e] of edges){
  group(bySource,e.sourceId,id);
  if(!archive.docs.has(e.sourceId))issue('unknown-dependency-source',id,String(e.sourceId));
  if(e.status==='exact-source'&&!archive.docs.has(e.targetId))issue('invalid-exact-target',id,String(e.targetId));
  const expected=expectedEdges.get(id);
  if(identityMode)auditIdentity(e,expected);
  if(expected){
   for(const k of ['sourceId','kind','path','reference','status','targetId','reason'])if(!eq(expected[k],e[k]))issue('dependency-mismatch',id,k);
   if(expected.ruleId)group(byRule,expected.ruleId,id);
  }else if(e.kind!=='spell-effect-link')issue('unexpected-dependency',id,String(e.kind));
  else if(!id.startsWith(e.sourceId+'/spell-link:')||!archive.docs.has(e.targetId))issue('invalid-advisory-spell-link',id,String(e.targetId));
 }
 for(const id of expectedEdges.keys())if(!edges.has(id))issue('missing-dependency',id,'Archived reference absent from compiler report');
 const readiness=(r,id)=>{
  if(!r.stages||['runtimeBound','executable','verified'].some(k=>r.stages[k]!==false))issue('unearned-readiness',id,'Review compiler cannot claim runtime readiness');
 };
 const exactList=(actual,expected,id,label)=>{
  if(!Array.isArray(actual)||new Set(actual).size!==actual.length||!eq(unique(actual),unique(expected)))issue(label,id,'Missing, extra or duplicate identity');
 };
 for(const [id,raw] of expectedRows){
  const row=rows.get(id);
  if(!row){issue('missing-occurrence',id,'Archived rule absent');continue;}
  for(const k of ['sourceId','index','key','raw'])if(!eq(row[k],raw[k]))issue('occurrence-mismatch',id,k);
  if(row.rawFingerprint!==digest(raw.raw))issue('raw-fingerprint-mismatch',id,'Rule hash differs');
  readiness(row,id);
  const disabled=raw.raw?.ignored===true;
  if((row.stages?.translation==='disabled')!==disabled||disabled&&(row.translations?.length||row.dependencyIds?.length))issue('disabled-mismatch',id,'Ignored rules cannot translate or bind dependencies');
  if(!disabled&&(!Array.isArray(row.translations)||!Array.isArray(row.blockers)||!row.blockers.length))issue('missing-blocker-or-translation',id,'Active rules need explicit review diagnostics');
  exactList(row.dependencyIds,expectedByRule.get(id)??[],id,'occurrence-dependency-mismatch');
 }
 for(const id of rows.keys())if(!expectedRows.has(id))issue('unknown-occurrence',id,'Not in archive');
 for(const [id,meta] of archive.docs){
  const doc=docs.get(id);
  if(!doc){issue('missing-document',id,'Archived document absent');continue;}
  for(const k of ['sourceId','parentId','pack','type','file','name','level'])if(!eq(meta[k],doc[k]))issue('document-mismatch',id,k);
  if(!hex(doc.sourceFingerprint))issue('invalid-document-fingerprint',id,'Expected SHA-256');
  if(doc.revision!==undefined||doc.archiveFingerprint!==undefined){
   if(doc.revision!==report.revision||!archiveFingerprints?.has(id)||doc.archiveFingerprint!==archiveFingerprints.get(id))issue('document-archive-stamp-mismatch',id,'Document revision or independently hashed archive bytes differ');
  }
  readiness(doc,id);
  exactList(doc.occurrenceIds,expectedByDoc.get(id)??[],id,'document-occurrence-mismatch');
  exactList(doc.dependencyIds,bySource.get(id)??[],id,'document-dependency-mismatch');
 }
 for(const id of docs.keys())if(!archive.docs.has(id))issue('unknown-document',id,'Not in archive');
 for(const [id,def] of defs){
  const doc=docs.get(id);
  if(!doc||def.sourceFingerprint!==doc.sourceFingerprint||!eq(def.stages,doc.stages))issue('definition-identity-mismatch',id,'Definition is not bound to exact document');
  readiness(def,id);
  const expected=(expectedByDoc.get(id)??[]).map(x=>rows.get(x)).filter(x=>x?.translations?.length);
  const actual=idx(def.rules??[],'definition-rule');
  exactList([...actual.keys()],expected.map(x=>x.id),id,'definition-occurrence-mismatch');
  for(const row of expected)if(!eq(actual.get(row.id)?.translations,row.translations))issue('definition-translation-mismatch',row.id,'Definition changed occurrence output');
 }
 for(const [id,doc] of docs)if((doc.occurrenceIds??[]).some(x=>rows.get(x)?.translations?.length)&&!defs.has(id))issue('missing-definition',id,'Translated candidates absent from review index');
 const s=report.summary??{};
 for(const [k,actual] of Object.entries({documents:docs.size,occurrences:rows.size,dependencies:edges.size,reviewDefinitions:defs.size,runtimeBound:0,executable:0,verified:0}))if(s[k]!==actual)issue('summary-mismatch',k,String(actual));
 if(relationshipMode&&!eq(s.relationshipCounts,relationshipCounts))issue('relationship-summary-mismatch','relationshipCounts','Independent source path counts differ');

 // Audit the new progression review surface independently from B's collector.
 const progressionCoverage={documents:0,classes:0,edges:0,lowClassEdges:0,lowClassTargetsWithoutActiveRules:0};
 if(report.progressionReview!==undefined||s.progressionReviewCounts!==undefined){
  const entries=idx(report.progressionReview??[],'progression-review'),rawSources=archive.progressionSources;
  if(!(rawSources instanceof Map))throw Error('Independent progression source census required');
  const expectedKinds={};
  const grantStatus=new Map((report.grantReview??[]).map(x=>[x.id,x.status]));
  const derivedStatus=new Map((report.derivedReview??[]).map(x=>[x.id,x.status]));
  const fields=(raw,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(raw,k)).map(k=>[k,raw[k]]));
  const scheduleKeys=['ancestryFeatLevels','classFeatLevels','generalFeatLevels','skillFeatLevels','skillIncreaseLevels'];
  const rankKeys=['fortitude','reflex','will'],weaponKeys=['unarmed','simple','martial','advanced'],armorKeys=['unarmored','light','medium','heavy'];
  for(const [id,raw] of rawSources){
   const entry=entries.get(id),doc=docs.get(id);
   progressionCoverage.documents++;if(raw.type==='class')progressionCoverage.classes++;
   if(!entry){issue('missing-progression-review',id,'Archived root missing');continue;}
   const base=raw.type==='class'?fields(raw.system,['hp','perception','savingThrows','attacks','defenses','spellcasting','trainedSkills','keyAbility',...scheduleKeys]):raw.type==='ancestry'?fields(raw.system,['hp','speed','size','reach','vision','boosts','flaws','languages','additionalLanguages']):{};
   if(entry.kind!==raw.type||entry.revision!==report.revision||entry.fingerprint!==doc?.sourceFingerprint||entry.inventoryComplete!==false||!eq(entry.baseSource,base)||entry.baseFingerprint!==digest(base))issue('progression-base-mismatch',id,'Root base/identity differs or self-certified');
   exactList(entry.occurrenceIds,doc?.occurrenceIds??[],id,'progression-occurrence-inventory');
   if(raw.type==='class'){
    const expected={status:'structured-base-review',hpPerLevel:base.hp,rankEncoding:'foundry-0-to-4',ranks:{perception:base.perception,...fields(base.savingThrows,rankKeys)},weaponRanks:fields(base.attacks,weaponKeys),armorRanks:fields(base.defenses,armorKeys),...(base.attacks.other!==undefined?{otherAttack:base.attacks.other}:{}),schedules:Object.fromEntries(scheduleKeys.filter(k=>base[k]!==undefined).map(k=>[k,base[k].value])),issues:[]};
    if(!eq(entry.classBase,expected))issue('progression-class-rank-mismatch',id,'Structured class statistics differ');
   }else if(entry.classBase!==null)issue('unexpected-class-base',id,'Non-class root');
   const rawItems=object(raw.system.items)?Object.entries(raw.system.items):[],actual=idx((entry.progression??[]).map(x=>({...x,id:x.referenceId})),'progression-edge');
   exactList([...actual.keys()],rawItems.map(([key])=>id+'/progression:'+key),id,'progression-edge-inventory');
   exactList(entry.otherDependencyIds,(doc?.dependencyIds??[]).filter(x=>!rawItems.some(([key])=>x===id+'/progression:'+key)),id,'progression-other-dependencies');
   for(const [key,item] of rawItems){
    const ref=id+'/progression:'+key,row=actual.get(ref),edge=edges.get(ref),target=docs.get(edge?.targetId);
    progressionCoverage.edges++;if(raw.type==='class'&&Number.isInteger(item?.level)&&item.level<=5)progressionCoverage.lowClassEdges++;
    if(!row)continue;
    if(!eq(row.sourcePath,['system','items',key])||!eq(row.raw,item)||row.rawFingerprint!==digest(item)||row.level!==item?.level||edge?.level!==item?.level)issue('progression-path-mismatch',ref,'Raw level/path/entry fingerprint mismatch');
    const identity=edge?.identity?.disposition,eligible=target&&['exact-id','upstream-compiled-name','reviewed-name'].includes(identity);
    const expectedTarget=eligible?{documentId:target.id,fingerprint:target.sourceFingerprint,referenceId:ref,identity}:null;
    if(!eq(row.target,expectedTarget))issue('progression-target-mismatch',ref,'Reviewed target does not match independently audited dependency');
    const active=(expectedByDoc.get(target?.id)??[]).map(x=>expectedRows.get(x)).filter(x=>x.raw?.ignored!==true);
    const targetReview=target?{occurrenceIds:target.occurrenceIds,dependencyIds:target.dependencyIds,activeRuleFamilies:unique(active.map(x=>x.key)),evidence:active.length?'declarative-rules-present':'no-active-rule-elements',grantDraftStatus:grantStatus.get(target.id)??null,derivedDraftStatus:derivedStatus.get(target.id)??null}:null;
    if(!eq(row.targetReview,targetReview))issue('progression-target-inventory-mismatch',ref,'Target rule/dependency inventory differs');
    if(raw.type==='class'&&Number.isInteger(item?.level)&&item.level<=5&&target&&!active.length)progressionCoverage.lowClassTargetsWithoutActiveRules++;
    if(row.status==='progression-shape-review'&&(!eligible||target.type!=='feat'||!Number.isSafeInteger(item?.level)||item.level<0||item.level>20||!object(item)||Object.keys(item).some(k=>!['img','name','level','uuid'].includes(k))||row.issues?.length))issue('unearned-progression-shape',ref,'Blocked progression promoted');
   }
  }
  for(const id of entries.keys())if(!rawSources.has(id))issue('unexpected-progression-review',id,'Not an archived root');
 }
 // Check review inventories without importing the compiler's handoff builders.
 const handoffCoverage={itemRoots:0,itemCandidates:0,runicRoots:0,suppressionRoots:0,suppressionEdges:0};
 if(report.itemReview!==undefined||s.itemReviewCounts!==undefined){
  const entries=idx(report.itemReview??[],'item-review'),counts={},properties={};
  for(const [id,meta] of archive.docs){
   const active=(expectedByDoc.get(id)??[]).map(k=>expectedRows.get(k)).filter(r=>r.raw?.ignored!==true);
   const alterations=active.filter(r=>r.key==='ItemAlteration');
   if(!alterations.length){if(entries.has(id))issue('unexpected-item-review',id,'No active item alterations');continue;}
   handoffCoverage.itemRoots++;
   const e=entries.get(id),doc=docs.get(id);
   if(!e){issue('missing-item-review',id,'Active alteration source missing');continue;}
   if(e.revision!==report.revision||e.fingerprint!==doc?.sourceFingerprint||e.inventoryComplete!==false)issue('item-review-identity',id,'Invalid source identity or unearned certification');
   exactList(e.dependencyIds,doc?.dependencyIds??[],id,'item-review-dependencies');
   const inventory=idx(e.inventory??[],'item-inventory');
   exactList([...inventory.keys()],expectedByDoc.get(id)??[],id,'item-review-inventory');
   for(const [key,row] of inventory)if(row.rawFingerprint!==digest(expectedRows.get(key)?.raw??null))issue('item-review-raw-fingerprint',key,'Source occurrence hash differs');
   const represented=new Set(),candidates=idx(e.candidates??[],'item-candidate');
   for(const [key,c] of candidates){
    const row=expectedRows.get(key),raw=row?.raw;
    if(row?.sourceId!==id||row.key!=='ItemAlteration'||raw?.ignored===true||c.rawFingerprint!==digest(raw??null)||c.sourceProperty!==raw?.property||c.nativeProperty!==raw?.property||c.itemType!==raw?.itemType||c.mode!==raw?.mode||!eq(c.value,raw?.value)||c.sourcePriority!==(raw?.priority??null)||c.selection!=='reviewed-physical-instance-required')issue('item-candidate-fidelity',key,'Candidate changes archived property, selector, operand or order');
    const allowed={ 'check-penalty':[['armor'],['add','subtract','upgrade','downgrade','override']], 'speed-penalty':[['armor','shield'],['add','subtract','upgrade','downgrade','override']], 'dex-cap':[['armor'],['add','subtract','upgrade','downgrade','override']], 'runes-potency':[['weapon'],['upgrade']], 'damage-dice':[['weapon'],['upgrade']] }[c.nativeProperty];
    if(!allowed||!allowed[0].includes(c.itemType)||!allowed[1].includes(c.mode)||meta.parentId||!['feat','equipment','weapon','armor','shield','consumable','effect'].includes(meta.type)||meta.type==='effect'&&meta.pack!=='spell-effects'||!object(raw)||Object.keys(raw).some(k=>!['key','itemType','property','mode','value','predicate','priority','ignored','label'].includes(k)))issue('item-candidate-outside-contract',key,'Unsupported source/property/target shape');
    represented.add(key);handoffCoverage.itemCandidates++;properties[c.nativeProperty]=(properties[c.nativeProperty]??0)+1;
   }
   if(e.runic){
    handoffCoverage.runicRoots++;
    const runic=e.runic,choice=runic.choice,source=expectedRows.get(choice?.id);
    if(id!=='spell-effects:GnWkI3T3LYRlm3X8'||active.length!==3||choice?.id!==id+'/rule:0'||choice?.rawFingerprint!==digest(source?.raw??null)||choice?.flag!=='weapon'||choice?.selection!=='owned-weapon-instance'||!eq(source?.raw?.choices,{ownedItems:true,types:['weapon']})||candidates.size)issue('runic-choice-fidelity',id,'Runic special shape must match exact owned-weapon source');
    if(choice)represented.add(choice.id);
    exactList((runic.rows??[]).map(x=>x.id),[id+'/rule:1',id+'/rule:2'],id,'runic-occurrence-inventory');
    for(const row of runic.rows??[]){const raw=expectedRows.get(row.id)?.raw;if(row.rawFingerprint!==digest(raw??null)||row.property!==raw?.property||!eq(row.value,raw?.value)||!['runes-potency','runes-striking'].includes(row.property))issue('runic-row-fidelity',row.id,'Changed exact Runic Weapon source');represented.add(row.id);}
   }
   const unresolved=alterations.filter(r=>!represented.has(r.id));
   exactList((e.issues??[]).map(x=>x.occurrenceId),unresolved.map(x=>x.id),id,'item-review-unresolved-inventory');
   exactList(e.siblingIds,active.filter(r=>!represented.has(r.id)).map(r=>r.id),id,'item-review-sibling-inventory');
   const status=e.runic?'runic-root-shape-review':candidates.size&&!unresolved.length?'item-shape-review':candidates.size?'partial-item-review':'blocked';
   if(e.status!==status)issue('item-review-status',id,'Status does not match complete inventory');
   counts[e.status]=(counts[e.status]??0)+1;
  }
  for(const id of entries.keys())if(!archive.docs.has(id))issue('unexpected-item-review',id,'Unknown source');
  if(!eq(s.itemReviewCounts,counts)||!eq(s.itemPropertyCounts,properties))issue('item-review-summary','itemReview','Independent counts differ');
 }
 if(report.suppressionReview!==undefined||s.suppressionReviewCounts!==undefined){
  if(!(archive.suppressionSources instanceof Map))throw Error('Independent suppression source census required');
  const entries=idx(report.suppressionReview??[],'suppression-review'),expectedIds=new Set(archive.suppressionSources.keys()),counts={},issueCounts={};
  const feat=d=>d&&!d.parentId&&d.type==='feat'&&d.id.startsWith('feats:');
  for(const edge of expectedEdges.values())if(edge.kind==='suppressed-feature'){expectedIds.add(edge.sourceId);if(feat(archive.docs.get(edge.targetId)))expectedIds.add(edge.targetId);}
  exactList([...entries.keys()],[...expectedIds],'suppressionReview','suppression-root-inventory');
  for(const id of expectedIds){
   handoffCoverage.suppressionRoots++;
   const e=entries.get(id),doc=docs.get(id);if(!e)continue;
   const raw=archive.suppressionSources.get(id)??[];
   if(e.revision!==report.revision||e.fingerprint!==doc?.sourceFingerprint||e.inventoryComplete!==false||!eq(e.rawInventory,raw))issue('suppression-review-identity',id,'Source inventory, revision or review status changed');
   const expected=[],blocked=[];
   if(!feat(archive.docs.get(id)))blocked.push('unsupported-suppression-root');
   if(!Array.isArray(raw))blocked.push('malformed-suppression-inventory');
   const seen=new Set(),consumed=new Set();
   if(Array.isArray(raw))for(const [i,reference] of raw.entries()){
    const ref=id+'/relationship:'+JSON.stringify(['system','subfeatures','suppressedFeatures',i]),edge=edges.get(ref),target=docs.get(edge?.targetId),identity=edge?.identity?.disposition;
    if(!feat(archive.docs.get(id))||!feat(target)||edge?.reference!==reference||!['exact-id','upstream-compiled-name'].includes(identity)){
     blocked.push(!feat(archive.docs.get(id))||edge?.targetId&&!feat(target)?'unsupported-suppression-source-scope':'unresolved-suppression-target');continue;
    }
    if(target.id===id||seen.has(target.id))blocked.push('self-or-duplicate-suppression-target');
    seen.add(target.id);consumed.add(ref);
    expected.push({relationshipId:ref,target:{documentId:target.id,fingerprint:target.sourceFingerprint,referenceId:ref,identity}});
   }
   for(const edgeId of doc?.dependencyIds??[])if(edges.get(edgeId)?.kind==='suppressed-feature'&&!consumed.has(edgeId))blocked.push('unmatched-suppression-reference');
   if(!eq(e.relationships,expected))issue('suppression-target-inventory',id,'Missing, duplicate or altered suppression target');
   if(!eq((e.issues??[]).map(x=>x.code).sort(cmp),blocked.sort(cmp))||e.status!==(blocked.length?'blocked':'suppression-shape-review'))issue('suppression-blocker-inventory',id,'Unresolved suppression relationship not retained');
   handoffCoverage.suppressionEdges+=expected.length;
   counts[e.status]=(counts[e.status]??0)+1;for(const x of e.issues??[])issueCounts[x.code]=(issueCounts[x.code]??0)+1;
  }
  if(!eq(s.suppressionReviewCounts,counts)||!eq(s.suppressionIssues,issueCounts)||s.suppressionReviewEdges!==handoffCoverage.suppressionEdges)issue('suppression-review-summary','suppressionReview','Independent counts differ');
 }
 const additionalRows=[],additionalSummary=new Map();
 for(const edge of archive.additionalReferencePaths??[]){
  const meta=archive.docs.get(edge.sourceId);
  if(!meta)throw Error('Unknown additional reference owner: '+edge.sourceId);
  let root=meta;while(root.parentId)root=archive.docs.get(root.parentId);
  const status=resolveReference(edge.reference,archive);
  // Compiler may represent the relationship through an explicit identical
  // source path; do not count it as missing simply because the kind differs.
  const represented=(bySource.get(edge.sourceId)??[]).some(id=>eq(edges.get(id).path,edge.path)&&edges.get(id).reference===edge.reference);
  if(represented)continue;
  const row={...edge,rootId:root.id,status:status.status,targetId:status.targetId??null};
  additionalRows.push(row);
  const item=additionalSummary.get(edge.kind)??{kind:edge.kind,paths:0,roots:new Set(),lowRoots:new Set(),statusCounts:{}};
  item.paths++;item.roots.add(root.id);
  if(['ancestry','heritage','class'].includes(root.type)||Number.isInteger(root.level)&&root.level<=(root.type==='spell'?3:5))item.lowRoots.add(root.id);
  item.statusCounts[status.status]=(item.statusCounts[status.status]??0)+1;additionalSummary.set(edge.kind,item);
 }
 return {schemaVersion:1,revision:report.revision,compiler:report.compiler,scope:'Independent review-only completeness and source fidelity check; not gameplay or RAW certification',
  totals:{archiveDocuments:archive.docs.size,archiveOccurrences:expectedRows.size,requiredReferencePaths:expectedEdges.size,reportedDependencies:edges.size,reviewDefinitions:defs.size},referenceIdentity:{counts:identityCounts,uniqueRoots:Object.fromEntries([...identityRoots].sort(([a],[b])=>cmp(a,b)).map(([k,v])=>[k,v.size])),convertedByPack:Object.fromEntries([...namePackCounts].sort(([a],[b])=>cmp(a,b)))},additionalReferenceCoverage:{expectedPaths:expectedRelationships.size,representedPaths:expectedRelationships.size-additionalRows.length,summary:[...additionalSummary.values()].map(({roots,lowRoots,...x})=>({...x,uniqueRoots:roots.size,lowRoots:lowRoots.size})).sort((a,b)=>cmp(a.kind,b.kind)),unrepresentedPaths:additionalRows.sort((a,b)=>cmp(a.sourceId,b.sourceId)||cmp(JSON.stringify(a.path),JSON.stringify(b.path)))},progressionCoverage,handoffCoverage,issueCount:issues.length,issues:issues.sort((a,b)=>cmp(a.id,b.id)||cmp(a.code,b.code)||cmp(a.detail,b.detail))};
}
export function loadIndependentArchive(archiveRoot){
 const archive=loadArchive(archiveRoot);
 // Re-read and hash the full archived records independently of compiler
 // metadata. No raw source leaves the job. This also works on pre-B main.
 const fingerprints=new Map(),extraPaths=[],progressionSources=new Map(),suppressionSources=new Map();
 const visit=r=>{if(fingerprints.has(r.id)||!archive.docs.has(r.id))throw Error('Unexpected archive identity: '+r.id);fingerprints.set(r.id,hashRaw(r));if(!r.parentId&&['class','ancestry','heritage','background'].includes(r.type))progressionSources.set(r.id,r);if(r.type==='feat'&&Object.hasOwn(r.system?.subfeatures??{},'suppressedFeatures'))suppressionSources.set(r.id,r.system.subfeatures.suppressedFeatures);extraPaths.push(...additionalReferencePaths(r));for(const child of r.items??[])visit(child);};
 for(const p of archive.manifest.packs)for(const f of p.source.files){
  const bytes=fs.readFileSync(path.join(archiveRoot,f.file));
  if(createHash('sha256').update(bytes).digest('hex')!==f.sha256)throw Error('Archive checksum differs: '+f.file);
  for(const line of bytes.toString('utf8').trim().split('\n'))if(line)visit(JSON.parse(line));
 }
 if(fingerprints.size!==archive.docs.size)throw Error('Independent fingerprint census mismatch');
 archive.documentFingerprints=fingerprints;archive.integrityVerified=true;archive.additionalReferencePaths=extraPaths;archive.progressionSources=progressionSources;archive.suppressionSources=suppressionSources;
 return archive;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [input,out]=process.argv.slice(2);
 if(!input||!out||process.argv.length!==4)throw Error('Usage: node scripts/integration-compiler-crosscheck.mjs <unified-report.json> <new-check-report.json>');
 const root=fileURLToPath(new URL('../',import.meta.url)),dest=path.resolve(out);
 if(['src','data'].some(d=>dest.startsWith(path.join(root,d)+path.sep)))throw Error('Refusing runtime/source output');
 const archive=loadIndependentArchive(path.join(root,'data/pf2e-source'));
 const result=crosscheckUnifiedReport(archive,JSON.parse(fs.readFileSync(input,'utf8')));
 fs.writeFileSync(dest,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({...result,additionalReferenceCoverage:{summary:result.additionalReferenceCoverage.summary,unrepresentedPaths:result.additionalReferenceCoverage.unrepresentedPaths.length},issues:result.issues.slice(0,20)},null,2));
 if(result.issueCount)process.exitCode=1;
}
