import type {Combatant} from '../../../types/pf2e';
import type {SaveAbilityGeometry} from './reviewedSaveAbility';
import {footprintCells} from '../combat/gridGeometry';
import {checkLineAndCover,computeSquareLightLevel} from '../combat/visibility';
import {hasCondition,unseenStateFor} from '../combat/conditionState';
import {publishedMotionSenseRange} from './publishedSenseSource';
import {effectiveRageVision} from '../../playerRules';
import {combatLightsForState} from './wispAbilities';

/** A precise nonvisual sense can locate the origin but cannot perceive a
 * visual display. This is an explicit recipient predicate, not a flat check
 * or an assumption that all area effects require line of sight. */
export function visualOriginVisible(observer:Combatant,origin:Combatant,state:readonly Combatant[],g:SaveAbilityGeometry):boolean{
 if(observer.id===origin.id||hasCondition(observer,'Blinded')||observer.immunities?.some(x=>x.toLowerCase()==='visual')||
    publishedMotionSenseRange(observer)!==undefined||unseenStateFor(origin,observer)||origin.conditions.some(c=>String(c.name)==='Invisible'))return false;
 const lights=combatLightsForState(g.lightSources,state),vision=effectiveRageVision(observer);
 return footprintCells(observer).some(from=>footprintCells(origin).some(to=>
   !checkLineAndCover(from.x,from.y,to.x,to.y,g.tileMap,true).blocked&&
   (vision==='darkvision'||computeSquareLightLevel(to.x,to.y,g.encounter,g.tileMap,lights,g.darknessZones)!=='dark')));
}
