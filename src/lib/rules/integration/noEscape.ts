import type {Combatant} from '../../../types/pf2e';
import type {RuleEvent,ReactionChoice,StateChange} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {MovementPath} from './movementWindows';
import {planGroundMovement,projectGroundMove,type GroundGeometry} from './groundMovement';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {rangerPreyActive} from '../../playerRules';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {computeReachableCells,getTileElevationFt,hasCondition} from '../../combatEngine';
import {checkCreatureLine} from '../combat/visibility';
import {hasMovementTerrain} from './temporaryBattlefieldTerrain';

/** No Escape (Player Core 2, barbarian 2; rage) and other pursuit reactions. Trigger: an enemy within
 * your reach attempts to move away from you. Effect: Stride up to your Speed,
 * keeping it in reach. The engine settles the reaction once the enemy's move
 * completes: it is offered when the move started within the barbarian's reach
 * and ended outside it, and every offered destination puts the enemy back in
 * reach. Destinations whose route would provoke a reaction or meet terrain
 * consequences are not offered (the safe Stride subset). */
export const NO_ESCAPE='movement.no-escape-stride';
/** Pursuit reactions: Stride after a creature whose completed move left you.
 * One table: trigger start (within reach or adjacent), where the Stride must
 * end, and whether the Stride ignores the triggering creature's reactions. */
type PursuitProfile={actionId:string;source:{id:string;kind:'feat';name:string};action:{id:string;traits:string[]};
 owns:(a:Combatant)=>boolean;ready:(a:Combatant)=>boolean;rangeFt:(a:Combatant)=>number;/** A limit on whose movement triggers it. */against?:(a:Combatant,mover:Combatant)=>boolean;ignoreMoverReactions?:boolean};
