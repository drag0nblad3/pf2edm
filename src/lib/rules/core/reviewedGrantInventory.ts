import type { FeatRuleChoice } from '../../../types/pf2e';
import type { Predicate, RuleIssue, RuleSource } from './contracts';
import { evaluateRuntimePredicate, type RuntimeContext, type RuntimeSource } from './runtimeOwnership';
import { isPredicate, isRecord } from './predicates';
import type { StampedRuntimeSource } from './reviewedRollProjection';
import type { AcquiredChoice } from '../integration/reviewedChoiceSelections';
import { expandGrantGraph, type GrantSource } from '../imports/grantGraph';

export interface ReviewedGrantTarget {
 readonly documentId:string;
 readonly fingerprint:string;
 /** Exact or independently adjudicated compiler dependency edge, not a name. */
 readonly referenceId:string;
 readonly identity:'exact-id'|'reviewed-name'|'upstream-compiled-name';
}
export interface ReviewedChoiceAlternative {
 readonly value:FeatRuleChoice['value'];
 readonly target?:ReviewedGrantTarget;
 readonly predicate?:Predicate;
}
/** This is a bounded reviewed cohort, not a search over every source printing.
 * The compiler supplies exact candidate identities; only the native local
 * adapter may supply their matching typed metadata. */
export interface ReviewedFeatCatalogFilter {
 readonly kind:'reviewed-feat-cohort';
 readonly revision:string;
 readonly candidates:readonly {target:ReviewedGrantTarget;predicate?:Predicate}[];
 readonly categories?:readonly string[];
 readonly allTraits?:readonly string[];
 readonly anyTraits?:readonly string[];
 readonly excludedTraits?:readonly string[];
 readonly rarities?:readonly ('common'|'uncommon'|'rare'|'unique')[];
 readonly minLevel?:number;
 readonly maxLevel?:number|'actor-level';
}
/** A typed query over the native owned weapon snapshot, not over all
 * physical inventory or arbitrary Foundry owned-item queries. */
export interface ReviewedOwnedWeaponFilter {
 readonly kind:'owned-weapon-cohort';
 readonly revision:string;
 readonly categories?:readonly ('simple'|'martial'|'advanced')[];
 readonly attackMode?:'melee'|'ranged';
 readonly allTraits?:readonly string[];
 readonly anyTraits?:readonly string[];
 readonly excludedTraits?:readonly string[];
}
export type ReviewedCatalogFilter=ReviewedFeatCatalogFilter|ReviewedOwnedWeaponFilter;
export type ReviewedChoiceDefinition = {
 readonly occurrenceId:string;
 readonly rawFingerprint:string;
 readonly flag:string;
 readonly predicate?:Predicate;
 readonly allowNoSelection?:boolean;
} & (
 | {readonly alternatives:readonly ReviewedChoiceAlternative[];readonly catalogFilter?:never}
 | {readonly catalogFilter:ReviewedCatalogFilter;readonly alternatives?:never}
);
export type ReviewedCatalogChoiceResolver = (filter:ReviewedCatalogFilter,level:number,revision:string,occurrenceId:string)=>
 {readonly alternatives:readonly ReviewedChoiceAlternative[];readonly issues:readonly RuleIssue[]};
/** Literal, reviewed same-item ChoiceSet flag and value from a granting edge.
 * Dynamic injections and arbitrary Foundry queries are not supported here. */
