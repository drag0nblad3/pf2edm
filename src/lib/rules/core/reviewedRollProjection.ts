import type { RuleIssue, RuleSource, RuleTrace } from './contracts';
import { isPredicate } from './predicates';
import { collectDeferredContributions, projectOwnedModifiers, reconcileOwnedStatistic, sourceOccurrenceId,
  type RuntimeContribution, type ModifierProjection, type OwnedModifier, type RuntimeContext, type RuntimeSource, type SourceOccurrence, type StatisticBaseline, type StatisticReconciliation } from './runtimeOwnership';
import { projectOwnedRollOptions, rollOptionOutputs, type RollOptionPayload, type OwnedRollOption, type RuntimeToggle } from './runtimeRollOptions';
import type { NumericModifier } from '../resolution/modifiers';

/** Agent B's exact native-shape-review handoff. The candidate is not an
 * activation decision and carries no runtime ownership. */
export type NativeReviewHandoff =
 | {readonly status:'native-shape-review';readonly occurrence:SourceOccurrence;readonly modifier:OwnedModifier['modifier'];readonly reviewRequired:readonly string[]}
 | (RollOptionPayload & {readonly status:'native-shape-review';readonly occurrence:SourceOccurrence;readonly selectors:readonly string[];readonly predicate?:OwnedRollOption['predicate'];readonly reviewRequired:readonly string[]});
export interface StampedRuntimeSource {
 readonly acquisition:RuntimeSource;
 readonly revision:string;
 readonly fingerprint:string;
}
/** Trusted review artifact after complete root inventory/ownership review.
 * This adapter does not replace the coordinator's IntegrationRoot gate.
 * It never authorizes gameplay. Embedded/dependent roots are out of scope. */
export interface ReviewedStandaloneRoot {
 readonly source:RuleSource;
 readonly revision:string;
 readonly fingerprint:string;
 readonly reviewId:string;
 readonly inventory:readonly {id:string;rawFingerprint:string}[];
 readonly rows:readonly {
   id:string;rawFingerprint:string;
   disposition:'disabled'|'native-owned'|'disjoint';
   evidence:string;
   handoffs:readonly NativeReviewHandoff[];
 }[];
}
export interface ReviewedProducerInventory {
 readonly option:string;
 /** Exact applicable-scope producer instances, including inactive sources
  * supplied in the inventory; no inference from missing source documents. */
 readonly producerIds:readonly string[];
 readonly nativeCoverage:'known'|'no-native-producer';
}
export interface ReviewedRollProjection {
 readonly scope:RuntimeContext;
 readonly projection:ModifierProjection;
 readonly nativeOwnedOccurrenceIds:readonly string[];
 /** Preflight only; observed means deferred, not applied to gameplay. */
 readonly deferredTrace?:readonly RuleTrace[];
}
const nonempty=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
const hash=(x:unknown):x is string=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const unique=(xs:readonly string[])=>xs.every(nonempty)&&new Set(xs).size===xs.length;
function sameSource(a:RuleSource,b:RuleSource){
 return a.id===b.id&&a.origin===b.origin&&a.kind===b.kind&&a.name===b.name&&a.edition===b.edition;
}
function validRoot(root:ReviewedStandaloneRoot):string|undefined{
 if(!root||!nonempty(root.source?.id)||!nonempty(root.source.origin)||!nonempty(root.source.name)||!nonempty(root.revision)||!hash(root.fingerprint)||
   !nonempty(root.reviewId)||root.source.kind!=='feat'||!root.source.id.startsWith('feats:')||
   !Array.isArray(root.inventory)||!Array.isArray(root.rows)||!root.inventory.length||
   root.inventory.some(r=>!r)||root.rows.some(r=>!r)||!unique(root.inventory.map(r=>r.id))||!unique(root.rows.map(r=>r.id))||
   root.inventory.length!==root.rows.length)return 'Invalid or incomplete standalone feat root inventory';
 for(const row of root.rows){
   const index=root.inventory.find(r=>r.id===row.id);
   const suffix=row.id.slice(root.source.id.length);
   if(!row.id.startsWith(root.source.id+'/rule:')||!/^\/rule:(0|[1-9][0-9]*)$/.test(suffix)||
     !index||!hash(row.rawFingerprint)||index.rawFingerprint!==row.rawFingerprint||!nonempty(row.evidence)||
     !['disabled','native-owned','disjoint'].includes(row.disposition)||!Array.isArray(row.handoffs))return 'Stale or incomplete occurrence review';
   if(row.disposition!=='disjoint'){
     if(row.handoffs.length)return 'Native-owned or disabled occurrence cannot contribute a translated handoff';
     continue;
   }
   if(!row.handoffs.length)return 'Disjoint occurrence missing handoff';
   const selectors:string[]=[];
   for(const h of row.handoffs){
     if(!h||h.status!=='native-shape-review'||!h.occurrence||!h.occurrence.source||!sameSource(h.occurrence.source,root.source)||
       h.occurrence.revision!==root.revision||h.occurrence.path!=='system.rules.'+suffix.slice(6)||
       !Array.isArray(h.reviewRequired)||!h.reviewRequired.length||!h.reviewRequired.every(nonempty))return 'Handoff provenance mismatch';
     if('modifier'in h){
       if(!h.modifier||!h.modifier.source||h.modifier.id!==row.id||!sameSource(h.modifier.source,root.source)||!nonempty(h.modifier.selector)||
         !['item','status','circumstance','untyped'].includes(h.modifier.type)||
         (h.modifier.predicate!==undefined&&!isPredicate(h.modifier.predicate)))return 'Invalid modifier handoff';
       selectors.push(h.modifier.selector);
     }else{
       if(row.handoffs.length!==1||!nonempty(h.option)||!Array.isArray(h.selectors)||!h.selectors.length||!unique(h.selectors)||
         !rollOptionOutputs(h)||(h.predicate!==undefined&&!isPredicate(h.predicate)))return 'Invalid roll option handoff';
     }
   }
   if(!unique(selectors))return 'Duplicate concrete modifier selector';
 }
}
const issue=(code:string,ruleId:string,message:string):RuleIssue=>({code,ruleId,message});
/** Shadow-only end-to-end collection. Each input root is the independently
 * reviewed inventory of a standalone acquired feat, not a raw compiler
 * report. The caller owns completeness of the acquisition/producer census.
 * No live registry, persistence or combat state is changed. */
