// Scoped individual probe ledger; diagnostic only, no gameplay imports.
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const canonical=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export function indexProbes(kind,report){
 const fail=(ok,msg)=>{if(!ok)throw Error(msg)};
 const classMap={hp:'hpChecks',rank:'rankChecks',projection:'projectionChecks','rank-skipped':'skippedSubclassSaveChecks'};
 const weaponMap={'weapon-projection':'weaponProjectionChecks','weapon-rank':'weaponChecks','weapon-skipped':'skipped','slot-projection':'slotProjectionChecks','initial-slots':'slotChecks','fighter-group':null,'restricted-observation':null};
 fail(kind==='class'||kind==='weapon-slot','Unknown kind');
 const mapping=kind==='class'?classMap:weaponMap;
 fail(report?.schemaVersion===1&&report.probeSchemaVersion===1&&Array.isArray(report.probes)&&/^[a-f0-9]{40}$/.test(report.revision)&&/^[a-f0-9]{40}$/.test(report.commit)&&typeof report.scope==='string','Missing probe ledger/provenance');
 const index=new Map(),counts=new Map();
 for(const p of report.probes){
  fail(p&&typeof p.id==='string'&&Object.hasOwn(mapping,p.kind)&&Array.isArray(p.sourceIds)&&p.sourceIds.length&&p.sourceIds.every(x=>typeof x==='string'&&x.length)&&Object.hasOwn(p,'expected')&&Object.hasOwn(p,'actual')&&['match','review','skipped'].includes(p.status),'Malformed probe');
  const id=JSON.parse(p.id);
  fail(Array.isArray(id)&&id.length>=3&&id[0]===p.sourceIds[0]&&Number.isInteger(id[1])&&id[1]>=1&&id[1]<=5&&id.slice(2).every(x=>typeof x==='string'&&x.length),'Malformed probe identity: '+p.id);
  fail(canonical(id)===p.id&&!index.has(p.id),'Duplicate/noncanonical probe: '+p.id);
  const skipped=p.kind.endsWith('skipped');
  fail(skipped===(p.status==='skipped'),'Invalid skip disposition: '+p.id);
  if(skipped)fail(p.expected===null&&p.actual===null&&typeof p.reason==='string'&&p.reason.length,'Skip must retain explicit reason');
  else if(p.kind==='fighter-group'){
   fail(Array.isArray(p.actual)&&p.actual.length===2&&p.actual.every(Number.isFinite),'Invalid fighter group result');
   fail(p.status===(p.actual.filter(x=>x>=6).length<=1?'match':'review'),'Invalid group disposition');
  }else if(p.kind==='restricted-observation')fail(p.status==='review','Restricted observation cannot certify execution');
  else fail(p.status===(canonical(p.expected)===canonical(p.actual)?'match':'review'),'Probe result/status mismatch: '+p.id);
  if(p.kind.endsWith('projection')||p.kind==='projection')fail(p.status==='match','Projection mismatch: '+p.id);
  index.set(p.id,p);counts.set(p.kind,(counts.get(p.kind)??0)+1);
 }
 for(const [k,field] of Object.entries(mapping))if(field!==null)fail(Number.isSafeInteger(report.summary?.[field])&&report.summary[field]===(counts.get(k)??0),'Probe census mismatch: '+k);
 fail(index.size>0,'Empty probe ledger');
 return index;
}
export function compareProbeLedgers(kind,baseline,candidate){
 const a=indexProbes(kind,baseline),b=indexProbes(kind,candidate);
 if(baseline.revision!==candidate.revision||baseline.scope!==candidate.scope)throw Error('Incomparable archive or scope');
 if(a.size!==b.size||[...a.keys()].some(k=>!b.has(k)))throw Error('Individual probe identity inventory changed');
 const changed=[],newReview=[],matchedAfterReview=[],projectionInputChanges=[];
 for(const [id,x] of a){
  const y=b.get(id);
  const transfer=x.kind==='projection'||x.kind.endsWith('-projection');
  const expectedChanged=canonical(x.expected)!==canonical(y.expected);
  if(x.kind!==y.kind||canonical(x.sourceIds)!==canonical(y.sourceIds)||(!transfer&&expectedChanged)||(x.status==='skipped'&&x.reason!==y.reason))throw Error('Probe oracle changed: '+id);
  // Transfer expectations come from each candidate's own sheet, not the
  // independent RAW oracle. Both reports must already prove exact transfer.
  if(transfer&&expectedChanged)projectionInputChanges.push(id);
  if(canonical(x.actual)!==canonical(y.actual)||x.status!==y.status||x.reason!==y.reason)changed.push({id,before:x,after:y});
  if(x.status==='match'&&y.status==='review')newReview.push(id);
  if(x.status==='review'&&y.status==='match')matchedAfterReview.push(id);
 }
 return {kind,revision:baseline.revision,baselineCommit:baseline.commit,candidateCommit:candidate.commit,summary:{probes:a.size,changed:changed.length,newReview:newReview.length,matchedAfterReview:matchedAfterReview.length},changed,newReview,matchedAfterReview,projectionInputChanges,limitation:'Scoped controlled-probe agreement only; no legal-build, source acquisition or whole-entry certification.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [kind,path,candidate,out]=process.argv.slice(2);
 const read=p=>JSON.parse(readFileSync(p,'utf8'));
 const report=read(path);
 if(candidate){if(!out)throw Error('Missing comparison output');const result=compareProbeLedgers(kind,report,read(candidate));writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(result.summary));if(result.newReview.length)process.exitCode=1;}
 else console.log('Validated '+indexProbes(kind,report).size+' individual '+kind+' probes');
}
