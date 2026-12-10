/** Source-neutral area membership and continuous occupancy evidence.
 * The geometry owner supplies the complete eligible member set after each
 * resolved movement or clock boundary. The caller owns persistence and
 * must observe intervening exits; two unrelated snapshots do not prove dwell.
 */
export interface SpatialOccupancy {
 readonly areaId:string;
 readonly observedAtSeconds:number;
 readonly members:readonly {actorId:string;enteredAtSeconds:number}[];
}
const validTime=(n:number)=>Number.isSafeInteger(n)&&n>=0;
const validIds=(ids:readonly string[])=>ids.every(id=>typeof id==='string'&&id.length>0)&&new Set(ids).size===ids.length;
export function observeSpatialOccupancy(areaId:string,previous:SpatialOccupancy|undefined,actorIds:readonly string[],nowSeconds:number){
 if(!areaId||!validTime(nowSeconds)||!validIds(actorIds))return;
 if(previous&&(previous.areaId!==areaId||!validTime(previous.observedAtSeconds)||previous.observedAtSeconds>nowSeconds||
   !validIds(previous.members.map(m=>m.actorId))||previous.members.some(m=>!validTime(m.enteredAtSeconds)||m.enteredAtSeconds>previous.observedAtSeconds)))return;
 const old=new Map(previous?.members.map(m=>[m.actorId,m.enteredAtSeconds])??[]);
 const members=actorIds.map(actorId=>({actorId,enteredAtSeconds:old.get(actorId)??nowSeconds}));
 const current=new Set(actorIds);
 const state:SpatialOccupancy={areaId,observedAtSeconds:nowSeconds,members};
 return {state,entered:actorIds.filter(id=>!old.has(id)),exited:[...old.keys()].filter(id=>!current.has(id))};
}
export function spatialDwell(state:SpatialOccupancy,minimumSeconds:number){
 if(!validTime(minimumSeconds))return;
 const observed=observeSpatialOccupancy(state.areaId,state,state.members.map(m=>m.actorId),state.observedAtSeconds);
 if(!observed)return;
 const eligible=state.members.filter(m=>state.observedAtSeconds-m.enteredAtSeconds>=minimumSeconds);
 return {actorIds:eligible.map(m=>m.actorId),seconds:eligible.length?Math.min(...eligible.map(m=>state.observedAtSeconds-m.enteredAtSeconds)):0};
}
