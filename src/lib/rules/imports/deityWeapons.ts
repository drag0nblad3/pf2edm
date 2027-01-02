import inventory from '../../../data/compendium/owned-rule-inventory.json';

const named=(specials:readonly string[]|undefined,fontDeityId?:string)=>{
 const label=(specials??[]).flatMap(s=>/^Deity: (.+)$/.exec(s)?.[1]??[])[0];
 return inventory.deities.find(d=>d.id===fontDeityId||label!==undefined&&(label===d.name||label.startsWith(d.name+' (')||label.startsWith(d.name+' · ')));
};
/** What a sheet says of its deity. Undefined when it names none. */
export function recordedFaith(pc:{specials?:readonly string[];spellcasters?:readonly {fontAcquisition?:{deityId:string}}[]}):{sanctification:readonly string[]}|undefined{
 const deity=named(pc.specials,pc.spellcasters?.find(s=>s.fontAcquisition)?.fontAcquisition?.deityId);
 return deity?{sanctification:deity.sanctification}:pc.specials?.some(s=>s.startsWith('Deity: '))?{sanctification:[]}:undefined;
}
/** Base items a deity favors: the deity a sheet names among its features, or
 * the one whose divine font was acquired. Undefined when it names none. */
export function deityFavoredWeapons(specials:readonly string[]|undefined,fontDeityId?:string):readonly string[]|undefined{
 return named(specials,fontDeityId)?.weapons;
}
