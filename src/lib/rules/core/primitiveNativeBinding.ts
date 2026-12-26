import type {ActionDefinition,EffectDefinition,EffectOutcomeGate,Json,RuleIssue} from './contracts';
import type {EffectHandler} from './effectRegistry';
import {EffectRegistry} from './effectRegistry';
import {effectOutcomeTests,validEffectOutcomeGate,validateActionDefinition} from './definitionValidation';
import {equalJson,isJson,isNonemptyString,isRecord} from './predicates';
import {compilePrimitiveSteps} from './primitiveCompositionCompiler.mjs';

export interface PrimitiveOperation {
 readonly id:string;
 readonly type:string;
 readonly scope:'action'|'target';
 readonly recipientGroup?:string;
 readonly selectedBy?:string;
 readonly requirements:readonly string[];
 readonly data:Readonly<Record<string,Json>>;
 readonly when?:unknown;
}
export interface PrimitiveActionReview {
 /** Independently approved source/profile/complete action, not translator metadata. */
 readonly sourceId:string;
 readonly sourceFingerprint:string;
 readonly fullActionReview:'approved';
 readonly steps:Json;
 readonly action:Omit<ActionDefinition,'effects'|'automation'>;
 /** Exact reviewed native cost identity for a fixed activation declaration. */
 readonly activationCostId?:string;
 /** Full source review explicitly confirms independent per-recipient effects.
  * Shared damage rolls, linked pools, selection and geometry remain owned by
  * the native action provider; this is not permission to invent recipients. */
 readonly targetFanout?:'independent';
 /** Native effect-major order: action-wide leaves once, target leaves in
  * the authoritative target order. Explicit only for mixed-scope fanout. */
 readonly targetOrder?:'effect-major';
}
export type PrimitiveBindingResult={ok:true;definition:ActionDefinition}|{ok:false;issues:readonly RuleIssue[]};
export interface PrimitiveNativeContract<S,A> {
 readonly handler:EffectHandler<S>;
 /** Opt in only if the native handler settles independent target occurrences. */
 readonly fanout?:'independent';
 /** Finite prior degree consumers lower to existing native outcome gates.
  * No arbitrary receipt-value reads or runtime expression evaluation. */
 readonly degreeInput?:{readonly producerType:string;readonly outcomes:readonly string[]};
 /** Guard against simultaneously reachable applications of what must be one native effect. */
 readonly maxPlanOccurrences?:number;
 /** A reviewed unconditional operation separate from the degree outcome table. */
 readonly independentOfEmptyOutcome?:true;
 /** A lifetime consumer may reference an earlier native grant in the same recipient and reachable branch. */
 readonly lifetimeInput?:{readonly producerType:string}|{readonly producerTypes:readonly string[]};
 /** Only the exact operation is supplied, never the source name or neighboring
  * tree. Return native effect data after binding each requested requirement. */
 bind(operation:PrimitiveOperation,review:PrimitiveActionReview,authority:A,prior?:{producer:PrimitiveOperation;outcome:string},lifetimeProducer?:PrimitiveOperation):{ok:true;data:Readonly<Record<string,Json>>}|{ok:false;reason:string};
}
function validOperation(v:unknown):v is PrimitiveOperation{
 return isRecord(v)&&isNonemptyString(v.id)&&isNonemptyString(v.type)&&['action','target'].includes(String(v.scope))&&
  Array.isArray(v.requirements)&&v.requirements.every(isNonemptyString)&&new Set(v.requirements).size===v.requirements.length&&isRecord(v.data)&&isJson(v.data);
}
/** One registry couples binding contracts to actual native EffectRegistry
 * handlers. No independent execution engine. This initial backend accepts
 * immediate actions with native recipient scopes and typed outcome edges.
 * Scheduled plans and arbitrary prior-value bindings remain blocked. */
