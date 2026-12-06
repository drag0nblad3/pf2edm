// Deterministic source evidence IDs for the existing multi-entry binder.
// They identify translated evidence, not independently reviewed mechanics.
// Do not infer entry ownership, execution, equivalence or complete inventory.
import {createHash} from 'node:crypto';
const sha=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
export function sourceEntryEvidence(row,clauses){
 const evidence=[],seen=new Set();
 const put=(id,lane,status,locator)=>{if(seen.has(id))throw Error('Duplicate source entry evidence '+id);seen.add(id);evidence.push({id,lane,status,locator});};
 const prefix=row.id+'/evidence:';
 // Layer + original span + normalized scope pins base, glossary, materialized
 // rank modes and explicit patch text separately. Ordinal distinguishes
 // identical repeated source occurrences in the same exact record.
 for(const [index,c] of clauses.entries()){
  const locator={index,clauseKey:c.clauseKey??null,start:c.start??null,end:c.end??null,scope:c.scope??{}};
  put(prefix+'prose:'+index+':'+sha(locator).slice(0,16),'prose',c.status,locator);
 }
 for(const [index,r] of (row.structuredRuleReview??[]).entries()){
  const id=r.id??row.id+'/rule:'+index;
  put(id,'structured-rule',r.status,{index:r.index??index,key:r.key??null,rawFingerprint:r.sourceFingerprint??null});
 }
 for(const [index,o] of (row.operations??[]).entries()){
  // Raw structured rule declaration and prose-signal are evidence already
  // represented by the exact structured occurrence or source text.
  if(/^system\.rules\.\d+$/.test(o.evidence??'')||o.status==='hypothesis')continue;
  put(prefix+'declaration:'+index,'declaration',o.status,{index,path:o.evidence??null,primitive:o.primitive??null});
 }
 for(const [index,p] of (row.profiles??[]).entries())
  put(prefix+'profile:'+index,'rank-profile',p.status,{index,rank:p.rank??null,overlayId:p.overlayId??null});
 for(const [index,r] of (row.sourceDependencies??[]).entries())
  put(prefix+'dependency:'+index,'dependency',r.disabled?'disabled':'review-required',{index,referenceId:r.id??null,targetId:r.targetId??null});
 for(const [index,l] of (row.rankSource?.layers??[]).entries())
  put(prefix+'rank-source:'+index,'rank-source','review-required',{index,kind:l.kind??null,key:l.key??null});
 if(row.strikeSource)put(prefix+'strike','strike','review-required',{path:'strikeSource'});
 for(const [index,l] of (row.localizationLinks??[]).entries())
  put(prefix+'localization:'+index,'localization','review-required',{index,key:l.key??null});
 const supporting=evidence.filter(e=>e.status==='disabled'||e.lane==='rank-profile'||e.lane==='prose'&&['descriptive','structural'].includes(e.status));
 const supportIds=new Set(supporting.map(e=>e.id));
 return {schemaVersion:1,mechanicalEvidenceIds:evidence.filter(e=>!supportIds.has(e.id)).map(e=>e.id),supportingEvidenceIds:[...supportIds],sourceId:row.id,sourceFingerprint:row.sourceFingerprint??null,inventoryComplete:false,evidenceIds:evidence.map(e=>e.id),evidence};
}
