import type {Predicate,RuleIssue} from './contracts';
import {evaluateRuntimePredicate,sourceOccurrenceId,type RuntimeContext,type SourceOccurrence} from './runtimeOwnership';
import {resolveContextualNumber,type ContextualNumber} from './contextualNumbers';
import {applyNumericAlteration,type NumericAlterationMode} from './numericAlterations';
import type {StampedRuntimeSource} from './reviewedRollProjection';

export type ItemKind='armor'|'shield'|'weapon';
export type ItemProperty='check-penalty'|'speed-penalty'|'dex-cap'|'runes-potency'|'damage-dice'|'range-increment'|'strength'|'damage-dice-faces'|'ac-bonus'|'capacity'|'hp-max';
export type ItemValues=Readonly<Partial<Record<ItemProperty,number>>>;
export interface PhysicalItemState {
 readonly equipped:boolean;
 readonly invested:boolean;
 readonly handsHeld:0|1|2;
}
export type PhysicalItemRequirement='equipped'|'invested'|'held';
export interface FreshItemBase{
 readonly ownerId:string;
 readonly itemId:string;
 readonly type:ItemKind;
 readonly provenance:'fresh-native'|'unknown'|'baked';
 readonly values:ItemValues;
 /** Authoritative current physical state; absent is unknown. */
 readonly physicalState?:PhysicalItemState;
 /** Explicit armor potency already included in the fresh prepared AC bonus. */
 readonly armorPotency?:0|1|2|3;
 /** Explicit complete two-hand damage trait observation. Null means absent,
  * not unknown. Only supplied from a fresh, unmodified weapon base. */
 readonly weaponDamageProfile?:{readonly twoHandFaces:number|null};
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
 /** Reviewed source/target restrictions, independent of the selected item predicate. */
 readonly physicalRequirements?:{readonly source?:PhysicalItemRequirement;readonly target?:PhysicalItemRequirement;readonly sameItem?:boolean};
 readonly property:ItemProperty;
 readonly mode:NumericAlterationMode;
 readonly priority:number;
 readonly order:number;
 readonly value:number|ContextualNumber|null;
 readonly predicate?:Predicate;
 readonly ownership:'disjoint'|'native-owned'|'replacement-reviewed'|'unresolved';
}
export interface ItemAlterationTrace{
 readonly occurrenceId:string;readonly itemId:string;readonly property:ItemProperty;
 readonly before:number;readonly operand:number|null;readonly after:number;
 readonly twoHandBefore?:number|null;readonly twoHandAfter?:number|null;
}
export interface ItemProjection{
 readonly items:readonly FreshItemBase[];readonly trace:readonly ItemAlterationTrace[];
 readonly nativeOwnedOccurrenceIds:readonly string[];readonly issues:readonly RuleIssue[];
}
const policies:Readonly<Record<ItemProperty,{types:readonly ItemKind[];min:number;max:number;modes:readonly NumericAlterationMode[]}>>={
 'ac-bonus':{types:['armor','shield'],min:0,max:100,modes:['add','downgrade','override','remove','subtract','upgrade']},
 'capacity':{types:['weapon'],min:1,max:10000,modes:['add','downgrade','override','subtract','multiply','upgrade']},
 'hp-max':{types:['weapon','armor','shield'],min:1,max:1000000,modes:['add','downgrade','multiply','override','remove','subtract','upgrade']},
 'check-penalty':{types:['armor'],min:-100,max:0,modes:['add','subtract','remove','upgrade','downgrade','override']},
 'speed-penalty':{types:['armor','shield'],min:-100,max:0,modes:['add','subtract','remove','upgrade','downgrade','override']},
 'dex-cap':{types:['armor'],min:0,max:100,modes:['add','subtract','remove','upgrade','downgrade','override']},
 'runes-potency':{types:['weapon'],min:0,max:3,modes:['upgrade']},
 'damage-dice':{types:['weapon'],min:1,max:64,modes:['add','subtract','remove','downgrade','upgrade','override']},
 'damage-dice-faces':{types:['weapon'],min:4,max:12,modes:['downgrade','upgrade','override']},
 // Pinned upstream ItemAlteration handlers: only positive existing range
 // increments and explicit integer armor thresholds are supported here.
 'range-increment':{types:['weapon'],min:1,max:10000,modes:['add','multiply','override','remove','subtract']},
 'strength':{types:['armor'],min:-2,max:100,modes:['add','subtract','remove','upgrade','downgrade','override']},
};
const text=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
const hash=(x:unknown)=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const validPhysicalState=(s:PhysicalItemState)=>!!s&&typeof s.equipped==='boolean'&&typeof s.invested==='boolean'&&[0,1,2].includes(s.handsHeld)&&
 (!s.handsHeld||s.equipped)&&(!s.invested||s.equipped);
