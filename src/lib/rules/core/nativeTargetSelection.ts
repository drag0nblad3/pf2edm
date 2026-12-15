import type {EventResolution,Json,ReactionDecision,RuleEvent} from './contracts';
import type {EffectInvocation,RegisteredEffectResolution} from './effectRegistry';
import type {PrimitiveNativeContract} from './primitiveNativeBinding';
import {openActionDecision,resolveActionDecision} from './actionDecision';
import {isJson,isRecord,isNonemptyString} from './predicates';
import {selectRecipientGroup} from './recipientGroups';

type Candidate={readonly id:string;readonly label:string};
type Provider<S>=(state:Readonly<S>,invocation:EffectInvocation)=>readonly Candidate[];
type ChainDistance<S>=(state:Readonly<S>,from:string,to:string)=>number|undefined;
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid selection evidence');return v;};
function policy(data:unknown){
 if(!isRecord(data)||Object.keys(data).some(k=>!['min','max','chainWithinFt'].includes(k))||typeof data.min!=='number'||typeof data.max!=='number'||!Number.isSafeInteger(data.min)||!Number.isSafeInteger(data.max)||data.min<0||data.max<1||data.max<data.min||data.max>128)return;
 const chain=data.chainWithinFt;
 if(chain!==undefined&&(data.min!==1||typeof chain!=='number'||!Number.isSafeInteger(chain)||chain<5))return;
 return {min:data.min,max:data.max,...(typeof chain==='number'?{chainWithinFt:chain}:{})};
}
/** Select a distinct subset of the root's preflighted candidate roster, from
 * the live working state after preceding effects. Repeated windows share
 * the root payment and dice tape. No combinatorial option enumeration. */
export function nativeTargetSelection<S,A>(provider:Provider<S>,distance?:ChainDistance<S>):PrimitiveNativeContract<S,A>{
 function candidates(state:Readonly<S>,v:EffectInvocation){
  const pool=provider(state,v).filter(c=>v.action.context.targetIds.includes(c.id));
  if(pool.some(c=>!isNonemptyString(c.id)||!isNonemptyString(c.label))||new Set(pool.map(c=>c.id)).size!==pool.length)throw Error('Invalid native recipient candidates');
  return pool;
 }
 function decision(state:Readonly<S>,v:EffectInvocation,ids:readonly string[]){
  const p=policy(v.effect.data),instance=v.action.context.instance;
  if(!p||!instance||v.effect.scope!=='action'||p.chainWithinFt!==undefined&&!distance)throw Error('Unbound recipient selection');
  const pool=candidates(state,v);
  const next=p.chainWithinFt===undefined?undefined:(a:Candidate,b:Candidate)=>{const feet=distance!(state,a.id,b.id);return typeof feet==='number'&&Number.isFinite(feet)&&feet>=0&&feet<=p.chainWithinFt!;};
  if(!selectRecipientGroup(pool,ids,{...p,partial:true,next}).ok)throw Error('Invalid selection prefix');
  const event:RuleEvent={id:v.occurrenceId+':select:'+ids.length,type:'action.choice',transactionId:instance.rootId,actorId:instance.actorId,actionId:instance.actionId,targetIds:[...ids],instance,data:{effectId:v.effect.id,min:p.min,max:p.max}};
  const available=pool.filter(c=>!ids.includes(c.id)&&(!next||!ids.length||next(pool.find(a=>a.id===ids[ids.length-1])!,c)));
  const options:import('./actionDecision').ActionOption<string|null>[]=available.map(c=>({key:'target:'+c.id,label:c.label,value:c.id as string|null,targetId:c.id}));
  if(ids.length>=p.min)options.push({key:'finish',label:'Confirm selection',value:null,targetId:undefined});
  return {event,actorId:instance.actorId,purpose:'choice:target-select',options,p,pool,available};
 }
 const complete=(ids:readonly string[]):RegisteredEffectResolution=>({status:'continue',selectedRecipientIds:[...ids],changes:[],events:[],trace:[]});
 function advance(state:Readonly<S>,v:EffectInvocation,ids:readonly string[]):RegisteredEffectResolution{
  const d=decision(state,v,ids);
  if(ids.length===d.p.max||ids.length>=d.p.min&&!d.available.length)return complete(ids);
  if(d.pool.length<d.p.min||!d.available.length)return {status:'disrupted',changes:[],events:[],trace:[]};
  const offer=openActionDecision(d);
  return {...offer,events:[d.event],continuation:json({kind:'target-selection-v1',ids:[...ids],offer:offer.continuation})};
 }
 return {handler:{type:'primitive.target-select',recipientOutput:true,
  validate(_s,v){const p=policy(v.effect.data);return p&&v.effect.scope==='action'&&(p.chainWithinFt===undefined||distance)?[]:[{code:'invalid-target-selection',ruleId:v.effect.id,message:'Bounded action-wide selection required'}];},
  begin(state,v){return advance(state,v,[]);},
  resume(state,v,saved,response:ReactionDecision){
   if(!isRecord(saved)||saved.kind!=='target-selection-v1'||!Array.isArray(saved.ids)||!saved.ids.every(isNonemptyString)||!isJson(saved.offer))throw Error('Malformed recipient selection continuation');
   const ids=saved.ids as string[],d=decision(state,v,ids);
   const selected=resolveActionDecision(d,saved.offer,response);
   return selected===null?complete(ids):advance(state,v,[...ids,selected]);
  }
 },bind(op,review){const p=policy(op.data);return review.fullActionReview==='approved'&&op.scope==='action'&&p&&(p.chainWithinFt===undefined||distance)?{ok:true,data:op.data}:{ok:false,reason:'Reviewed bounded target selection required'};}};
}
