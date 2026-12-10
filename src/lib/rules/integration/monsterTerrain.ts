import type {Combatant,GridTile} from '../../../types/pf2e';
import {lookupCreature} from '../../bestiary';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const clause='The bandit ignores any difficult terrain caused by plants, such as bushes, vines, and undergrowth.';
const sourceRows=(id:string)=>lookupCreature(id)?.abilities.filter(a=>a.action==='passive'&&a.actions===null&&a.name==='Forest Passage'&&a.text===clause)??[];
export const isPublishedMonsterTerrainRoot=(id:string)=>sourceRows(id).length===1;
/** This terrain cause is already shared by ancestry movement. Biome names,
 * walls, scree, hazards and blindness cannot manufacture a foliage exemption. */
export function ignoresMonsterTerrain(actor:Combatant,tile:GridTile|undefined):boolean{
 if(tile?.terrain!=='difficult'||tile.ancestryTerrainCause!=='foliage')return false;
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||!root||root.revision!==revision||root.actorId!==actor.id||!actor.sourceEnemyId||root.placementId!==actor.sourceEnemyId)return false;
 const rows=sourceRows(root.parentId);
 const owned=actor.abilities?.filter(a=>a.name==='Forest Passage')??[];
 return rows.length===1&&owned.length===1&&owned[0].actions==='free'&&owned[0].type==='passive'&&
  owned[0].description==='Published rule (manual unless separately automated): '+rows[0].text&&
  (owned[0].traits??[]).length===rows[0].traits.length&&rows[0].traits.every(t=>owned[0].traits?.includes(t));
}
