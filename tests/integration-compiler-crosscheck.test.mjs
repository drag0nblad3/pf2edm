import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {buildIntegrationCoverage} from '../scripts/integration-verification.mjs';
import {crosscheckUnifiedReport,additionalReferencePaths} from '../scripts/integration-compiler-crosscheck.mjs';
const revision='fixture',sha='a'.repeat(64);
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const hash=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const stage=translation=>({translation,runtimeBound:false,executable:false,verified:false});
function fixture(){
 const target={id:'feats:f',sourceId:'f',parentId:null,type:'feat',pack:'feats',file:'feat.json',name:'Feat',level:1};
 const meta={id:'classes:c',sourceId:'c',parentId:null,type:'class',pack:'classes',file:'class.json',name:'Class',level:null};
 const uuid='Compendium.pf2e.feats.Item.f';
 const raw={key:'GrantItem',uuid},disabled={key:'RollOption',ignored:true,option:'x'};
 const rowId=meta.id+'/rule:0',disabledId=meta.id+'/rule:1',edgeId=rowId+'/ref:'+JSON.stringify(['uuid']),progId=meta.id+'/progression:first';
 const archive={manifest:{revision},docs:new Map([[meta.id,meta],[target.id,target]]),collections:new Map([['pf2e.feats','feats']]),nameIndex:new Map(),rules:[{record:{...meta,system:{rules:[raw,disabled],items:{first:{uuid,level:1}}}}}]};
 const edges=[{id:edgeId,sourceId:meta.id,kind:'grant',path:['uuid'],reference:uuid,status:'exact-source',targetId:target.id},{id:progId,sourceId:meta.id,kind:'progression',path:['system','items','first'],reference:uuid,status:'exact-source',targetId:target.id}];
 const translations=[{adapter:'fixture',binding:'review-only'}];
 const docs=[{...meta,sourceFingerprint:sha,stages:stage('translated-candidate'),occurrenceIds:[rowId,disabledId],dependencyIds:[edgeId,progId]},{...target,sourceFingerprint:sha,stages:stage('no-rule-evidence'),occurrenceIds:[],dependencyIds:[]}];
 const report={schemaVersion:1,revision,compiler:sha,documents:docs,occurrences:[{id:rowId,sourceId:meta.id,index:0,key:raw.key,raw:structuredClone(raw),rawFingerprint:hash(raw),stages:stage('translated-candidate'),translations,dependencyIds:[edgeId],blockers:['runtime-contract-not-certified']},{id:disabledId,sourceId:meta.id,index:1,key:disabled.key,raw:structuredClone(disabled),rawFingerprint:hash(disabled),stages:stage('disabled'),translations:[],dependencyIds:[],blockers:[]}],dependencies:edges,definitions:[{id:meta.id,sourceFingerprint:sha,stages:stage('translated-candidate'),rules:[{id:rowId,translations:structuredClone(translations)}]}],summary:{documents:2,occurrences:2,dependencies:2,reviewDefinitions:1,runtimeBound:0,executable:0,verified:0}};
 return {archive,report};
}
const audit=f=>crosscheckUnifiedReport(f.archive,f.report);
const has=(r,code)=>r.issues.some(i=>i.code===code);
test('independent crosscheck covers roots, disabled rules, exact grant and progression',()=>{
 const f=fixture(),r=audit(f);
 assert.equal(r.issueCount,0,JSON.stringify(r.issues));
 assert.equal(r.totals.archiveDocuments,2);
 assert.equal(r.totals.requiredReferencePaths,2);
});
test('omitted source document, occurrence or dependency cannot be hidden by adjusting totals',()=>{
 const f=fixture();
 f.report.documents.pop();f.report.summary.documents--;
 f.report.occurrences.pop();f.report.summary.occurrences--;
 const edge=f.report.dependencies.shift();f.report.summary.dependencies--;
 f.report.documents[0].dependencyIds=f.report.documents[0].dependencyIds.filter(id=>id!==edge.id);
 f.report.occurrences[0].dependencyIds=[];
 const r=audit(f);
 for(const code of ['missing-document','missing-occurrence','missing-dependency','occurrence-dependency-mismatch'])assert.ok(has(r,code),code);
});
test('source mutation, invented readiness, invalid exact targets and silent disable are detected',()=>{
 const f=fixture();
 f.report.occurrences[0].raw.uuid='different';
 f.report.occurrences[0].rawFingerprint=hash(f.report.occurrences[0].raw);
 f.report.occurrences[0].stages.executable=true;
 f.report.occurrences[1].stages.translation='blocked';
 f.report.dependencies[0].targetId='unknown';
 const r=audit(f);
 for(const code of ['occurrence-mismatch','raw-fingerprint-mismatch','unearned-readiness','disabled-mismatch','invalid-exact-target','dependency-mismatch'])assert.ok(has(r,code),code);
});
test('review definition cannot change translation or bypass identity',()=>{
 const f=fixture();
 f.report.definitions[0].sourceFingerprint='b'.repeat(64);
 f.report.definitions[0].rules[0].translations[0].binding='different';
 const r=audit(f);
 assert.ok(has(r,'definition-identity-mismatch'));
 assert.ok(has(r,'definition-translation-mismatch'));
 f.report.definitions=[];f.report.summary.reviewDefinitions=0;
 assert.ok(has(audit(f),'missing-definition'));
});
test('revision mismatch fails closed and duplicate identities are reported',()=>{
 const f=fixture();f.report.revision='wrong';
 assert.throws(()=>audit(f),/revision/);
 f.report.revision=revision;f.report.occurrences.push(f.report.occurrences[0]);
 assert.ok(has(audit(f),'duplicate-or-invalid-occurrence'));
});