function physicalRequirement(s:PhysicalItemState|undefined,r:PhysicalItemRequirement):boolean|undefined{
 if(!s||!validPhysicalState(s))return;
 switch(r){case 'equipped':return s.equipped;case 'invested':return s.invested;case 'held':return s.handsHeld>0;}
}
const faces=[4,6,8,10,12] as const;
const isFace=(n:unknown):n is number=>typeof n==='number'&&faces.some(f=>f===n);
const stepFace=(n:number,step:-1|1):number=>faces[Math.max(0,Math.min(faces.length-1,faces.findIndex(f=>f===n)+step))];
const valid=(property:string,type:ItemKind,value:unknown):value is number=>{
 if(!Object.hasOwn(policies,property))return false;
 const p=policies[property as ItemProperty];
 return p.types.includes(type)&&typeof value==='number'&&Number.isSafeInteger(value)&&value>=p.min&&value<=p.max&&
  (property!=='damage-dice-faces'||isFace(value));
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
 const damageProfiles=new Map<string,{twoHandFaces:number|null;upgraded:boolean}>();
 for(const item of items){
  if(item.ownerId!==ownerId||!text(item.itemId)||!['weapon','armor','shield'].includes(item.type)||
    (item.physicalState!==undefined&&!validPhysicalState(item.physicalState))||
    (item.armorPotency!==undefined&&(item.type!=='armor'||![0,1,2,3].includes(item.armorPotency)))||
    !Object.entries(item.values).every(([k,v])=>valid(k,item.type,v))){
   fail('invalid-item-base',item.itemId,'Invalid owner, item kind or typed base');continue;
  }
  if(item.weaponDamageProfile!==undefined){
   const profile=item.weaponDamageProfile;
   if(!profile||item.type!=='weapon'||!isFace(item.values['damage-dice-faces'])||
    !(profile.twoHandFaces===null||isFace(profile.twoHandFaces))){
    fail('invalid-item-base',item.itemId,'Complete legal weapon damage profile required');continue;
   }
   damageProfiles.set(item.itemId,{twoHandFaces:profile.twoHandFaces,upgraded:false});
  }
  values.set(item.itemId,{...item.values});
 }
 if(issues.length)return reject();
 const seen=new Set<string>(),ties=new Set<string>();
 const pending:{id:string;row:OwnedItemAlteration;operand:number|null}[]=[];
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
  const requirements=row.physicalRequirements;
  if(requirements!==undefined){
   if(!requirements||Object.keys(requirements).some(k=>!['source','target','sameItem'].includes(k))||
    (requirements.sameItem!==undefined&&typeof requirements.sameItem!=='boolean')){
    fail('invalid-physical-requirement',id,'Unsupported physical requirement');continue;
   }
   const sourceItem=a.itemInstanceId===undefined?undefined:byId.get(a.itemInstanceId);
   if((requirements.source!==undefined||requirements.sameItem===true)&&(!sourceItem||a.kind!=='equipment')){
    fail('unknown-physical-source',id,'Exact physical equipment source required');continue;
   }
   const sourceMatches=requirements.source===undefined?true:physicalRequirement(sourceItem?.physicalState,requirements.source);
   const targetMatches=requirements.target===undefined?true:physicalRequirement(item.physicalState,requirements.target);
   if(sourceMatches===undefined||targetMatches===undefined){
    fail('unknown-physical-state',id,'Complete current source and target physical state required');continue;
   }
   if(!sourceMatches||!targetMatches||(requirements.sameItem===true&&sourceItem!.itemId!==item.itemId))continue;
  }
  if(row.ownership==='native-owned'){nativeOwnedOccurrenceIds.push(id);continue;}
  if(row.ownership!=='disjoint'&&!(row.ownership==='replacement-reviewed'&&options.allowReviewedReplacement===true)){
   fail('unresolved-item-ownership',id,'Disjoint or explicitly reviewed shadow replacement required');continue;
  }
  const property=row.property,policy=Object.hasOwn(policies,property)?policies[property]:undefined;
  if(item.provenance!=='fresh-native'||!policy||!policy.modes.includes(row.mode)||!valid(property,item.type,item.values[property])||
   (property==='damage-dice-faces'&&!damageProfiles.has(item.itemId))||
   (property==='ac-bonus'&&item.type==='armor'&&(item.armorPotency===undefined||item.values[property]!<item.armorPotency))||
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
  let operand:number|null;
  if(property==='damage-dice-faces'){
   // The pinned handler takes a literal die for override and null for a
   // one-step upgrade/downgrade. Never interpret a die face as a threshold.
   if(row.mode==='override'? !isFace(row.value):row.value!==null){
    fail('invalid-item-operand',id,'Damage die override requires a legal face; steps require null');continue;
   }
   operand=row.value as number|null;
  }else{
   if(row.value===null){fail('invalid-item-operand',id,'Numeric alteration requires a number');continue;}
   const resolved=typeof row.value==='number'?{ok:true as const,value:row.value}:resolveContextualNumber(row.value,bound);
   if(!resolved.ok||!Number.isFinite(resolved.value)||
    (property!=='hp-max'&&!Number.isSafeInteger(resolved.value))||
    (['ac-bonus','capacity','hp-max'].includes(property)&&resolved.value<=0)||
    ((property==='runes-potency'||property==='damage-dice')&&!valid(property,item.type,resolved.value))||
    (property==='strength'&&resolved.value<=0)){
    fail('invalid-item-operand',id,'Invalid typed alteration operand');continue;
   }
   operand=resolved.value;
  }
  const tie=JSON.stringify([item.itemId,property,row.priority,row.order]);
  if(ties.has(tie)){fail('ambiguous-item-order',id,'Equal priority/property requires distinct reviewed order');continue;}
  ties.add(tie);pending.push({id,row,operand});
 }
 if(issues.length)return reject();
 pending.sort((a,b)=>a.row.priority-b.row.priority||a.row.order-b.row.order||(a.id<b.id?-1:a.id>b.id?1:0));
 for(const {id,row,operand} of pending){
  const item=byId.get(row.target.itemId)!,v=values.get(item.itemId)!,before=v[row.property]!;
  if(row.property==='damage-dice-faces'){
   // Independently implemented from pinned Foundry ItemAlteration damage-dice-faces
   // semantics (7d3884d3ef447afbb4434ec4d0802cceaa615ac7). The upgrade flag
   // is local to this preparation pass; a second upgrade is suppressed.
   const profile=damageProfiles.get(item.itemId)!;
   const twoHandBefore=profile.twoHandFaces;
   let after=before;
   if(row.mode==='upgrade'){
    if(!profile.upgraded){
     after=stepFace(before,1);profile.upgraded=true;
     if(profile.twoHandFaces!==null)profile.twoHandFaces=stepFace(profile.twoHandFaces,1);
    }
   }else if(row.mode==='downgrade'){
    after=stepFace(before,-1);
    if(profile.twoHandFaces!==null)profile.twoHandFaces=stepFace(profile.twoHandFaces,-1);
   }else{
    after=operand!;
    if(after>before)profile.upgraded=true;
    if(profile.twoHandFaces!==null&&profile.twoHandFaces<=after){
     const next=stepFace(after,1);
     if(next>after)profile.twoHandFaces=next;
    }
   }
   v[row.property]=after;
   trace.push({occurrenceId:id,itemId:item.itemId,property:row.property,before,operand,after,twoHandBefore,twoHandAfter:profile.twoHandFaces});
   continue;
  }
  let after:number;
  try{if(operand===null)throw Error('Missing numeric operand');after=applyNumericAlteration(before,operand,row.mode);
   // Experimental penalty policies clamp only the sign; do not invent
   // further clamping for runes or unrelated numeric properties.
   if(row.property==='check-penalty'||row.property==='speed-penalty')after=Math.min(after,0);
   if(row.property==='dex-cap')after=Math.max(after,0);
   if(row.property==='strength')after=Math.max(after,-2);
   if(row.property==='ac-bonus')after=Math.max(after,0)+(item.type==='armor'&&row.mode==='override'?item.armorPotency!:0);
   if(row.property==='capacity')after=Math.max(after,1);
   if(row.property==='hp-max')after=Math.max(Math.trunc(after),1);
  }catch{fail('invalid-item-result',id,'Invalid numeric result');return reject();}
  if(!valid(row.property,item.type,after)){fail('invalid-item-result',id,'Result outside reviewed property domain');return reject();}
  v[row.property]=after;trace.push({occurrenceId:id,itemId:item.itemId,property:row.property,before,operand,after});
 }
 return {items:items.map(i=>({...i,values:values.get(i.itemId)!,
  ...(damageProfiles.has(i.itemId)?{weaponDamageProfile:{twoHandFaces:damageProfiles.get(i.itemId)!.twoHandFaces}}:{})})),trace,nativeOwnedOccurrenceIds:nativeOwnedOccurrenceIds.sort(),issues};
}

