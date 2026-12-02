import type {SaveDegree} from './afflictions';
export type CounteractTarget =
  | {kind:'spell';rank:number;dc:number}
  | {kind:'nonspell';level:number;dc:number};
export function counteractRank(target:CounteractTarget):number{
  const n=target.kind==='spell'?target.rank:target.level;
  if(!Number.isSafeInteger(n)||(target.kind==='spell'&&n<0)||!Number.isSafeInteger(target.dc)||target.dc<0)throw new Error('Invalid counteract target');
  return target.kind==='spell'?n:Math.max(0,Math.ceil(n/2));
}
/** C supplies the final degree, including natural roll adjustments. */
export function counteract(sourceRank:number,target:CounteractTarget,degree:SaveDegree){
  if(!Number.isSafeInteger(sourceRank)||sourceRank<0)throw new Error('Invalid counteract rank');
  const rank=counteractRank(target);
  const maxRank=degree==='criticalSuccess'?sourceRank+3:degree==='success'?sourceRank+1:degree==='failure'?sourceRank-1:null;
  return {counteracted:maxRank!==null&&rank<=maxRank,targetRank:rank,maxRank,dc:target.dc};
}
/** Successful removal affects the selected effect group only. An author must
 * explicitly associate dependent grants; never remove by condition name. */
export function removeCounteracted<T extends {id:string}>(active:readonly T[],linkedIds:readonly string[],successful:boolean):T[]{
  const ids=new Set(linkedIds);return successful?active.filter(e=>!ids.has(e.id)):[...active];
}
