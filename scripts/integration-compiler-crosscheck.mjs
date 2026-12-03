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
 const identityCounts={},identityRoots=new Map(),namePackCounts=new Map();
 const archiveFingerprints=archive.documentFingerprints;
 const packByCollection=new Map((archive.manifest.packs??[]).map(p=>[p.collection,p]));
 const names=new Map();
 for(const m of archive.docs.values())if(!m.parentId){const key=JSON.stringify([m.pack,m.name]);const list=names.get(key)??[];list.push(m);names.set(key,list);}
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
   if(eligible)namePackCounts.set(pack.pack,(namePackCounts.get(pack.pack)??0)+1);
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
 return {schemaVersion:1,revision:report.revision,compiler:report.compiler,scope:'Independent review-only completeness and source fidelity check; not gameplay or RAW certification',
  totals:{archiveDocuments:archive.docs.size,archiveOccurrences:expectedRows.size,requiredReferencePaths:expectedEdges.size,reportedDependencies:edges.size,reviewDefinitions:defs.size},referenceIdentity:{counts:identityCounts,uniqueRoots:Object.fromEntries([...identityRoots].sort(([a],[b])=>cmp(a,b)).map(([k,v])=>[k,v.size])),convertedByPack:Object.fromEntries([...namePackCounts].sort(([a],[b])=>cmp(a,b)))},issueCount:issues.length,issues:issues.sort((a,b)=>cmp(a.id,b.id)||cmp(a.code,b.code)||cmp(a.detail,b.detail))};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [input,out]=process.argv.slice(2);
 if(!input||!out||process.argv.length!==4)throw Error('Usage: node scripts/integration-compiler-crosscheck.mjs <unified-report.json> <new-check-report.json>');
 const root=fileURLToPath(new URL('../',import.meta.url)),dest=path.resolve(out);
 if(['src','data'].some(d=>dest.startsWith(path.join(root,d)+path.sep)))throw Error('Refusing runtime/source output');
 const archiveRoot=path.join(root,'data/pf2e-source'),archive=loadArchive(archiveRoot);
 // Re-read and hash the full archived records independently of compiler
 // metadata. No raw source leaves the job. This also works on pre-B main.
 const fingerprints=new Map();
 const visit=r=>{if(fingerprints.has(r.id)||!archive.docs.has(r.id))throw Error('Unexpected archive identity: '+r.id);fingerprints.set(r.id,hashRaw(r));for(const child of r.items??[])visit(child);};
 for(const p of archive.manifest.packs)for(const f of p.source.files){
  const bytes=fs.readFileSync(path.join(archiveRoot,f.file));
  if(createHash('sha256').update(bytes).digest('hex')!==f.sha256)throw Error('Archive checksum differs: '+f.file);
  for(const line of bytes.toString('utf8').trim().split('\n'))if(line)visit(JSON.parse(line));
 }
 if(fingerprints.size!==archive.docs.size)throw Error('Independent fingerprint census mismatch');
 archive.documentFingerprints=fingerprints;archive.integrityVerified=true;
 const result=crosscheckUnifiedReport(archive,JSON.parse(fs.readFileSync(input,'utf8')));
 fs.writeFileSync(dest,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({...result,issues:result.issues.slice(0,20)},null,2));
 if(result.issueCount)process.exitCode=1;
}