export interface ReviewedGrantPreselection {
 readonly flag:string;
 readonly value:FeatRuleChoice['value'];
}
export interface ReviewedGrantSelection extends ReviewedGrantPreselection {
 readonly occurrenceId:string;
 readonly rawFingerprint:string;
}
export interface ReviewedGrantEdge {
 readonly occurrenceId:string;
 readonly rawFingerprint:string;
 readonly minLevel:number;
 /** For non-rule progression entries only: exact compiler system.items
  * relationship path and matching /progression:key identity. */
 readonly sourcePath?:readonly ['system','items',string];
 /** Only derived, nonduplicate ownership is supported. Explicit manual
  * deletion, detachment, reassignment and copy semantics are not modeled. */
 readonly lifecycle:'derived-cascade-no-duplicates';
 readonly target:ReviewedGrantTarget|{choiceOccurrenceId:string};
 readonly preselectChoices?:readonly ReviewedGrantPreselection[];
 /** Only reviewed reevaluating predicates; one-time historical grants need a separate lifecycle policy. */
 readonly predicate?:Predicate;
}
export interface ReviewedGrantDocument {
 readonly source:RuleSource;
 readonly revision:string;
 readonly fingerprint:string;
 readonly reviewId:string;
 /** Independently reviewed inventory, including non-rule relationships. */
 readonly inventoryComplete:true;
 readonly choices:readonly ReviewedChoiceDefinition[];
 readonly edges:readonly ReviewedGrantEdge[];
}
export interface GrantOwnershipPath {
 readonly acquisitionId:string;
 readonly documents:readonly string[];
 /** Immutable grant occurrences for every hop, in root-to-target order. */
 readonly occurrences:readonly string[];
}
export interface ReviewedGrantedSource extends StampedRuntimeSource {
 readonly paths:readonly GrantOwnershipPath[];
 /** Validated choices of the derived item, not arbitrary saved flags. */
 readonly choiceSelections?:readonly ReviewedGrantSelection[];
}
export interface ReviewedRootSelections {
 readonly stamp:StampedRuntimeSource;
 readonly selections:readonly ReviewedGrantSelection[];
}
export interface ReviewedGrantInventory {
 readonly grants:readonly ReviewedGrantedSource[];
 /** Exact active root decisions, not inactive saved hints or actor flags. */
 readonly rootSelections?:readonly ReviewedRootSelections[];
 /** Inactive reviewed sources after explicit combined suppression. Retain
  * acquisition identity; consumers must not execute them. */
 readonly suppressedSources?:readonly StampedRuntimeSource[];
 /** Complete intrinsic activation inventory when suppression is requested. */
 readonly rootSources?:readonly StampedRuntimeSource[];
 readonly issues:readonly RuleIssue[];
}
const text=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
const hash=(x:unknown):x is string=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const unique=(xs:readonly string[])=>xs.every(text)&&new Set(xs).size===xs.length;
const scalar=(v:unknown):v is FeatRuleChoice['value']=>text(v)||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v);
const validPreselections=(v:unknown):v is readonly ReviewedGrantPreselection[]=>Array.isArray(v)&&
 Array.from(v).every(p=>isRecord(p)&&Object.keys(p).length===2&&text(p.flag)&&scalar(p.value))&&
 unique(v.map(p=>p.flag));
const sortedPreselections=(v:readonly ReviewedGrantPreselection[])=>[...v].sort((a,b)=>a.flag.localeCompare(b.flag));
const selectionKey=(v:readonly ReviewedGrantPreselection[])=>JSON.stringify(sortedPreselections(v).map(p=>[p.flag,p.value]));
const occurrence=(id:string,doc:string)=>text(id)&&id.startsWith(doc+'/rule:')&&/^(0|[1-9][0-9]*)$/.test(id.slice(doc.length+6));
const progressionKey=(key:unknown):key is string=>typeof key==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(key)&&!['__proto__','constructor','prototype'].includes(key);
const progressionOwner=(doc:string)=>/^(classes|ancestries|heritages):[A-Za-z0-9]+$/.test(doc);
export function validGrantPathOccurrence(id:string,doc:string):boolean{
 if(occurrence(id,doc))return true;
 const prefix=doc+'/progression:';
 return text(id)&&progressionOwner(doc)&&id.startsWith(prefix)&&progressionKey(id.slice(prefix.length));
}
function validProgressionPath(edge:ReviewedGrantEdge,doc:RuleSource):boolean{
 if(edge.sourcePath===undefined)return occurrence(edge.occurrenceId,doc.id);
 const p=edge.sourcePath;
 return Array.isArray(p)&&p.length===3&&p[0]==='system'&&p[1]==='items'&&progressionKey(p[2])&&
  progressionOwner(doc.id)&&((doc.id.startsWith('classes:')&&doc.kind==='class')||(!doc.id.startsWith('classes:')&&doc.kind==='ancestry'))&&
  edge.occurrenceId===doc.id+'/progression:'+p[2]&&
  !('choiceOccurrenceId'in edge.target)&&edge.target.referenceId===edge.occurrenceId&&
  /^(class-features|ancestry-features|feats):[A-Za-z0-9]+$/.test(edge.target.documentId)&&
  edge.predicate===undefined&&edge.preselectChoices===undefined;
}
const onlyKeys=(value:unknown,keys:readonly string[]):boolean=>isRecord(value)&&Object.keys(value).every(k=>keys.includes(k));
const validTarget=(t:ReviewedGrantTarget)=>onlyKeys(t,['documentId','fingerprint','referenceId','identity'])&&text(t.documentId)&&hash(t.fingerprint)&&text(t.referenceId)&&
 ['exact-id','reviewed-name','upstream-compiled-name'].includes(t.identity);
