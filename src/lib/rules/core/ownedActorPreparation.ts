import type {Predicate,RuleIssue} from './contracts';
import {evaluateRuntimePredicate,sourceOccurrenceId,type RuntimeContext,type SourceOccurrence} from './runtimeOwnership';
import {resolveContextualNumber,type ContextualNumber} from './contextualNumbers';
import type {StampedRuntimeSource} from './reviewedRollProjection';
import {applyNumericAlteration} from './numericAlterations';
import {normalizeCreatureSize,creatureSizeRank,type CreatureSize} from '../combat/gridGeometry';
import type {MovementMode} from '../effects/movement';
import {normalizeTrait} from '../traits/traitRegistry';
import type {VisionType} from '../../../types/pf2e';

/** Bounded preparation properties, not a generic actor mutation interface.
 * Semantics independently implemented from Foundry PF2e's pinned
 * BaseSpeed, CreatureSize and CreaturePF2e speed preparation
 * (7d3884d3ef447afbb4434ec4d0802cceaa615ac7). */
export type SenseType='bloodsense'|'darkvision'|'echolocation'|'electromagnetic-sense'|'greater-darkvision'|'infrared-vision'|'lifesense'|'low-light-vision'|'magicsense'|'motion-sense'|'scent'|'see-invisibility'|'spiritsense'|'thoughtsense'|'tremorsense'|'truesight'|'wavesense';
export type SenseAcuity='precise'|'imprecise'|'vague';
export interface PreparedSense {readonly type:SenseType;readonly acuity:SenseAcuity;readonly rangeFt:number|null}
export interface FreshActorPreparation {
 readonly ownerId:string;
 readonly phase:'beforeDerived';
 readonly provenance:'fresh-native'|'unknown'|'baked';
 /** Complete independent native base speeds: null is known absent.
  * A missing mode is unknown, never absence. */
 readonly speeds:Readonly<Record<MovementMode,number|null>>;
 readonly size:CreatureSize;
 readonly reachFt:number;
 readonly manipulateReachFt:number;
 /** Native authority must explicitly prove this even when false. */
 readonly polymorphed:boolean;
 /** Optional closed native inventory; undefined is unknown, not no senses. */
 readonly senses?:readonly PreparedSense[];
 readonly hasStandardVision?:boolean;
 /** Lowest already-native armor/actor Dexterity cap; null means unlimited. */
 readonly dexCap?:number|null;
 /** Complete explicit creature trait membership; omitted means unknown. */
 readonly creatureTraits?:readonly string[];
}
interface OwnedPreparationSource {
 readonly occurrence:SourceOccurrence;
 readonly stamp:StampedRuntimeSource;
 readonly ownership:'disjoint'|'native-owned'|'unresolved';
 readonly priority:number;
 readonly order:number;
 readonly predicate?:Predicate;
}
export type OwnedBaseSpeed=OwnedPreparationSource&{
 readonly kind:'base-speed';
 readonly selector:MovementMode;
 readonly value:number|ContextualNumber;
 readonly force:boolean;
};
export type OwnedCreatureSize=OwnedPreparationSource&{
 readonly kind:'creature-size';
 /** Already resolved typed choice, never an injected string. */
 readonly value:CreatureSize|1|-1;
 readonly minimumSize?:CreatureSize;
 readonly maximumSize?:CreatureSize;
 readonly resizeEquipment:boolean;
 /** Proven source trait; actor polymorph state is separately authoritative. */
 readonly polymorph:boolean;
 readonly reach?:{readonly mode:'add'|'upgrade'|'override';readonly value:number|ContextualNumber};
};
export type OwnedSense=OwnedPreparationSource&{
 readonly kind:'sense';readonly selector:SenseType;readonly acuity?:SenseAcuity;
 /** Absent or null denotes the pinned unlimited-range representation. */
 readonly range?:number|ContextualNumber|null;readonly force:boolean;
};
export type OwnedDexterityCap=OwnedPreparationSource&{readonly kind:'dex-cap';readonly value:number|ContextualNumber};
export type OwnedActorTraits=OwnedPreparationSource&{readonly kind:'actor-traits';readonly add:readonly string[];readonly remove:readonly string[]};
export type OwnedActorPreparation=OwnedBaseSpeed|OwnedCreatureSize|OwnedSense|OwnedDexterityCap|OwnedActorTraits;
export interface PreparationTrace {
 readonly occurrenceId:string;
 readonly property:MovementMode|'size'|'dex-cap'|'actor-traits'|`sense:${SenseType}`;
 readonly status:'applied'|'suppressed';
 readonly before:number|null|CreatureSize|PreparedSense|readonly string[];
 readonly after:number|null|CreatureSize|PreparedSense|readonly string[];
 readonly reachBefore?:number;
 readonly reachAfter?:number;
}
export interface ActorPreparationProjection {
 readonly values:FreshActorPreparation;
 readonly trace:readonly PreparationTrace[];
 readonly nativeOwnedOccurrenceIds:readonly string[];
 readonly issues:readonly RuleIssue[];
}
const modes:readonly MovementMode[]=['land','fly','swim','climb','burrow'];
const senseTypes:readonly SenseType[]=['bloodsense','darkvision','echolocation','electromagnetic-sense','greater-darkvision','infrared-vision','lifesense','low-light-vision','magicsense','motion-sense','scent','see-invisibility','spiritsense','thoughtsense','tremorsense','truesight','wavesense'];
const preciseSenses:readonly SenseType[]=['darkvision','echolocation','greater-darkvision','infrared-vision','low-light-vision','see-invisibility','truesight'];
const unlimitedSenses:readonly SenseType[]=['darkvision','greater-darkvision','low-light-vision','see-invisibility'];
const acuityValue:Readonly<Record<SenseAcuity,number>>={precise:2,imprecise:1,vague:0};
const sizes:readonly CreatureSize[]=['Tiny','Small','Medium','Large','Huge','Gargantuan'];
// Pinned lower-end reach defaults for size changes. Existing higher reach
// is preserved on growth; reductions cap it. Individual weapon reach remains
// a distinct native property, not guessed here.
const sizeReach:Readonly<Record<CreatureSize,number>>={Tiny:0,Small:5,Medium:5,Large:5,Huge:10,Gargantuan:15};
const text=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const distance=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=10000;
const validCap=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=-100&&v<=100;
const legalSense=(s:PreparedSense)=>!!s&&senseTypes.includes(s.type)&&Object.hasOwn(acuityValue,s.acuity)&&
 (!preciseSenses.includes(s.type)||s.acuity==='precise')&&
 (unlimitedSenses.includes(s.type)?s.rangeFt===null:s.rangeFt===null||distance(s.rangeFt)&&s.rangeFt>0);
