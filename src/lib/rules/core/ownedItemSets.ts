import type {Predicate,RuleIssue} from './contracts';
import {evaluateRuntimePredicate,sourceOccurrenceId,type RuntimeContext,type SourceOccurrence} from './runtimeOwnership';
import type {StampedRuntimeSource} from './reviewedRollProjection';
import {normalizeTrait,normalizeTraits,traitCapabilities,type TraitScope} from '../traits/traitRegistry';

export interface ItemSetBase {
 readonly ownerId:string; readonly itemId:string; readonly scope:TraitScope;
 readonly provenance:'fresh-native'|'unknown'|'baked';
 readonly traits:readonly string[]; readonly otherTags:readonly string[];
}
export interface OwnedItemSetMutation {
 readonly occurrence:SourceOccurrence; readonly stamp:StampedRuntimeSource;
 readonly target:Pick<ItemSetBase,'ownerId'|'itemId'|'scope'>;
 readonly property:'traits'|'other-tags'; readonly mode:'add'|'remove'; readonly token:string;
 readonly priority:number; readonly order:number; readonly predicate?:Predicate;
 readonly ownership:'disjoint'|'native-owned'|'unresolved';
}
export interface ItemSetTrace {
 readonly occurrenceId:string;readonly itemId:string;readonly property:'traits'|'other-tags';
 readonly token:string;readonly mode:'add'|'remove';readonly changed:boolean;
}
const text=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
const token=(x:unknown):x is string=>typeof x==='string'&&/^[a-z0-9][a-z0-9-]*$/.test(x);
const hash=(x:unknown)=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const scopes:readonly TraitScope[]=['weapon','item','action','spell','effect','feat','creature'];
const traitKey=(raw:string,scope:TraitScope)=>{
 const t=normalizeTrait(raw,scope);
 return t.status==='recognized'?JSON.stringify([t.id,t.parameter??null]):undefined;
};
const sorted=(a:Iterable<string>)=>[...a].sort();
/** Membership projection only. Rebuild from the complete explicit base on
 * each call; never store implied traits or use the projected set as a base.
 * Capability descriptions are inventory, not dispatch authorization. */
