import {classFeatSwimSpeed} from './classFeatPassives';
import {commanderTrainingSpeed,NAVAL_TRAINING} from '../integration/commanderTacticAuthority';
import {timedConsumableSwimSpeed,timedConsumableSwimEqualsLand} from '../integration/timedConsumableEffects';
import {isPrototypeConstruct,isOwnedConstructInnovation,actsOnOwnerTurn} from '../integration/constructCompanion';
import {hasModification} from '../integration/constructModificationChoices';
import type {Combatant,GridTile} from '../../../types/pf2e';
import {occupiedSquareKeys,getTileElevationFt} from './gridGeometry';
import {isSedacthyRoot} from '../integration/sedacthy';
/** Native Swim speed acquisition for the two pinned campaign Sedacthy
 * roots (Monster Core, Speed 20 feet, swim 40 feet). No invented speed
 * for other creatures or for old saves without source authority. */
export function reviewedSwimSpeed(actor:Combatant):number|undefined{
 const construct=actor.side==='pc'&&isPrototypeConstruct(actor)&&hasModification(actor,'amphibious-construction')?25:undefined;
 const r=actor.monsterSaveRoot;
 const native=actor.side==='enemy'&&r&&isSedacthyRoot(r.parentId)&&r.revision==='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'&&r.actorId===actor.id&&r.placementId===actor.sourceEnemyId&&!!r.placementId?40:undefined;
 const speeds=[classFeatSwimSpeed(actor),timedConsumableSwimSpeed(actor.conditions),commanderTrainingSpeed(actor,NAVAL_TRAINING)].filter((n):n is number=>n!==undefined);
 const granted=speeds.length?Math.max(...speeds):undefined;
 const intrinsic=construct??native;
 return intrinsic===undefined?granted:Math.max(intrinsic,granted??0);
}
/** At action admission/resume the live owner must authorize the minion.
 * Read-only reachability can use the projected source choice. */
export function reviewedSwimTurn(state:readonly Combatant[],actor:Combatant,turnOwnerId:string|undefined){
 if(reviewedSwimSpeed(actor)===undefined||!actsOnOwnerTurn(actor,turnOwnerId))return false;
 if(actor.side==='enemy')return actor.id===turnOwnerId;
 const owner=state.find(c=>c.id===turnOwnerId);
 return !!owner&&!owner.defeated&&actor.commandedThisTurn===true&&isOwnedConstructInnovation(state,owner,actor);
}
export function waterFootprint(actor:Combatant,tiles:Map<string,GridTile>):boolean{
 return occupiedSquareKeys(actor).every(k=>{const t=tiles.get(k);return t?.terrain==='water'&&(t.elevationFt??0)===(actor.zFt??0);})&&getTileElevationFt(actor.x,actor.y,tiles)===(actor.zFt??0);
}

/** Players can Swim in ordinary water without an acquired swim Speed.
 * Enemy movement remains limited to the reviewed native speed sources. */
export function canUseSwim(actor:Combatant):boolean{
 return actor.side==='pc'&&!isPrototypeConstruct(actor)||reviewedSwimSpeed(actor)!==undefined||(!isPrototypeConstruct(actor)&&timedConsumableSwimEqualsLand(actor.conditions));
}