const validEdgeTarget=(target:ReviewedGrantEdge['target'])=>isRecord(target)&&
 ('choiceOccurrenceId'in target?Object.keys(target).length===1&&text(target.choiceOccurrenceId):validTarget(target));
/** An ancestry or heritage is an ancestry-kind source; class features can
 * be class-kind or feat-kind. Native action documents use the basic kind.
 * Effects, physical inventory and spells need their own owner contracts. */
function graphKind(source:RuleSource):GrantSource['kind']|undefined{
 switch(source.kind){
  case 'class':return 'class';
  case 'feat':return 'feat';
  case 'ancestry':return 'ancestry';
  case 'basic':return source.id.startsWith('actions:')?'action':undefined;
  default:return undefined;
 }
}
function validAlternatives(value:unknown,allowEmpty=false):value is readonly ReviewedChoiceAlternative[]{
 if(!Array.isArray(value)||(!allowEmpty&&!value.length)||value.length>4096)return false;
 const seen=new Set<string>();
 for(const v of value as unknown[]){
  if(!isRecord(v)||Object.keys(v).some(k=>!['value','target','predicate'].includes(k))||!scalar(v.value)||
    (v.target!==undefined&&(!isRecord(v.target)||!validTarget(v.target as unknown as ReviewedGrantTarget)))||
    (v.predicate!==undefined&&!isPredicate(v.predicate)))return false;
  const key=JSON.stringify(v.value);
  if(seen.has(key))return false;
  seen.add(key);
 }
 return true;
}
/** Recompute the narrow, reviewed grant projection through the existing native
 * grant graph. Each root is expanded independently so per-acquisition choices
 * cannot leak across duplicate roots. Shared derived targets retain identity
 * until their last path disappears. No mutations, grants to inventory, or
 * activation; unresolved dependencies block the whole projection. */
