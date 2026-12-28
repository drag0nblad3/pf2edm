import type {Combatant} from '../../../types/pf2e';
import type {PreparedAction} from '../core/actionResolver';
import type {Json,RandomSource,ReactionChoice,RuleEvent} from '../core/contracts';
import type {MutationPort} from '../core/transactions';
import {createReactionDriver} from '../resolution/reactions.mjs';
import {beginStrikePhase,resumeStrikePhase,defensiveCandidates,applyDefensiveReaction} from './strikeWindows';
import {STRIKE,strikePilotIssues} from './atomicStrike';
import {combatActionRestrictions} from './combatConditionProjection';
import {reactiveStrikeCandidates,reactionStrikeDisrupts} from './legacyReactiveStrike';
import {checkCreatureLine} from '../combat/visibility';
import {beginPreparedCounteract,preparedCounteractChoices,PREPARED_COUNTERACT,type Countercast} from './preparedCounteractReaction';
import type {GroundGeometry} from './groundMovement';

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
/** Root Manipulate actions opt in only after binding their complete effect.
 * The shared driver must be able to execute every offered response, or the
 * root stays unavailable rather than silently suppressing a reaction. */
export function rootReactionWindowsEnabled(g:GroundGeometry['strike']):boolean{
 return !!g&&!g.reviewedAuras&&!g.reviewedStrikeRiders&&g.defensiveWindows===true;
}
export function rootManipulateReactionIssue(state:readonly Combatant[],actor:Combatant,geometry:GroundGeometry):string|undefined{
 const threats=manipulateThreats(state,actor,geometry);
 if(!threats.length)return;
 const g=geometry.strike;
 if(!g||!rootReactionWindowsEnabled(g)||g.regeneration?.grants.length||
    threats.some(({reactor,weapon})=>strikePilotIssues(state,reactor.id,actor.id,weapon.id,g,'reaction',0).length))
  return 'Unsupported root Manipulate response';
}
const attackWindow=(e:RuleEvent)=>e.data.window==='equipment-manipulate'||e.data.window===CONCENTRATE_WINDOW||e.data.window==='ranged-attack'||e.data.window===STATIONARY_MOVE_WINDOW;
const json=(value:unknown)=>JSON.parse(JSON.stringify(value)) as Json;
type ReactionPhase=ReturnType<typeof beginStrikePhase>;
/** Preserve critical disruption across nested Shield Block windows. */
export function markDisruptingReaction(result:ReactionPhase,alreadyCritical=false,disrupts=true){
 const critical=disrupts&&(alreadyCritical||result.changes.some(c=>c.type==='strike.check'&&c.data.degree==='criticalSuccess'));
 return result.status==='window'?{...result,continuation:json({kind:'manipulate-strike-v1',critical,inner:result.continuation,...(!disrupts?{ranged:true}:{})})}:
   {...result,disruptsTrigger:critical};
}
type DisruptionRecovery=(actor:Combatant,random:RandomSource)=>{natural:number|null;dc:number;success:boolean;source:string}|undefined;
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
   return (event.data.window==='ranged-attack'?rangedAttackThreats:event.data.window===STATIONARY_MOVE_WINDOW?stationaryMoveThreats:event.data.window===CONCENTRATE_WINDOW?concentrateThreats:manipulateThreats)(state,actor,geometry).filter(({reactor,weapon})=>!strikePilotIssues(state,reactor.id,actor.id,weapon.id,geometry.strike!,'reaction',0).length)
     .map(({reactor,weapon,actionId})=>({weapon,choice:{id:JSON.stringify(actionId==='reaction:reactive-strike'?[event.id,reactor.id,weapon.id]:[event.id,reactor.id,weapon.id,actor.id,actionId]),eventId:event.id,reactorId:reactor.id,actionId} as ReactionChoice}));
 };
 const driver=createReactionDriver({
   candidates:(state:Combatant[],_action:PreparedAction,event:RuleEvent)=>attackWindow(event)||event.data.window==='cast-counteract'?[...(attackWindow(event)?choices(state,event).map(x=>x.choice):[]),...(cast&&geometry?.strike?preparedCounteractChoices(state,event,cast,geometry.strike):[])]:geometry?.strike?defensiveCandidates(state,event,geometry.strike):[],
   beginReaction:(state:Combatant[],_action:PreparedAction,choice:ReactionChoice,event:RuleEvent,random:RandomSource)=>{
     if(!geometry?.strike)throw Error('Reaction geometry unavailable');
     if(choice.actionId===PREPARED_COUNTERACT){if(!cast)throw Error('Missing counteract authority');return beginPreparedCounteract(state,choice,event,cast,geometry.strike,random);}
     if(!attackWindow(event))return applyDefensiveReaction(state,choice,event,geometry.strike,random);
     const selected=choices(state,event).find(x=>x.choice.id===choice.id);
     if(!selected||!event.instance)throw Error('Invalid Manipulate reaction choice');
     const instance={id:choice.id,rootId:event.instance.rootId,parentId:event.instance.id,actionId:STRIKE,actorId:choice.reactorId,mode:'reaction' as const};
     return recoverTrigger(state,_action,choice,markDisruptingReaction(beginStrikePhase(state,{instance,targetId:event.actorId,weaponId:selected.weapon.id,parentEventId:event.id,...(event.data.window===STATIONARY_MOVE_WINDOW?{movementReaction:true}:{})},geometry.strike,random),false,(event.data.window==='equipment-manipulate'||event.data.window===CONCENTRATE_WINDOW)&&reactionStrikeDisrupts(choice.actionId,'manipulate')),random);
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
