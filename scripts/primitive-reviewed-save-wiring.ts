// Offline reviewed wiring handoff. Produce a paired catalog/admission
// staging bundle; never write production files or manufacture approvals.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {generateApprovedBasicSaveProfiles} from './primitive-reviewed-basic-save-profiles';
import {equalJson,isJson,isRecord} from '../src/lib/rules/core/predicates';
import {parseReviewedDirectSaveAdmissions} from '../src/lib/rules/integration/reviewedDirectSaveRanks';

type Profile=ReturnType<typeof generateApprovedBasicSaveProfiles>[number];
const same=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
const withoutFingerprint=(r:Record<string,unknown>)=>Object.fromEntries(Object.entries(r).filter(([k])=>k!=='primitiveReviewFingerprint'));
export function reconcileReviewedSaveWiring(catalog:unknown,admissions:unknown,profiles:readonly Profile[]){
 if(!isRecord(catalog)||!Array.isArray(catalog.records)||!isRecord(admissions)||!Array.isArray(admissions.records))throw Error('Malformed destination catalogs');
 parseReviewedDirectSaveAdmissions(admissions);
 const nextRecords=[...catalog.records],nextAdmissions=[...admissions.records];
 const report:{id:string;status:'unchanged'|'ready-to-stage'|'blocked';reason?:string;ranks:number[];additionalRanks?:number}[]=[];
 const identities=new Set<string>();
 for(const p of profiles){
  if(identities.has(p.id))throw Error('Duplicate independently reviewed profile '+p.id);
  identities.add(p.id);
  const ranks=Object.keys(p.ranks).map(Number).sort((a,b)=>a-b);
  const fail=(reason:string)=>report.push({id:p.id,status:'blocked',reason,ranks});
  const recordIndices=nextRecords.flatMap((r,i)=>isRecord(r)&&r.id===p.id?[i]:[]);
  const admissionIndices=nextAdmissions.flatMap((r,i)=>isRecord(r)&&r.id===p.id?[i]:[]);
  if(recordIndices.length>1||admissionIndices.length>1){fail('Ambiguous destination identity');continue;}
  if((catalog.variantRecords instanceof Array)&&catalog.variantRecords.some(r=>isRecord(r)&&r.id===p.id)){fail('Existing variant owner must be reconciled separately');continue;}
  const index=recordIndices[0],admissionIndex=admissionIndices[0];
  const old=nextRecords[index],prior=nextAdmissions[admissionIndex];
  if(prior!==undefined&&old===undefined){fail('Admission exists without canonical profile');continue;}
  if(old!==undefined){
   if(!isRecord(old)||!same(withoutFingerprint(old),withoutFingerprint(p))){fail('Existing canonical payload differs from independently reviewed translation');continue;}
   if(old.primitiveReviewFingerprint!==undefined&&old.primitiveReviewFingerprint!==p.primitiveReviewFingerprint){fail('Existing source fingerprint differs');continue;}
  }
  if(isRecord(prior)&&prior.kind==='primitive-reviewed-profile'&&prior.profileFingerprint!==p.primitiveReviewFingerprint){fail('Existing admission fingerprint differs');continue;}
  const oldRanks=isRecord(prior)&&Array.isArray(prior.ranks)?prior.ranks:[];
  if(oldRanks.some(n=>!ranks.includes(n))){fail('Existing admission contains ranks outside the approved profile');continue;}
  const admission={id:p.id,ranks,kind:'primitive-reviewed-profile',profileFingerprint:p.primitiveReviewFingerprint};
  if(same(old,p)&&same(prior,admission)){report.push({id:p.id,status:'unchanged',ranks,additionalRanks:0});continue;}
  if(index===undefined)nextRecords.push(p);else nextRecords[index]=p;
  if(admissionIndex===undefined)nextAdmissions.push(admission);else nextAdmissions[admissionIndex]=admission;
  report.push({id:p.id,status:'ready-to-stage',ranks,additionalRanks:ranks.filter(n=>!oldRanks.includes(n)).length});
 }
 const nextCatalog={...catalog,records:nextRecords},nextInventory={...admissions,records:nextAdmissions};
 parseReviewedDirectSaveAdmissions(nextInventory);
 return {catalog:nextCatalog,admissions:nextInventory,report};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const [,,mode,out]=process.argv;
 if(!(mode==='--check'&&!out)&&!(mode==='--stage'&&out))throw Error('Usage: bun scripts/primitive-reviewed-save-wiring.ts --check | --stage new-output-directory');
 const read=(p:string)=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
 const sources=new Map<string,unknown>(readFileSync(new URL('../data/pf2e-source/spells-001.jsonl',import.meta.url),'utf8').trim().split('\n').map(line=>{const s=JSON.parse(line);return [s.id,s];}));
 const catalog=read('../src/data/compendium/runtime-spell-save-rules.json'),admissions=read('../src/data/compendium/reviewed-direct-save-admission.json');
 const result=reconcileReviewedSaveWiring(catalog,admissions,generateApprovedBasicSaveProfiles(sources));
 const summary={schemaVersion:1,scope:'Independent reviewed fixed-cost save profiles; staging only, no production activation',profiles:result.report.length,ranks:result.report.reduce((n,r)=>n+r.ranks.length,0),unchanged:result.report.filter(r=>r.status==='unchanged').length,ready:result.report.filter(r=>r.status==='ready-to-stage').length,blocked:result.report.filter(r=>r.status==='blocked').length,report:result.report};
 console.log('REVIEWED_SAVE_WIRING '+JSON.stringify(summary));
 if(mode==='--check'){
  if(summary.ready||summary.blocked||!same(catalog,result.catalog)||!same(admissions,result.admissions))throw Error('Committed reviewed wiring differs from independent generator');
 }else{
  // Never partially stage a cohort with an unresolved collision.
  mkdirSync(out!);
  writeFileSync(join(out!,'report.json'),JSON.stringify(summary,null,2)+'\n',{flag:'wx'});
  if(summary.blocked)throw Error('Review blocked profiles before staging; see report.json');
  writeFileSync(join(out!,'runtime-spell-save-rules.json'),JSON.stringify(result.catalog,null,2)+'\n',{flag:'wx'});
  writeFileSync(join(out!,'reviewed-direct-save-admission.json'),JSON.stringify(result.admissions,null,2)+'\n',{flag:'wx'});
 }
}