test('independent upstream identity adjudication checks the full source and target stamp and exact pack eligibility',()=>{
 const f=fixture(),rev='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
 const hashRaw=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
 const oldTarget=f.archive.docs.get('feats:f'),target={...oldTarget,id:'feats:1234567890AbCdEf',sourceId:'1234567890AbCdEf'};
 const source=f.archive.docs.get('classes:c'),raw=f.archive.rules[0].record;
 const ref='Compendium.pf2e.feats.Item.Feat';
 raw.system.rules[0].uuid=ref;raw.system.items.first.uuid=ref;
 f.archive.docs.delete(oldTarget.id);f.archive.docs.set(target.id,target);
 f.archive.nameIndex=new Map([[JSON.stringify(['feats','Feat']),[target]]]);
 f.archive.manifest={revision:rev,upstream:'foundryvtt/pf2e',packs:[{pack:'feats',collection:'pf2e.feats',type:'Item',exclusions:0,rejects:{count:0},inputFiles:1,rootDocuments:1,source:{count:1}}]};
 f.archive.integrityVerified=true;f.archive.documentFingerprints=new Map([[source.id,hashRaw(raw)],[target.id,hashRaw(target)]]);
 f.report.revision=rev;
 f.report.documents[1]={...f.report.documents[1],...target};
 f.report.occurrences[0].raw=structuredClone(raw.system.rules[0]);f.report.occurrences[0].rawFingerprint=hash(raw.system.rules[0]);
 for(const edge of f.report.dependencies){
  edge.reference=ref;edge.targetId=target.id;edge.status='name-review';edge.upstreamNameField=true;
  const stamp={revision:rev,edgeId:edge.id,sourceId:source.id,sourceFingerprint:f.archive.documentFingerprints.get(source.id),reference:ref,targetId:target.id,targetFingerprint:f.archive.documentFingerprints.get(target.id),originalStatus:'name-review'};
  edge.identity={disposition:'upstream-compiled-name',evidence:{...stamp,fingerprint:hashRaw(stamp)},upstream:{method:'pinned-foundry-pack-name-to-id',upstreamRevision:rev,upstreamFile:'build/lib/compendium-pack.ts',compiledUuid:'Compendium.pf2e.feats.Item.'+target.sourceId,evidenceFingerprint:hashRaw(stamp)}};
 }
 assert.equal(audit(f).issueCount,0,JSON.stringify(audit(f).issues));
 assert.equal(audit(f).referenceIdentity.counts['upstream-compiled-name'],2);
 // Same independently reconciled report must improve only dependency
 // identity in D's authoritative ledger, never grant execution readiness.
 f.archive.roots=[...f.archive.docs.values()];
 f.archive.manifest.totals={ruleElements:2};
 for(const d of f.report.documents){d.revision=rev;d.archiveFingerprint=f.archive.documentFingerprints.get(d.id);}
 const automation={revision:rev,rows:f.report.occurrences.map(o=>({id:o.id,sourceId:o.sourceId,index:o.index,key:o.key,status:o.stages.translation==='disabled'?'disabled':'reference-review',reason:'grant-lifecycle'})),grants:f.report.dependencies.map(e=>({id:e.kind==='grant'?e.id.slice(0,e.id.indexOf('/ref:')):e.id,sourceId:e.sourceId,reference:e.reference,status:e.status,targetId:e.targetId}))};
 const ledger=unifiedReport=>buildIntegrationCoverage(f.archive,automation,{revision:rev,spells:[]},{revision:rev,effects:[]},{unifiedReport});
 const legacy=ledger(null),modern=ledger(f.report);
 assert.equal(modern.identityReadiness.newlyPinnedEdges,2);
 assert.equal(modern.identityReadiness.newlyPinnedSourceRoots,1);
 assert.equal(modern.identityReadiness.newlyPinnedLowSourceRoots,1);
 assert.equal(legacy.rows.find(x=>x.id===source.id).dependencyCount,0);
 assert.equal(modern.rows.find(x=>x.id===source.id).dependencyCount,1);
 assert.ok(legacy.rows.find(x=>x.id===source.id).technicalBlockers.includes('reference:name-review'));
 assert.ok(!modern.rows.find(x=>x.id===source.id).technicalBlockers.includes('reference:name-review'));
 assert.ok(modern.rows.find(x=>x.id===source.id).technicalBlockers.includes('GrantItem:grant-lifecycle'));
 assert.ok(modern.rows.every(x=>x.stage==='imported'));
 const tampered=structuredClone(f.report);tampered.dependencies[0].identity.evidence.targetFingerprint='b'.repeat(64);
 assert.throws(()=>ledger(tampered),/Unified reference reconciliation failed/);
 const original=automation.grants[0].reference;automation.grants[0].reference='forged';
 assert.throws(()=>ledger(f.report),/Legacy\/unified dependency mismatch/);automation.grants[0].reference=original;

 f.report.dependencies[0].identity.evidence.targetFingerprint='b'.repeat(64);
 assert.ok(has(audit(f),'reference-evidence-mismatch'));
 f.report.dependencies[0].identity.disposition='reviewed-name';
 assert.ok(has(audit(f),'unapproved-manual-reference'));
 f.archive.manifest.packs[0].exclusions=1;
 assert.ok(has(audit(f),'upstream-conversion-mismatch'));
});

