import type {Combatant} from '../../../types/pf2e';
import type {PreparedAction} from '../core/actionResolver';
import type {Json,RandomSource,ReactionChoice,RuleEvent} from '../core/contracts';
import type {MutationPort} from '../core/transactions';
import {createReactionDriver} from '../resolution/reactions.mjs';
import {beginStrikePhase,resumeStrikePhase,defensiveCandidates,applyDefensiveReaction} from './strikeWindows';
import {STRIKE,strikePilotIssues} from './atomicStrike';
import {combatActionRestrictions} from './combatConditionProjection';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {checkLineAndCover} from '../../combatEngine';
import type {GroundGeometry} from './groundMovement';

export function manipulateThreats(state:readonly Combatant[],actor:Combatant,geometry:GroundGeometry){
 return reactiveStrikeCandidates(actor,actor,state,'manipulate',(r,p)=>!checkLineAndCover(r.x,r.y,p.x,p.y,geometry.tileMap).blocked);
}
const json=(value:unknown)=>JSON.parse(JSON.stringify(value)) as Json;
type ReactionPhase=ReturnType<typeof beginStrikePhase>;
/** Preserve critical disruption across nested Shield Block windows. */
function markManipulateReaction(result:ReactionPhase,alreadyCritical=false){
 const critical=alreadyCritical||result.changes.some(c=>c.type==='strike.check'&&c.data.degree==='criticalSuccess');
 return result.status==='window'?{...result,continuation:json({kind:'manipulate-strike-v1',critical,inner:result.continuation})}:
   {...result,disruptsTrigger:critical};
}
export function createManipulateReactionDriver(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>){
 const choices=(state:readonly Combatant[],event:RuleEvent)=>{
   const actor=state.find(c=>c.id===event.actorId);
   if(!geometry?.strike||!actor||combatActionRestrictions(actor,{id:'interact',traits:['manipulate']}).length)return [];
   return manipulateThreats(state,actor,geometry).filter(({reactor,weapon})=>!strikePilotIssues(state,reactor.id,actor.id,weapon.id,geometry.strike!,'reaction',0).length)
     .map(({reactor,weapon})=>({weapon,choice:{id:JSON.stringify([event.id,reactor.id,weapon.id]),eventId:event.id,reactorId:reactor.id,actionId:'reaction:reactive-strike'} as ReactionChoice}));
 };
 const driver=createReactionDriver({
   candidates:(state:Combatant[],_action:PreparedAction,event:RuleEvent)=>event.data.window==='equipment-manipulate'?choices(state,event).map(x=>x.choice):geometry?.strike?defensiveCandidates(state,event,geometry.strike):[],
   beginReaction:(state:Combatant[],_action:PreparedAction,choice:ReactionChoice,event:RuleEvent,random:RandomSource)=>{
     if(!geometry?.strike)throw Error('Reaction geometry unavailable');
     if(event.data.window!=='equipment-manipulate')return applyDefensiveReaction(state,choice,event,geometry.strike,random);
     const selected=choices(state,event).find(x=>x.choice.id===choice.id);
     if(!selected||!event.instance)throw Error('Invalid Manipulate reaction choice');
     const instance={id:choice.id,rootId:event.instance.rootId,parentId:event.instance.id,actionId:STRIKE,actorId:choice.reactorId,mode:'reaction' as const};
     return markManipulateReaction(beginStrikePhase(state,{instance,targetId:event.actorId,weaponId:selected.weapon.id,parentEventId:event.id},geometry.strike,random));
   },
   resumeReaction:(state:Combatant[],_action:PreparedAction,_choice:ReactionChoice,value:Json,outcome:{event:RuleEvent;disrupted:boolean},random:RandomSource)=>{
     const saved=value as unknown as {kind:string;critical:boolean;inner:Json};
     if(saved?.kind!=='manipulate-strike-v1'||typeof saved.critical!=='boolean'||!geometry?.strike)throw Error('Invalid Manipulate continuation');
     if(outcome.disrupted)return {status:'finished',disruptsTrigger:saved.critical,changes:[],events:[],trace:[]};
     return markManipulateReaction(resumeStrikePhase(state,saved.inner,outcome.event,geometry.strike,random),saved.critical);
   },
   mutate,
 });
 return driver;
}
