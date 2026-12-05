import type {Predicate,RuleIssue} from './contracts';
import {evaluateRuntimePredicate,sourceOccurrenceId,type RuntimeContext,type SourceOccurrence} from './runtimeOwnership';
import {resolveContextualNumber,type ContextualNumber} from './contextualNumbers';
import type {StampedRuntimeSource} from './reviewedRollProjection';
import {applyNumericAlteration} from './numericAlterations';
import {normalizeCreatureSize,creatureSizeRank,type CreatureSize} from '../combat/gridGeometry';
import type {MovementMode} from '../effects/movement';

/** Bounded preparation properties, not a generic actor mutation interface.
 * Semantics independently implemented from Foundry PF2e's pinned
 * BaseSpeed, CreatureSize and CreaturePF2e speed preparation
 * (7d3884d3ef447afbb4434ec4d0802cceaa615ac7). */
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
export type OwnedActorPreparation=OwnedBaseSpeed|OwnedCreatureSize;
export interface PreparationTrace {
 readonly occurrenceId:string;
 readonly property:MovementMode|'size';
 readonly status:'applied'|'suppressed';
 readonly before:number|null|CreatureSize;
 readonly after:number|null|CreatureSize;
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
const sizes:readonly CreatureSize[]=['Tiny','Small','Medium','Large','Huge','Gargantuan'];
// Pinned lower-end reach defaults for size changes. Existing higher reach
// is preserved on growth; reductions cap it. Individual weapon reach remains
// a distinct native property, not guessed here.
const sizeReach:Readonly<Record<CreatureSize,number>>={Tiny:0,Small:5,Medium:5,Large:5,Huge:10,Gargantuan:15};
const text=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const distance=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=10000;
const canonicalSize=(v:unknown):v is CreatureSize=>typeof v==='string'&&normalizeCreatureSize(v)===v;
const numeric=(v:number|ContextualNumber,scope:RuntimeContext)=>typeof v==='number'?{ok:true as const,value:v}:resolveContextualNumber(v,scope);
const orderBy=(a:{row:OwnedActorPreparation},b:{row:OwnedActorPreparation})=>a.row.priority-b.row.priority||a.row.order-b.row.order;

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
    !distance(base.manipulateReachFt)||base.manipulateReachFt<base.reachFt||typeof base.polymorphed!=='boolean'){
  fail('invalid-preparation-base',base.ownerId,'Fresh complete actor preparation base and non-roll context required');return reject();
 }
 type Pending={id:string;row:OwnedActorPreparation;operand?:number};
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
  const applicable=evaluateRuntimePredicate(row.predicate,bound);
  if(applicable===undefined){fail('unknown-preparation-predicate',id,'Predicate facts incomplete');continue;}
  if(!applicable)continue;
  let operand:number|undefined;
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
  }else{fail('unsupported-preparation-binding',id,'Unsupported actor preparation kind');continue;}
  const property=row.kind==='base-speed'?row.selector:'size';
  const key=JSON.stringify([property,row.priority,row.order]);
  if(ties.has(key)){fail('ambiguous-preparation-order',id,'Distinct stable order per property required');continue;}
  ties.add(key);pending.push({id,row,operand});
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
 return {values:{...base,speeds,size,reachFt,manipulateReachFt},trace,nativeOwnedOccurrenceIds:nativeOwnedOccurrenceIds.sort(),issues};
}