test('upstream non-rule reference paths are inventoried separately from rule edges',()=>{
 const f=fixture(),source=f.archive.docs.get('classes:c'),target=f.archive.docs.get('feats:f'),ref='Compendium.pf2e.feats.Item.f';
 const data={...source,system:{items:{x:{uuid:ref,items:{a:{uuid:ref}}}}}};
 const extras=additionalReferencePaths(data);
 assert.equal(extras.length,1);assert.equal(extras[0].kind,'nested-progression');
 assert.deepEqual(extras[0].path,['system','items','x','items','a','uuid']);
 const feat=additionalReferencePaths({...target,system:{subfeatures:{suppressedFeatures:[ref]},selfEffect:{uuid:ref}}});
 assert.equal(feat.length,2);
 f.archive.additionalReferencePaths=[...extras,...feat];
 const result=audit(f);
 assert.equal(result.issueCount,0);
 assert.equal(result.additionalReferenceCoverage.unrepresentedPaths.length,3);
 assert.equal(result.additionalReferenceCoverage.summary.find(x=>x.kind==='nested-progression').uniqueRoots,1);
 assert.equal(result.additionalReferenceCoverage.summary.find(x=>x.kind==='nested-progression').lowRoots,1);
});

test('declared relationship census requires exact paths, kinds and targets even if totals are adjusted',()=>{
 const f=fixture(),source='classes:c',target='feats:f';
 const edge={sourceId:source,path:['system','items','first','items','nested','uuid'],kind:'nested-progression',reference:'Compendium.pf2e.feats.Item.f'};
 const id=source+'/relationship:'+JSON.stringify(edge.path);
 f.archive.additionalReferencePaths=[edge];
 f.report.summary.relationshipCounts={'nested-progression':1};
 f.report.dependencies.push({...edge,id,status:'exact-source',targetId:target,upstreamNameField:true});
 f.report.documents[0].dependencyIds.push(id);f.report.summary.dependencies++;
 assert.equal(audit(f).issueCount,0,JSON.stringify(audit(f).issues));
 f.report.dependencies.at(-1).kind='grant';
 assert.ok(has(audit(f),'dependency-mismatch'));
 f.report.dependencies.pop();f.report.documents[0].dependencyIds.pop();f.report.summary.dependencies--;
 f.report.summary.relationshipCounts={};
 assert.ok(has(audit(f),'missing-dependency'));assert.ok(has(audit(f),'relationship-summary-mismatch'));
});