const traitToken=(v:unknown):v is string=>typeof v==='string'&&/^[a-z0-9][a-z0-9-]*$/.test(v);
const traitList=(v:unknown):v is readonly string[]=>Array.isArray(v)&&v.length<=512&&v.every(traitToken)&&new Set(v).size===v.length;
const knownCreatureTrait=(v:string)=>{const t=normalizeTrait(v,'creature');return t.status==='recognized'&&t.id===v&&t.parameter===undefined;};
const canonicalSize=(v:unknown):v is CreatureSize=>typeof v==='string'&&normalizeCreatureSize(v)===v;
const numeric=(v:number|ContextualNumber,scope:RuntimeContext)=>typeof v==='number'?{ok:true as const,value:v}:resolveContextualNumber(v,scope);
const orderBy=(a:{id:string;row:OwnedActorPreparation},b:{id:string;row:OwnedActorPreparation})=>
 a.row.priority-b.row.priority||a.row.order-b.row.order||(a.id<b.id?-1:a.id>b.id?1:0);

/** Resolve one frozen preparation phase. Speed candidates compete rather
 * than stack; a forced candidate excludes every ordinary candidate including
 * the original native base. Dynamic dependencies on other final Speeds must
 * be translated separately, not evaluated using stale projected totals.
 * Source collection/authorization and final consumer activation are external. */
