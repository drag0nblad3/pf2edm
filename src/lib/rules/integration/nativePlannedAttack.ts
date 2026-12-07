import type {Combatant,ConditionInstance,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,Json,RandomSource,RuleEvent,RuleSource,StateChange} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {ActionResolver,type ResolverPorts} from '../core/actionResolver';
import {RuleRegistry} from '../core/ruleRegistry';
import {dieRollerFromRandom} from '../resolution/checks';
import {applyCombatDamage} from './combatDamage';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {reconcileCombatMutation} from './basicCombatState';
import {planBoneArmor} from './ruggedTravel';
import {phaseFamiliarCandidate} from './witchHexEffects';
import {hasCondition} from '../combat/conditionState';
import {deduceBaseTargetFromRoll,mergeBound,updateCombatantsWithEnemyIntel} from '../../enemyIntel';
import type {StrikeGeometry} from './atomicStrike';

export const attackJson=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
export interface PlannedAttackDamage {
 targetId:string;amount:number;type:string;isCrit:boolean;splash?:boolean;magical?:boolean;persistent?:{formula:string;type:string};
}
export interface PlannedAttackOutcome {
 state:Combatant[];label:string;
 check?:{natural:number;total:number;ac:number;degree:DegreeOfSuccess};
 skipped?:string;damage:readonly PlannedAttackDamage[];
 condition?:{targetId:string;condition:ConditionInstance};
}
/** A trusted internal binder derives the plan from authoritative owned state.
 * Not a caller-provided packet RPC. Existing check and cost planners remain
 * the owners of those rules. */
export interface NativeAttackBinding {
 source:RuleSource;cost:1|2|3;traits:readonly string[];
 issue(state:readonly Combatant[]):string|undefined;
 plan(state:readonly Combatant[],random:RandomSource):PlannedAttackOutcome;
}
export function attackDamageReactionIssue(state:readonly Combatant[],target:Combatant,magical:boolean){
 return phaseFamiliarCandidate(state,target.id)||magical&&target.side==='pc'&&target.reactionAvailable&&hasCondition(target,'Magic Shield')?'Damage reaction not migrated':undefined;
}
function settle(state:readonly Combatant[],r:ActionRequest,g:StrikeGeometry,b:NativeAttackBinding,random:RandomSource){
 const reason=b.issue(state);if(reason)throw Error(reason);
 const actor=state.find(a=>a.id===r.actorId)!,target=state.find(a=>a.id===r.targetIds[0])!;
 const plan=b.plan(state,random),roll=dieRollerFromRandom(random);
 let working=plan.state;
 const events:RuleEvent[]=[];
 const event=(type:RuleEvent['type'],data:RuleEvent['data'],targetId:string,actorId=actor.id,actionId=r.actionId)=>events.push({id:r.id+':attack:'+events.length,transactionId:r.id,actorId,actionId,targetIds:[targetId],type,data});
 if(plan.check){
   const {natural,total,ac,degree}=plan.check;
   event('check.degree',{degree,natural,total,itemName:plan.label},target.id);
   if(target.side==='enemy'){
     const incoming=deduceBaseTargetFromRoll(natural,total,degree,ac-target.ac);
     working=updateCombatantsWithEnemyIntel(working,target.id,intel=>({...intel,baseAc:mergeBound(intel.baseAc,incoming)}));
   }
 }else if(plan.skipped)event('check.after',{reason:plan.skipped,itemName:plan.label},target.id);
 for(const d of plan.damage){
   const victim=working.find(a=>a.id===d.targetId);
   if(!victim)throw Error('Missing attack recipient');
   if(attackDamageReactionIssue(working,victim,!!d.magical))throw Error('Damage reaction became eligible');
   const result=applyCombatDamage(working,{targetId:d.targetId,rawDamage:d.amount,damageType:d.type,isCrit:d.isCrit,extra:{attackerId:actor.id,criticalAttack:d.isCrit,magical:d.magical,...(d.persistent?{persistent:[d.persistent],persistentOrigin:{sourceId:actor.id,applicationId:r.id}}:{}),...(d.type==='bludgeoning'&&d.amount>0?{boneArmor:planBoneArmor(victim,working,g.tileMap)}:{})}},g.turnOwnerId,roll);
   working=result.state;
   event('damage.after',{amount:result.damage,hpLost:result.hpDamage,damageType:d.type,splash:!!d.splash,itemName:plan.label},d.targetId);
   for(const hit of result.boneArmor?.hits??[])event('damage.after',{amount:hit.amount,hpLost:hit.hpLost,damageType:'piercing'},hit.targetId,d.targetId,'creature:bone-armor');
 }
 if(plan.condition){
   const row=plan.condition;
   working=settleCombatConditionGrants(working,row.targetId,[row.condition],{sourceId:actor.id,applicationId:r.id});
   event('condition.apply',{condition:row.condition.name},row.targetId);
 }
 return {state:reconcileCombatMutation(state,working),events};
}
/** One ActionResolver adapter for native attack activities. Preview is pure;
 * execution and replay use the same trusted plan and exact random tape. */