test('progression review cannot alter class rank encoding, level gates or target rule inventory',()=>{
 const f=fixture(),id='classes:c',raw=f.archive.rules[0].record;
 const base={hp:10,perception:2,savingThrows:{fortitude:2,reflex:2,will:1},attacks:{unarmed:2,simple:2,martial:2,advanced:1},defenses:{unarmored:1,light:1,medium:1,heavy:1},skillIncreaseLevels:{value:[3,5]}};
 Object.assign(raw.system,base);
 f.archive.progressionSources=new Map([[id,raw]]);
 const item=raw.system.items.first,edge=f.report.dependencies[1];edge.level=1;
 const review={id,kind:'class',revision,fingerprint:sha,inventoryComplete:false,baseSource:structuredClone(base),baseFingerprint:hash(base),classBase:{status:'structured-base-review',hpPerLevel:10,rankEncoding:'foundry-0-to-4',ranks:{perception:2,...base.savingThrows},weaponRanks:structuredClone(base.attacks),armorRanks:structuredClone(base.defenses),schedules:{skillIncreaseLevels:[3,5]},issues:[]},occurrenceIds:[...f.report.documents[0].occurrenceIds],otherDependencyIds:[f.report.dependencies[0].id],progression:[{referenceId:edge.id,sourcePath:['system','items','first'],raw:structuredClone(item),rawFingerprint:hash(item),level:1,target:null,status:'blocked',issues:['unresolved-progression-target'],targetReview:{occurrenceIds:[],dependencyIds:[],activeRuleFamilies:[],evidence:'no-active-rule-elements',grantDraftStatus:null,derivedDraftStatus:null}}]};
 f.report.progressionReview=[review];
 assert.equal(audit(f).issueCount,0,JSON.stringify(audit(f).issues));
 assert.equal(audit(f).progressionCoverage.lowClassEdges,1);
 review.classBase.ranks.will=4;
 assert.ok(has(audit(f),'progression-class-rank-mismatch'));
 review.progression[0].level=5;
 assert.ok(has(audit(f),'progression-path-mismatch'));
 review.progression[0].targetReview.activeRuleFamilies=['FlatModifier'];
 assert.ok(has(audit(f),'progression-target-inventory-mismatch'));
 review.inventoryComplete=true;
 assert.ok(has(audit(f),'progression-base-mismatch'));
 review.progression=[];
 assert.ok(has(audit(f),'progression-edge-inventory'));
 f.report.progressionReview=[];
 assert.ok(has(audit(f),'missing-progression-review'));
});

