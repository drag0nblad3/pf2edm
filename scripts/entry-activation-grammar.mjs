// Closed grammar for a consumable's published Activate line. It compiles only
// when the whole line is an action cost and known traits. Longer activations,
// spell scrolls, Strikes and lines with a Trigger or Requirements stay as text.
const amounts={1:1,2:2,3:3,a:1,d:2,t:3},traits=new Set(['auditory','concentrate','fortune','manipulate']);
/** Before the remaster, "Interact", "envision" and "command" named what are now traits. */
const legacy={interact:['manipulate'],envision:['concentrate'],command:['auditory','concentrate']};

/** @param {string} text The line after "Activate", as plain text.
 * @param {readonly string[]} [more] Traits this kind of item may also print.
 * @returns {{kind:'action'|'reaction'|'free',amount:number,traits:string[]}|undefined} */
export function parseActivation(text,more=[]){
 const match=/^([123adtrf]) (?:\(([a-z, ]*)\)|([a-z]+(?:, [a-z]+)*))$/.exec(text.toLowerCase().replace(/\s+/g,' ').trim());
 if(!match)return;
 const [,cost,listed,words]=match;
 const names=listed!==undefined?listed.replace(/\bconcentration\b/,'concentrate').split(/, ?/).filter(Boolean):words.split(', ').flatMap(w=>Object.hasOwn(legacy,w)?legacy[w]:[w]);
 if(!names.every(n=>traits.has(n)||more.includes(n)))return;
 return {kind:cost==='r'?'reaction':cost==='f'?'free':'action',amount:amounts[cost]??0,traits:[...new Set(names)].sort()};
}
/** Using a potion, lozenge or oil is one Interact action even when its entry
 * omits the line, because its trait's own rules say how it is used.
 * @param {readonly string[]} itemTraits */
export const impliedActivation=itemTraits=>itemTraits.some(t=>t==='potion'||t==='lozenge'||t==='oil')?{kind:'action',amount:1,traits:['manipulate']}:undefined;
