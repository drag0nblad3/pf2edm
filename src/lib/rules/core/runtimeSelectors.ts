import type { RuleRollScope, ContributionSelectorDomain, ContributionPhase, ContributionLifecycleReceipt, RuleEvent } from './contracts';
import { collectDeferredContributions, type RuntimeContext, type RuntimeContribution, type DeferredContributionCollection } from './runtimeOwnership';

const saves=['fortitude','reflex','will'] as const;
const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'] as const;
/** Native selector vocabulary for actually executing checks. Not the
 * Foundry all-domain: offline compiler must explicitly map/review each
 * upstream selector for a specific native consumer. Flat checks are not
 * ordinary checks and do not inherit statistic modifiers. */
export function nativeRollSelectors(roll:RuleRollScope):string[]|undefined{
 switch(roll.kind){
  case 'save':return (saves as readonly string[]).includes(roll.selector)?[roll.selector,'saving-throw','check']:undefined;
  case 'skill':return (skills as readonly string[]).includes(roll.selector)?[roll.selector,'skill-check','check']:undefined;
  case 'perception':return roll.selector==='perception'?['perception','check']:undefined;
  case 'attack':return roll.selector==='attack'?['attack','attack-roll','check']:undefined;
  case 'damage':return roll.selector==='damage'?['damage']:undefined;
  case 'other':
    if(roll.selector==='ac')return ['ac','defense'];
    if(roll.selector.endsWith('-dc')){
      const statistic=roll.selector.slice(0,-3);
      if([...skills,...saves,'perception'].includes(statistic))return [roll.selector,'dc','defense'];
    }
    return undefined;
  case 'flat':return roll.selector==='flat-check'?['flat-check']:undefined;
  default:return undefined;
 }
}
export type NativeSelectorDomains=Readonly<Partial<Record<ContributionSelectorDomain,readonly string[]>>>;
/** Explicit identities from the trusted adapter. These are namespace-qualified
 * selectors, not display names or inferred item types. Absence of item/event
 * is unknown unless the caller has positively supplied a complete empty
 * inventory. No actor class/ancestry, broad all or type aliases inferred. */
export function nativeIdentityDomains(actorId:string,actionId:string,selectedItemId?:string):NativeSelectorDomains{
 return {actor:['actor:'+actorId],action:['action:'+actionId],
  ...(selectedItemId===undefined?{}:{item:['item:'+selectedItemId]})};
}

/** Transaction-local event binding, for the native event owner to invoke.
 * Deliberately does not invent a second event stream or execute changes.
 * Distinct before/after phases are explicitly selected by the owner; one
 * damage.before event does not prove assembly or mitigation has completed.
 * F owns expiration/removal and the actual round-advance decision. */
const boundaryEventTypes:Readonly<Partial<Record<ContributionPhase,readonly RuleEvent['type'][]>>>={
 'before-action':['action.declared'],
 'before-roll':['check.before'],
 'degree-outcome':['check.degree'],
 'damage-assembly':['damage.before'],
 'damage-mitigation':['damage.before'],
 'after-resolution':['action.completed','action.disrupted','check.after','damage.after'],
 'turn-start':['turn.start'],
 'turn-end':['turn.end'],
 'round-start':['turn.start'],
 'round-end':['turn.end'],
};
export interface NativeEventBinding {
 readonly transactionId:string;
 readonly subjectId:string;
 readonly phase:ContributionPhase;
 readonly event:RuleEvent;
 readonly boundaryActorId?:string;
}
/** Bind event selectors from the event itself, never a candidate's requested
 * selector. The transaction owner must supply its actual current identity
 * and fresh state; this function is not proof of a committed transition.
 * Expiration/removal deliberately require a separate native cleanup receipt
 * rather than inferring removal from an arbitrary event. */
export function collectNativeEventContributions(scope:RuntimeContext,binding:NativeEventBinding,
 rows:readonly RuntimeContribution[]):DeferredContributionCollection{
 const {phase,event,transactionId,subjectId,boundaryActorId}=binding;
 const fail=(message:string):DeferredContributionCollection=>{
  const ruleId=event?.id||scope.context.actionId;
  return {deferred:[],issues:[{code:'invalid-native-event-binding',ruleId,message}],
   trace:[{phase,ruleId,outcome:'rejected',detail:message}]};
 };
 if(!transactionId?.trim()||!event?.id?.trim()||event.transactionId!==transactionId||
  !boundaryEventTypes[phase]?.includes(event.type)||!subjectId?.trim()||!event.actorId?.trim())
  return fail('Event, transaction and native phase must agree');
 const instance=scope.context.instance;
 if(instance&&(instance.rootId!==transactionId||event.instance?.id!==instance.id||
  event.instance?.rootId!==instance.rootId||event.instance?.actionId!==instance.actionId||
  event.instance?.actorId!==instance.actorId||event.instance?.mode!==instance.mode||
  event.instance?.parentId!==instance.parentId||event.actionId!==instance.actionId||
  event.actorId!==instance.actorId))
  return fail('Event does not belong to the current action instance');
 if(scope.context.roll&&scope.context.roll.subjectId!==subjectId)
  return fail('Event subject differs from the current roll');
 const isTurn=phase.startsWith('turn-')||phase.startsWith('round-');
 if(!isTurn&&(event.actorId!==scope.context.actorId||event.actionId!==scope.context.actionId||
  !Array.isArray(event.targetIds)||event.targetIds.some(id=>!scope.context.targetIds.includes(id))||
  new Set(event.targetIds).size!==event.targetIds.length||
  (Object.hasOwn(event.data,'subjectId')&&event.data.subjectId!==subjectId)))
  return fail('Event actor, action, targets or explicit roll subject differ from current context');
 if(isTurn&&(!boundaryActorId||boundaryActorId!==event.actorId||scope.context.roll))
  return fail('Turn boundary must identify the actual initiative actor without stale roll context');
 // Round-start/end still depend on F's explicit verified advance decision.
 const lifecycle:ContributionLifecycleReceipt={phase,event,...(boundaryActorId?{boundaryActorId}:{})};
 const domains={...nativeIdentityDomains(subjectId,scope.context.actionId,scope.itemInstanceId),event:[event.type]};
 return collectDeferredContributions({phase,scope,subjectId,domains,lifecycle},rows);
}