export function projectOwnedActorPreparation(base:FreshActorPreparation,scope:RuntimeContext,
 rows:readonly OwnedActorPreparation[]):ActorPreparationProjection{
 const issues:RuleIssue[]=[],trace:PreparationTrace[]=[],nativeOwnedOccurrenceIds:string[]=[];
 const fail=(code:string,ruleId:string,message:string)=>issues.push({code,ruleId,message});
 const reject=():ActorPreparationProjection=>({values:base,trace:[],nativeOwnedOccurrenceIds:[],issues});
 if(!text(base.ownerId)||base.provenance!=='fresh-native'||base.phase!=='beforeDerived'||
    scope.context.actorId!==base.ownerId||scope.context.roll!==undefined||scope.context.targetIds.length||
    scope.itemInstanceId!==undefined||rows.length>4096||!base.speeds||
    Object.keys(base.speeds).length!==modes.length||
    !modes.every(m=>Object.hasOwn(base.speeds,m)&&(base.speeds[m]===null||distance(base.speeds[m])))||
    base.speeds.land===null||!canonicalSize(base.size)||!distance(base.reachFt)||
    !distance(base.manipulateReachFt)||base.manipulateReachFt<base.reachFt||typeof base.polymorphed!=='boolean'||
    (base.senses!==undefined&&(!Array.isArray(base.senses)||base.senses.length>senseTypes.length||!base.senses.every(legalSense)||new Set(base.senses.map(s=>s.type)).size!==base.senses.length))||
    (base.hasStandardVision!==undefined&&typeof base.hasStandardVision!=='boolean')||
    (base.dexCap!==undefined&&base.dexCap!==null&&!validCap(base.dexCap))||
    (base.creatureTraits!==undefined&&!traitList(base.creatureTraits))){
  fail('invalid-preparation-base',base.ownerId,'Fresh complete actor preparation base and non-roll context required');return reject();
 }
 type Pending={id:string;row:OwnedActorPreparation;operand?:number;sense?:PreparedSense};
 const pending:Pending[]=[],seen=new Set<string>(),ties=new Set<string>();
 for(const row of rows){
  const a=row.stamp.acquisition;
  if(a.ownerId!==base.ownerId)continue;
  let id:string;
  try{id=sourceOccurrenceId(row.occurrence,a);}catch{fail('invalid-preparation-source',row.occurrence.path,'Invalid occurrence');continue;}
  if(seen.has(id)||row.stamp.revision!==row.occurrence.revision||!/^[a-f0-9]{64}$/.test(row.stamp.fingerprint)){
   fail('invalid-preparation-source',id,'Duplicate or stale source stamp');continue;
  }
  seen.add(id);
  if(a.activation==='inactive')continue;
  if(a.activation!=='active'){fail('unknown-preparation-activation',id,'Source activation not proven');continue;}
  if(row.ownership==='native-owned'){nativeOwnedOccurrenceIds.push(id);continue;}
  if(row.ownership!=='disjoint'||!Number.isSafeInteger(row.priority)||!Number.isSafeInteger(row.order)||row.order<0){
   fail('unsupported-preparation-binding',id,'Disjoint ownership and explicit order required');continue;
  }
  const bound:RuntimeContext={...scope,context:{...scope.context,source:row.occurrence.source}};
  if(row.predicate!==undefined&&rows.some(r=>r.kind==='actor-traits'&&r.stamp.acquisition.ownerId===base.ownerId&&r.stamp.acquisition.activation!=='inactive')){
   fail('unsupported-preparation-binding',id,'Conditional preparation with trait mutations requires ordered context');continue;
  }
  const applicable=evaluateRuntimePredicate(row.predicate,bound);
  if(applicable===undefined){fail('unknown-preparation-predicate',id,'Predicate facts incomplete');continue;}
  if(!applicable)continue;
  let operand:number|undefined,sense:PreparedSense|undefined;
  if(row.kind==='base-speed'){
   if(!modes.includes(row.selector)||typeof row.force!=='boolean'){
    fail('unsupported-preparation-binding',id,'Exact movement selector and force flag required');continue;
   }
   // Only literal or explicitly resolved static contextual numbers are
   // accepted by the caller; cross-speed final-stat dependencies are not
   // a supported contribution shape.
   const staticFacts=Object.fromEntries(Object.entries(bound.context.facts).filter(([k])=>k==='self:level'));
   const r=numeric(row.value,{...bound,context:{...bound.context,facts:staticFacts}});
   if(!r.ok||!Number.isFinite(r.value)||r.value<0||!distance(Math.trunc(r.value))){
    fail('invalid-preparation-operand',id,'Invalid base Speed');continue;
   }
   operand=Math.trunc(r.value);
  }else if(row.kind==='creature-size'){
   if(!(canonicalSize(row.value)||row.value===1||row.value===-1)||
     (row.minimumSize!==undefined&&!canonicalSize(row.minimumSize))||
     (row.maximumSize!==undefined&&!canonicalSize(row.maximumSize))||
     (row.minimumSize!==undefined&&row.maximumSize!==undefined&&creatureSizeRank(row.minimumSize)>creatureSizeRank(row.maximumSize))||
     row.resizeEquipment!==false||typeof row.polymorph!=='boolean'){
    fail('unsupported-preparation-binding',id,'Typed size and no unresolved equipment resizing required');continue;
   }
   if(row.reach!==undefined){
    if(!row.reach||!['add','upgrade','override'].includes(row.reach.mode)){
     fail('unsupported-preparation-binding',id,'Unsupported reach mode');continue;
    }
    const r=numeric(row.reach.value,bound);
    if(!r.ok||!Number.isFinite(r.value)||!Number.isSafeInteger(Math.trunc(r.value))||Math.abs(r.value)>10000){
     fail('invalid-preparation-operand',id,'Invalid reach alteration');continue;
    }
    operand=Math.trunc(r.value);
   }
  }else if(row.kind==='sense'){
   if(base.senses===undefined||!senseTypes.includes(row.selector)||typeof row.force!=='boolean'||
     (!preciseSenses.includes(row.selector)&&(row.acuity===undefined||!Object.hasOwn(acuityValue,row.acuity)))){
    fail('unsupported-preparation-binding',id,'Complete native senses and explicit supported acuity required');continue;
   }
   let rangeFt:number|null=null;
   if(!unlimitedSenses.includes(row.selector)&&row.range!==undefined&&row.range!==null){
    const result=numeric(row.range,bound);
    if(!result.ok||!Number.isFinite(result.value)||result.value<0||!distance(Math.floor(result.value))){
     fail('invalid-preparation-operand',id,'Invalid sense range');continue;
    }
    rangeFt=Math.floor(result.value);
   }
   sense={type:row.selector,acuity:preciseSenses.includes(row.selector)?'precise':row.acuity!,rangeFt};
  }else if(row.kind==='dex-cap'){
   if(base.dexCap===undefined){fail('unsupported-preparation-binding',id,'Complete native Dexterity cap required');continue;}
   const result=numeric(row.value,bound);
   if(!result.ok||!validCap(result.value)){fail('invalid-preparation-operand',id,'Invalid Dexterity cap');continue;}
   operand=result.value;
  }else if(row.kind==='actor-traits'){
   if(base.creatureTraits===undefined||!traitList(row.add)||!traitList(row.remove)||!row.add.every(knownCreatureTrait)||!row.remove.every(knownCreatureTrait)){
    fail('unsupported-preparation-binding',id,'Complete native creature traits and recognized literal mutations required');continue;
   }
   // Trait-dependent predicates require ordered preparation context from A.
   // Do not evaluate them against a stale frozen pre-alteration snapshot.
  }else{fail('unsupported-preparation-binding',id,'Unsupported actor preparation kind');continue;}
  const property=row.kind==='base-speed'?row.selector:row.kind==='creature-size'?'size':row.kind==='sense'?'sense:'+row.selector:row.kind==='actor-traits'?'actor-traits':'dex-cap';
  const key=JSON.stringify([property,row.priority,row.order]);
  if(ties.has(key)){fail('ambiguous-preparation-order',id,'Distinct stable order per property required');continue;}
  ties.add(key);pending.push({id,row,operand,sense});
 }
 if(issues.length)return reject();
 pending.sort(orderBy);
 const speeds={...base.speeds};
 for(const mode of modes){
  const candidates=pending.filter((p):p is Pending&{row:OwnedBaseSpeed;operand:number}=>p.row.kind==='base-speed'&&p.row.selector===mode&&p.operand!==undefined);
  const eligible=candidates.filter(p=>p.operand>0||p.row.force);
  const forced=eligible.filter(p=>p.row.force);
  // In a tie the first ordered synthetic wins; native base is an ordinary
  // candidate after synthetics. Suppression is visible in the trace.
  let winner:(typeof eligible)[number]|undefined;
  for(const p of forced.length?forced:eligible)if(!winner||p.operand>winner.operand)winner=p;
  const before=base.speeds[mode];
  if(winner&&(forced.length||before===null||winner.operand>=before))speeds[mode]=winner.operand;
  else winner=undefined;
  for(const p of candidates)trace.push({occurrenceId:p.id,property:mode,status:winner===p?'applied':'suppressed',before,after:speeds[mode]});
 }
 let size=base.size,reachFt=base.reachFt,manipulateReachFt=base.manipulateReachFt;
 for(const p of pending){
  if(p.row.kind!=='creature-size')continue;
  const row=p.row,before=size,reachBefore=reachFt,rank=creatureSizeRank(size);
  const blocked=(base.polymorphed&&row.polymorph)||
   (row.value===1&&row.maximumSize!==undefined&&rank>=creatureSizeRank(row.maximumSize))||
   (row.value===-1&&row.minimumSize!==undefined&&rank<=creatureSizeRank(row.minimumSize));
  if(blocked){trace.push({occurrenceId:p.id,property:'size',status:'suppressed',before,after:size,reachBefore,reachAfter:reachFt});continue;}
  size=typeof row.value==='number'?sizes[Math.max(0,Math.min(sizes.length-1,rank+row.value))]:row.value;
  if(row.reach!==undefined){
   try{reachFt=Math.max(0,applyNumericAlteration(reachFt,p.operand!,row.reach.mode));}
   catch{fail('invalid-preparation-result',p.id,'Invalid reach result');return reject();}
  }else{
   const next=creatureSizeRank(size);
   if(next>rank)reachFt=Math.max(reachFt,sizeReach[size]);
   else if(next<rank)reachFt=Math.min(reachFt,sizeReach[size]);
  }
  if(!distance(reachFt)){fail('invalid-preparation-result',p.id,'Reach outside native domain');return reject();}
  manipulateReachFt=Math.max(manipulateReachFt,reachFt);
  trace.push({occurrenceId:p.id,property:'size',status:'applied',before,after:size,reachBefore,reachAfter:reachFt});
 }
 // Pinned perception preparation replaces a sense if forced, more acute,
 // OR longer range. Do not splice together the best acuity and best range
 // from two independent sources. Unlimited range is JSON-safe null.
 const senses=base.senses===undefined?undefined:new Map<SenseType,PreparedSense>(base.senses.map((s:PreparedSense)=>[s.type,s] as const));
 let dexCap=base.dexCap;
 let creatureTraits=base.creatureTraits;
 for(const p of pending){
  if(p.row.kind==='sense'){
   const next=p.sense!,before=senses!.get(next.type)??null;
   const applied=next.rangeFt!==0&&(!before||p.row.force||acuityValue[next.acuity]>acuityValue[before.acuity]||
    (next.rangeFt??Infinity)>(before.rangeFt??Infinity));
   if(applied)senses!.set(next.type,next);
   trace.push({occurrenceId:p.id,property:`sense:${next.type}`,status:applied?'applied':'suppressed',before,after:applied?next:before});
  }else if(p.row.kind==='actor-traits'){
   const before=creatureTraits!;
   const next=new Set([...before,...p.row.add]);
   for(const trait of p.row.remove)next.delete(trait);
   creatureTraits=[...next];
   trace.push({occurrenceId:p.id,property:'actor-traits',status:before.length===creatureTraits.length&&before.every((t,i)=>t===creatureTraits![i])?'suppressed':'applied',before,after:creatureTraits});
  }else if(p.row.kind==='dex-cap'){
   const before=dexCap===undefined?null:dexCap,next=p.operand!;
   const applied=before===null||next<before;
   if(applied)dexCap=next;
   trace.push({occurrenceId:p.id,property:'dex-cap',status:applied?'applied':'suppressed',before,after:dexCap===undefined?null:dexCap});
  }
 }
 return {values:{...base,speeds,size,reachFt,manipulateReachFt,...(senses?{senses:[...senses.values()]}:{}),
  ...(dexCap!==undefined?{dexCap}:{}),...(creatureTraits!==undefined?{creatureTraits}:{})},trace,nativeOwnedOccurrenceIds:nativeOwnedOccurrenceIds.sort(),issues};
}

