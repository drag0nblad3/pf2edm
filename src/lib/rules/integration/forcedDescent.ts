import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import {removeCondition} from '../combat/conditionState';
import {isAirborne} from '../combat/groundContact';
import {footprintFits,getTileElevationFt,nearestLegalAnchor} from '../combat/gridGeometry';
import {applyForcedMovementPlacement,forcedDescentPoint} from '../combat/legacyBoardMovement';
import {settleCombatConditionGrants} from './combatConditionGrants';

/** Brought down without falling damage: falling stone or a felling blow. Whoever
 * reaches the ground stops flying, and `held` may keep it there. */
export function pressDown(state:readonly Combatant[],targetId:string,feet:number,g:StrikeGeometry,held?:ConditionInstance):Combatant[]{
 const target=state.find(c=>c.id===targetId);
 if(!target||target.defeated)return [...state];
 const ground=getTileElevationFt(target.x,target.y,g.tileMap),high=target.zFt>ground;
 if(!high&&!isAirborne(target))return [...state];
 const point=high?forcedDescentPoint(state,target,feet,g.encounter,g.tileMap):undefined;
 if(high&&!point)return [...state];
 const next=point?applyForcedMovementPlacement(state,targetId,point):[...state];
 if(next.find(c=>c.id===targetId)!.zFt>ground)return next;
 const stopped=next.map(c=>c.id===targetId?{...c,conditions:removeCondition(c.conditions,'Flying')}:c);
 const landed=held?settleCombatConditionGrants(stopped,targetId,[held],undefined,false,g.nowSeconds):stopped;
 // Over a raised wall or a mound there is no room to stand, so it comes down beside it.
 const down=landed.find(c=>c.id===targetId)!,beside=footprintFits(down,g.encounter,g.tileMap)?undefined:nearestLegalAnchor(down,g.encounter,g.tileMap,landed);
 return beside?applyForcedMovementPlacement(landed,targetId,{...beside,zFt:getTileElevationFt(beside.x,beside.y,g.tileMap)}):landed;
}