/** Expand a reviewed target selector into exact instance bindings before
 * numeric preparation. The same native predicate evaluator is used by the
 * existing projector; selection never grants acquisition or activation.
 * A complete inventory is required even when there are no matching items. */
export type ItemAlterationSelection =
 | {readonly kind:'source-item'}
 | {readonly kind:'selected-item';readonly itemId:string}
 | {readonly kind:'all-matching';readonly type:ItemKind;readonly predicate?:Predicate};
export type UnboundItemAlteration=Omit<OwnedItemAlteration,'target'> & {readonly selection:ItemAlterationSelection};
export function bindOwnedItemAlterations(ownerId:string,items:readonly FreshItemBase[],
 rows:readonly UnboundItemAlteration[],scopeFor:(item:FreshItemBase,row:UnboundItemAlteration)=>RuntimeContext|undefined,
 inventoryComplete:boolean):{readonly rows:readonly OwnedItemAlteration[];readonly issues:readonly RuleIssue[]}{
 const bound:OwnedItemAlteration[]=[],issues:RuleIssue[]=[];
 const fail=(code:string,ruleId:string,message:string)=>issues.push({code,ruleId,message});
 const reject=()=>({rows:[],issues});
 if(inventoryComplete!==true||!text(ownerId)||items.length>4096||rows.length>4096||
  new Set(items.map(i=>i.itemId)).size!==items.length||items.some(i=>i.ownerId!==ownerId||!text(i.itemId)||!['weapon','armor','shield'].includes(i.type))){
  fail('incomplete-selection-inventory',ownerId,'Complete unique owned physical inventory required');return reject();
 }
 const seen=new Set<string>();
 for(const row of rows){
  const a=row.stamp.acquisition;
  if(a.ownerId!==ownerId)continue;
  let id:string;
  try{id=sourceOccurrenceId(row.occurrence,a);}catch{fail('invalid-selection-source',row.occurrence.path,'Invalid occurrence');continue;}
  if(seen.has(id)||row.stamp.revision!==row.occurrence.revision||!hash(row.stamp.fingerprint)){
   fail('invalid-selection-source',id,'Duplicate or stale source');continue;
  }
  seen.add(id);
  if(a.activation==='inactive')continue;
  if(a.activation!=='active'){fail('unknown-selection-activation',id,'Source activation not proven');continue;}
  const {selection,...payload}=row;
  let targets:readonly FreshItemBase[];
  if(selection?.kind==='source-item'||selection?.kind==='selected-item'){
   const itemId=selection.kind==='source-item'?a.itemInstanceId:selection.itemId;
   const item=items.find(i=>i.itemId===itemId);
   if(!item||(selection.kind==='source-item'&&a.kind!=='equipment')){
    fail('unbound-selection',id,'Exact owned source or selected item required');continue;
   }
   targets=[item];
  }else if(selection?.kind==='all-matching'&&['weapon','armor','shield'].includes(selection.type)){
   const matches:FreshItemBase[]=[];
   for(const item of items.filter(i=>i.type===selection.type)){
    const scope=scopeFor(item,row);
    if(!scope||scope.context.actorId!==ownerId||scope.itemInstanceId!==item.itemId||scope.context.roll!==undefined||scope.context.targetIds.length){
     fail('unknown-selection-context',id,'Exact item context required');continue;
    }
    const applies=evaluateRuntimePredicate(selection.predicate,{...scope,context:{...scope.context,source:row.occurrence.source}});
    if(applies===undefined){fail('unknown-selection-predicate',id,'Selection facts incomplete');continue;}
    if(applies)matches.push(item);
   }
   targets=matches;
  }else{fail('unsupported-selection',id,'Unsupported typed selection');continue;}
  for(const item of [...targets].sort((a,b)=>a.itemId<b.itemId?-1:a.itemId>b.itemId?1:0)){
   if(bound.length>=4096){fail('selection-budget',id,'Expanded binding budget exceeded');return reject();}
   bound.push({...payload,target:{ownerId,itemId:item.itemId,type:item.type}});
  }
 }
 return issues.length?reject():{rows:bound,issues};
}

/** Derived shield durability, not current HP or a damage transaction. */
export function projectedShieldDurability(p:ItemProjection,itemId:string):{maxHp:number;brokenThreshold:number}|undefined{
 if(p.issues.length)return;
 const item=p.items.find(i=>i.itemId===itemId&&i.type==='shield');
 const maxHp=item?.values['hp-max'];
 if(item?.provenance!=='fresh-native'||maxHp===undefined||!valid('hp-max','shield',maxHp))return;
 return {maxHp,brokenThreshold:Math.floor(maxHp/2)};
}
