import type { RuleIssue,RuleSource } from './contracts';
import type { AcquiredChoice } from '../integration/reviewedChoiceSelections';
import { sourceOccurrenceId } from './runtimeOwnership';
import type { StampedRuntimeSource } from './reviewedRollProjection';
import { reviewedDerivedSlot, type ReviewedDerivedBinding, type OwnedDerivedAlteration } from './ownedDerivedAlterations';

/** Reviewed root census. The compiler supplies source/occurrence fingerprints
 * and literal fields; a separate reviewer must establish complete sibling
 * inventory, path/phase/priority mapping and native replacement ownership. */
export interface ReviewedDerivedRoot {
 readonly source:RuleSource;
 readonly revision:string;
 readonly fingerprint:string;
 readonly reviewId:string;
 readonly inventory:readonly {id:string;rawFingerprint:string}[];
 readonly rows:readonly ReviewedDerivedRow[];
}
type RowIdentity={readonly id:string;readonly rawFingerprint:string;readonly evidence:string};
type DerivedBindingInput=Omit<ReviewedDerivedBinding,'sourcePath'|'slot'>&{
 readonly path:{readonly literal:string}|{readonly choiceOccurrenceId:string;readonly injectedPath:string};
};
export type ReviewedDerivedRow=RowIdentity&(
 | {readonly disposition:'disabled'}
 | {readonly disposition:'native-owned';readonly nativeScope:'outside-derived-slots'}
 | {readonly disposition:'choice';readonly flag:string;readonly alternatives:readonly string[]}
 | {readonly disposition:'disjoint'|'replacement-reviewed';readonly binding:DerivedBindingInput});
const hash=(x:unknown)=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const text=(x:unknown)=>typeof x==='string'&&x.trim().length>0;
const unique=(xs:readonly string[])=>xs.every(text)&&new Set(xs).size===xs.length;
const ruleIndex=(id:string,doc:string):string|undefined=>{
 if(!id.startsWith(doc+'/rule:'))return;
 const index=id.slice(doc.length+6);return /^(0|[1-9][0-9]*)$/.test(index)?index:undefined;
};
/** Strict review-to-runtime adapter for literal paths and explicit same-item
 * ChoiceSet paths. Never resolve arbitrary injected strings or default flags. */
