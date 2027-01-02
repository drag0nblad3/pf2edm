import type {Combatant} from '../../../types/pf2e';
import type {PreparedAction} from '../core/actionResolver';
import type {ActionInstance,Json,RandomSource,StateChange,ReactionChoice,RuleEvent} from '../core/contracts';
import type {MutationPort} from '../core/transactions';
import {createReactionDriver} from '../resolution/reactions.mjs';
import {beginStrikePhase,resumeStrikePhase,defensiveCandidates,applyDefensiveReaction,settleStrikeChange} from './strikeWindows';
import {STRIKE,strikePilotIssues} from './atomicStrike';
import {combatActionRestrictions} from './combatConditionProjection';
import {reactiveStrikeCandidates,reactionStrikeDisrupts} from './legacyReactiveStrike';
import {checkCreatureLine} from '../combat/visibility';
import {beginPreparedCounteract,preparedCounteractChoices,PREPARED_COUNTERACT,type Countercast} from './preparedCounteractReaction';
import {beginCounterspell,counterspellChoices,isCounterspell} from './counterspell';
import type {GroundGeometry} from './groundMovement';
import type {StrikeGeometry} from './atomicStrike';

export function manipulateThreats(state:readonly Combatant[],actor:Combatant,geometry:GroundGeometry){
 if(actor.mergedFamiliar)return [];
 return reactiveStrikeCandidates(actor,actor,state,'manipulate',(r,p)=>!checkCreatureLine(r,{...actor,...p},geometry.tileMap).blocked,geometry.strike);
}
/** An action with the concentrate trait alone: few reactions answer it. */
export const CONCENTRATE_WINDOW='concentrate-action';
export function concentrateThreats(state:readonly Combatant[],actor:Combatant,geometry:GroundGeometry){
 return actor.mergedFamiliar?[]:reactiveStrikeCandidates(actor,actor,state,'concentrate',(r,p)=>!checkCreatureLine(r,{...actor,...p},geometry.tileMap).blocked,geometry.strike);
}
export function rangedAttackThreats(state:readonly Combatant[],actor:Combatant,geometry:GroundGeometry){
 return reactiveStrikeCandidates(actor,actor,state,'ranged',(r,p)=>!checkCreatureLine(r,{...actor,...p},geometry.tileMap).blocked,geometry.strike);
}
/** A move action that never leaves its square triggers when it is over. */
export function stationaryMoveThreats(state:readonly Combatant[],actor:Combatant,geometry:GroundGeometry){
 if(actor.mergedFamiliar)return [];
 return reactiveStrikeCandidates(actor,actor,state,'stationary',(r,p)=>!checkCreatureLine(r,{...actor,...p},geometry.tileMap).blocked,geometry.strike);
}
export const STATIONARY_MOVE_WINDOW='stationary-move';
/** A move action that leaves its place at once and has no path of its own, such as up a ladder. */
export const LEAVING_WINDOW='leaving-move';
export function departureThreats(state:readonly Combatant[],actor:Combatant,geometry:GroundGeometry){
 return actor.mergedFamiliar?[]:reactiveStrikeCandidates(actor,actor,state,'departure',(r,p)=>!checkCreatureLine(r,{...actor,...p},geometry.tileMap).blocked,geometry.strike);
}
/** Whether this board can stop for reactions to an action's start. */
export function rootReactionWindowsEnabled(g:GroundGeometry['strike']):boolean{
 return !!g&&!g.reviewedStrikeRiders&&g.defensiveWindows===true;
}
export function rootManipulateReactionIssue(state:readonly Combatant[],actor:Combatant,geometry:GroundGeometry):string|undefined{
 const threats=manipulateThreats(state,actor,geometry);
 if(!threats.length)return;
 // With windows, whoever can answer does. A foe who can is never a reason to refuse the action.
 if(!rootReactionWindowsEnabled(geometry.strike))return 'Unsupported root Manipulate response';
}
/** One whole reaction Strike with no window for anyone to answer it. */
export function strikeAtOnce(state:readonly Combatant[],s:{attackerId:string;targetId:string;weaponId:string;departure?:boolean},parent:Pick<ActionInstance,'id'|'rootId'>,g:StrikeGeometry,random:RandomSource){
 const changes:StateChange[]=[],events:RuleEvent[]=[],id=JSON.stringify([parent.id+':answered',s.attackerId,s.weaponId]);
 let working=[...state],phase=beginStrikePhase(working,{instance:{id,rootId:parent.rootId,parentId:parent.id,actionId:STRIKE,actorId:s.attackerId,mode:'reaction'},targetId:s.targetId,weaponId:s.weaponId,parentEventId:parent.id,...(s.departure?{movementReaction:true}:{})},g,random);
 for(;;){
  for(const change of phase.changes)working=settleStrikeChange(working,change,g);
  changes.push(...phase.changes);events.push(...phase.events);
  if(phase.status==='finished')return {state:working,changes,events};
  events.push(phase.event);
  phase=resumeStrikePhase(working,phase.continuation,phase.event,g,random);
 }
}
/** Foes who answer something done inside another action: a backup weapon drawn as a Strike misfires, an ally's Stride on a commander's word.
 * No window opens that deep, so each of them answers at once, and nobody is asked about a shield. `stopped` when the doing was disrupted or its doer is down. */