test('item review inventory cannot alter property, operand, source priority or hide unresolved siblings',()=>{
 const f=fixture(),id='feats:f',doc=f.report.documents[1],raw={key:'ItemAlteration',itemType:'armor',property:'dex-cap',mode:'add',value:1,priority:10},unsupported={key:'ItemAlteration',itemId:'dynamic',property:'description',mode:'override',value:'text'};
 const occurrence=(r,index)=>({id:id+'/rule:'+index,sourceId:id,index,key:r.key,raw:structuredClone(r),rawFingerprint:hash(r),stages:stage('blocked'),translations:[],dependencyIds:[],blockers:['review-only']});
 const a=occurrence(raw,0),z=occurrence(unsupported,1);
 f.archive.rules.push({record:{...f.archive.docs.get(id),system:{rules:[raw,unsupported]}}});
 f.report.occurrences.push(a,z);f.report.summary.occurrences+=2;doc.occurrenceIds=[a.id,z.id];
 const candidate={id:a.id,rawFingerprint:a.rawFingerprint,sourceProperty:'dex-cap',nativeProperty:'dex-cap',itemType:'armor',mode:'add',value:1,sourcePriority:10,selection:'reviewed-physical-instance-required'};
 f.report.itemReview=[{id,revision,fingerprint:sha,status:'partial-item-review',inventory:doc.occurrenceIds.map((key,i)=>({id:key,rawFingerprint:[a,z][i].rawFingerprint})),candidates:[candidate],runic:null,issues:[{occurrenceId:z.id,code:'unsupported'}],siblingIds:[z.id],dependencyIds:[],inventoryComplete:false}];
 f.report.summary.itemReviewCounts={'partial-item-review':1};f.report.summary.itemPropertyCounts={'dex-cap':1};
 assert.equal(audit(f).issueCount,0,JSON.stringify(audit(f).issues));
 candidate.value=2;assert.ok(has(audit(f),'item-candidate-fidelity'));candidate.value=1;
 candidate.nativeProperty='speed-penalty';assert.ok(has(audit(f),'item-candidate-fidelity'));candidate.nativeProperty='dex-cap';
 candidate.sourcePriority=20;assert.ok(has(audit(f),'item-candidate-fidelity'));candidate.sourcePriority=10;
 f.report.itemReview[0].issues=[];assert.ok(has(audit(f),'item-review-unresolved-inventory'));
 f.report.itemReview[0].inventoryComplete=true;assert.ok(has(audit(f),'item-review-identity'));
 f.report.itemReview=[];assert.ok(has(audit(f),'missing-item-review'));
});

test('suppression terminal inventory is not optional and cannot certify itself',()=>{
 const f=fixture(),id='feats:f';
 f.archive.suppressionSources=new Map([[id,[]]]);
 f.report.suppressionReview=[{id,revision,fingerprint:sha,status:'suppression-shape-review',relationships:[],issues:[],rawInventory:[],inventoryComplete:false}];
 Object.assign(f.report.summary,{suppressionReviewCounts:{'suppression-shape-review':1},suppressionIssues:{},suppressionReviewEdges:0});
 assert.equal(audit(f).issueCount,0,JSON.stringify(audit(f).issues));
 f.report.suppressionReview[0].relationships=[{relationshipId:'invented',target:{documentId:'classes:c'}}];
 assert.ok(has(audit(f),'suppression-target-inventory'));
 f.report.suppressionReview[0].inventoryComplete=true;
 assert.ok(has(audit(f),'suppression-review-identity'));
 f.report.suppressionReview=[];assert.ok(has(audit(f),'suppression-root-inventory'));
});

test('documents with no rule occurrences still require the independent archive stamp when declared',()=>{
 const f=fixture(),doc=f.report.documents[1];
 f.archive.documentFingerprints=new Map([[doc.id,'b'.repeat(64)]]);
 // Legacy fixture lacks identity mode on purpose; test the document stamp
 // separately from the expected missing edge identity diagnostics.
 doc.revision=revision;doc.archiveFingerprint='c'.repeat(64);
 assert.ok(has(audit(f),'document-archive-stamp-mismatch'));
 doc.archiveFingerprint='b'.repeat(64);
 assert.ok(!has(audit(f),'document-archive-stamp-mismatch'));
});

