import type {Combatant} from '../../../types/pf2e';
import type {RuleEvent,ReactionChoice,StateChange} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {MovementPath} from './movementWindows';
import {planGroundMovement,projectGroundMove,type GroundGeometry} from './groundMovement';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {computeReachableCells,getTileElevationFt,hasCondition} from '../../combatEngine';
import {checkCreatureLine} from '../combat/visibility';
import {hasMovementTerrain} from './temporaryBattlefieldTerrain';

/** No Escape (Player Core 2, barbarian 2; rage). Trigger: an enemy within
 * your reach attempts to move away from you. Effect: Stride up to your Speed,
 * keeping it in reach. The engine settles the reaction once the enemy's move
 * completes: it is offered when the move started within the barbarian's reach
 * and ended outside it, and every offered destination puts the enemy back in
 * reach. Destinations whose route would provoke a reaction or meet terrain
 * consequences are not offered (the safe Stride subset). */
export const NO_ESCAPE='movement.no-escape-stride';
const actionId='reaction:no-escape';
const source={id:'feats:lT8XlX1Ig900BblS',kind:'feat' as const,name:'No Escape'};
const action={id:'stride',traits:['move','rage']};
const ordinary=(a:Combatant)=>!a.defeated&&a.currentHp>0&&!a.mountedOnId&&!a.mountedRiderId&&!a.masterCombatantId&&!a.companionKind;
export const ownsNoEscape=(a:Combatant)=>acquiredClassFeat(a,'barbarian','no escape',2);
export function noEscapeReachFt(a:Combatant){
 return Math.max(meleeReachFt(a),...a.weapons.filter(w=>!w.isRanged).map(w=>meleeReachFt(a,w)));
}
function eligible(a:Combatant,mover:Combatant){
 return a.id!==mover.id&&a.side!==mover.side&&ordinary(a)&&ordinary(mover)&&ownsNoEscape(a)&&hasCondition(a,'Raging')&&combatReactionEligible(a,action);
}
function options(state:readonly Combatant[],moverId:string,reactorId:string,g:GroundGeometry){
 const mover=state.find(a=>a.id===moverId),a=state.find(c=>c.id===reactorId);
 if(!mover||!a||!eligible(a,mover)||hasMovementTerrain(state))return [];
 const reach=noEscapeReachFt(a);
 const cells=computeReachableCells(a,g.encounter,g.tileMap,[...state],'stride');
 return [...cells.values()].flatMap(cell=>{
  const key=cell.path.at(-1);
  if(!key||cell.path.length<2)return [];
  const [x,y]=key.split(',').map(Number),zFt=getTileElevationFt(x,y,g.tileMap);
  if(!withinCreatureReach({...a,x,y,zFt},mover,reach))return [];
  const p=planGroundMovement(state,a.id,'stride',x,y,{...g,movementConsequences:undefined},cell.path,false,true);
  if(p.route!=='resolver')return [];
  const provokes=!p.suppressReactions&&p.path.slice(0,-1).some(k=>{
   const [px,py]=k.split(',').map(Number);
   return reactiveStrikeCandidates(a,{x:px,y:py,zFt:getTileElevationFt(px,py,g.tileMap)},state,'departure',(r,pt)=>!checkCreatureLine(r,{...a,...pt},g.tileMap).blocked,g.strike).length>0;
  });
  return provokes?[]:[p];
 }).sort((l,r)=>l.cost-r.cost||l.y-r.y||l.x-r.x);
}
/** Freeze which raging barbarians the completed move left. */
export function noEscapeCompletionFacts(state:readonly Combatant[],i:EffectInvocation,path:MovementPath,g:GroundGeometry):Record<string,string[]>{
 const mover=state.find(a=>a.id===i.action.context.actorId),start=path.points[0],end=path.points.at(-1);
 if(!mover||!start||!end||mover.x!==end.x||mover.y!==end.y)return {};
 const ids=state.filter(a=>eligible(a,mover)&&withinCreatureReach(a,{...mover,...start},noEscapeReachFt(a))&&!withinCreatureReach(a,mover,noEscapeReachFt(a))&&options(state,mover.id,a.id,g).length>0).map(a=>a.id);
 return ids.length?{noEscapeReactorIds:ids}:{};
}
export function noEscapeChoices(state:readonly Combatant[],event:RuleEvent,g:GroundGeometry):ReactionChoice[]{
 const ids=event.data.noEscapeReactorIds;
 if(event.type!=='movement.completed'||event.data.movementCompleted!==true||!Array.isArray(ids))return [];
 return ids.filter((id):id is string=>typeof id==='string').flatMap(id=>options(state,event.actorId,id,g).map(p=>({id:JSON.stringify([event.id,id,p.x,p.y]),eventId:event.id,reactorId:id,actionId})));
}
export const isNoEscapeChoice=(c:ReactionChoice)=>c.actionId===actionId;
export function noEscapeChange(state:readonly Combatant[],choice:ReactionChoice,event:RuleEvent,g:GroundGeometry):StateChange{
 if(!noEscapeChoices(state,event,g).some(c=>c.id===choice.id&&c.reactorId===choice.reactorId))throw Error('Unbound No Escape reaction');
 const [,,x,y]=JSON.parse(choice.id);
 return {id:choice.id+':stride',type:NO_ESCAPE,entityId:choice.reactorId,source,data:{moverId:event.actorId,x,y}};
}
export function applyNoEscapeChange(state:readonly Combatant[],change:StateChange,g:GroundGeometry){
 const {moverId,x,y}=change.data;
 if(change.type!==NO_ESCAPE||change.source.id!==source.id||typeof moverId!=='string'||typeof x!=='number'||typeof y!=='number')throw Error('Invalid No Escape receipt');
 const p=options(state,moverId,change.entityId,g).find(p=>p.x===x&&p.y===y);
 if(!p)throw Error('No Escape destination or reaction unavailable');
 const paid=state.map(a=>a.id===change.entityId?spendCombatReaction(a,action):a);
 return projectGroundMove(paid,change.entityId,p,g);
}
