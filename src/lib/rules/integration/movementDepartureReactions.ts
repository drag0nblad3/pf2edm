import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import type {Json,RuleEvent,ReactionChoice,StateChange,RandomSource} from '../core/contracts';
import type {MovementWindowPorts} from './movementWindows';
import type {EffectHandler} from '../core/effectRegistry';
import {getBasicCombatRegistry,SWIM} from './basicCombatRegistry';
import {approachStrikeReactionCandidates,beginApproachStrikeReaction,isApproachStrikeReaction} from './movementApproachStrikeReaction';
import type {GroundGeometry} from './groundMovement';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {checkCreatureLine} from '../combat/visibility';
import {withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {compiledMoveTrips} from '../imports/compiledCreatureStrikes';
import {publishedRoot} from '../imports/creatureRevision';
import {evaluateDegreeOfSuccess} from '../../pf2eRules';
import {dieRollerFromRandom} from '../resolution/checks';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {reactiveStrikeCandidates,reactionStrikeDisrupts,movementStrikeOutcome} from './legacyReactiveStrike';
import {markDisruptingReaction} from './manipulateReactionDriver';
import {strikePilotIssues,STRIKE} from './atomicStrike';
import {beginStrikePhase,resumeStrikePhase,defensiveCandidates,applyDefensiveReaction} from './strikeWindows';
export const MOVE_TRIP='reaction:move-trip';
export const MOVE_TRIP_CHANGE='movement.move-trip';
type OutcomeContinuation={kind:'movement-strike-outcome-v1';inner:Json;degree?:DegreeOfSuccess;parent:RuleEvent};
export function markMovementStrikeOutcome(result:ReturnType<typeof beginStrikePhase>,choice:ReactionChoice,parent:RuleEvent,prior?:DegreeOfSuccess){
 const receipt=result.changes?.find(c=>c.type==='strike.check'&&c.entityId===choice.reactorId);
 const degree=(receipt?.data.degree??prior) as DegreeOfSuccess|undefined;
 const outcome=movementStrikeOutcome(choice.actionId,degree);
 if(!outcome)throw Error('Missing movement reaction outcome profile');
 if(result.status==='window')return {...result,continuation:{kind:'movement-strike-outcome-v1',inner:result.continuation,parent,...(degree?{degree}:{})} as unknown as Json};
 const events=[...result.events??[]];
 if(outcome.penaltyFt)events.push({id:choice.id+':move-speed',type:'movement.speedLimit',transactionId:parent.transactionId,actorId:parent.actorId,actionId:choice.actionId,targetIds:[parent.actorId],parentEventId:parent.id,data:{movementSpeedPenaltyFt:outcome.penaltyFt}});
 return {...result,events,disruptsTrigger:outcome.disrupt};
}
// Local lookup: importing basicCombatPayment here closes an import cycle
// through basicCombatRegistry (desperatePrayerDefinition before initialization).
const actorFor=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id);
function moveTripRule(reactor:Combatant|undefined){
 const rule=reactor?.side==='enemy'?compiledMoveTrips.get(publishedRoot(reactor)??''):undefined;
 return rule&&reactor!.abilities?.some(a=>a.name===rule.name&&a.actions==='reaction')?rule:undefined;
}
function moveTripChoices(state:readonly Combatant[],mover:Combatant,event:RuleEvent,geometry:GroundGeometry):ReactionChoice[]{
 return state.flatMap(r=>{
  const rule=moveTripRule(r);
  if(!rule||r.id===mover.id||r.side===mover.side||r.defeated||r.currentHp<=0||cannotAct(r)||hasCondition(r,'Confused')||!combatReactionEligible(r))return [];
  if(mover.size!==rule.size)return [];
  const reach=Math.max(5,...r.weapons.filter(w=>!w.isRanged).map(w=>meleeReachFt(r,w)));
  if(!withinCreatureReach(r,mover,reach)||checkCreatureLine(r,mover,geometry.tileMap).blocked)return [];
  return [{id:JSON.stringify([event.id,r.id,MOVE_TRIP,mover.id]),eventId:event.id,reactorId:r.id,actionId:MOVE_TRIP}];
 });
}
function settleMoveTrip(state:readonly Combatant[],choice:ReactionChoice,event:RuleEvent,random:RandomSource){
 const reactor=actorFor(state,choice.reactorId),mover=actorFor(state,event.actorId),rule=moveTripRule(reactor);
 if(!reactor||!mover||!rule)throw Error('Unbound move-trip reaction');
 const natural=dieRollerFromRandom(random)(20),bonus=(reactor.skills as Record<string,number>|undefined)?.[rule.skill]??0,total=natural+bonus,dc=10+(mover.saves?.[rule.defense]??0);
 const degree=evaluateDegreeOfSuccess(natural,total,dc);
 const source={id:rule.sourceId,kind:'creature' as const,name:rule.name};
 const change:StateChange={id:choice.id+':trip',type:MOVE_TRIP_CHANGE,entityId:reactor.id,source,data:{moverId:mover.id,condition:rule.condition,degree,natural,total,dc}};
 const checkEvent:RuleEvent={id:choice.id+':check',type:'check.after',transactionId:event.transactionId,actorId:reactor.id,actionId:MOVE_TRIP,targetIds:[mover.id],parentEventId:event.id,data:{kind:'skill',skill:rule.skill,natural,total,dc,degree}};
 return {status:'finished' as const,changes:[change],events:[checkEvent],trace:[] as const};
}
export function applyMoveTrip(state:readonly Combatant[],change:StateChange):Combatant[]{
 const reactor=actorFor(state,change.entityId),mover=actorFor(state,String(change.data.moverId??'')),rule=moveTripRule(reactor);
 if(change.type!==MOVE_TRIP_CHANGE||!reactor||!mover||!rule||change.source.id!==rule.sourceId)throw Error('Invalid move-trip receipt');
 const spent=state.map(c=>c.id===reactor.id?spendCombatReaction(c):c);
 const degree=change.data.degree as DegreeOfSuccess;
 return degree==='success'||degree==='criticalSuccess'?settleCombatConditionGrants(spent,mover.id,[{name:rule.condition,sourceId:rule.sourceId}]):spent;
}

