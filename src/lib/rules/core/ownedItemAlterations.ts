import type {Predicate,RuleIssue} from './contracts';
import {evaluateRuntimePredicate,sourceOccurrenceId,type RuntimeContext,type SourceOccurrence} from './runtimeOwnership';
import {resolveContextualNumber,type ContextualNumber} from './contextualNumbers';
import {applyNumericAlteration,type NumericAlterationMode} from './numericAlterations';
import type {StampedRuntimeSource} from './reviewedRollProjection';

export type ItemKind='armor'|'shield'|'weapon';
export type ItemProperty='check-penalty'|'speed-penalty'|'dex-cap'|'runes-potency'|'damage-dice'|'range-increment'|'strength';
export type ItemValues=Readonly<Partial<Record<ItemProperty,number>>>;
export interface FreshItemBase{
 readonly ownerId:string;
 readonly itemId:string;
 readonly type:ItemKind;
 readonly provenance:'fresh-native'|'unknown'|'baked';
 readonly values:ItemValues;
}
export interface ItemTarget{
 readonly ownerId:string;
 readonly itemId:string;
 readonly type:ItemKind;
}
export interface OwnedItemAlteration{
 readonly occurrence:SourceOccurrence;
 readonly stamp:StampedRuntimeSource;
 /** Exact native item instance selected by a reviewed acquisition adapter. */
 readonly target:ItemTarget;
 readonly property:ItemProperty;
 readonly mode:NumericAlterationMode;
 readonly priority:number;
 readonly order:number;
 readonly value:number|ContextualNumber;
 readonly predicate?:Predicate;
 readonly ownership:'disjoint'|'native-owned'|'replacement-reviewed'|'unresolved';
}
export interface ItemAlterationTrace{
 readonly occurrenceId:string;readonly itemId:string;readonly property:ItemProperty;
 readonly before:number;readonly operand:number;readonly after:number;
}
export interface ItemProjection{
 readonly items:readonly FreshItemBase[];readonly trace:readonly ItemAlterationTrace[];
 readonly nativeOwnedOccurrenceIds:readonly string[];readonly issues:readonly RuleIssue[];
}
const policies:Readonly<Record<ItemProperty,{types:readonly ItemKind[];min:number;max:number;modes:readonly NumericAlterationMode[]}>>={
 'check-penalty':{types:['armor'],min:-100,max:0,modes:['add','subtract','remove','upgrade','downgrade','override']},
 'speed-penalty':{types:['armor','shield'],min:-100,max:0,modes:['add','subtract','remove','upgrade','downgrade','override']},
 'dex-cap':{types:['armor'],min:0,max:100,modes:['add','subtract','remove','upgrade','downgrade','override']},
 'runes-potency':{types:['weapon'],min:0,max:3,modes:['upgrade']},
 'damage-dice':{types:['weapon'],min:1,max:64,modes:['upgrade']},
 // Pinned upstream ItemAlteration handlers: only positive existing range
 // increments and explicit integer armor thresholds are supported here.
 'range-increment':{types:['weapon'],min:1,max:10000,modes:['add','multiply','override','remove','subtract']},
 'strength':{types:['armor'],min:-2,max:100,modes:['add','subtract','remove','upgrade','downgrade','override']},
};
const text=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
const hash=(x:unknown)=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const valid=(property:string,type:ItemKind,value:unknown):value is number=>{
 if(!Object.hasOwn(policies,property))return false;
 const p=policies[property as ItemProperty];
 return p.types.includes(type)&&typeof value==='number'&&Number.isSafeInteger(value)&&value>=p.min&&value<=p.max;
};
/** Atomic read-only projection of a complete trusted item inventory.
 * Recompute from original bases, never mutate item copies or infer ownership
 * from display names. An exact target binding is necessary even for upgrades. */
