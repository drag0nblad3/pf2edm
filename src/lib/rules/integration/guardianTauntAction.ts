import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange,RuleEvent} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {TAUNT,tauntMode,tauntTraits,tauntIssue,settlePaidTaunt,type TauntMode} from './guardianActions';
import {projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {dieRollerFromRandom,resolveFlatCheck} from '../resolution/checks';

const source={id:TAUNT,kind:'class',name:'Taunt'} as const;
export const TAUNT_EFFECT='class.guardian-taunt';
export const tauntDefinition:ActionDefinition={id:TAUNT,source,automation:'automated',traits:{action:[{id:'concentrate'},{id:'guardian'}]},costs:[{id:TAUNT+':action',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:1},effects:[{id:TAUNT+':mark',type:TAUNT_EFFECT,data:{}}]};
export function tauntRequest(id:string,actorId:string,targetId:string,mode:TauntMode):ActionRequest{return {id,actorId,actionId:TAUNT,targetIds:[targetId],choices:{tauntMode:mode}};}
export function applyTauntChange(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined){
 const {targetId,mode}=change.data;
 if(!g||change.type!==TAUNT_EFFECT||change.source.id!==TAUNT||typeof targetId!=='string'||!tauntMode(mode))throw Error('Invalid Taunt receipt');
 const next=settlePaidTaunt(state,change.entityId,targetId,g.turnOwnerId,g,mode);
 if(!next)throw Error('Unavailable Taunt settlement');
 return next;
}
export function createTauntHandler(g:StrikeGeometry|undefined):EffectHandler<Combatant[]>{
 function issue(state:readonly Combatant[],i:EffectInvocation){
  const c=i.action.context;
  return !g||c.instance?.mode!=='ordinary'||c.targetIds.length!==1?'Requires an ordinary Guardian turn':tauntIssue(state,c.actorId,c.targetIds[0],g.turnOwnerId,g,c.facts['guardian.tauntMode']);
 }
 return {type:TAUNT_EFFECT,validate(state,i){const reason=issue(state,i);return reason?[{code:'taunt-unavailable',ruleId:TAUNT,message:reason,source}]:[];},
 begin(state,i,random){
  if(issue(state,i))throw Error('Taunt unavailable');
  const ctx=i.action.context,mode=ctx.facts['guardian.tauntMode'] as TauntMode,actor=state.find(a=>a.id===ctx.actorId)!;
  const requirement=actionDisruption(projectCombatConditions(actor),{id:TAUNT,traits:tauntTraits(mode)});
  const events:RuleEvent[]=[];
  if(requirement){
   const check=resolveFlatCheck(requirement.dc,dieRollerFromRandom(random)),instance=ctx.instance!;
   events.push({id:i.occurrenceId+':disruption',transactionId:instance.rootId,type:'check.after',actorId:actor.id,actionId:TAUNT,instance,targetIds:ctx.targetIds,data:{kind:'flat',dc:requirement.dc,success:check.success}});
   if(!check.success)return {status:'disrupted',changes:[],events,trace:[]};
  }
  return {status:'continue',changes:[{id:i.occurrenceId,type:TAUNT_EFFECT,source,entityId:actor.id,data:{targetId:ctx.targetIds[0],mode}}],events,trace:[]};
 }};
}
