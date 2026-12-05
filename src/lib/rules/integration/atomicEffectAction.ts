import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest,RuleSource,RandomSource,StateChange} from '../core/contracts';
import {ActionResolver,type ResolverPorts} from '../core/actionResolver';
import {RuleRegistry} from '../core/ruleRegistry';
import type {RuleSnapshot} from '../core/transactions';
import {settleCompiledEffectAction} from '../effects/compiledEffects';
import type {EffectActionBinding,EffectActionRequest} from '../effects/effectActions';
import {validateCompiledActionState} from './liveCompiledEffects';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {combatActionRestrictions} from './combatConditionProjection';
import {hasCondition} from '../../combatEngine';
import {planSustainDebit} from './combatSustain';

const source:RuleSource={id:'basic:effect-lifecycle',kind:'basic',name:'Effect lifecycle action'};
const registry=new RuleRegistry();
for(const kind of ['sustain','dismiss'] as const){
 const id='basic:'+kind;
 registry.registerAction({id,source:{...source,id,name:kind==='sustain'?'Sustain':'Dismiss'},automation:'automated',traits:{action:[{id:'concentrate'}]},costs:[{id:id+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'effect-recipient'},effects:[{id:id+':settle',type:'compiled-effect.action',data:{}}]});
}
/** Trusted definition/acquisition handoff. Exact active group source must
 * agree with this binding. No special Sustain benefit or spell registration. */
export interface ReviewedEffectActionBinding extends EffectActionBinding {
 sourceId:string;
 recipientId:string;
}
export interface EffectActionClock {turnOwnerId:string;nowSeconds:number}
export function effectLifecycleRequest(id:string,actorId:string,kind:'sustain'|'dismiss',recipientId:string,effectId:string):ActionRequest{
 return {id,actorId,actionId:'basic:'+kind,targetIds:[recipientId],choices:{effectId}};
}
function makeResolver(request:ActionRequest,reviewed:ReviewedEffectActionBinding,clock:EffectActionClock){
 const binding=structuredClone(reviewed);
 const kind=request.actionId==='basic:sustain'?'sustain':'dismiss';
 const debitFor=(state:readonly Combatant[])=>kind==='sustain'?planSustainDebit(state,request.actorId,clock.turnOwnerId):planCombatActionDebit(state,request.actorId,1,0,'basic:dismiss');
 const outcome:EffectActionRequest={effectId:binding.effectId,actorId:request.actorId,action:kind,outcome:'completed',nowSeconds:clock.nowSeconds,duringOwnerTurn:clock.turnOwnerId===binding.ownerId};
 const settle=(state:readonly Combatant[],status:'completed'|'disrupted')=>{
   const target=state.find(a=>a.id===binding.recipientId);
   if(!target?.compiledEffects)throw Error('Missing active effect state');
   const result=settleCompiledEffectAction(target.compiledEffects,{...outcome,outcome:status},binding);
   if(!result.ok||result.specialSustain)throw Error('Unsupported effect action settlement');
   return state.map(a=>a.id===target.id?{...a,compiledEffects:result.state.groups.length?result.state:undefined}:a);
 };
 const issue=(state:readonly Combatant[])=>{
   if(!['basic:sustain','basic:dismiss'].includes(request.actionId)||request.targetIds.length!==1||request.targetIds[0]!==binding.recipientId||request.choices?.effectId!==binding.effectId||Object.keys(request.choices??{}).length!==1||binding.specialSustain===true||!binding.sourceId||!Number.isFinite(clock.nowSeconds)||clock.nowSeconds<0)return 'Invalid reviewed effect action';
   const ids=new Set(state.map(a=>a.id)),actor=state.find(a=>a.id===request.actorId),target=state.find(a=>a.id===binding.recipientId);
   if(ids.size!==state.length||!actor||!target?.compiledEffects||actor.id!==clock.turnOwnerId||actor.masterCombatantId||actor.companionKind||actor.mountedOnId||actor.mountedRiderId||state.some(a=>a.masterCombatantId===actor.id))return 'Invalid action owner or recipient';
   if(combatActionRestrictions(actor,{id:kind,traits:['concentrate'],relatedToFascination:false}).length||['Confused','Fleeing','Raging'].some(c=>hasCondition(actor,c as Parameters<typeof hasCondition>[1])))return 'Action restricted';
   if(!debitFor(state))return 'Insufficient actions';
   const invalid=validateCompiledActionState(target.compiledEffects,target.id,ids);
   if(invalid)return invalid;
   const group=target.compiledEffects.groups.find(g=>g.id===binding.effectId);
   if(!group||group.ownerId!==binding.ownerId||group.sourceId!==binding.sourceId)return 'Unbound effect occurrence';
   try{settle(state,'completed');}catch(e){return String(e);}
 };
 const validate=(state:readonly Combatant[])=>{const reason=issue(state);return reason?[{code:'effect-action-unavailable',ruleId:request.actionId,message:reason,source}]:[];};
 const change=(status:'completed'|'disrupted'):StateChange=>({id:request.id+':settle',entityId:binding.recipientId,type:'compiled-effect.action',source,data:{effectId:binding.effectId,outcome:status}});
 const ports:ResolverPorts<Combatant[]>={
   context:(_state,d,r)=>({actorId:r.actorId,targetIds:r.targetIds,actionId:d.id,source:d.source,traits:d.traits,options:[],facts:{}}),
   validate,effectSupport:validate,
   pay:(_state,prepared)=>{
     if(prepared.costs.length!==1||prepared.costs[0].amount!==1)throw Error('Invalid effect action debit');
     return [{id:request.id+':debit',entityId:request.actorId,type:'effect-action.debit',source,data:{amount:1}}];
   },
   mutate:(state,c)=>{
     if(c.type==='effect-action.debit'){
       const debit=debitFor(state);
       if(!debit)throw Error('Unavailable effect action cost');
       return applyCombatActionDebit(state,debit);
     }
     if(c.type==='compiled-effect.action'&&c.entityId===binding.recipientId&&c.data.effectId===binding.effectId&&(c.data.outcome==='completed'||c.data.outcome==='disrupted'))return settle(state,c.data.outcome);
     throw Error('Unexpected lifecycle change');
   },
   // Ordinary Concentrate only, no casting/stupefied flat check. The live
   // reaction dispatcher must be reviewed before any board registration.
   onStart:()=>({status:'continue',changes:[],events:[],trace:[]}),
   resolve:()=>({changes:[change('completed')],events:[],trace:[]})
 };
 return new ActionResolver(registry,ports);
}
export function previewEffectLifecycleAction(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,binding:ReviewedEffectActionBinding,clock:EffectActionClock){
 return makeResolver(request,binding,clock).availability(snapshot,request);
}
export function executeEffectLifecycleAction(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,binding:ReviewedEffectActionBinding,clock:EffectActionClock,revision:number,random:RandomSource){
 return makeResolver(request,binding,clock).execute(snapshot,request,revision,random);
}