export function projectReviewedGrantInventory(ownerId:string,level:number,roots:readonly StampedRuntimeSource[],
 choices:readonly AcquiredChoice[],catalog:readonly ReviewedGrantDocument[],scope?:RuntimeContext,resolveCatalogChoice?:ReviewedCatalogChoiceResolver):ReviewedGrantInventory{
 const issues:RuleIssue[]=[];
 const fail=(code:string,ruleId:string,message:string)=>issues.push({code,ruleId,message});
 const reject=():ReviewedGrantInventory=>({grants:[],issues});
 if(!text(ownerId)||!Number.isSafeInteger(level)||level<1||level>20||
   !Array.isArray(catalog)||catalog.length>4096||
   Array.from(catalog).some(d=>!isRecord(d)||!isRecord(d.source)||!text(d.source.id))||
   !unique(catalog.map(d=>d.source.id))||!Array.isArray(roots)||roots.length>4096||
   Array.from(roots).some(r=>!isRecord(r)||!isRecord(r.acquisition)||!text(r.acquisition.ownerId))||
   !Array.isArray(choices)||choices.length>4096||
   Array.from(choices).some(c=>!isRecord(c)||!text(c.ownerId))){
  fail('invalid-grant-inventory',ownerId,'Exact owner, level and unique reviewed catalog required');return reject();
 }
 // The optional scope is a trusted native acquisition snapshot, never a request
 // or a saved hint. It cannot be borrowed from another actor, item or live roll.
 if(scope&&(scope.context.actorId!==ownerId||scope.context.targetIds.length!==0||scope.context.roll!==undefined||
   scope.context.instance!==undefined||scope.context.parentActionId!==undefined||scope.itemInstanceId!==undefined||
   (Object.hasOwn(scope.context.facts,'self:level')&&scope.context.facts['self:level']!==level))){
  fail('invalid-grant-context',ownerId,'Current actor-only acquisition context required');return reject();
 }
 const boundScope=(source:RuleSource):RuntimeContext=>({
   selectors:scope?.selectors??[],knownOptions:scope?.knownOptions??[],completeTraits:scope?.completeTraits??[],
   context:{actorId:ownerId,targetIds:[],source,actionId:'character-acquisition',
     options:scope?.context.options??[],traits:scope?.context.traits??{},facts:{...scope?.context.facts,'self:level':level}}
 });
 const applies=(predicate:Predicate|undefined,source:RuleSource,ruleId:string):boolean|undefined=>{
  if(predicate===undefined)return true;
  const result=evaluateRuntimePredicate(predicate,boundScope(source));
  if(result===undefined)fail('unknown-grant-predicate',ruleId,'Malformed or incomplete acquisition predicate context');
  return result;
 };
 const byId=new Map<string,ReviewedGrantDocument>(catalog.map(d=>[d.source.id,d]));
 const acquired=new Map<string,{doc:ReviewedGrantDocument;paths:GrantOwnershipPath[];selections:readonly ReviewedGrantSelection[]}>();
 const rootSelections:ReviewedRootSelections[]=[];
 const seen=new Set<string>();
 const activeRoots=(roots as readonly StampedRuntimeSource[]).filter(r=>r.acquisition.ownerId===ownerId&&r.acquisition.activation==='active');
 if(!unique(activeRoots.map(r=>r.acquisition.documentId))){
  fail('duplicate-root-document',ownerId,'Repeated acquired document semantics need separate review');return reject();
 }
 for(const stamp of roots as readonly StampedRuntimeSource[]){
  const a=stamp.acquisition;
  if(a.ownerId!==ownerId)continue;
  if(!text(a.instanceId)||!text(a.documentId)||seen.has(a.instanceId)||a.kind!=='intrinsic'||!['active','inactive'].includes(a.activation)){
   fail('invalid-grant-root',a.instanceId,'Invalid, duplicate or unresolved intrinsic acquisition');continue;
  }
  seen.add(a.instanceId);
  if(a.activation==='inactive')continue;
  const root=byId.get(a.documentId);
  if(!root||root.revision!==stamp.revision||root.fingerprint!==stamp.fingerprint){
   fail('stale-grant-root',a.documentId,'Exact acquired document stamp required');continue;
  }
  const rootChoices=(choices as readonly AcquiredChoice[]).filter(c=>c.ownerId===ownerId&&c.acquisitionId===a.instanceId);
  const incoming=new Map<string,readonly ReviewedGrantPreselection[]>();
  const selectionsByDocument=new Map<string,readonly ReviewedGrantSelection[]>();
  const graph=new Map<string,GrantSource>();
  const queue=[root.source.id];
  for(let i=0;i<queue.length;i++){
   const id=queue[i];if(graph.has(id))continue;
   const doc=byId.get(id);
   if(!doc||doc.revision!==stamp.revision||!hash(doc.fingerprint)||!text(doc.reviewId)||doc.inventoryComplete!==true||
     !text(doc.source.origin)||!text(doc.source.name)||!graphKind(doc.source)||
     !Array.isArray(doc.edges)||!Array.isArray(doc.choices)||doc.edges.length>4096||doc.choices.length>4096||
     Array.from(doc.edges).some(e=>!onlyKeys(e,['occurrenceId','rawFingerprint','minLevel','lifecycle','target','preselectChoices','predicate','sourcePath']))||
     Array.from(doc.choices).some(c=>!onlyKeys(c,['occurrenceId','rawFingerprint','flag','predicate','allowNoSelection','alternatives','catalogFilter']))||
     !unique([...(doc.edges as readonly ReviewedGrantEdge[]).map(e=>e.occurrenceId),...(doc.choices as readonly ReviewedChoiceDefinition[]).map(c=>c.occurrenceId)])||
     !unique((doc.choices as readonly ReviewedChoiceDefinition[]).map(c=>c.flag))){
    fail('invalid-grant-document',id,'Complete pinned reviewed grant document required');break;
   }
   const definitions:readonly ReviewedChoiceDefinition[]=doc.choices;
   const isRoot=id===a.documentId;
   const preset=incoming.get(id)??[];
   if(isRoot&&preset.length){
    fail('grant-cycle',id,'A grant cannot preselect choices on its own acquired root');break;
   }
   if(isRoot?(!unique(rootChoices.map(c=>c.occurrenceId))||rootChoices.some(c=>!definitions.some(d=>d.occurrenceId===c.occurrenceId))):
      preset.some(p=>!definitions.some(c=>c.flag===p.flag))){
    fail('incomplete-grant-choices',id,'Duplicate or unbound reviewed selection');break;
   }
   const resolved=new Map<string,ReviewedGrantTarget|undefined>();
   const selections:ReviewedGrantSelection[]=[];
   for(const choice of definitions){
    const selected=isRoot?rootChoices.find(c=>c.occurrenceId===choice.occurrenceId):undefined;
    const preselected=isRoot?undefined:preset.find(c=>c.flag===choice.flag);
    if(!occurrence(choice.occurrenceId,id)||!hash(choice.rawFingerprint)||
      (choice.allowNoSelection!==undefined&&typeof choice.allowNoSelection!=='boolean')||
      (choice.predicate!==undefined&&!isPredicate(choice.predicate))||
      (selected!==undefined&&(selected.documentId!==id||selected.rawFingerprint!==choice.rawFingerprint||!scalar(selected.value)))){
     fail('invalid-grant-choice',choice.occurrenceId,'Exact reviewed choice definition and decision required');continue;
    }
    let alternatives=choice.alternatives;
    if(choice.catalogFilter!==undefined){
     if(alternatives!==undefined||!resolveCatalogChoice){
      fail('unbound-catalog-choice',choice.occurrenceId,'Catalog choice needs its exclusive local reviewed resolver');continue;
     }
     const result=resolveCatalogChoice(choice.catalogFilter,level,doc.revision,choice.occurrenceId);
     if(result.issues.length){issues.push(...result.issues);continue;}
     alternatives=result.alternatives;
    }
    if(!validAlternatives(alternatives,choice.catalogFilter!==undefined)){
     fail('invalid-grant-choice',choice.occurrenceId,'Exact reviewed choice alternatives required');continue;
    }
    const active=applies(choice.predicate,doc.source,choice.occurrenceId);
    if(active!==true)continue;
    if(!selected&&!preselected){
     if(choice.allowNoSelection===true)continue;
     fail(isRoot?'incomplete-grant-choices':'nested-choice-unsupported',choice.occurrenceId,
      'Active required choice has no confirmed selection');continue;
    }
    const value=selected?.value??preselected?.value;
    const match=alternatives.find(v=>v.value===value);
    if(!match){fail('invalid-grant-choice-value',choice.occurrenceId,'Selection is not a currently eligible exact alternative');continue;}
    const eligible=applies(match.predicate,doc.source,choice.occurrenceId);
    if(eligible===undefined)continue;
    if(!eligible){fail('ineligible-grant-choice',choice.occurrenceId,'Selected alternative no longer meets its reviewed predicate');continue;}
    resolved.set(choice.occurrenceId,match.target);
    selections.push({flag:choice.flag,occurrenceId:choice.occurrenceId,rawFingerprint:choice.rawFingerprint,value:match.value});
   }
   selectionsByDocument.set(id,selections.sort((a,b)=>a.occurrenceId.localeCompare(b.occurrenceId)));
   if(isRoot&&selections.length)rootSelections.push({stamp,selections});
   const edges:GrantSource['grants'][number][]=[];
   for(const edge of doc.edges as readonly ReviewedGrantEdge[]){
    if(!validEdgeTarget(edge.target)||!validProgressionPath(edge,doc.source)||!hash(edge.rawFingerprint)||
      !Number.isSafeInteger(edge.minLevel)||edge.minLevel<0||edge.minLevel>20||
      edge.lifecycle!=='derived-cascade-no-duplicates'||
      (edge.preselectChoices!==undefined&&!validPreselections(edge.preselectChoices))||
      (edge.predicate!==undefined&&!isPredicate(edge.predicate))){
     fail('unsupported-grant-edge',edge.occurrenceId,'Only reviewed literal, level/predicate-gated derived grants supported');continue;
    }
    const choiceId='choiceOccurrenceId'in edge.target?edge.target.choiceOccurrenceId:undefined;
    if(choiceId!==undefined&&!definitions.some(c=>c.occurrenceId===choiceId)){
     fail('unbound-grant-target',edge.occurrenceId,'Referenced choice occurrence does not exist on this item');continue;
    }
    // Validate direct literal provenance even for an inactive grant. A
    // suppressed choice-dependent edge need not manufacture a target.
    const active=level>=edge.minLevel?applies(edge.predicate,doc.source,edge.occurrenceId):false;
    if(choiceId!==undefined&&active!==true)continue;
    const target='choiceOccurrenceId'in edge.target?resolved.get(edge.target.choiceOccurrenceId):edge.target;
    if(!target||!validTarget(target)){
     fail('unbound-grant-target',edge.occurrenceId,'Active grant requires a pinned direct target or selected exact reference');continue;
    }
    const targetDoc=byId.get(target.documentId);
    if(!targetDoc||targetDoc.fingerprint!==target.fingerprint||targetDoc.revision!==stamp.revision){
     fail('stale-grant-target',edge.occurrenceId,'Target revision or fingerprint mismatch');continue;
    }
    if(active===true){
     if(edges.some(e=>e.targetId===target.documentId)){
      fail('duplicate-grant-target',edge.occurrenceId,'Multiple same-parent grant occurrences require explicit semantics');continue;
     }
     const nextSelections=edge.preselectChoices??[];
     const previous=incoming.get(target.documentId);
     if(previous&&selectionKey(previous)!==selectionKey(nextSelections)){
      fail('conflicting-grant-preselection',edge.occurrenceId,'Nonduplicate grant target has conflicting choice preselections');continue;
     }
     if(target.documentId===a.documentId&&nextSelections.length){
      fail('grant-cycle',edge.occurrenceId,'A grant cannot preselect its acquired root');continue;
     }
     incoming.set(target.documentId,sortedPreselections(nextSelections));
     edges.push({id:edge.occurrenceId,targetId:target.documentId,minLevel:edge.minLevel});
     if(queue.length>=4096){fail('grant-budget',id,'Grant expansion exceeds reviewed bound');break;}
     queue.push(target.documentId);
    }
   }
   graph.set(id,{id,name:doc.source.name,source:doc.source,kind:graphKind(doc.source)!,grants:edges});
   if(issues.length)break;
  }
  if(issues.length)continue;
  try{
   const expanded=expandGrantGraph(ownerId,[{sourceId:a.documentId,level}],[...graph.values()]);
   issues.push(...expanded.issues);
   for(const grant of expanded.grants){
    if(grant.sourceId===a.documentId)continue;
    if(activeRoots.some(r=>r.acquisition.documentId===grant.sourceId)){
     fail('intrinsic-grant-overlap',grant.sourceId,'Already acquired target requires native overlap review');continue;
    }
    const selections=selectionsByDocument.get(grant.sourceId)??[];
    const entry:{doc:ReviewedGrantDocument;paths:GrantOwnershipPath[];selections:readonly ReviewedGrantSelection[]}=acquired.get(grant.sourceId)??{doc:byId.get(grant.sourceId)!,paths:[],selections};
    if(selectionKey(entry.selections)!==selectionKey(selections)){
     fail('conflicting-grant-preselection',grant.sourceId,'Independent roots disagree on choices of one nonduplicate target');continue;
    }
    for(const documents of grant.paths){
     const occurrences:string[]=[];
     for(let i=1;i<documents.length;i++){
      const matches=graph.get(documents[i-1])?.grants.filter(e=>e.targetId===documents[i])??[];
      if(matches.length!==1){
       fail('ambiguous-grant-path',grant.sourceId,'Every ownership hop requires one exact reviewed grant occurrence');break;
      }
      occurrences.push(matches[0].id);
     }
     if(occurrences.length===documents.length-1)entry.paths.push({acquisitionId:a.instanceId,documents,occurrences});
    }
    acquired.set(grant.sourceId,entry);
   }
  }catch(e){fail('grant-expansion-failed',a.documentId,e instanceof Error?e.message:String(e));}
 }
 if(choices.some(c=>c.ownerId===ownerId&&!activeRoots.some(r=>r.acquisition.instanceId===c.acquisitionId&&r.acquisition.documentId===c.documentId)))
  fail('orphan-grant-choice',ownerId,'Choice has no active reviewed acquisition');
 if(issues.length)return reject();
 return {issues,...(rootSelections.length?{rootSelections:rootSelections.sort((a,b)=>a.stamp.acquisition.instanceId.localeCompare(b.stamp.acquisition.instanceId))}:{}),grants:[...acquired].sort(([a],[b])=>a.localeCompare(b)).map(([id,{doc,paths,selections}])=>({
   acquisition:{ownerId,instanceId:JSON.stringify(['reviewed-grant',ownerId,id]),documentId:id,kind:'grant',activation:'active'} as RuntimeSource,
   revision:doc.revision,fingerprint:doc.fingerprint,paths:paths.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))),
   ...(selections.length?{choiceSelections:selections}:{}),
 }))};
}
