import {creatureSourceFacts} from '../../../data/compendium/creature-facts';

/** Resistances a creature's archived stat block states with exceptions. The
 * compact bestiary leaves them out, because a plain row cannot say them. */
export interface ArchivedResistance {type:'physical'|'all-damage';value:number;exceptMaterials:readonly string[]}
const materials=new Set(['adamantine','cold-iron','silver','orichalcum']),physical=new Set(['bludgeoning','piercing','slashing']);
const cache=new Map<string,readonly ArchivedResistance[]>();
const rowsOf=(id:string):readonly Record<string,unknown>[]=>(creatureSourceFacts[id]?.sourceDefenses.resistances??[]) as readonly Record<string,unknown>[];
const whole=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
/** A row counts only when every exception is a material or a physical type.
 * Ghost touch, spells and doubled values have owners of their own or none. */
export function archivedResistances(id:string):readonly ArchivedResistance[]{
 const known=cache.get(id);
 if(known)return known;
 const rows=rowsOf(id).flatMap(row=>{
  const except=row.exceptions;
  if(row.type!=='physical'&&row.type!=='all-damage'||!whole(row.value)||!Array.isArray(except)||!except.length||
   !except.every(e=>typeof e==='string'&&(materials.has(e)||physical.has(e)))||Array.isArray(row.doubleVs)&&row.doubleVs.length)return [];
  return [{type:row.type,value:row.value,exceptMaterials:except as string[]} as ArchivedResistance];
 });
 cache.set(id,rows);
 return rows;
}
/** "Resistance 10 to critical hits": against all the damage of a critical hit. */
export function criticalHitResistance(id:string|undefined):number{
 const row=id===undefined?undefined:rowsOf(id).find(r=>r.type==='critical-hits');
 return row&&whole(row.value)&&!(row.exceptions as unknown[]|undefined)?.length&&!(row.doubleVs as unknown[]|undefined)?.length?row.value:0;
}