export function answerAtOnce(state:readonly Combatant[],actorId:string,what:'manipulate'|'departure',parent:Pick<ActionInstance,'id'|'rootId'>,g:StrikeGeometry,random:RandomSource){
 const ground={encounter:g.encounter,tileMap:g.tileMap,strike:g},answered=new Set<string>(),changes:StateChange[]=[],events:RuleEvent[]=[],told:string[]=[];
 const doer=()=>working.find(c=>c.id===actorId),down=()=>{const c=doer();return !c||c.defeated||c.currentHp<=0;};
 let working=[...state],disrupted=false;
 while(!down()&&!disrupted){
  const next=(what==='manipulate'?manipulateThreats:departureThreats)(working,doer()!,ground).find(({reactor,weapon})=>!answered.has(reactor.id)&&!strikePilotIssues(working,reactor.id,actorId,weapon.id,g,'reaction',0).length);
  if(!next)break;
  answered.add(next.reactor.id);
  const hp=doer()!.currentHp,answer=strikeAtOnce(working,{attackerId:next.reactor.id,targetId:actorId,weaponId:next.weapon.id,departure:what==='departure'},parent,g,random);
  working=answer.state;changes.push(...answer.changes);events.push(...answer.events);
  disrupted=reactionStrikeDisrupts(next.actionId,what==='manipulate'?'manipulate':'move')&&answer.changes.some(c=>c.type==='strike.check'&&c.data.degree==='criticalSuccess');
  const lost=hp-(doer()?.currentHp??0);
  told.push(next.reactor.name+' answers with '+next.weapon.name+(lost>0?' for '+lost+' damage':' and does no harm')+(disrupted?', which stops it':'')+'.');
 }
 return {state:working,changes,events,told,stopped:disrupted||down()};
}
const attackWindow=(e:RuleEvent)=>e.data.window==='equipment-manipulate'||e.data.window===CONCENTRATE_WINDOW||e.data.window==='ranged-attack'||e.data.window===STATIONARY_MOVE_WINDOW||e.data.window===LEAVING_WINDOW;
const json=(value:unknown)=>JSON.parse(JSON.stringify(value)) as Json;
type ReactionPhase=ReturnType<typeof beginStrikePhase>;
/** Preserve critical disruption across nested Shield Block windows. */
export function markDisruptingReaction(result:ReactionPhase,alreadyCritical=false,disrupts=true){
 const critical=disrupts&&(alreadyCritical||result.changes.some(c=>c.type==='strike.check'&&c.data.degree==='criticalSuccess'));
 return result.status==='window'?{...result,continuation:json({kind:'manipulate-strike-v1',critical,inner:result.continuation,...(!disrupts?{ranged:true}:{})})}:
   {...result,disruptsTrigger:critical};
}
type DisruptionRecovery=(actor:Combatant,random:RandomSource)=>{natural:number|null;dc:number;success:boolean;source:string}|undefined;
/** Everyone who can counteract this casting. */
export const castCounterChoices=(state:readonly Combatant[],event:RuleEvent,cast:Countercast,g:StrikeGeometry)=>[...preparedCounteractChoices(state,event,cast,g),...counterspellChoices(state,event,cast,g)];
export function createManipulateReactionDriver(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,recover?:DisruptionRecovery,cast?:Countercast){
 /** Recovery belongs to the individual disrupting reaction, before the
  * scheduler marks its root trigger disrupted. Independent later reactions
  * remain eligible, and all Strike damage and reaction costs remain paid. */
 const recoverTrigger=(state:Combatant[],action:PreparedAction,choice:ReactionChoice,result:ReturnType<typeof markDisruptingReaction>,random:RandomSource)=>{
   if(!recover||result.status!=='finished'||!('disruptsTrigger' in result)||!result.disruptsTrigger)return result;
   const working=result.changes.reduce((s,c)=>mutate(s,c),state);
   const actor=working.find(c=>c.id===action.context.actorId),instance=action.context.instance;
   if(!actor||!instance)return result;
   const check=recover(actor,random);
   if(!check)return result;
   const event:RuleEvent={id:choice.id+':disruption-recovery',type:'check.after',transactionId:instance.rootId,
     actorId:actor.id,actionId:action.definition.id,targetIds:[actor.id],instance,parentEventId:choice.eventId,
     data:{kind:'flat',natural:check.natural,dc:check.dc,success:check.success,sourceId:check.source,window:'reaction-disruption-recovery'}};
   return {...result,disruptsTrigger:!check.success,events:[...result.events,event]};
 };
 const choices=(state:readonly Combatant[],event:RuleEvent)=>{
   const actor=state.find(c=>c.id===event.actorId);
   if(!geometry?.strike||!actor||event.data.window==='equipment-manipulate'&&combatActionRestrictions(actor,{id:'interact',traits:['manipulate']}).length)return [];
   return (event.data.window==='ranged-attack'?rangedAttackThreats:event.data.window===STATIONARY_MOVE_WINDOW?stationaryMoveThreats:event.data.window===LEAVING_WINDOW?departureThreats:event.data.window===CONCENTRATE_WINDOW?concentrateThreats:manipulateThreats)(state,actor,geometry).filter(({reactor,weapon})=>!strikePilotIssues(state,reactor.id,actor.id,weapon.id,geometry.strike!,'reaction',0).length)
     .map(({reactor,weapon,actionId})=>({weapon,choice:{id:JSON.stringify(actionId==='reaction:reactive-strike'?[event.id,reactor.id,weapon.id]:[event.id,reactor.id,weapon.id,actor.id,actionId]),eventId:event.id,reactorId:reactor.id,actionId} as ReactionChoice}));
 };
 const driver=createReactionDriver({
   candidates:(state:Combatant[],_action:PreparedAction,event:RuleEvent,stopped?:boolean)=>attackWindow(event)||event.data.window==='cast-counteract'?[...(attackWindow(event)?choices(state,event).map(x=>x.choice):[]),...(cast&&geometry?.strike&&!stopped?castCounterChoices(state,event,cast,geometry.strike):[])]:geometry?.strike?defensiveCandidates(state,event,geometry.strike):[],
   beginReaction:(state:Combatant[],_action:PreparedAction,choice:ReactionChoice,event:RuleEvent,random:RandomSource)=>{
     if(!geometry?.strike)throw Error('Reaction geometry unavailable');
     if(choice.actionId===PREPARED_COUNTERACT){if(!cast)throw Error('Missing counteract authority');return beginPreparedCounteract(state,choice,event,cast,geometry.strike,random);}
     if(isCounterspell(choice.actionId)){if(!cast)throw Error('Missing counteract authority');return beginCounterspell(state,choice,event,cast,geometry.strike,random);}
     if(!attackWindow(event))return applyDefensiveReaction(state,choice,event,geometry.strike,random);
     const selected=choices(state,event).find(x=>x.choice.id===choice.id);
     if(!selected||!event.instance)throw Error('Invalid Manipulate reaction choice');
     const instance={id:choice.id,rootId:event.instance.rootId,parentId:event.instance.id,actionId:STRIKE,actorId:choice.reactorId,mode:'reaction' as const};
     return recoverTrigger(state,_action,choice,markDisruptingReaction(beginStrikePhase(state,{instance,targetId:event.actorId,weaponId:selected.weapon.id,parentEventId:event.id,...(event.data.window===STATIONARY_MOVE_WINDOW||event.data.window===LEAVING_WINDOW?{movementReaction:true}:{})},geometry.strike,random),false,event.data.window===LEAVING_WINDOW?reactionStrikeDisrupts(choice.actionId,'move'):(event.data.window==='equipment-manipulate'||event.data.window===CONCENTRATE_WINDOW)&&reactionStrikeDisrupts(choice.actionId,'manipulate')),random);
   },
   resumeReaction:(state:Combatant[],_action:PreparedAction,_choice:ReactionChoice,value:Json,outcome:{event:RuleEvent;disrupted:boolean},random:RandomSource)=>{
     const saved=value as unknown as {kind:string;critical:boolean;inner:Json;ranged?:true};
     if(saved?.kind!=='manipulate-strike-v1'||typeof saved.critical!=='boolean'||!geometry?.strike)throw Error('Invalid Manipulate continuation');
     if(outcome.disrupted)return recoverTrigger(state,_action,_choice,{status:'finished',disruptsTrigger:saved.critical,changes:[],events:[],trace:[]},random);
     return recoverTrigger(state,_action,_choice,markDisruptingReaction(resumeStrikePhase(state,saved.inner,outcome.event,geometry.strike,random),saved.critical,!saved.ranged),random);
   },
   mutate,
 });
 return driver;
}
