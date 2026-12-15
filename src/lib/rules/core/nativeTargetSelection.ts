import type {EventResolution,Json,ReactionDecision,RuleEvent} from './contracts';
import type {EffectInvocation,RegisteredEffectResolution} from './effectRegistry';
import type {PrimitiveNativeContract} from './primitiveNativeBinding';
import {openActionDecision,resolveActionDecision} from './actionDecision';
import {isJson,isRecord,isNonemptyString} from './predicates';
import {selectRecipientGroup} from './recipientGroups';

type Candidate={readonly id:string;readonly label:string};
type Provider<S>=(state:Readonly<S>,invocation:EffectInvocation)=>readonly Candidate[];
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid selection evidence');return v;};
function policy(data:unknown){
 if(!isRecord(data)||Object.keys(data).length!==2||typeof data.min!=='number'||typeof data.max!=='number'||!Number.isSafeInteger(data.min)||!Number.isSafeInteger(data.max)||data.min<0||data.max<1||data.max<data.min||data.max>128)return;
 return {min:data.min,max:data.max};
}
/** Select a distinct subset of the root's preflighted candidate roster, from
 * the live working state after preceding effects. Repeated windows share
 * the root payment and dice tape. No combinatorial option enumeration. */
export function nativeTargetSelection<S,A>(provider:Provider<S>):PrimitiveNativeContract<S,A>{
 function candidates(state:Readonly<S>,v:EffectInvocation){
  const pool=provider(state,v).filter(c=>v.action.context.targetIds.includes(c.id));
  if(pool.some(c=>!isNonemptyString(c.id)||!isNonemptyString(c.label))||new Set(pool.map(c=>c.id)).size!==pool.length)throw Error('Invalid native recipient candidates');
  return pool;
 }
 function decision(state:Readonly<S>,v:EffectInvocation,ids:readonly string[]){
  const p=policy(v.effect.data),instance=v.action.context.instance;
  if(!p||!instance||v.effect.scope!=='action')throw Error('Unbound recipient selection');
  const pool=candidates(state,v);
  if(!selectRecipientGroup(pool,ids,{...p,partial:true}).ok)throw Error('Invalid selection prefix');
  const event:RuleEvent={id:v.occurrenceId+':select:'+ids.length,type:'action.choice',transactionId:instance.rootId,actorId:instance.actorId,actionId:instance.actionId,targetIds:[...ids],instance,data:{effectId:v.effect.id,min:p.min,max:p.max}};
  const options=pool.filter(c=>!ids.includes(c.id)).map(c=>({key:'target:'+c.id,label:c.label,value:c.id as string|null}));
  if(ids.length>=p.min)options.push({key:'finish',label:'Confirm selection',value:null});
  return {event,actorId:instance.actorId,purpose:'choice:target-select',options,p,pool};
 }
 const complete=(ids:readonly string[]):RegisteredEffectResolution=>({status:'continue',selectedRecipientIds:[...ids],changes:[],events:[],trace:[]});
 function advance(state:Readonly<S>,v:EffectInvocation,ids:readonly string[]):RegisteredEffectResolution{
  const d=decision(state,v,ids);
  if(ids.length===d.p.max||ids.length>=d.p.min&&d.pool.length===ids.length)return complete(ids);
  if(d.pool.length<d.p.min)return {status:'disrupted',changes:[],events:[],trace:[]};
  const offer=openActionDecision(d);
  return {...offer,events:[d.event],continuation:json({kind:'target-selection-v1',ids:[...ids],offer:offer.continuation})};
 }
 return {handler:{type:'primitive.target-select',recipientOutput:true,
  validate(_s,v){return policy(v.effect.data)&&v.effect.scope==='action'?[]:[{code:'invalid-target-selection',ruleId:v.effect.id,message:'Bounded action-wide selection required'}];},
  begin(state,v){return advance(state,v,[]);},
  resume(state,v,saved,response:ReactionDecision){
   if(!isRecord(saved)||saved.kind!=='target-selection-v1'||!Array.isArray(saved.ids)||!saved.ids.every(isNonemptyString)||!isJson(saved.offer))throw Error('Malformed recipient selection continuation');
   const ids=saved.ids as string[],d=decision(state,v,ids);
   const selected=resolveActionDecision(d,saved.offer,response);
   return selected===null?complete(ids):advance(state,v,[...ids,selected]);
  }
 },bind(op,review){return review.fullActionReview==='approved'&&op.scope==='action'&&policy(op.data)?{ok:true,data:op.data}:{ok:false,reason:'Reviewed bounded target selection required'};}};
}
