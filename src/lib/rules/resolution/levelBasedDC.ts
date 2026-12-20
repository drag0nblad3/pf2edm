/** PF2e Remaster DCs by level (GM Core table 10-5, levels -1 to 25). Used
 * only where a rule calls for a level-based DC, such as counteracting an
 * effect that lists no DC. */
const DC_BY_LEVEL:readonly number[]=[13,14,15,16,18,19,20,22,23,24,26,27,28,30,31,32,34,35,36,38,39,40,42,44,46,48,50];
export function levelBasedDC(level:number):number{
 const clamped=Math.max(-1,Math.min(25,Math.round(level)));
 return DC_BY_LEVEL[clamped+1];
}