export function projectReviewedRoll(scope:RuntimeContext,acquisitions:readonly StampedRuntimeSource[],
 roots:readonly ReviewedStandaloneRoot[],producerInventory:readonly ReviewedProducerInventory[],
 toggles:readonly RuntimeToggle[]):ReviewedRollProjection{
 const issues:RuleIssue[]=[],nativeOwnedOccurrenceIds:string[]=[],modifiers:OwnedModifier[]=[],options:OwnedRollOption[]=[],contributions:RuntimeContribution[]=[];
 let deferredTrace:readonly RuleTrace[]|undefined;
 const fail=(code:string,id:string,message:string)=>issues.push(issue(code,id,message));
 const result=():ReviewedRollProjection=>({scope,projection:{candidates:[],issues},nativeOwnedOccurrenceIds:[],...(deferredTrace?{deferredTrace}:{})});
 const subject=scope.context.roll?.subjectId,selector=scope.context.roll?.selector;
 if(!nonempty(subject)||!nonempty(selector)||!scope.selectors.includes(selector)){fail('unbound-roll',scope.context.actionId,'Trusted roll scope required');return result();}
 const seen=new Set<string>();
 for(const row of acquisitions){
   const a=row.acquisition;
   if(a.ownerId!==subject)continue;
   if(!nonempty(a.instanceId)||seen.has(a.instanceId)){fail('duplicate-acquisition',a.instanceId,'Duplicate or invalid acquisition instance');continue;}
   seen.add(a.instanceId);
   if(a.kind!=='intrinsic'||!['active','inactive'].includes(a.activation)){fail('unsupported-acquisition',a.instanceId,'Only authoritative intrinsic feat sources supported');continue;}
   const matches=roots.filter(r=>r.source.id===a.documentId&&r.revision===row.revision&&r.fingerprint===row.fingerprint);
   if(matches.length!==1){fail('missing-root-review',a.documentId,'Exact unique reviewed root required');continue;}
   const root=matches[0];
   const invalid=validRoot(root);
   if(invalid){fail('invalid-root-review',root.source.id,invalid);continue;}
   for(const entry of root.rows){
     if(entry.disposition==='native-owned'){
       if(a.activation==='active')nativeOwnedOccurrenceIds.push(sourceOccurrenceId({source:root.source,revision:root.revision,path:'system.rules.'+entry.id.slice(entry.id.lastIndexOf(':')+1)},a));
       continue;
     }
     if(entry.disposition==='disabled')continue;
     for(const h of entry.handoffs){
       const shared={phase:'before-roll' as const,priority:0,occurrence:{...h.occurrence,fingerprint:entry.rawFingerprint},
         acquisition:a,ownership:'disjoint' as const};
       if('modifier'in h){
         // The reviewed handoff authorizes a concrete roll selector only.
         // Do not broaden review to other aliases merely because they match.
         if(h.modifier.selector===selector){
           modifiers.push({occurrence:h.occurrence,acquisition:a,modifier:h.modifier,ownership:'disjoint'});
           contributions.push({...shared,kind:'modifier',scope:{domain:'roll',selectors:[h.modifier.selector],ownerRole:'subject'},
             predicate:h.modifier.predicate,payload:{type:h.modifier.type,value:h.modifier.value}});
         }
       }else if(h.selectors.some(s=>scope.selectors.includes(s))){
         options.push({occurrence:h.occurrence,acquisition:a,option:h.option,selectors:h.selectors,predicate:h.predicate,toggle:h.toggle,suboptions:h.suboptions,ownership:'disjoint'});
         contributions.push({...shared,kind:'roll-option',scope:{domain:'roll',selectors:h.selectors,ownerRole:'subject'},
           predicate:h.predicate,payload:{option:h.option,toggle:h.toggle,...(h.suboptions===undefined?{}:{suboptions:h.suboptions})}});
       }
     }
   }
 }
 if(!unique(producerInventory.map(p=>p.option)))fail('invalid-producer-inventory',scope.context.actionId,'Duplicate or malformed option inventory');
 for(const p of producerInventory){
   const actual=options.filter(o=>rollOptionOutputs(o)?.includes(p.option)).map(o=>sourceOccurrenceId(o.occurrence,o.acquisition)).sort();
   if(!unique(p.producerIds)||JSON.stringify([...p.producerIds].sort())!==JSON.stringify(actual)||
     (p.nativeCoverage==='known'?!scope.knownOptions.includes(p.option):
       p.nativeCoverage!=='no-native-producer'||scope.context.options.includes(p.option))){
     fail('incomplete-producer-inventory',p.option,'Producer occurrence census or native option coverage differs');
   }
 }
 if(options.some(o=>rollOptionOutputs(o)?.some(output=>!producerInventory.some(p=>p.option===output))))fail('unreviewed-option-output',scope.context.actionId,'Option producer missing from reviewed census');
 if(issues.length)return result();
 // Census includes inactive reviewed acquisitions; common preflight selects
 // the actual phase/owner/item scope without granting compiler authority.
 const collected=collectDeferredContributions({phase:'before-roll',scope,subjectId:subject,domains:{}},contributions);
 deferredTrace=collected.trace;
 if(collected.issues.length){issues.push(...collected.issues);return result();}
 const modifierById=new Map(modifiers.map(m=>[sourceOccurrenceId(m.occurrence,m.acquisition),m]));
 const optionById=new Map(options.map(o=>[sourceOccurrenceId(o.occurrence,o.acquisition),o]));
 const selectedModifiers:OwnedModifier[]=[],selectedOptions:OwnedRollOption[]=[];
 for(const deferred of collected.deferred){
   if(deferred.row.kind==='modifier'){
     const modifier=modifierById.get(deferred.id);
     if(!modifier){fail('missing-native-projection',deferred.id,'Reviewed modifier payload missing');continue;}
     selectedModifiers.push(modifier);
   }else if(deferred.row.kind==='roll-option'){
     const option=optionById.get(deferred.id);
     if(!option){fail('missing-native-projection',deferred.id,'Reviewed roll option payload missing');continue;}
     selectedOptions.push(option);
   }else fail('unsupported-contribution-kind',deferred.id,'No reviewed native projector');
 }
 if(issues.length)return result();
 const projected=projectOwnedRollOptions(scope,selectedOptions,producerInventory.map(p=>p.option),toggles);
 if(projected.issues.length){issues.push(...projected.issues);return result();}
 const projection=projectOwnedModifiers(projected.scope,selectedModifiers);
 if(projection.issues.length){issues.push(...projection.issues);return result();}
 return {scope:projected.scope,projection,nativeOwnedOccurrenceIds:nativeOwnedOccurrenceIds.sort(),deferredTrace};
}
/** Compare against the unchanged native resolution; never commit this total.
 * Native candidates must be the complete current trace (not winners only). */
export function shadowReviewedStatistic(baseline:StatisticBaseline,currentNative:readonly NumericModifier[],
 observedNativeTotal:number,reviewed:ReviewedRollProjection):
 {readonly native:StatisticReconciliation;readonly shadow:StatisticReconciliation;readonly matchesNative:boolean}{
 const native=reconcileOwnedStatistic(baseline,currentNative,{candidates:[],issues:[]});
 const matchesNative=native.ok&&native.total===observedNativeTotal;
 const shadow=matchesNative?reconcileOwnedStatistic(baseline,currentNative,reviewed.projection):{ok:false as const,reason:'native-baseline-parity-failed'};
 return {native,shadow,matchesNative};
}
