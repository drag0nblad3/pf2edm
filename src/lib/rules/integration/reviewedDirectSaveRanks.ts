import data from '../../../data/compendium/reviewed-direct-save-admission.json';

/** Independent source/rank admission is data, not a runtime routing switch.
 * Canonical full profile comparison, acquisition and actual target/payment
 * authorization remain with the existing native gateway. A generated
 * primitive profile must match the fingerprint in its approved record. */
type Admission={readonly id:string;readonly ranks:readonly number[];readonly kind:'legacy-reviewed-profile'}|
 {readonly id:string;readonly ranks:readonly number[];readonly kind:'primitive-reviewed-profile';readonly profileFingerprint:string};
const record=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
export function parseReviewedDirectSaveAdmissions(value:unknown):ReadonlyMap<string,Admission>{
 if(!record(value)||Object.keys(value).length!==2||value.schemaVersion!==1||!Array.isArray(value.records))throw Error('Invalid direct-save admission inventory');
 const byId=new Map<string,Admission>();
 for(const row of value.records){
  if(!record(row)||typeof row.id!=='string'||!/^spells:[A-Za-z0-9]+$/.test(row.id)||byId.has(row.id)||
   !Array.isArray(row.ranks)||!row.ranks.length||row.ranks.some(n=>!Number.isSafeInteger(n)||n<1||n>10)||new Set(row.ranks).size!==row.ranks.length)
   throw Error('Invalid or duplicate direct-save source/rank admission');
  if(row.kind==='legacy-reviewed-profile'&&Object.keys(row).length===3){
   byId.set(row.id,{id:row.id,ranks:[...row.ranks],kind:row.kind});continue;
  }
  if(row.kind==='primitive-reviewed-profile'&&Object.keys(row).length===4&&typeof row.profileFingerprint==='string'&&/^[a-f0-9]{64}$/.test(row.profileFingerprint)){
   byId.set(row.id,{id:row.id,ranks:[...row.ranks],kind:row.kind,profileFingerprint:row.profileFingerprint});continue;
  }
  throw Error('Invalid direct-save profile provenance');
 }
 return byId;
}
export function directSaveAdmissionMatches(admissions:ReadonlyMap<string,Admission>,id:string,rank:number,profileFingerprint?:string):boolean{
 const row=admissions.get(id);
 return !!row&&row.ranks.includes(rank)&&(row.kind==='primitive-reviewed-profile'?row.profileFingerprint===profileFingerprint:profileFingerprint===undefined);
}
const admissions=parseReviewedDirectSaveAdmissions(data);
export const reviewedAtomicDirectSaveRanks:Readonly<Record<string,readonly number[]>>=Object.fromEntries([...admissions].map(([id,row])=>[id,row.ranks]));
export function reviewedDirectSaveProfileAdmitted(id:string,rank:number,fingerprint?:string):boolean{
 return directSaveAdmissionMatches(admissions,id,rank,fingerprint);
}