export function projectOwnedItemAlterations(ownerId:string,items:readonly FreshItemBase[],
 rows:readonly OwnedItemAlteration[],scopeFor:(item:FreshItemBase,row:OwnedItemAlteration)=>RuntimeContext|undefined,
 options:{allowReviewedReplacement?:boolean}={}):ItemProjection{
 const issues:RuleIssue[]=[],trace:ItemAlterationTrace[]=[],nativeOwnedOccurrenceIds:string[]=[];
 const fail=(code:string,ruleId:string,message:string)=>issues.push({code,ruleId,message});
 const reject=():ItemProjection=>({items,trace:[],nativeOwnedOccurrenceIds:[],issues});
 if(!text(ownerId)||items.length>4096||rows.length>4096||new Set(items.map(i=>i.itemId)).size!==items.length){
  fail('invalid-item-inventory',ownerId,'Complete unique native item instances required');return reject();
 }
 const byId=new Map(items.map(i=>[i.itemId,i]));
 const values=new Map<string,Partial<Record<ItemProperty,number>>>();
 for(const item of items){
  if(item.ownerId!==ownerId||!text(item.itemId)||!['weapon','armor','shield'].includes(item.type)||
    !Object.entries(item.values).every(([k,v])=>valid(k,item.type,v))){
   fail('invalid-item-base',item.itemId,'Invalid owner, item kind or typed base');continue;
  }
  values.set(item.itemId,{...item.values});
 }
 if(issues.length)return reject();
 const seen=new Set<string>(),ties=new Set<string>();
 const pending:{id:string;row:OwnedItemAlteration;operand:number}[]=[];
 for(const row of rows){
  const a=row.stamp.acquisition;
  if(a.ownerId!==ownerId)continue;
  let occurrenceId:string;
  try{occurrenceId=sourceOccurrenceId(row.occurrence,a);}catch{fail('invalid-item-source',row.occurrence.path,'Invalid occurrence');continue;}
  const id=JSON.stringify([occurrenceId,row.target.itemId]);
  if(seen.has(id)||row.stamp.revision!==row.occurrence.revision||!hash(row.stamp.fingerprint)){
   fail('invalid-item-source',id,'Duplicate or stale alteration stamp');continue;
  }
  seen.add(id);
  if(a.activation==='inactive')continue;
  if(a.activation!=='active'){fail('unknown-item-activation',id,'Unknown source activation');continue;}
  const item=byId.get(row.target.itemId);
  if(row.target.ownerId!==ownerId||!item||item.type!==row.target.type){
   fail('unbound-item-target',id,'Exact owned item instance required');continue;
  }
  if(row.ownership==='native-owned'){nativeOwnedOccurrenceIds.push(id);continue;}
  if(row.ownership!=='disjoint'&&!(row.ownership==='replacement-reviewed'&&options.allowReviewedReplacement===true)){
   fail('unresolved-item-ownership',id,'Disjoint or explicitly reviewed shadow replacement required');continue;
  }
  const property=row.property,policy=Object.hasOwn(policies,property)?policies[property]:undefined;
  if(item.provenance!=='fresh-native'||!policy||!policy.modes.includes(row.mode)||!valid(property,item.type,item.values[property])||
   !Number.isSafeInteger(row.priority)||!Number.isSafeInteger(row.order)||row.order<0){
   fail('unsupported-item-binding',id,'Fresh typed item base, supported mode and reviewed priority/order required');continue;
  }
  const scope=scopeFor(item,row);
  if(!scope||scope.context.actorId!==ownerId||scope.context.roll!==undefined||scope.context.targetIds.length||
   scope.itemInstanceId!==item.itemId){fail('unknown-item-context',id,'Exact owner and selected item context required');continue;}
  const bound={...scope,context:{...scope.context,source:row.occurrence.source}};
  const applicable=evaluateRuntimePredicate(row.predicate,bound);
  if(applicable===undefined){fail('unknown-item-predicate',id,'Predicate context incomplete');continue;}
  if(!applicable)continue;
  const operand=typeof row.value==='number'?{ok:true as const,value:row.value}:resolveContextualNumber(row.value,bound);
  if(!operand.ok||!Number.isSafeInteger(operand.value)||
   ((property==='runes-potency'||property==='damage-dice')&&!valid(property,item.type,operand.value))||
   (property==='strength'&&operand.value<=0)){
   fail('invalid-item-operand',id,'Invalid typed alteration operand');continue;
  }
  const tie=JSON.stringify([item.itemId,property,row.priority,row.order]);
  if(ties.has(tie)){fail('ambiguous-item-order',id,'Equal priority/property requires distinct reviewed order');continue;}
  ties.add(tie);pending.push({id,row,operand:operand.value});
 }
 if(issues.length)return reject();
 pending.sort((a,b)=>a.row.priority-b.row.priority||a.row.order-b.row.order||(a.id<b.id?-1:a.id>b.id?1:0));
 for(const {id,row,operand} of pending){
  const item=byId.get(row.target.itemId)!,v=values.get(item.itemId)!,before=v[row.property]!;
  let after:number;
  try{after=applyNumericAlteration(before,operand,row.mode);
   // Experimental penalty policies clamp only the sign; do not invent
   // further clamping for runes or unrelated numeric properties.
   if(row.property==='check-penalty'||row.property==='speed-penalty')after=Math.min(after,0);
   if(row.property==='dex-cap')after=Math.max(after,0);
   if(row.property==='strength')after=Math.max(after,-2);
  }catch{fail('invalid-item-result',id,'Invalid numeric result');return reject();}
  if(!valid(row.property,item.type,after)){fail('invalid-item-result',id,'Result outside reviewed property domain');return reject();}
  v[row.property]=after;trace.push({occurrenceId:id,itemId:item.itemId,property:row.property,before,operand,after});
 }
 return {items:items.map(i=>({...i,values:values.get(i.itemId)!})),trace,nativeOwnedOccurrenceIds:nativeOwnedOccurrenceIds.sort(),issues};
}
