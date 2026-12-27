import inventory from '../../../data/compendium/owned-rule-inventory.json';

/** Base items a deity favors: the deity a sheet names among its features, or
 * the one whose divine font was acquired. Undefined when it names none. */
export function deityFavoredWeapons(specials:readonly string[]|undefined,fontDeityId?:string):readonly string[]|undefined{
 const label=(specials??[]).flatMap(s=>/^Deity: (.+)$/.exec(s)?.[1]??[])[0];
 return inventory.deities.find(d=>d.id===fontDeityId||label!==undefined&&(label===d.name||label.startsWith(d.name+' (')||label.startsWith(d.name+' · ')))?.weapons;
}
