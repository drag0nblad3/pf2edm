import type {CreatureSize} from './rules/combat/gridGeometry';

/** Player Core: Bulk Conversions for Different Sizes.
 * Values are physical Bulk in the usual Small/Medium reference units.
 * Convert each unit before summing, not the total of a stack. */
const scales:Record<CreatureSize,number>={Tiny:0.5,Small:1,Medium:1,Large:2,Huge:4,Gargantuan:8};
export function sizeBulkLimit(base:number,size:CreatureSize):number{
 return Math.max(0,Math.floor(base*scales[size]));
}
export function bulkForCarrier(unit:number,size:CreatureSize):number{
 if(!Number.isFinite(unit)||unit<0)return 0;
 if(size==='Tiny')return unit===0?0.1:unit;
 const scale=scales[size];
 if(scale===1)return unit;
 const light=scale/2,negligible=scale===2?0.1:scale/4;
 return unit<=negligible?0:unit<=light?0.1:unit;
}
/** Differently Sized Items table, applied to a standard published item only.
 * This is not a change to an existing item's size when a creature transforms. */
export function bulkForSizedEquipment(standard:number,size:CreatureSize):number|undefined{
 if(!Number.isFinite(standard)||standard<0||!(standard===0||standard===0.1||Number.isSafeInteger(standard)))return;
 if(size==='Tiny')return standard===0?0:standard===0.1?0.1:standard<2?0.1:Math.floor(standard/2);
 const scale=scales[size];
 if(scale===1)return standard;
 if(standard===0)return scale===2?0.1:scale/4;
 if(standard===0.1)return scale/2;
 return standard*scale;
}
