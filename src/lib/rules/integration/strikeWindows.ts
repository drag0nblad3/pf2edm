import type { Combatant } from '../../../types/pf2e';
import type { EffectHandler,EffectInvocation } from '../core/effectRegistry';
import type { EventResolution,Json,RandomSource,ReactionDecision,ReactionChoice } from '../core/contracts';
import { strikePilotIssues,resolvePilotStrike,strikeDodgeEligible,strikeShieldEligible,finishPilotStrikeDamage,strikeEvent,STRIKE,strikeSource,type StrikeGeometry,type DeferredStrikeDamage } from './atomicStrike';
type Phase='nimble-dodge'|'shield-block';
type Saved={kind:'strike-defense-v1';phase:Phase;targetId:string;weaponId:string;damage?:DeferredStrikeDamage};
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
export function createStrikeWindowHandler(geometry?:StrikeGeometry):EffectHandler<Combatant[]>{
 const choice=(i:EffectInvocation,targetId:string,phase:Phase):ReactionChoice=>({id:i.occurrenceId+':'+phase,eventId:phase==='shield-block'?i.action.context.instance!.id+':damage.before':i.occurrenceId+':nimble-dodge:event',reactorId:targetId,actionId:'reaction:'+phase});
 const pending=(i:EffectInvocation,saved:Saved,changes:Extract<EventResolution,{status:'pending'}>['changes']=[],events:Extract<EventResolution,{status:'pending'}>['events']=[]):EventResolution=>({
  status:'pending',windowId:i.occurrenceId+':'+saved.phase,choices:[choice(i,saved.targetId,saved.phase)],continuation:json(saved),changes,events,trace:[],
 });
 const resolve=(state:Readonly<Combatant[]>,i:EffectInvocation,targetId:string,weaponId:string,random:RandomSource,dodge=false):EventResolution=>{
  if(!geometry||!i.action.context.instance)throw Error('Strike geometry unavailable');
  const result=resolvePilotStrike(state,i.action.context.instance,targetId,weaponId,geometry,random,dodge,!!geometry.defensiveWindows);
  if(result.deferredDamage)return pending(i,{kind:'strike-defense-v1',phase:'shield-block',targetId,weaponId,damage:result.deferredDamage},result.changes,result.events);
  return {status:'continue',changes:result.changes,events:result.events,trace:result.trace};
 };
 return {
  type:'strike.resolve',
  validate(state,i){
   const a=i.action.context,w=a.facts['strike.weaponId'];
   const issues=!geometry||typeof w!=='string'||a.targetIds.length!==1?['Strike geometry or weapon unavailable']:strikePilotIssues(state,a.actorId,a.targetIds[0],w,geometry,'ordinary',1);
   return issues.map(message=>({code:'unsupported-strike',ruleId:STRIKE,message,source:strikeSource}));
  },
  begin(state,i,random){
   const a=i.action.context,targetId=a.targetIds[0],weaponId=String(a.facts['strike.weaponId']);
   if(!geometry||!a.instance)throw Error('Strike geometry unavailable');
   if(geometry.defensiveWindows&&strikeDodgeEligible(state,a.instance,targetId,geometry)){
    const e=strikeEvent(a.instance,'check.before',targetId,{kind:'targeting',weaponId});
    return pending(i,{kind:'strike-defense-v1',phase:'nimble-dodge',targetId,weaponId},[],[{...e,id:i.occurrenceId+':nimble-dodge:event'}]);
   }
   return resolve(state,i,targetId,weaponId,random);
  },
  resume(state,i,continuation,decision:ReactionDecision,random){
   const saved=continuation as unknown as Saved,a=i.action.context;
   if(!geometry||!a.instance||saved?.kind!=='strike-defense-v1'||saved.targetId!==a.targetIds[0]||saved.weaponId!==a.facts['strike.weaponId']||!['nimble-dodge','shield-block'].includes(saved.phase))throw Error('Invalid Strike continuation');
   if(decision.windowId!==i.occurrenceId+':'+saved.phase||decision.choiceId!==null&&decision.choiceId!==choice(i,saved.targetId,saved.phase).id)throw Error('Invalid defense decision');
   const accept=decision.choiceId!==null;
   if(saved.phase==='nimble-dodge'){
    if(accept&&!strikeDodgeEligible(state,a.instance,saved.targetId,geometry))throw Error('Nimble Dodge no longer eligible');
    return resolve(state,i,saved.targetId,saved.weaponId,random,accept);
   }
   if(!saved.damage||saved.damage.targetId!==saved.targetId||saved.damage.weaponId!==saved.weaponId)throw Error('Invalid damage continuation');
   if(accept&&!strikeShieldEligible(state,a.instance,saved.damage))throw Error('Shield Block no longer eligible');
   const result=finishPilotStrikeDamage(state,a.instance,saved.damage,geometry,random,accept);
   return {status:'continue',changes:result.changes,events:result.events,trace:result.trace};
  },
 };
}