export function bindReviewedDerivedRoots(ownerId:string,stamps:readonly StampedRuntimeSource[],choices:readonly AcquiredChoice[],
 roots:readonly ReviewedDerivedRoot[]):{rows:readonly OwnedDerivedAlteration[];nativeOwnedOccurrenceIds:readonly string[];issues:readonly RuleIssue[]}{
 const issues:RuleIssue[]=[],rows:OwnedDerivedAlteration[]=[],nativeOwnedOccurrenceIds:string[]=[];
 const fail=(code:string,ruleId:string,message:string)=>issues.push({code,ruleId,message});
 if(!text(ownerId)||!unique(roots.map(r=>r.source.id))){
  fail('invalid-derived-root',ownerId,'Exact owner and unique reviewed roots required');return {rows:[],nativeOwnedOccurrenceIds:[],issues};
 }
 const byId=new Map(roots.map(r=>[r.source.id,r]));
 const instances=new Set<string>(),documents=new Set<string>();
 for(const stamp of stamps){
  const a=stamp.acquisition;
  if(a.ownerId!==ownerId)continue;
  if(instances.has(a.instanceId)){fail('duplicate-derived-root',a.documentId,'Duplicate acquisition');continue;}
  instances.add(a.instanceId);
  if(a.activation==='inactive')continue;
  if(documents.has(a.documentId)){fail('duplicate-derived-document',a.documentId,'Repeated acquired document requires separate ownership semantics');continue;}
  documents.add(a.documentId);
  const root=byId.get(a.documentId);
  if(a.activation!=='active'||!root||root.source.kind!=='feat'||!root.source.id.startsWith('feats:')||
    !text(root.source.origin)||!text(root.reviewId)||root.revision!==stamp.revision||root.fingerprint!==stamp.fingerprint||!hash(root.fingerprint)||
    !root.inventory.length||!unique(root.inventory.map(i=>i.id))||!unique(root.rows.map(r=>r.id))||
    root.inventory.length!==root.rows.length){
   fail('incomplete-derived-root',a.documentId,'Active acquisition and complete pinned reviewed root required');continue;
  }
  const selected=choices.filter(c=>c.ownerId===ownerId&&c.acquisitionId===a.instanceId);
  const choiceRows=root.rows.filter((r):r is Extract<ReviewedDerivedRow,{disposition:'choice'}>=>r.disposition==='choice');
  if(!unique(choiceRows.map(c=>c.flag))||selected.length!==choiceRows.length||!unique(selected.map(c=>c.occurrenceId))){
   fail('incomplete-derived-choices',a.documentId,'Every explicit reviewed choice needs one decision');continue;
  }
  const byChoice=new Map<string,string>();
  for(const row of root.rows){
   const index=ruleIndex(row.id,a.documentId),inventory=root.inventory.find(i=>i.id===row.id);
   if(index===undefined||!inventory||!hash(row.rawFingerprint)||inventory.rawFingerprint!==row.rawFingerprint||!text(row.evidence)){
    fail('stale-derived-occurrence',row.id,'Exact source occurrence review required');continue;
   }
   if(row.disposition==='native-owned'){
    if(row.nativeScope!=='outside-derived-slots'||'binding'in row){fail('unresolved-native-derived-overlap',row.id,'Native-owned sibling must be reviewed outside projected slots');continue;}
    try{nativeOwnedOccurrenceIds.push(sourceOccurrenceId({source:root.source,revision:root.revision,path:'system.rules.'+index},a));}
    catch{fail('invalid-derived-source',row.id,'Invalid native-owned occurrence provenance');}
   }
   if(row.disposition==='disabled'&&'binding'in row)fail('invalid-disabled-derived-row',row.id,'Disabled occurrence cannot carry an active binding');
   if(row.disposition==='choice'){
    const s=selected.find(c=>c.occurrenceId===row.id);
    if(!/^[A-Za-z0-9_-]+$/.test(row.flag)||!row.alternatives.length||!unique(row.alternatives)||
      !s||s.documentId!==a.documentId||s.rawFingerprint!==row.rawFingerprint||typeof s.value!=='string'||
      !row.alternatives.includes(s.value)){
     fail('invalid-derived-choice',row.id,'Exact reviewed choice alternative required');continue;
    }
    byChoice.set(row.id,s.value);
   }
  }
  for(const row of root.rows){
   if(row.disposition==='choice'||row.disposition==='disabled'||row.disposition==='native-owned')continue;
   if(!Object.hasOwn(row,'binding')){fail('invalid-derived-disposition',row.id,'Unsupported occurrence disposition');continue;}
   const {path,...binding}=row.binding;
   let resolved:string|undefined;
   if('literal'in path)resolved=path.literal;
   else{
    const producer=choiceRows.find(c=>c.id===path.choiceOccurrenceId);
    if(producer&&(path.injectedPath===`{item|flags.system.rulesSelections.${producer.flag}}`||
      path.injectedPath===`{item|flags.pf2e.rulesSelections.${producer.flag}}`))
     resolved=byChoice.get(producer.id);
   }
   const slot=resolved===undefined?undefined:reviewedDerivedSlot(resolved);
   if(!resolved||!slot){fail('unsupported-derived-path',row.id,'No exact typed native path binding');continue;}
   rows.push({occurrence:{source:root.source,revision:root.revision,path:'system.rules.'+ruleIndex(row.id,a.documentId)},
    stamp,binding:{...binding,sourcePath:resolved,slot},ownership:row.disposition});
  }
 }
 if(choices.some(c=>c.ownerId===ownerId&&!stamps.some(s=>s.acquisition.ownerId===ownerId&&s.acquisition.activation==='active'&&
   s.acquisition.instanceId===c.acquisitionId&&s.acquisition.documentId===c.documentId)))
  fail('orphan-derived-choice',ownerId,'Unowned choice decision');
 return {rows:issues.length?[]:rows,nativeOwnedOccurrenceIds:issues.length?[]:nativeOwnedOccurrenceIds.sort(),issues};
}
