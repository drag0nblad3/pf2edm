import type {Combatant} from '../../../types/pf2e';
import {footprintCells,tileKey} from '../combat/gridGeometry';
import {projectCombatConditionGrants} from './combatConditionGrants';
import type {TemporaryTerrainGrant} from './temporaryBattlefieldTerrain';

const stands=(zone:TemporaryTerrainGrant,c:Combatant)=>{
 const occupied=new Set(footprintCells(c).map(p=>tileKey(p.x,p.y)));
 return zone.cells.some(p=>occupied.has(tileKey(p.x,p.y))&&(c.zFt===undefined||c.zFt===p.elevationFt));
};
/** Ground that burns up when a creature on it takes fire damage: everyone
 * standing there catches fire, and the ground is clear again. */
export function igniteGround(state:Combatant[],burnedId:string,nowSeconds?:number):Combatant[]{
 const burned=state.find(c=>c.id===burnedId);
 const lit=burned?state.flatMap(c=>(c.temporaryTerrain??[]).filter(z=>z.ignites&&stands(z,burned))):[];
 if(!lit.length)return state;
 return state.map(c=>{
  const fires=c.defeated||c.mergedFamiliar?[]:lit.filter(z=>stands(z,c));
  const caught=fires.length?projectCombatConditionGrants(c,fires.map(z=>({name:'Persistent Damage' as const,damageFormula:z.ignites!.persistent.formula,damageType:z.ignites!.persistent.type})),undefined,c.conditions,nowSeconds):undefined;
  const next=caught?{...caught.actor,conditions:caught.conditions}:c;
  return next.temporaryTerrain?.some(z=>lit.includes(z))?{...next,temporaryTerrain:next.temporaryTerrain.filter(z=>!lit.includes(z))}:next;
 });
}
