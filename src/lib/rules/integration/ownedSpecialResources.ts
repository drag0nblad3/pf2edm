import {spendResources,recoverResourcePools,type ResourcePool,type ResourceCost} from '../resolution/resources';

/** One exact acquisition occurrence owns each pool. Definitions supplied by
 * the trusted acquisition adapter, not by saved resource state. */
export interface OwnedResourceDefinition {
 ownerId:string;
 instanceId:string;
 sourceId:string;
 slug:string;
 maximum:number;
 recovery:'daily-preparations'|'none';
}
export interface OwnedResourceEntry extends ResourcePool {
 id:string;
 ownerId:string;
 instanceId:string;
 sourceId:string;
 slug:string;
}
export const ownedResourceId=(d:Pick<OwnedResourceDefinition,'ownerId'|'instanceId'|'sourceId'|'slug'>)=>JSON.stringify([d.ownerId,d.instanceId,d.sourceId,d.slug]);
const validId=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const count=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
function validIdentity(d:Pick<OwnedResourceDefinition,'ownerId'|'instanceId'|'sourceId'|'slug'>){
 return [d.ownerId,d.instanceId,d.sourceId,d.slug].every(validId);
}
export function validateOwnedResources(entries:readonly OwnedResourceEntry[],ownerId:string):void{
 if(!validId(ownerId)||!Array.isArray(entries))throw Error('Invalid owned resource inventory');
 const seen=new Set<string>();
 for(const e of entries){
  if(!e||!validIdentity(e)||e.ownerId!==ownerId||e.id!==ownedResourceId(e)||seen.has(e.id)||!count(e.current)||!count(e.maximum)||e.current>e.maximum)
   throw Error('Invalid owned resource entry');
  seen.add(e.id);
 }
}
function definitionsById(definitions:readonly OwnedResourceDefinition[],ownerId:string){
 const result=new Map<string,OwnedResourceDefinition>();
 for(const d of definitions){
  if(!d||!validIdentity(d)||d.ownerId!==ownerId||!count(d.maximum)||!['daily-preparations','none'].includes(d.recovery)||result.has(ownedResourceId(d)))
   throw Error('Invalid owned resource definition');
  result.set(ownedResourceId(d),d);
 }
 return result;
}
/** Complete authoritative acquisition inventory only. Never pass a partial
 * inventory: absent definitions are removed. Existing current amounts are
 * preserved (clamped on shrink); increasing maximum does not grant free uses.
 * Newly acquired pools start full under this explicitly bounded policy. */
export function reconcileOwnedResources(entries:readonly OwnedResourceEntry[],ownerId:string,definitions:readonly OwnedResourceDefinition[]):OwnedResourceEntry[]{
 validateOwnedResources(entries,ownerId);
 const old=new Map(entries.map(e=>[e.id,e]));
 return [...definitionsById(definitions,ownerId)].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([id,d])=>({
  id,ownerId,instanceId:d.instanceId,sourceId:d.sourceId,slug:d.slug,maximum:d.maximum,
  current:Math.min(d.maximum,old.get(id)?.current??d.maximum)
 }));
}
/** Every operation rechecks the live acquisition inventory. Saved state alone
 * cannot authorize a spend or recovery. The transaction owner handles replay. */
function checkedPools(entries:readonly OwnedResourceEntry[],ownerId:string,definitions:readonly OwnedResourceDefinition[]){
 validateOwnedResources(entries,ownerId);
 const byId=definitionsById(definitions,ownerId);
 if(entries.length!==byId.size||entries.some(e=>byId.get(e.id)?.maximum!==e.maximum))
  throw Error('Owned resource inventory requires reconciliation');
 const pools=Object.fromEntries(entries.map(e=>[e.id,{current:e.current,maximum:e.maximum}]));
 return {byId,pools};
}
export function spendOwnedResources(entries:readonly OwnedResourceEntry[],ownerId:string,definitions:readonly OwnedResourceDefinition[],costs:readonly ResourceCost[]){
 const {pools}=checkedPools(entries,ownerId,definitions);
 const result=spendResources(pools,costs);
 if(!result.ok)return result;
 return {ok:true as const,entries:entries.map(e=>({...e,current:result.pools[e.id].current}))};
}
/** Only a native committed daily-preparation boundary authorizes this reset.
 * No inferred wall-clock resets and no generic arbitrary recovery requests. */
export function recoverOwnedResources(entries:readonly OwnedResourceEntry[],ownerId:string,definitions:readonly OwnedResourceDefinition[],event:{kind:'daily-preparations';actorId:string}):OwnedResourceEntry[]{
 const {byId,pools}=checkedPools(entries,ownerId,definitions);
 if(event.kind!=='daily-preparations'||event.actorId!==ownerId)throw Error('Invalid owned resource recovery event');
 const result=recoverResourcePools(pools,[...byId].filter(([,d])=>d.recovery==='daily-preparations').map(([id])=>({id,amount:'full' as const})));
 if(!result.ok)throw Error(result.reason);
 return entries.map(e=>({...e,current:result.pools[e.id].current}));
}

/** The acquisition adapter must supply the complete current inventory. */
export function validateOwnedResourceInventory(entries:readonly OwnedResourceEntry[],ownerId:string,definitions:readonly OwnedResourceDefinition[]):void{
 checkedPools(entries,ownerId,definitions);
}
