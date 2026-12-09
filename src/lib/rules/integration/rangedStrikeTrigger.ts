import type {Combatant} from '../../../types/pf2e';
import type {ResolverPorts,PreparedAction} from '../core/actionResolver';
import type {EventResolution,RuleEvent,RandomSource,Json,ReactionDecision} from '../core/contracts';
import {applyChanges,type MutationPort} from '../core/transactions';
import {createManipulateReactionDriver,rangedAttackThreats} from './manipulateReactionDriver';
import {STRIKE,strikePilotIssues} from './atomicStrike';
import type {GroundGeometry} from './groundMovement';
import {nativeRegenerationIssue,staticRegenerationAuthorityKey} from './nativeRegenerationAuthority';

const empty=():EventResolution=>({status:'continue',changes:[],events:[],trace:[]});
const json=(x:unknown)=>JSON.parse(JSON.stringify(x)) as Json;
/** The ordinary Strike owner pays once before the trigger. Reaction damage
 * can prevent the attack, but a critical hit alone never disrupts a ranged
 * attack. Only the ordinary root gets this admission authority; subordinate
 * attacks, spells and bomb routes must bind their own trigger. */
export function createRangedStrikeStart(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>){
 const g=geometry?.strike;
 const enabled=!!g&&!g.legacyDynamicStrike&&!g.reviewedAuras&&!g.reviewedStrikeRiders&&g.defensiveWindows===true;
 const strikeGeometry=g?{...g,nativeRangedReactionWindow:enabled}:undefined;
 const driver=createManipulateReactionDriver(geometry,mutate);
 const regenerationKey=staticRegenerationAuthorityKey(g?.regeneration);
 const issues=(state:readonly Combatant[],actorId:string,weaponId:string):string[]=>{
  const actor=state.find(a=>a.id===actorId),weapon=actor?.weapons.find(w=>w.id===weaponId);
  if(!enabled||!geometry||!g||!actor||!weapon?.isRanged)return [];
  return rangedAttackThreats(state,actor,geometry).some(({reactor,weapon:w})=>strikePilotIssues(state,reactor.id,actor.id,w.id,g,'reaction',0).length)?['Ranged attack has unsupported Reactive Strike response']:[];
 };
 function settle(state:readonly Combatant[],action:PreparedAction,result:EventResolution):EventResolution{
  if(result.status==='pending')return {...result,continuation:json({kind:'ranged-attack-v1',inner:result.continuation,...(regenerationKey?{regenerationKey}:{})})};
  if(result.status!=='continue')return result;
  const working=applyChanges([...state],result.changes??[],mutate,new Set());
  const c=action.context,actor=working.find(a=>a.id===c.actorId);
  if(!actor||actor.defeated||!strikeGeometry||strikePilotIssues(working,c.actorId,c.targetIds[0],String(c.facts['strike.weaponId']),strikeGeometry,'ordinary',0,false,STRIKE).length)return {...result,status:'disrupted'};
  return result;
 }
 const onStart:ResolverPorts<Combatant[]>['onStart']=(state,action,_event,random)=>{
  const c=action.context,actor=state.find(a=>a.id===c.actorId);
  if(!enabled||!geometry||c.actionId!==STRIKE||!actor||!actor.weapons.some(w=>w.id===c.facts['strike.weaponId']&&w.isRanged))return empty();
  if(!rangedAttackThreats(state,actor,geometry).length)return empty();
  if(!c.instance)throw Error('Missing ranged attack instance');
  const event:RuleEvent={id:c.instance.id+':ranged-trigger',type:'check.before',transactionId:c.instance.rootId,actorId:c.actorId,actionId:STRIKE,targetIds:c.targetIds,instance:c.instance,data:{window:'ranged-attack'}};
  const result=driver.open(state,action,event,random).resolution as EventResolution;
  return settle(state,action,{...result,events:[event,...result.events??[]]});
 };
 const resumeStart:NonNullable<ResolverPorts<Combatant[]>['resumeStart']>=(state,action,value,decision,random)=>{
  const saved=value as unknown as {kind:string;inner:Json;regenerationKey?:string};
  if(!enabled||action.context.actionId!==STRIKE||saved?.kind!=='ranged-attack-v1'||saved.regenerationKey!==regenerationKey)throw Error('Invalid ranged trigger continuation');
  const issue=nativeRegenerationIssue(state,g?.encounter.id,g?.regeneration);if(issue)throw Error(issue);
  return settle(state,action,driver.resume(state,action,saved.inner,decision,random).resolution as EventResolution);
 };
 return {strikeGeometry,issues,onStart,resumeStart};
}