export function routeNativePlannedAttack(snapshot:RuleSnapshot<Combatant[]>,r:ActionRequest,g:StrikeGeometry,b:NativeAttackBinding,random:RandomSource){
 const registry=new RuleRegistry(),source=b.source;
 const def:ActionDefinition={id:source.id,source,automation:'automated',traits:{action:b.traits.map(id=>({id}))},costs:[{id:source.id+':actions',resource:'actions',amount:b.cost}],target:{min:1,max:1,kind:'creature'},effects:[{id:source.id+':attack',type:'attack.planned',data:{}}]};
 registry.registerAction(def);
 const issues=(state:readonly Combatant[])=>{const message=b.issue(state);return message?[{code:'attack-unavailable',ruleId:r.actionId,message}]:[];};
 const ports:ResolverPorts<Combatant[]>={
  context:(_s,d,q)=>({actorId:q.actorId,targetIds:q.targetIds,source:d.source,actionId:d.id,traits:d.traits,options:[],facts:{}}),
  validate:state=>issues(state),effectSupport:state=>issues(state),
  // The trusted planner owns payment once, together with its outcome.
  pay:(_state,a)=>{if(a.costs.length!==1||a.costs[0].amount!==b.cost)throw Error('Unsupported activity cost');return [];},
  onStart:()=>({status:'continue',changes:[],events:[],trace:[]}),
  resolve(state,_action,rng){
   const tape:number[]=[];
   const result=settle(state,r,g,b,{next:()=>{const v=rng.next();tape.push(v);return v;}});
   const change:StateChange={id:r.id+':attack',entityId:r.actorId,type:'attack.planned',source,data:{tape}};
   return {changes:[change],events:result.events,trace:[]};
  },
  mutate(state,change){
   if(change.type!=='attack.planned'||change.id!==r.id+':attack'||change.entityId!==r.actorId)throw Error('Invalid attack receipt');
   const tape=[...(change.data.tape as readonly number[])];
   const result=settle(state,r,g,b,{next:()=>{const v=tape.shift();if(v===undefined)throw Error('Attack dice missing');return v;}});
   if(tape.length)throw Error('Unused attack dice');
   return result.state;
  }
 };
 const native=new ActionResolver(registry,ports);
 // Never fall back to a second execution for an existing transaction ID or pending action.
 if(snapshot.pending||snapshot.receipts.some(receipt=>receipt.request.id===r.id))return {kind:'native' as const,result:native.execute(snapshot,r,snapshot.revision,random)};
 const preview=native.availability(snapshot,r);
 if(!preview.allowed)return {kind:'unsupported' as const,reason:preview.issues.map(i=>i.message).join('; ')};
 return {kind:'native' as const,result:native.execute(snapshot,r,snapshot.revision,random)};
}