const ordinary=(a:Combatant)=>!a.defeated&&a.currentHp>0&&!a.mountedOnId&&!a.mountedRiderId&&!a.masterCombatantId&&!a.companionKind;
export const ownsNoEscape=(a:Combatant)=>acquiredClassFeat(a,'barbarian','no escape',2);
export function noEscapeReachFt(a:Combatant){
 return Math.max(meleeReachFt(a),...a.weapons.filter(w=>!w.isRanged).map(w=>meleeReachFt(a,w)));
}
export const PURSUIT_PROFILES:readonly PursuitProfile[]=[
 // No Escape (PC2 barbarian 2; rage): an enemy within your reach moves away; Stride, keeping it in reach.
 {actionId:'reaction:no-escape',source:{id:'feats:lT8XlX1Ig900BblS',kind:'feat',name:'No Escape'},action:{id:'stride',traits:['move','rage']},
  owns:ownsNoEscape,ready:a=>hasCondition(a,'Raging'),rangeFt:noEscapeReachFt},
 // Reactive Pursuit (PC1 rogue 4, feats:VVsYBmVi2E1u9E5Z): an adjacent foe moves away;
 // Stride, ending adjacent to it; the move doesn't trigger that foe's reactions.
 {actionId:'reaction:reactive-pursuit',source:{id:'feats:VVsYBmVi2E1u9E5Z',kind:'feat',name:'Reactive Pursuit'},action:{id:'stride',traits:['move']},
  owns:a=>acquiredClassFeat(a,'rogue','reactive pursuit',4),ready:()=>true,rangeFt:()=>5,ignoreMoverReactions:true},
 // Relentless Stalker (ranger 2): hunted prey next to you moves away; Stride, staying adjacent.
 {actionId:'reaction:relentless-stalker',source:{id:'feats:e9NcDk6ds5YebGvb',kind:'feat',name:'Relentless Stalker'},action:{id:'stride',traits:['move']},
  owns:a=>acquiredClassFeat(a,'ranger','relentless stalker',2),ready:()=>true,against:(a,mover)=>rangerPreyActive(a,mover.id),rangeFt:()=>5},
];
const profileFor=(actionId:string)=>PURSUIT_PROFILES.find(p=>p.actionId===actionId);
const profileBySource=(id:string)=>PURSUIT_PROFILES.find(p=>p.source.id===id);
function eligible(p:PursuitProfile,a:Combatant,mover:Combatant){
 return a.id!==mover.id&&a.side!==mover.side&&ordinary(a)&&ordinary(mover)&&p.owns(a)&&p.ready(a)&&(!p.against||p.against(a,mover))&&combatReactionEligible(a,p.action);
}
function options(p:PursuitProfile,state:readonly Combatant[],moverId:string,reactorId:string,g:GroundGeometry){
 const mover=state.find(a=>a.id===moverId),a=state.find(c=>c.id===reactorId);
 if(!mover||!a||!eligible(p,a,mover)||hasMovementTerrain(state))return [];
 const reach=p.rangeFt(a);
 const cells=computeReachableCells(a,g.encounter,g.tileMap,[...state],'stride');
 const threats=p.ignoreMoverReactions?state.filter(c=>c.id!==mover.id):state;
 return [...cells.values()].flatMap(cell=>{
  const key=cell.path.at(-1);
  if(!key||cell.path.length<2)return [];
  const [x,y]=key.split(',').map(Number),zFt=getTileElevationFt(x,y,g.tileMap);
  if(!withinCreatureReach({...a,x,y,zFt},mover,reach))return [];
  const plan=planGroundMovement(state,a.id,'stride',x,y,{...g,movementConsequences:undefined},cell.path,false,true);
  if(plan.route!=='resolver')return [];
  const provokes=!plan.suppressReactions&&plan.path.slice(0,-1).some(k=>{
   const [px,py]=k.split(',').map(Number);
   return reactiveStrikeCandidates(a,{x:px,y:py,zFt:getTileElevationFt(px,py,g.tileMap)},threats,'departure',(r,pt)=>!checkCreatureLine(r,{...a,...pt},g.tileMap).blocked,g.strike).length>0;
  });
  return provokes?[]:[plan];
 }).sort((l,r)=>l.cost-r.cost||l.y-r.y||l.x-r.x);
}
/** Freeze which pursuers the completed move left: "<actionId>|<reactorId>". */
export function noEscapeCompletionFacts(state:readonly Combatant[],i:EffectInvocation,path:MovementPath,g:GroundGeometry):Record<string,string[]>{
 const mover=state.find(a=>a.id===i.action.context.actorId),start=path.points[0],end=path.points.at(-1);
 if(!mover||!start||!end||mover.x!==end.x||mover.y!==end.y)return {};
 const ids=PURSUIT_PROFILES.flatMap(p=>state.filter(a=>eligible(p,a,mover)&&withinCreatureReach(a,{...mover,...start},p.rangeFt(a))&&!withinCreatureReach(a,mover,p.rangeFt(a))&&options(p,state,mover.id,a.id,g).length>0).map(a=>p.actionId+'|'+a.id));
 return ids.length?{pursuitReactors:ids}:{};
}
export function noEscapeChoices(state:readonly Combatant[],event:RuleEvent,g:GroundGeometry):ReactionChoice[]{
 const ids=event.data.pursuitReactors;
 if(event.type!=='movement.completed'||event.data.movementCompleted!==true||!Array.isArray(ids))return [];
 return ids.filter((id):id is string=>typeof id==='string').flatMap(entry=>{
  const [actionId,id]=entry.split('|'),p=profileFor(actionId);
  return p&&id?options(p,state,event.actorId,id,g).map(o=>({id:JSON.stringify([event.id,id,o.x,o.y,...(actionId==='reaction:no-escape'?[]:[actionId])]),eventId:event.id,reactorId:id,actionId})):[];
 });
}
export const isNoEscapeChoice=(c:ReactionChoice)=>!!profileFor(c.actionId);
export function noEscapeChange(state:readonly Combatant[],choice:ReactionChoice,event:RuleEvent,g:GroundGeometry):StateChange{
 const p=profileFor(choice.actionId);
 if(!p||!noEscapeChoices(state,event,g).some(c=>c.id===choice.id&&c.reactorId===choice.reactorId&&c.actionId===choice.actionId))throw Error('Unbound pursuit reaction');
 const [,,x,y]=JSON.parse(choice.id);
 return {id:choice.id+':stride',type:NO_ESCAPE,entityId:choice.reactorId,source:p.source,data:{moverId:event.actorId,x,y}};
}
export function applyNoEscapeChange(state:readonly Combatant[],change:StateChange,g:GroundGeometry){
 const {moverId,x,y}=change.data,p=profileBySource(change.source.id);
 if(change.type!==NO_ESCAPE||!p||typeof moverId!=='string'||typeof x!=='number'||typeof y!=='number')throw Error('Invalid pursuit receipt');
 const plan=options(p,state,moverId,change.entityId,g).find(o=>o.x===x&&o.y===y);
 if(!plan)throw Error('Pursuit destination or reaction unavailable');
 const paid=state.map(a=>a.id===change.entityId?spendCombatReaction(a,p.action):a);
 return projectGroundMove(paid,change.entityId,plan,g);
}