test('independent reference census classifies new lifecycle references by exact archived field',async()=>{
 const {ruleReferencePaths}=await import('../scripts/integration-compiler-reference-census.mjs');
 const uuid='Compendium.pf2e.feats.Item.f';
 assert.deepEqual(ruleReferencePaths({key:'EphemeralEffect',uuid}),[{path:['uuid'],reference:uuid,kind:'ephemeral-effect'}]);
 assert.deepEqual(ruleReferencePaths({key:'SpecialResource',itemUUID:'{actor|flags.resource}'}),[{path:['itemUUID'],reference:'{actor|flags.resource}',kind:'resource-item'}]);
 assert.deepEqual(ruleReferencePaths({key:'SpecialResource',nested:{itemUUID:uuid}}),[{path:['nested','itemUUID'],reference:uuid,kind:'reference'}]);
 assert.deepEqual(ruleReferencePaths({key:'Aura',effects:[{uuid}]}),[{path:['effects',0,'uuid'],reference:uuid,kind:'aura'}]);
 assert.deepEqual(ruleReferencePaths({key:'EphemeralEffect',uuid,ignored:true}),[]);
 const f=fixture(),record=f.archive.rules[0].record;
 for(const [raw,field,kind] of [[{key:'EphemeralEffect',uuid},'uuid','ephemeral-effect'],[{key:'SpecialResource',itemUUID:uuid},'itemUUID','resource-item']]){
  const index=record.system.rules.length,id=record.id+'/rule:'+index,edge=id+'/ref:'+JSON.stringify([field]);
  record.system.rules.push(raw);
  f.report.occurrences.push({id,sourceId:record.id,index,key:raw.key,raw,rawFingerprint:hash(raw),stages:stage('blocked'),translations:[],dependencyIds:[edge],blockers:['runtime-contract-not-certified']});
  f.report.dependencies.push({id:edge,sourceId:record.id,kind,path:[field],reference:uuid,status:'exact-source',targetId:'feats:f'});
  f.report.documents[0].occurrenceIds.push(id);f.report.documents[0].dependencyIds.push(edge);
  f.report.summary.occurrences++;f.report.summary.dependencies++;
 }
 assert.equal(audit(f).issueCount,0,JSON.stringify(audit(f).issues));
 f.report.dependencies.at(-1).kind='reference';
 assert.ok(audit(f).issues.some(i=>i.code==='dependency-mismatch'&&i.detail==='kind'));
});

test('independent item review accepts bounded expanded properties, rejects invalid modes and operands',()=>{
 function auditItem(property,itemType,mode,value){
  const f=fixture(),id='feats:f',doc=f.report.documents[1],raw={key:'ItemAlteration',itemType,property,mode,value};
  const row={id:id+'/rule:0',sourceId:id,index:0,key:raw.key,raw,rawFingerprint:hash(raw),stages:stage('blocked'),translations:[],dependencyIds:[],blockers:['review-only']};
  f.archive.rules.push({record:{...f.archive.docs.get(id),system:{rules:[raw]}}});
  f.report.occurrences.push(row);f.report.summary.occurrences++;doc.occurrenceIds=[row.id];
  const candidate={id:row.id,rawFingerprint:row.rawFingerprint,sourceProperty:property,nativeProperty:property,itemType,mode,value,sourcePriority:null,selection:'reviewed-physical-instance-required'};
  f.report.itemReview=[{id,revision,fingerprint:sha,status:'item-shape-review',inventory:[{id:row.id,rawFingerprint:row.rawFingerprint}],candidates:[candidate],runic:null,issues:[],siblingIds:[],dependencyIds:[],inventoryComplete:false}];
  f.report.summary.itemReviewCounts={'item-shape-review':1};f.report.summary.itemPropertyCounts={[property]:1};
  return audit(f);
 }
 for(const input of [
  ['damage-dice-faces','weapon','upgrade',null],['damage-dice-faces','weapon','downgrade',null],['damage-dice-faces','weapon','override',8],
  ['range-increment','weapon','multiply',2],['strength','armor','remove',1],['damage-dice','weapon','subtract',1],['dex-cap','armor','remove',1]
 ]){const result=auditItem(...input);assert.equal(result.issueCount,0,JSON.stringify({input,issues:result.issues}));}
 for(const input of [
  ['damage-dice-faces','weapon','upgrade',6],['damage-dice-faces','weapon','override',7],['damage-dice-faces','armor','upgrade',null],
  ['range-increment','weapon','upgrade',1],['range-increment','armor','multiply',2],['strength','armor','remove',0],
  ['damage-dice','weapon','subtract',0],['runes-potency','weapon','override',1],['__proto__','weapon','override',1]
 ])assert.ok(has(auditItem(...input),'item-candidate-outside-contract'),JSON.stringify(input));
});