/** Shared departure/defensive responses for square and grid-layer movement. */
export function departureReactionPorts(geometry?:GroundGeometry,createMovement?:(g:GroundGeometry)=>EffectHandler<Combatant[]>):Pick<MovementWindowPorts<Combatant[]>,'candidates'|'beginReaction'|'resumeReaction'>{
const candidatesFor=(state:readonly Combatant[],actorId:string,event:RuleEvent)=>{
  const actor=actorFor(state,actorId);
  if(!actor||!geometry||cannotAct(actor))return [];
  const candidates=reactiveStrikeCandidates(actor,actor,state,'departure',(r,p)=>!checkCreatureLine(r,{...actor,...p},geometry.tileMap).blocked,geometry.strike);
  if(candidates.length&&!geometry.strike)throw Error('Reactive Strike execution not migrated');
  const rider=state.find(c=>c.id===actor.mountedRiderId&&c.mountedOnId===actor.id&&!c.defeated);
  return candidates.flatMap(({reactor,weapon,actionId})=>{
    if(strikePilotIssues(state,reactor.id,actor.id,weapon.id,geometry.strike!,'reaction',0).length)throw Error('Unsupported Reactive Strike');
    // Other reaction Strike profiles (Stand Still, Disrupt Prey) name the profile in the id.
    if(actionId!=='reaction:reactive-strike')return [{choice:{id:JSON.stringify([event.id,reactor.id,weapon.id,actor.id,actionId]),eventId:event.id,reactorId:reactor.id,actionId} as ReactionChoice,weapon,targetId:actor.id}];
    const choice:ReactionChoice={id:JSON.stringify([event.id,reactor.id,weapon.id]),eventId:event.id,reactorId:reactor.id,actionId:'reaction:reactive-strike'};
    if(!rider)return [{choice,weapon,targetId:actor.id}];
    const option=(targetId:string)=>({choice:{...choice,id:JSON.stringify([event.id,reactor.id,weapon.id,targetId])},weapon,targetId});
    const choices=[option(actor.id)];
    if(!strikePilotIssues(state,reactor.id,rider.id,weapon.id,geometry.strike!,'reaction',0).length&&
       !checkCreatureLine(reactor,rider,geometry.tileMap).blocked)choices.push(option(rider.id));
    return choices;
  });
};
return {
  candidates:(state,action,event)=>event.type==='movement.leave'||event.type==='movement.completed'?[...(event.type==='movement.leave'?candidatesFor(state,action.context.actorId,event).map(x=>x.choice):[]),...(event.type==='movement.leave'&&geometry&&actorFor(state,action.context.actorId)?moveTripChoices(state,actorFor(state,action.context.actorId)!,event,geometry):[]),...(createMovement?approachStrikeReactionCandidates(state,event,geometry).map(x=>x.choice):[])]:
    geometry?.strike?defensiveCandidates(state,event,geometry.strike):[],
  beginReaction:(state,action,choice,event,random)=>{
    if(choice.actionId===MOVE_TRIP)return settleMoveTrip(state,choice,event,random);
    if(isApproachStrikeReaction(choice.actionId)){
      const swim=getBasicCombatRegistry().action(SWIM),parent=action.context.instance;
      if(!geometry||!parent||!swim||!createMovement)throw Error('Approach movement authority unavailable');
      return beginApproachStrikeReaction(state,choice,event,parent,geometry,random,swim,createMovement);
    }
    if(event.type!=='movement.leave'){
      if(!geometry?.strike)throw Error('Defensive geometry unavailable');
      return applyDefensiveReaction(state,choice,event,geometry.strike,random);
    }
    const selected=candidatesFor(state,action.context.actorId,event).find(x=>x.choice.id===choice.id);
    const parent=action.context.instance;
    if(!selected||!parent||!geometry?.strike)throw Error('Invalid reaction choice');
    const child={id:choice.id,rootId:parent.rootId,parentId:parent.id,actionId:STRIKE,actorId:choice.reactorId,mode:'reaction' as const};
    const phase=beginStrikePhase(state,{instance:child,targetId:selected.targetId,weaponId:selected.weapon.id,parentEventId:event.id,movementReaction:event.type==='movement.leave'},geometry.strike,random);
    if(movementStrikeOutcome(choice.actionId))return markMovementStrikeOutcome(phase,choice,event);
    return reactionStrikeDisrupts(choice.actionId,'move')?markDisruptingReaction(phase,false,true):phase;
  },
  resumeReaction:(state,_action,choice,continuation,outcome,random)=>{
    if(!geometry?.strike)throw Error('Nested Strike geometry unavailable');
    if(movementStrikeOutcome(choice.actionId)){
      const saved=continuation as unknown as OutcomeContinuation;
      if(saved.kind!=='movement-strike-outcome-v1'||saved.parent.id!==choice.eventId||saved.degree!==undefined&&!['success','failure','criticalSuccess','criticalFailure'].includes(saved.degree))throw Error('Invalid movement strike outcome continuation');
      const result=outcome.disrupted?{status:'finished' as const,changes:[],events:[],trace:[] as const}:resumeStrikePhase(state,saved.inner,outcome.event,geometry.strike,random);
      return markMovementStrikeOutcome(result,choice,saved.parent,saved.degree);
    }
    const disrupting=reactionStrikeDisrupts(choice.actionId,'move');
    const saved=disrupting?continuation as unknown as {kind:string;critical:boolean;inner:Json}:undefined;
    if(saved&&(saved.kind!=='manipulate-strike-v1'||typeof saved.critical!=='boolean'))throw Error('Invalid disrupting reaction continuation');
    if(outcome.disrupted)return {status:'finished',changes:[],events:[],trace:[],...(saved?.critical?{disruptsTrigger:true}:{})};
    return saved?markDisruptingReaction(resumeStrikePhase(state,saved.inner,outcome.event,geometry.strike,random),saved.critical,true):resumeStrikePhase(state,continuation,outcome.event,geometry.strike,random);
  },
};
}
