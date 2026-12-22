import type {Combatant,GridTile} from '../../../types/pf2e';
import {ancestryIdentity} from '../../characterSourceFacts';
import {occupiedSquareKeys} from '../combat/gridGeometry';
import {isAirborne} from '../combat/groundContact';
import {reviewedSwimSpeed,waterFootprint} from '../combat/waterMovement';
import {derivedSpeedFraction} from '../combat/derivedSpeeds';
import {ownsPublishedTerrainTravel} from './publishedTerrainTravel';

/** Attacker-local Off-Guard from a source-owned terrain passive. The shared
 * attack statistic supplies the single typed AC penalty and Strike damage
 * predicate; no condition is stored or applied globally. */
export function publishedTerrainAdvantageOffGuard(attacker:Combatant,target:Combatant,tiles:Map<string,GridTile>):boolean{
 if(attacker.id===target.id||!ownsPublishedTerrainTravel(attacker,'Terrain Advantage')||
  target.traits?.some(t=>t.toLowerCase()==='lizardfolk')||
  target.side==='pc'&&target.playerAncestry&&ancestryIdentity(target.playerAncestry)==='lizardfolk'||
  isAirborne(target)||target.mountedOnId||target.mountedRiderId||target.mergedFamiliar)return false;
 const occupied=occupiedSquareKeys(target);
 if(!occupied.length)return false;
 const difficult=occupied.some(k=>{
  const tile=tiles.get(k);
  return (tile?.terrain==='difficult'||tile?.terrain==='greater_difficult')&&(tile.elevationFt??0)===(target.zFt??0);
 });
 return difficult||waterFootprint(target,tiles)&&reviewedSwimSpeed(target)===undefined&&derivedSpeedFraction(target,'swim')===undefined;
}
