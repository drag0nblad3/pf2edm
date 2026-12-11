import {timedConsumableSwimSpeed,timedConsumableSwimEqualsLand} from '../integration/timedConsumableEffects';
import type {Combatant,GridTile} from '../../../types/pf2e';
import {occupiedSquareKeys,getTileElevationFt} from './gridGeometry';
import {isSedacthyRoot} from '../integration/sedacthy';
/** Native Swim speed acquisition for the two pinned campaign Sedacthy
 * roots (Monster Core, Speed 20 feet, swim 40 feet). No invented speed
 * for other creatures or for old saves without source authority. */
export function reviewedSwimSpeed(actor:Combatant):number|undefined{
 const r=actor.monsterSaveRoot;
 const native=actor.side==='enemy'&&r&&isSedacthyRoot(r.parentId)&&r.revision==='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'&&r.actorId===actor.id&&r.placementId===actor.sourceEnemyId&&!!r.placementId?40:undefined;
 const granted=timedConsumableSwimSpeed(actor.conditions);
 return native===undefined?granted:Math.max(native,granted??0);
}
export function waterFootprint(actor:Combatant,tiles:Map<string,GridTile>):boolean{
 return occupiedSquareKeys(actor).every(k=>{const t=tiles.get(k);return t?.terrain==='water'&&(t.elevationFt??0)===(actor.zFt??0);})&&getTileElevationFt(actor.x,actor.y,tiles)===(actor.zFt??0);
}

/** Players can Swim in ordinary water without an acquired swim Speed.
 * Enemy movement remains limited to the reviewed native speed sources. */
export function canUseSwim(actor:Combatant):boolean{
 return actor.side==='pc'||reviewedSwimSpeed(actor)!==undefined||timedConsumableSwimEqualsLand(actor.conditions);
}
