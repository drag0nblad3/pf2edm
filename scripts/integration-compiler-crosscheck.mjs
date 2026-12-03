// Independently reconcile Agent B's review-only report against the pinned archive.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadArchive,resolveReference} from './foundry-content-automation.mjs';

const cmp=(a,b)=>a<b?-1:a>b?1:0;
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const canonical=x=>Array.isArray(x)?x.map(canonical):object(x)?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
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
 const addEdge=(id,sourceId,kind,at,value,ruleId=null)=>{
  const resolved=resolveReference(value,archive);
  expectedEdges.set(id,{id,sourceId,kind,path:at,reference:typeof value==='string'?value:null,status:resolved.status,targetId:resolved.targetId,reason:resolved.reason,ruleId});
 };
 for(const {record:r} of archive.rules){
  for(const [i,raw] of (r.system.rules??[]).entries()){
   const id=r.id+'/rule:'+i;
   expectedRows.set(id,{id,sourceId:r.id,index:i,key:typeof raw?.key==='string'?raw.key:'<malformed>',raw});
   if(!object(raw)||raw.ignored===true)continue;
   const add=(at,value,kind)=>addEdge(id+'/ref:'+JSON.stringify(at),r.id,kind,at,value,id);
   const walk=(v,at)=>{
    if(Array.isArray(v)){v.forEach((x,j)=>walk(x,[...at,j]));return;}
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
   if(raw.key==='ChoiceSet'&&Array.isArray(raw.choices))raw.choices.forEach((x,j)=>{if(typeof x==='string'&&x.startsWith('Compendium.'))add(['choices',j],x,'choice');});
  }
  if(!r.parentId&&['class','ancestry','heritage','background'].includes(r.type)){
   for(const [key,item] of Object.entries(r.system.items??{}))addEdge(r.id+'/progression:'+key,r.id,'progression',['system','items',key],item?.uuid);
  }
 }
 const group=(m,k,v)=>{const a=m.get(k)??[];a.push(v);m.set(k,a);};
 const expectedByDoc=new Map(),expectedByRule=new Map();
 for(const r of expectedRows.values())group(expectedByDoc,r.sourceId,r.id);
 for(const e of expectedEdges.values())if(e.ruleId)group(expectedByRule,e.ruleId,e.id);
 for(const [id,e] of edges){
  group(bySource,e.sourceId,id);
  if(!archive.docs.has(e.sourceId))issue('unknown-dependency-source',id,String(e.sourceId));
  if(e.status==='exact-source'&&!archive.docs.has(e.targetId))issue('invalid-exact-target',id,String(e.targetId));
  const expected=expectedEdges.get(id);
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
  totals:{archiveDocuments:archive.docs.size,archiveOccurrences:expectedRows.size,requiredReferencePaths:expectedEdges.size,reportedDependencies:edges.size,reviewDefinitions:defs.size},issueCount:issues.length,issues:issues.sort((a,b)=>cmp(a.id,b.id)||cmp(a.code,b.code)||cmp(a.detail,b.detail))};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [input,out]=process.argv.slice(2);
 if(!input||!out||process.argv.length!==4)throw Error('Usage: node scripts/integration-compiler-crosscheck.mjs <unified-report.json> <new-check-report.json>');
 const root=fileURLToPath(new URL('../',import.meta.url)),dest=path.resolve(out);
 if(['src','data'].some(d=>dest.startsWith(path.join(root,d)+path.sep)))throw Error('Refusing runtime/source output');
 const archive=loadArchive(path.join(root,'data/pf2e-source'));
 const result=crosscheckUnifiedReport(archive,JSON.parse(fs.readFileSync(input,'utf8')));
 fs.writeFileSync(dest,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({...result,issues:result.issues.slice(0,20)},null,2));
 if(result.issueCount)process.exitCode=1;
}
