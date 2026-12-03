import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {crosscheckUnifiedReport} from '../scripts/integration-compiler-crosscheck.mjs';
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
