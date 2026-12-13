import {footprintCells,getPf2eDistanceFt,tileKey} from '../combat/gridGeometry';
import {addOrUpdateCondition} from '../combat/conditionState';
import type {Combatant,GridTile,DarknessZone} from '../../../types/pf2e';
import {isAirborne} from '../combat/groundContact';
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

// Pinned Monster Core 2 Mandragora occurrence uQFiXxjHXOCxLHe8.
const darknessRoot='pathfinder-monster-core-2:V96EY8vLy7alnun9';
const darknessAbility='Vulnerability to Supernatural Darkness';
const darknessText='Whenever a mandragora begins its turn in an area of magical darkness, it is Slowed 1 on that turn.';
/** The shared lighting model treats active darkness zones as magical. Ambient
 * darkness and tile overrides are not evidence of a supernatural effect.
 * Apply a separate one-turn condition before the normal action recovery. */
export function applyMonsterTurnStartTerrain(actor:Combatant,zones:readonly DarknessZone[]):Combatant{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||actor.defeated||actor.currentHp<=0||root?.parentId!==darknessRoot||root.revision!==revision||root.actorId!==actor.id||!root.placementId||root.placementId!==actor.sourceEnemyId)return actor;
 const source=lookupCreature(darknessRoot)?.abilities.filter(a=>a.name===darknessAbility&&a.action==='passive'&&a.actions===null&&a.text===darknessText&&!a.traits.length)??[];
 const owned=actor.abilities?.filter(a=>a.name===darknessAbility)??[];
 if(source.length!==1||owned.length!==1||owned[0].type!=='passive'||owned[0].actions!=='free'||owned[0].description!=='Published rule (manual unless separately automated): '+darknessText||owned[0].traits?.length!==0)return actor;
 // Match the shared visibility zone precedence, without counting ordinary shadows.
 const covered=footprintCells(actor).some(p=>zones.filter(z=>getPf2eDistanceFt(z.x,z.y,p.x,p.y)<=z.radiusFt).at(-1)?.level==='dark');
 if(!covered)return actor;
 return {...actor,conditions:addOrUpdateCondition(actor.conditions,{name:'Slowed',value:1,sourceId:actor.id,applicationId:darknessRoot+'/item:uQFiXxjHXOCxLHe8',durationRounds:1,expiresOnId:actor.id,expiresAt:'end'})};
}

/** A source-owned aura can project difficult terrain onto a connected
 * water surface without changing the underlying encounter tiles. */
const vortexRoot='pathfinder-monster-core:1AZoRkLec47xrTqY';
const vortexText="30 feet.\n\nWater in the area that is in the same body of water as the living waterfall is difficult terrain for Swimming creatures that don't have the water trait.";
function ownsWaterVortex(a:Combatant):boolean{
 const root=a.monsterSaveRoot;
 if(a.side!=='enemy'||a.defeated||a.currentHp<=0||isAirborne(a)||root?.parentId!==vortexRoot||root.revision!==revision||root.actorId!==a.id||!root.placementId||root.placementId!==a.sourceEnemyId)return false;
 const rows=lookupCreature(root.parentId)?.abilities.filter(v=>v.name==='Vortex'&&v.action==='passive'&&v.actions===null&&v.text===vortexText&&v.traits.length===2&&v.traits.includes('aura')&&v.traits.includes('water'))??[];
 const owned=a.abilities?.filter(v=>v.name==='Vortex')??[];
 return rows.length===1&&owned.length===1&&owned[0].type==='passive'&&owned[0].actions==='free'&&owned[0].description==='Published rule (manual unless separately automated): '+vortexText&&owned[0].traits?.length===2&&owned[0].traits.includes('aura')&&owned[0].traits.includes('water');
}
export function waterAuraDifficultKeys(actor:Combatant,state:readonly Combatant[],tiles:Map<string,GridTile>):ReadonlySet<string>|undefined{
 if(actor.traits?.some(t=>t.toLowerCase()==='water'))return;
 const difficult=new Set<string>();
 for(const origin of state.filter(ownsWaterVortex)){
  const z=origin.zFt??0,footprint=footprintCells(origin);
  const water=(x:number,y:number)=>{const t=tiles.get(tileKey(x,y));return t?.terrain==='water'&&(t.elevationFt??0)===z;};
  const pending=footprint.filter(p=>water(p.x,p.y)),seen=new Set(pending.map(p=>tileKey(p.x,p.y)));
  // Four-connected water tiles are one body of water. Search through the
  // whole body before applying the aura radius: a dry strip does not connect pools.
  for(let i=0;i<pending.length;i++){
   const p=pending[i],k=tileKey(p.x,p.y);
   if(footprint.some(q=>getPf2eDistanceFt(q.x,q.y,p.x,p.y)<=30))difficult.add(k);
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const x=p.x+dx,y=p.y+dy,next=tileKey(x,y);
    if(!seen.has(next)&&water(x,y)){seen.add(next);pending.push({x,y});}
   }
  }
 }
 return difficult.size?difficult:undefined;
}
