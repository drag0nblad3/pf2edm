import {UNIMPEDED_STRIDE} from './sustainedGifts';
import {releaseMagicalHolds} from './conditionRecoveryActions';
import {runningSpellRank} from '../imports/liveEffectRules';
import type {Combatant} from '../../../types/pf2e';
import type {CompiledEffectDefinition} from '../effects/compiledEffects';
import type {EffectRegistry,EffectInvocation} from '../core/effectRegistry';
import type {StateChange,RuleEvent,RandomSource,Json} from '../core/contracts';
import {equalJson,isRecord,isNonemptyString} from '../core/predicates';
import {applyLiveCompiledEffect,liveCompiledEffectIssue} from './liveCompiledEffects';

export interface CompiledRecipientBinding {
 readonly definition:CompiledEffectDefinition;
 readonly encounterId:string;
 readonly turnOwnerId:string;
 readonly nowSeconds?:number;
 /** Exact mutation channel selected by the authoritative native owner. */
 readonly changeType:string;
}
/** The native target owner establishes immunity, visibility, and any
 * targeting check. The reusable gate does not infer those facts from names
 * or duplicate the check engine. */
export type RecipientEligibility={outcome:'eligible'|'immune'|'missed';events:readonly RuleEvent[]};
export interface RecipientEffectPorts {
 /** The native adapter must explicitly support per-target authorization and event identities. */
 readonly targetScoped?:true;
 bind(state:readonly Combatant[],invocation:EffectInvocation):CompiledRecipientBinding;
 eligibility(state:readonly Combatant[],invocation:EffectInvocation,random:RandomSource):RecipientEligibility;
}
/** Select exactly one recipient from the authorized root target list. */
export function recipientEffectTarget(v:EffectInvocation):string{
 const ids=v.action.context.targetIds;
 if(v.effect.scope==='target'){
  if(!isNonemptyString(v.targetId)||!ids.includes(v.targetId))throw Error('Unbound target-scoped recipient');
  return v.targetId;
 }
 if(v.targetId!==undefined||ids.length!==1||!isNonemptyString(ids[0]))throw Error('Exact single recipient required');
 return ids[0];
}
/** The route owns source/target authority. Both primitives are general
 * single-recipient operations; they do not spend action or spell resources.
 * Existing spell receipt shape is retained during migration. */
export function registerCompiledRecipientPrimitives(registry:EffectRegistry<Combatant[]>,ports:RecipientEffectPorts){
 const scope=ports.targetScoped===true?{targetScoped:true as const}:{};
 registry.register({type:'recipient.eligibility',...scope,outcomes:['eligible','immune','missed'],
  validate:(_s,v)=>{
   try{recipientEffectTarget(v);if(Object.keys(v.effect.data).length!==0)throw Error('Empty eligibility payload required');return [];}
   catch(e){return [{code:'invalid-recipient-gate',ruleId:v.effect.id,message:e instanceof Error?e.message:String(e)}];}
  },
  begin:(s,v,rng)=>{
   const recipient=recipientEffectTarget(v),result=ports.eligibility(s,v,rng);
   if(v.targetId!==undefined&&result.events.some(e=>e.targetIds.length!==1||e.targetIds[0]!==recipient))throw Error('Eligibility event has incorrect target scope');
   return {status:'continue',outcome:result.outcome,events:result.events,changes:[],trace:[]};
  }});
 registry.register({type:'recipient.compiled-effect',...scope,
  validate:(s,v)=>{
   try{
    const binding=ports.bind(s,v),application=compiledRecipientApplication(v,binding);
    const issue=liveCompiledEffectIssue(binding.definition);
    if(issue)throw Error(issue);
    applyLiveCompiledEffect(s,binding.definition,application);
    return [];
   }catch(e){return [{code:'invalid-compiled-recipient',ruleId:v.effect.id,message:e instanceof Error?e.message:String(e)}];}
  },
  begin:(s,v)=>{
   const binding=ports.bind(s,v),app=compiledRecipientApplication(v,binding);
   return {status:'continue',changes:[compiledRecipientChange(v,binding,app)],events:[],trace:[]};
  }
 });
}
export function compiledRecipientApplication(v:EffectInvocation,binding:CompiledRecipientBinding){
 const c=v.action.context,instance=c.instance,data=v.effect.data,recipientId=recipientEffectTarget(v);
 if(!instance||!isRecord(data)||Object.keys(data).length!==1||
   !isNonemptyString(data.applicationSuffix)||!isNonemptyString(binding.changeType)||
   !/^[a-z][a-z0-9-]*$/.test(data.applicationSuffix)||!/^[a-z][a-z0-9.-]*$/.test(binding.changeType)||
   !isNonemptyString(binding.encounterId)||!isNonemptyString(binding.turnOwnerId))
  throw Error('Invalid compiled recipient operation');
 return {id:v.targetId===undefined?instance.id+':'+data.applicationSuffix:JSON.stringify([instance.id,data.applicationSuffix,recipientId]),originId:c.actorId,recipientId,encounterId:binding.encounterId,turnOwnerId:binding.turnOwnerId,nowSeconds:binding.nowSeconds};
}
function compiledRecipientChange(v:EffectInvocation,b:CompiledRecipientBinding,a:ReturnType<typeof compiledRecipientApplication>):StateChange{
 const d=b.definition;
 return {id:v.targetId===undefined?v.action.context.instance!.id+':'+v.effect.id:v.occurrenceId,entityId:a.recipientId,type:b.changeType,source:d.source,
  data:{groupId:a.id,originId:a.originId,effectName:d.source.name,rounds:d.duration.kind==='origin-start-or-elapsed'?d.duration.rounds:0}};
}
/** Exact native receipt and independently bound definition are the authority,
 * not the serialized payload of an arbitrary command. */
export function applyCompiledRecipientChange(state:readonly Combatant[],change:StateChange,v:EffectInvocation,binding:CompiledRecipientBinding):Combatant[]{
 const app=compiledRecipientApplication(v,binding);
 const expected=compiledRecipientChange(v,binding,app);
 const json=(x:unknown)=>JSON.parse(JSON.stringify(x)) as Json;
 if(!equalJson(json(change),json(expected)))throw Error('Invalid compiled recipient receipt');
 const next=applyLiveCompiledEffect(state,binding.definition,app);
 // Unimpeded Stride ends the magic that holds its caster before they move.
 return binding.definition.source.id===UNIMPEDED_STRIDE?next.map(a=>a.id===app.recipientId?releaseMagicalHolds(a,next,runningSpellRank(a,UNIMPEDED_STRIDE)??0):a):next;
}