export class PrimitiveNativeRegistry<S,A>{
 private readonly contracts=new Map<string,PrimitiveNativeContract<S,A>>();
 readonly effects=new EffectRegistry<S>();
 register(operation:string,contract:PrimitiveNativeContract<S,A>){
  if(!isNonemptyString(operation)||this.contracts.has(operation))throw Error('Duplicate primitive binding contract');
  this.effects.register(contract.handler);
  this.contracts.set(operation,contract);
 }
 bind(candidate:{sourceId:string;sourceFingerprint:string;steps:unknown},review:PrimitiveActionReview,authority:A):PrimitiveBindingResult{
  const issues:RuleIssue[]=[];
  const fail=(ruleId:string,code:string,message:string)=>issues.push({ruleId,code,message});
  if(!review||!candidate||review.fullActionReview!=='approved'||!isNonemptyString(review.sourceId)||!(/^[a-f0-9]{64}$/).test(review.sourceFingerprint)||
   candidate.sourceId!==review.sourceId||candidate.sourceFingerprint!==review.sourceFingerprint||
   review.action?.source.id!==review.sourceId||!isJson(candidate.steps)||!isJson(review.steps)||!equalJson(candidate.steps,review.steps))
    return {ok:false,issues:[{ruleId:review?.sourceId??'unknown',code:'source-review-mismatch',message:'Independent complete action review required'}]};
  const plan=compilePrimitiveSteps(review.steps,{namespace:review.action.id});
  for(const i of plan.issues)fail(i.path,i.code,i.message);
  // A fixed activation glyph may corroborate a preexisting reviewed native
  // cost. It is never a second cost or a payment-producing effect.
  if(plan.declarations.length){
   const ds=plan.declarations;
   const entry=ds[0];
   const costs=review.action.costs.filter(c=>c.resource==='actions');
   const declared=entry?.data;
   const fixed=ds.length===1&&entry.type==='activation-cost'&&declared.kind==='actions'&&declared.action===null&&
    Array.isArray(declared.traits)&&declared.traits.every((t:unknown)=>review.action.traits.action?.some(r=>r.id===t))&&
    isNonemptyString(review.activationCostId)&&costs.length===1&&costs[0].id===review.activationCostId&&costs[0].amount===declared.actions;
   if(!fixed)fail(review.action.id,'unbound-declarations','Source/profile declarations require independent binding');
  }else if(review.activationCostId!==undefined)fail(review.action.id,'unexpected-cost-review','No activation declaration to bind');

  if(plan.schedules.length)fail(review.action.id,'unsupported-schedule','Native scheduled binding not connected');
  if(!plan.operations.length)fail(review.action.id,'empty-plan','No immediate operations');
  const fanout=review.targetFanout==='independent';
  const target=review.action.target;
  const multi=target.min!==1||target.max!==1||target.groups?.some(g=>g.max>1)===true;
  if(fanout&&(!Number.isSafeInteger(target.min)||!Number.isSafeInteger(target.max)||target.min<(target.kind==='area'&&plan.operations.some(o=>(o.type==='terrain.zone'||o.type==='object.guardian-tree')&&o.scope==='action')?0:1)||target.max<target.min||target.max>128))
   fail(review.action.id,'invalid-target-fanout','Independent fanout needs bounded nonempty target cardinality');
  const hasAction=plan.operations.some(o=>o.scope==='action'),hasTarget=plan.operations.some(o=>o.scope==='target');
  const mixed=multi&&hasAction&&hasTarget;
  if(mixed&&(!fanout||review.targetOrder!=='effect-major'))
   fail(review.action.id,'unsupported-mixed-fanout','Mixed scopes require reviewed native effect-major order');
  if(!mixed&&review.targetOrder!==undefined)
   fail(review.action.id,'unexpected-target-order','Mixed-scope ordering is not applicable');
  const effects:EffectDefinition[]=[];
  const independentOfEmptyOutcome=new Set<string>();
  const domains=new Map<string,readonly string[]>();
  const producers=new Map<string,PrimitiveOperation>();
  const numericProducers=new Map<string,PrimitiveOperation>();
  const grantProducers=new Map<string,PrimitiveOperation>();
  // Limit concurrently possible packets, not the number of written branches.
  // Gates on one producer are mutually exclusive by native outcome semantics.
  // Different producers may all fire; sum their maxima conservatively.
  const countKey=(op:PrimitiveOperation)=>{
   const handler=this.contracts.get(op.type);
   return target.groupOverlap==='disjoint'&&op.scope==='target'&&op.recipientGroup&&handler?.fanout==='independent'&&plan.operations.every(o=>o.type!==op.type||o.scope==='target'&&o.recipientGroup)?JSON.stringify([op.type,op.recipientGroup]):op.type;
  };
  const operationCounts=new Map<string,number>();
  const gatedCounts=new Map<string,Map<string,Map<string,number>>>();
  for(const raw of plan.operations as unknown[]){
   if(!validOperation(raw))continue;
   const key=countKey(raw);
   if(!validEffectOutcomeGate(raw.when)){
    operationCounts.set(key,(operationCounts.get(key)??0)+1);continue;
   }
   const gate=raw.when as EffectOutcomeGate;
   let byProducer=gatedCounts.get(key);
   if(!byProducer){byProducer=new Map();gatedCounts.set(key,byProducer);}
   let byOutcome=byProducer.get(gate.effectId);
   if(!byOutcome){byOutcome=new Map();byProducer.set(gate.effectId,byOutcome);}
   for(const outcome of new Set(gate.outcomes))byOutcome.set(outcome,(byOutcome.get(outcome)??0)+1);
  }
  // Nested branches: two leaves whose gates test one producer with disjoint
  // outcomes can never both fire, even when their innermost producers differ.
  const gatesByKey=new Map<string,EffectOutcomeGate[]>();
  for(const raw of plan.operations as unknown[])if(validOperation(raw)&&validEffectOutcomeGate(raw.when)){const k=countKey(raw);gatesByKey.set(k,[...(gatesByKey.get(k)??[]),raw.when as EffectOutcomeGate]);}
  // A gate also inherits its producers' gates: a leaf under a nested branch runs only when every enclosing branch did.
  const gateOf=new Map<string,EffectOutcomeGate>();
  for(const raw of plan.operations as unknown[])if(validOperation(raw)&&validEffectOutcomeGate(raw.when))gateOf.set(raw.id,raw.when as EffectOutcomeGate);
  const enclosing=(gate:EffectOutcomeGate,seen=new Set<string>()):ReturnType<typeof effectOutcomeTests>=>effectOutcomeTests(gate).flatMap(t=>{const up=gateOf.get(t.effectId);if(!up||seen.has(t.effectId))return [t];seen.add(t.effectId);return [t,...enclosing(up,seen)];});
  const exclusive=(a:EffectOutcomeGate,b:EffectOutcomeGate)=>enclosing(a).some(x=>enclosing(b).some(y=>y.effectId===x.effectId&&!y.outcomes.some(o=>x.outcomes.includes(o))));
  const compatibleMaximum=(gates:readonly EffectOutcomeGate[])=>{
   if(gates.length>12)return gates.length;
   let best=0;
   for(let mask=1;mask<1<<gates.length;mask++){
    const chosen=gates.filter((_,i)=>mask&1<<i);
    if(chosen.length>best&&chosen.every((a,i)=>chosen.every((b,j)=>j<=i||!exclusive(a,b))))best=chosen.length;
   }
   return best;
  };
  for(const [type,byProducer] of gatedCounts){
   const base=operationCounts.get(type)??0;
   let maximum=base;
   for(const byOutcome of byProducer.values())maximum+=Math.max(0,...byOutcome.values());
   operationCounts.set(type,Math.min(maximum,base+compatibleMaximum(gatesByKey.get(type)??[])));
  }
  for(const raw of plan.operations as unknown[]){
   if(!validOperation(raw)){fail(review.action.id,'invalid-operation','Malformed normalized operation');continue;}
   const op=raw;
   if(op.recipientGroup!==undefined&&(op.scope!=='target'||!review.action.target.groups?.some(g=>g.key===op.recipientGroup))){fail(op.id,'unbound-recipient-group','Native action must declare the named group');continue;}
   if(op.selectedBy!==undefined&&(op.scope!=='target'||!effects.some(e=>e.id===op.selectedBy&&e.type==='primitive.target-select'))){fail(op.id,'unbound-recipient-selection','Expected preceding native recipient selection');continue;}
   if(op.recipientGroup!==undefined&&review.action.target.groups?.some(g=>g.key===op.recipientGroup&&g.repeat)&&(!this.contracts.get(op.type)?.handler.repeatedTargetScoped||op.selectedBy!==undefined)){fail(op.id,'unsupported-repeat-target','Native handler must explicitly support repeated occurrences');continue;}
   const explicitEach=op.data.recipient==='each-recipient'||op.data.actor==='each-recipient';

   let when:EffectOutcomeGate|undefined;
   if(op.when!==undefined){
    if(!validEffectOutcomeGate(op.when)){fail(op.id,'invalid-outcome-edge','Invalid outcome gate');continue;}
    when=op.when as EffectOutcomeGate;
    if(!effectOutcomeTests(when).every(test=>{
     const prior=effects.find(e=>e.id===test.effectId),domain=domains.get(test.effectId);
     return !!prior&&!!domain&&(op.scope==='target'||prior.scope!=='target')&&(prior.recipientGroup===undefined||prior.recipientGroup===op.recipientGroup)&&test.outcomes.every(v=>domain.includes(v));
    })){fail(op.id,'invalid-outcome-edge','Gate needs earlier compatible producer');continue;}
   }
   if(op.scope==='target'&&(multi||explicitEach)&&!fanout){
    fail(op.id,'unsupported-target-scope','Independent target fanout requires full source review');continue;
   }
    const contract=this.contracts.get(op.type);
   if(!contract){fail(op.id,'missing-native-handler','No native binding for '+op.type);continue;}
   if(contract.maxPlanOccurrences!==undefined&&(operationCounts.get(countKey(op))??0)>contract.maxPlanOccurrences){fail(op.id,'unsupported-effect-batching','Multiple leaf occurrences need a reviewed shared effect settlement');continue;}
   if(op.scope==='target'&&contract.handler.targetScoped!==true){fail(op.id,'unsupported-target-handler','Native target scope not declared');continue;}
   if(op.scope==='target'&&(multi||explicitEach)&&contract.fanout!=='independent'){
    fail(op.id,'unsupported-native-fanout','Native handler has no independent target fanout contract');continue;
   }
   // The existing EffectRegistry supplies exact occurrence IDs and target
   // order. Bind the leaf to one occurrence, never run a second fanout loop.
   const occurrence=explicitEach?{...op,data:{...op.data,...(op.data.recipient==='each-recipient'?{recipient:'recipient'}:{}),...(op.data.actor==='each-recipient'?{actor:'recipient'}:{})}}:op;
   const emit=(id:string,gate:EffectOutcomeGate|undefined,prior?:{producer:PrimitiveOperation;outcome:string},read?:EffectDefinition['read'],lifetimeProducer?:PrimitiveOperation)=>{
    const bound=contract.bind(occurrence,review,authority,prior,lifetimeProducer);
    if(bound.ok===false){fail(op.id,'native-binding-rejected',bound.reason);return false;}
    if(!isRecord(bound.data)||!isJson(bound.data)){fail(op.id,'invalid-native-data','Nonserializable native binding');return false;}
    effects.push({id,type:contract.handler.type,scope:op.scope,...(op.recipientGroup?{recipientGroup:op.recipientGroup}:{}),...(op.selectedBy?{selectedBy:op.selectedBy}:{}),data:bound.data,...(gate?{when:gate}:{}),...(read?{read}:{})});
    if(contract.independentOfEmptyOutcome&&!gate&&!read)independentOfEmptyOutcome.add(id);
    return true;
   };
   if(Object.hasOwn(op.data,'valueOutput')){
    const id=op.data.producerId,output=op.data.valueOutput;
    const prior=isNonemptyString(id)?numericProducers.get(id):undefined;
    const native=prior&&this.contracts.get(prior.type)?.handler;
    const guard=prior?.when&&validEffectOutcomeGate(prior.when)?effectOutcomeTests(prior.when):[];
    const tests=when?effectOutcomeTests(when):[];
    if(!prior||prior.recipientGroup!==undefined&&prior.recipientGroup!==op.recipientGroup||prior.selectedBy!==undefined&&prior.selectedBy!==op.selectedBy||!isNonemptyString(output)||!native?.numericOutputs?.includes(output)||!contract.handler.numericInput||
      prior.scope!==op.scope&&!(prior.scope==='target'&&op.scope==='action'&&!multi)&&!(prior.type==='roll.shared-amount'&&prior.scope==='action'&&op.scope==='target'&&output==='rolled-amount')||
      !guard.every(g=>tests.some(t=>t.effectId===g.effectId&&t.outcomes.every(v=>g.outcomes.includes(v))))){
     fail(op.id,'unsupported-numeric-edge','Prior numeric value requires exact reachable native occurrence and scope');continue;
    }
    if(emit(op.id,when,undefined,{effectId:prior.id,output})){
     if(contract.handler.numericOutputs)numericProducers.set(op.id,occurrence);
     // The shared roll's recipient damage occurrence also owns its persistent grant.
     if(op.type==='damage.apply'&&Array.isArray(op.data.persistent)&&op.data.persistent.length)grantProducers.set(op.id,occurrence);
    }
   }else if(Object.hasOwn(op.data,'lifetimeBinding')){
    const id=op.data.producerId,prior=isNonemptyString(id)?grantProducers.get(id):undefined;
    const guard=prior?.when&&validEffectOutcomeGate(prior.when)?effectOutcomeTests(prior.when):[];
    const tests=when?effectOutcomeTests(when):[];
    if(!prior||prior.recipientGroup!==undefined&&prior.recipientGroup!==op.recipientGroup||prior.selectedBy!==undefined&&prior.selectedBy!==op.selectedBy||!contract.lifetimeInput||!('producerType' in contract.lifetimeInput?prior.type===contract.lifetimeInput.producerType:contract.lifetimeInput.producerTypes.includes(prior.type))||prior.scope!=='target'||op.scope!=='target'||!effects.some(e=>e.id===prior.id)||!guard.every(g=>tests.some(t=>t.effectId===g.effectId&&t.outcomes.every(v=>g.outcomes.includes(v))))){fail(op.id,'unsupported-lifetime-edge','Lifetime requires a reachable prior grant on the same recipient');continue;}
    if(emit(op.id,when,undefined,undefined,prior))grantProducers.set(op.id,occurrence);
   }else if(Object.hasOwn(op.data,'producerId')){
    const id=op.data.producerId;
    const prior=isNonemptyString(id)?producers.get(id):undefined,domain=prior?domains.get(prior.id):undefined;
    const spec=contract.degreeInput;
    if(!prior||prior.recipientGroup!==undefined&&prior.recipientGroup!==op.recipientGroup||!spec||!domain||prior.type!==spec.producerType||prior.scope!==op.scope||
       contract.handler.outcomes||domain.length!==spec.outcomes.length||!spec.outcomes.every(d=>domain.includes(d))){
     fail(op.id,'unsupported-value-edge','Only declared finite compatible prior degree bindings supported');continue;
    }
    const tests=when?effectOutcomeTests(when):[],own=tests.find(t=>t.effectId===prior.id),others=tests.filter(t=>t.effectId!==prior.id);
    for(const outcome of spec.outcomes.filter(d=>!own||own.outcomes.includes(d))){
     emit(op.id+':degree:'+outcome,{effectId:prior.id,outcomes:[outcome],...(others.length?{and:others}:{})},{producer:prior,outcome});
    }
   }else if(emit(op.id,when)){
    grantProducers.set(op.id,occurrence);
    if(contract.handler.outcomes){domains.set(op.id,contract.handler.outcomes);producers.set(op.id,occurrence);}
    if(contract.handler.numericOutputs)numericProducers.set(op.id,occurrence);
   }
  }
  // Explicit empty outcomes have no native mutation. Validate their exact
  // producer and reject contradictory same-degree effects instead of
  // throwing away a meaningful no-effect declaration.
  for(const marker of plan.outcomeMarkers){
   const m=marker as {id:string;outcome:string;when:EffectOutcomeGate};
   if(!validEffectOutcomeGate(m.when)){fail(m.id,'conflicting-outcome-marker','Malformed no-effect marker');continue;}
   const tests=effectOutcomeTests(m.when);
   // The producers a tested effect is itself gated on (e.g. a recipient
   // predicate enclosing the save) are upstream of the marker, not rivals.
   // What a second save brings answers to the first one's degree as well.
   const upstream=new Set<string>(),visit=(id:string)=>{
    const when=effects.find(e=>e.id===id)?.when;
    if(when)for(const t of effectOutcomeTests(when))if(!upstream.has(t.effectId)){upstream.add(t.effectId);visit(t.effectId);}
   };
   tests.forEach(t=>visit(t.effectId));
   // Disjoint recipient groups never share a recipient, so another group's
   // effects cannot contradict this group's no-effect outcome.
   const groups=new Set(tests.map(t=>(effects.find(e=>e.id===t.effectId) as {recipientGroup?:string}|undefined)?.recipientGroup));
   const markerGroup=groups.size===1?[...groups][0]:undefined;
   const otherGroup=(e:{recipientGroup?:string})=>markerGroup!==undefined&&e.recipientGroup!==undefined&&e.recipientGroup!==markerGroup&&review.action.target.groupOverlap==='disjoint';
   if(!tests.every(t=>domains.get(t.effectId)&&t.outcomes.every(v=>domains.get(t.effectId)!.includes(v)))||
    effects.some(e=>!tests.some(t=>t.effectId===e.id)&&!otherGroup(e)&&!(m.outcome==='explicit-empty'&&independentOfEmptyOutcome.has(e.id))&&!upstream.has(e.id)&&e.scope==='target'&&
      (!e.when||!enclosing(e.when).some(t=>tests.some(m=>m.effectId===t.effectId&&!m.outcomes.some(v=>t.outcomes.includes(v)))))))
    fail(m.id,'conflicting-outcome-marker','No-effect marker conflicts with another recipient effect or lacks a producer');
  }
  if(issues.length)return {ok:false,issues};
  const definition:ActionDefinition={...review.action,effects,automation:'automated'};
  const validation=validateActionDefinition(definition);
  return validation.length?{ok:false,issues:validation}:{ok:true,definition};
 }
}