export function projectOwnedItemSets(ownerId:string,items:readonly ItemSetBase[],
 rows:readonly OwnedItemSetMutation[],scopeFor:(item:ItemSetBase,row:OwnedItemSetMutation)=>RuntimeContext|undefined){
 const issues:RuleIssue[]=[],trace:ItemSetTrace[]=[],nativeOwnedOccurrenceIds:string[]=[];
 const fail=(code:string,ruleId:string,message:string)=>issues.push({code,ruleId,message});
 const reject=()=>({items,trace:[] as ItemSetTrace[],nativeOwnedOccurrenceIds:[] as string[],issues});
 if(!text(ownerId)||items.length>4096||rows.length>4096||new Set(items.map(i=>i.itemId)).size!==items.length){
  fail('invalid-set-inventory',ownerId,'Complete unique item inventory required');return reject();
 }
 const byId=new Map(items.map(i=>[i.itemId,i]));
 const state=new Map<string,{traits:string[];otherTags:string[]}>();
 for(const i of items){
  if(i.ownerId!==ownerId||!text(i.itemId)||!scopes.includes(i.scope)||
    !Array.isArray(i.traits)||!i.traits.every(text)||!Array.isArray(i.otherTags)||!i.otherTags.every(token)||
    new Set(i.otherTags).size!==i.otherTags.length||new Set(i.traits).size!==i.traits.length){
   fail('invalid-set-base',i.itemId,'Malformed owner, scope or explicit membership');continue;
  }
  state.set(i.itemId,{traits:[...i.traits],otherTags:[...i.otherTags]});
 }
 if(issues.length)return reject();
 const seen=new Set<string>(),ties=new Set<string>();
 const pending:{id:string;row:OwnedItemSetMutation}[]=[];
 for(const row of rows){
  const a=row.stamp.acquisition;
  if(a.ownerId!==ownerId)continue;
  let id:string;
  try{id=JSON.stringify([sourceOccurrenceId(row.occurrence,a),row.target.itemId]);}
  catch{fail('invalid-set-source',row.occurrence.path,'Invalid source occurrence');continue;}
  if(seen.has(id)||row.stamp.revision!==row.occurrence.revision||!hash(row.stamp.fingerprint)){
   fail('invalid-set-source',id,'Duplicate or stale source');continue;
  }
  seen.add(id);
  if(a.activation==='inactive')continue;
  if(a.activation!=='active'){fail('unknown-set-activation',id,'Activation not proven');continue;}
  const item=byId.get(row.target.itemId);
  if(!item||row.target.ownerId!==ownerId||row.target.scope!==item.scope){
   fail('unbound-set-target',id,'Exact owned item and scope required');continue;
  }
  if(row.ownership==='native-owned'){nativeOwnedOccurrenceIds.push(id);continue;}
  if(row.ownership!=='disjoint'||item.provenance!=='fresh-native'||
    !['traits','other-tags'].includes(row.property)||!['add','remove'].includes(row.mode)||!token(row.token)||
    !Number.isSafeInteger(row.priority)||!Number.isSafeInteger(row.order)||row.order<0){
   fail('unsupported-set-binding',id,'Reviewed disjoint mutation and fresh base required');continue;
  }
  if(row.property==='traits'&&(!traitKey(row.token,item.scope)||normalizeTraits(item.traits,item.scope).conflicts.length)){
   fail('unresolved-trait-membership',id,'Recognized scoped token and unambiguous base required');continue;
  }
  const scope=scopeFor(item,row);
  if(!scope||scope.context.actorId!==ownerId||scope.context.roll!==undefined||
    scope.context.targetIds.length||scope.itemInstanceId!==item.itemId){
   fail('unknown-set-context',id,'Exact owner and item context required');continue;
  }
  const applies=evaluateRuntimePredicate(row.predicate,{...scope,context:{...scope.context,source:row.occurrence.source}});
  if(applies===undefined){fail('unknown-set-predicate',id,'Predicate facts incomplete');continue;}
  if(!applies)continue;
  const tie=JSON.stringify([item.itemId,row.property,row.priority,row.order]);
  if(ties.has(tie)){fail('ambiguous-set-order',id,'Explicit distinct order required');continue;}
  ties.add(tie);pending.push({id,row});
 }
 if(issues.length)return reject();
 pending.sort((a,b)=>a.row.priority-b.row.priority||a.row.order-b.row.order||(a.id<b.id?-1:a.id>b.id?1:0));
 for(const {id,row} of pending){
  const i=byId.get(row.target.itemId)!,s=state.get(i.itemId)!;
  const field=row.property==='traits'?'traits':'otherTags';
  const values=s[field];
  // Explicit aliases of the same recognized parameter denote one membership.
  // Unknown original tokens are preserved, not normalized into new mechanics.
  const key=row.property==='traits'?traitKey(row.token,i.scope):row.token;
  const matches=(v:string)=>(row.property==='traits'?traitKey(v,i.scope):v)===key;
  const present=values.some(matches);
  if(row.mode==='add'&&!present)values.push(row.token);
  if(row.mode==='remove'&&present)s[field]=values.filter(v=>!matches(v));
  if(row.property==='traits'&&normalizeTraits(s.traits,i.scope).conflicts.length){
   fail('conflicting-trait-result',id,'Mutation creates ambiguous trait parameters');return reject();
  }
  trace.push({occurrenceId:id,itemId:i.itemId,property:row.property,token:row.token,mode:row.mode,changed:row.mode==='add'?!present:present});
 }
 return {items:items.map(i=>({...i,...state.get(i.itemId)!})),trace,nativeOwnedOccurrenceIds:sorted(nativeOwnedOccurrenceIds),issues};
}
/** Recompute scoped capability inventory including implications. No new
 * action, effect or permission is emitted from a trait token alone. */
export function itemTraitCapabilityInventory(item:ItemSetBase){
 return traitCapabilities(normalizeTraits(item.traits,item.scope));
}
export interface ReviewedTagOption {
 readonly token:string;readonly option:string;readonly scope:TraitScope;
}
/** Only an externally reviewed exact mapping may produce a known option.
 * No guessed namespaces, absent-item facts, or automatic lexical joins. */
export function projectReviewedTagOptions(item:ItemSetBase,mappings:readonly ReviewedTagOption[]){
 const issues:RuleIssue[]=[];
 const knownOptions:string[]=[],options:string[]=[];
 if(item.provenance!=='fresh-native'||!Array.isArray(item.otherTags)||!item.otherTags.every(token)||new Set(item.otherTags).size!==item.otherTags.length){
  return {knownOptions,options,issues:[{code:'unknown-tag-base',ruleId:item.itemId,message:'Complete explicit tag set required'}]};
 }
 const used=new Set<string>();
 for(const m of mappings){
  if(!token(m.token)||!text(m.option)||m.scope!==item.scope||used.has(m.option)){
   issues.push({code:'invalid-tag-option-map',ruleId:item.itemId,message:'Exact scoped unique option mapping required'});continue;
  }
  used.add(m.option);knownOptions.push(m.option);
  if(item.otherTags.includes(m.token))options.push(m.option);
 }
 return issues.length?{knownOptions:[],options:[],issues}:{knownOptions:sorted(knownOptions),options:sorted(options),issues};
}
