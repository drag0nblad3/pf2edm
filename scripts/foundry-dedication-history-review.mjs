// A bounded first-dedication historical evidence contract. Review-only:
// inputs must come from a future independently trusted acquisition adapter.
// A passing fixture is not a sourceLink, approval, or proof of legal access.
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const hash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const text=x=>typeof x==='string'&&x.trim().length>0;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const sameSource=(a,b)=>a&&b&&['documentId','revision','fingerprint','archiveFingerprint'].every(k=>a[k]===b[k]);
const validSource=s=>obj(s)&&text(s.documentId)&&text(s.revision)&&hash(s.fingerprint)&&hash(s.archiveFingerprint);
const readiness=()=>({runtimeBound:false,executable:false,verified:false});
export function reviewFirstDedicationRequest(record,request){
 const issues=new Set(),add=code=>issues.add(code);
 if(!record||record.status!=='bounded-prerequisite-fixture-review'||!validSource(record.source)||!record.printing?.ownMatch||!hash(record.printing.compactFingerprint)||!Array.isArray(record.clauses)||record.clauses.some(c=>c.shape?.kind==='unresolved'))add('unsupported-dedication-source');
 if(!obj(request)||!obj(request.before)||!obj(request.slot))return {status:'blocked-history-review',issues:['missing-historical-request'],readiness:readiness()};
 const b=request.before,s=request.slot;
 if(!sameSource(record?.source,request.source)||record?.printing?.compactFingerprint!==request.compactFingerprint)add('stale-source-or-printing');
 if(!text(request.ownerId)||request.ownerId!==b.ownerId||request.ownerId!==s.ownerId)add('owner-mismatch');
 if(!text(request.acquisitionId)||!text(b.snapshotId)||!text(s.slotId)||!Number.isSafeInteger(request.sequence)||request.sequence<1||b.sequence!==request.sequence-1)add('missing-pre-acquisition-sequence');
 if(b.provenance!=='reviewed-historical-fixture'||b.complete!==true||!Array.isArray(b.owned)||!Array.isArray(b.usedSlotIds))add('incomplete-historical-evidence');
 if(!Number.isSafeInteger(b.level)||b.level<1||b.level>5||s.level!==b.level||s.level<record?.level)add('invalid-historical-slot-level');
 if(s.kind!=='ordinary-class'||!text(s.slotId)||s.available!==true||s.restriction!==null)add('unreviewed-slot-policy');
 if(!Array.isArray(b.usedSlotIds)||new Set(b.usedSlotIds).size!==b.usedSlotIds.length||b.usedSlotIds.some(x=>!text(x))||b.usedSlotIds.includes(s.slotId))add('slot-already-used-or-unknown');
 // Scope intentionally excludes Free Archetype, later dedications, and
 // bonus grants; an empty history must be explicitly certified as complete.
 if(b.variant!=='ordinary-only')add('unreviewed-variant');
 if(!Array.isArray(b.owned)||b.owned.some(x=>!validSource(x.source)||!text(x.acquisitionId)||!Number.isSafeInteger(x.sequence)||x.sequence<1||x.sequence>=request.sequence||typeof x.dedication!=='boolean'))add('invalid-owned-history');
 const owned=Array.isArray(b.owned)?b.owned:[];
 if(new Set(owned.map(x=>x?.acquisitionId)).size!==owned.length||owned.some(x=>x?.acquisitionId===request.acquisitionId))add('duplicate-acquisition');
 if(owned.some(x=>x?.source?.documentId===record?.source?.documentId))add('already-owned-source');
 if(owned.some(x=>x?.dedication===true))add('prior-dedication-lock-review-required');
 // Rarity/access isn't resolved by a successful proficiency check.
 if(b.access?.status!=='fixture-reviewed'||!sameSource(b.access?.source,record?.source))add('unreviewed-access');
 for(const c of record?.clauses??[]){
  const q=c.shape;
  if(q.kind==='skill-rank-all'){
   for(const k of q.skills){
    const v=Object.hasOwn(b.skills??{},k)?b.skills[k]:undefined;
    if(![0,2,4,6,8].includes(v))add('unknown-skill:'+k);
    else if(v<q.minRank)add('unmet-skill:'+k);
   }
  }else if(q.kind==='attribute-minimum'){
   const v=Object.hasOwn(b.attributes??{},q.attribute)?b.attributes[q.attribute]:undefined;
   if(!Number.isSafeInteger(v))add('unknown-attribute:'+q.attribute);
   else if(v<q.minimum)add('unmet-attribute:'+q.attribute);
  }else if(q.kind==='exact-feat-printing-required'){
   const matches=owned.filter(x=>sameSource(x?.source,q.source)&&x.compactFingerprint===q.printing.compactFingerprint);
   if(matches.length!==1)add('missing-exact-prerequisite:'+q.source.documentId);
  }else add('unsupported-prerequisite');
 }
 const list=[...issues].sort(cmp);
 return {status:list.length?'blocked-history-review':'first-dedication-history-fixture-candidate',issues:list,
  ...(list.length?{}:{evidence:{source:record.source,compactFingerprint:request.compactFingerprint,ownerId:request.ownerId,snapshotId:b.snapshotId,slotId:s.slotId,sequence:request.sequence,acquisitionId:request.acquisitionId}}),
  requires:['independent-source-and-access-review','authoritative-historical-snapshot','trusted-slot-materialization','dedication-history-completeness','native-provider-ownership','independent-verification'],readiness:readiness()};
}
export function firstDedicationFixtureRequest(record){
 const ownerId='fixture:owner',source=record.source,owned=[],skills={},attributes={};
 for(const c of record.clauses){
  const q=c.shape;
  if(q.kind==='skill-rank-all')for(const k of q.skills)skills[k]=Math.max(skills[k]??0,q.minRank);
  if(q.kind==='attribute-minimum')attributes[q.attribute]=q.minimum;
  if(q.kind==='exact-feat-printing-required')owned.push({source:q.source,compactFingerprint:q.printing.compactFingerprint,acquisitionId:'fixture:prerequisite:'+owned.length,sequence:owned.length+1,dedication:false});
 }
 const sequence=owned.length+1;
 return {source,compactFingerprint:record.printing.compactFingerprint,ownerId,acquisitionId:'fixture:dedication:'+record.id,sequence,
  slot:{ownerId,slotId:'fixture:class-slot:'+record.level,level:record.level,kind:'ordinary-class',restriction:null,available:true},
  before:{ownerId,level:record.level,snapshotId:'fixture:before:'+record.id,sequence:sequence-1,provenance:'reviewed-historical-fixture',complete:true,variant:'ordinary-only',owned,usedSlotIds:[],skills,attributes,access:{status:'fixture-reviewed',source}}};
}
