/** Session clock is the trusted encounter-start anchor. A round is six
 * seconds, not one tick per creature; the current round starts at (round-1).
 * Standalone/legacy boards without an anchor cannot authorize elapsed time. */
export function encounterRoundSeconds(startSeconds:number|undefined,round:number):number|undefined{
 if(typeof startSeconds!=='number'||!Number.isSafeInteger(startSeconds)||startSeconds<0||!Number.isSafeInteger(round)||round<1)return;
 const now=startSeconds+(round-1)*6;
 return Number.isSafeInteger(now)?now:undefined;
}
/** Bind checkpoint identity to the actual session clock, never saved claims. */
export function encounterTimeScope(key:string,startSeconds:number|undefined):string{
 return startSeconds===undefined?key:JSON.stringify([key,'game-time',startSeconds]);
}