/** Native ordinary-lighting adapter only. Other senses and greater-darkvision
 * magical darkness semantics are retained in the projection but not enabled. */
export function projectedOrdinaryVision(p:ActorPreparationProjection):VisionType|undefined{
 if(p.issues.length||p.values.hasStandardVision!==true||p.values.senses===undefined)return;
 return p.values.senses.some(s=>s.type==='darkvision'||s.type==='greater-darkvision')?'darkvision':
  p.values.senses.some(s=>s.type==='low-light-vision')?'low-light':'normal';
}
/** Only the Dexterity component of native armor calculation; caller retains
 * proficiency, armor/item bonuses and any alternate attribute choice. */
export function projectedDexterityContribution(p:ActorPreparationProjection,modifier:number):number|undefined{
 if(p.issues.length||p.values.dexCap===undefined||!Number.isSafeInteger(modifier))return;
 return p.values.dexCap===null?modifier:Math.min(modifier,p.values.dexCap);
}

/** Exact self trait options from complete explicit membership. Unknown tokens
 * remain stored but are not authorized as known options. Mode-of-being and
 * vitality are intentionally left to the native consumer integration. */
export function projectedCreatureTraitOptions(p:ActorPreparationProjection,requested:readonly string[]){
 if(p.issues.length||p.values.creatureTraits===undefined||!traitList(requested)||!requested.every(knownCreatureTrait))return;
 const knownOptions=requested.map(t=>'self:trait:'+t).sort();
 const options=requested.filter(t=>p.values.creatureTraits!.includes(t)).map(t=>'self:trait:'+t).sort();
 return {knownOptions,options};
}
