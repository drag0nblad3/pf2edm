/** Timed rearm state for a naturally exhausted source. Permanent disabling,
 * manual repair/refill and receipt ownership remain separate transitions. */
export interface RearmCooldown {endedAtSeconds:number;readyAtSeconds:number}
const validTime=(n:number)=>Number.isSafeInteger(n)&&n>=0;
export function beginRearmCooldown(endedAtSeconds:number,delaySeconds:number):RearmCooldown|undefined{
 const readyAtSeconds=endedAtSeconds+delaySeconds;
 if(!validTime(endedAtSeconds)||!validTime(delaySeconds)||delaySeconds<=0||!validTime(readyAtSeconds))return;
 return {endedAtSeconds,readyAtSeconds};
}
export function validRearmCooldown(c:RearmCooldown,delaySeconds?:number){
 return validTime(c.endedAtSeconds)&&validTime(c.readyAtSeconds)&&c.readyAtSeconds>c.endedAtSeconds&&
  (delaySeconds===undefined||c.readyAtSeconds-c.endedAtSeconds===delaySeconds);
}
export function rearmReady(c:RearmCooldown,nowSeconds:number,delaySeconds?:number){
 return validRearmCooldown(c,delaySeconds)&&validTime(nowSeconds)&&nowSeconds>=c.readyAtSeconds;
}
