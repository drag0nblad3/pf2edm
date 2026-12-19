import catalog from '../../data/compendium/content-dni.json';

/** Do Not Implement suitability gate (AGENTS.md "Content suitability gate").
 * Player-facing pickers never offer DNI feats, spells or familiar abilities.
 * Matching is by exact pinned source ID, then by normalized published name,
 * because legacy sheets may carry only a display name. */
type Kind='feat'|'spell'|'familiar';
const kindOf=(id:string):Kind|undefined=>{
 const pack=id.split(':')[0];
 return pack==='feats'||pack==='actions'?'feat':pack==='spells'?'spell':pack==='familiar-abilities'?'familiar':undefined;
};
const norm=(s:string)=>s.trim().toLowerCase().replace(/[’‘`]/g,"'").replace(/[–—]/g,'-').replace(/\s+/g,' ');
const ids=new Set<string>();
const names:Record<Kind,Set<string>>={feat:new Set(),spell:new Set(),familiar:new Set()};
const reasons=new Map<string,string>();
/** A reviewed embedded exclusion belongs to its pinned creature root, never
 * to every creature with a similar ability label. */
const embedded=new Set((catalog.entries as {root?:string;ability?:string;status:string}[]).filter(e=>e.status==='DNI'&&e.root&&e.ability).map(e=>JSON.stringify([e.root,norm(e.ability!)])));
export const isDniEmbeddedAbility=(root:string,name:string)=>embedded.has(JSON.stringify([root,norm(name)]));
/** A clause-level exclusion never disables the entire embedded ability. */
export const isDniAbilityClause=(root:string,ability:string,clause:string)=>catalog.clauseExclusions.some(e=>e.status==='DNI'&&e.root===root&&norm(e.ability)===norm(ability)&&e.clause===clause);
for(const e of (catalog as {entries:{id:string;name:string;reason:string;status:string}[]}).entries){
 const kind=kindOf(e.id);
 if(!kind||e.status!=='DNI')continue;
 ids.add(e.id);names[kind].add(norm(e.name));reasons.set(kind+':'+norm(e.name),e.reason);reasons.set(e.id,e.reason);
}

function isDni(kind:Kind,name:string|undefined,sourceIds:readonly (string|undefined)[]):boolean{
 const pinned=sourceIds.filter((id):id is string=>typeof id==='string'&&!!kindOf(id));
 if(pinned.length)return pinned.some(id=>ids.has(id));
 return !!name&&names[kind].has(norm(name));
}
export const isDniFeat=(name:string|undefined,...sourceIds:(string|undefined)[])=>isDni('feat',name,sourceIds);
export const isDniSpell=(name:string|undefined,...sourceIds:(string|undefined)[])=>isDni('spell',name,sourceIds);
export const isDniFamiliarAbility=(name:string|undefined)=>isDni('familiar',name,[]);
/** Catalog reason code (e.g. narrative-communication), for player-facing notes. */
export function dniReason(kind:Kind,name:string,sourceId?:string):string|undefined{
 return (sourceId&&reasons.get(sourceId))||reasons.get(kind+':'+norm(name));
}
/** Picker filter for compendium rows: either the pinned ID or the published
 * name marks the row, so a differently pinned printing is never offered. */
export const isDniCompendiumFeat=(f:{n:string;sourceId?:string})=>(!!f.sourceId&&ids.has(f.sourceId))||names.feat.has(norm(f.n));
export const isDniCompendiumSpell=(s:{n:string;sourceId?:string})=>(!!s.sourceId&&ids.has(s.sourceId))||names.spell.has(norm(s.n));

/** Fixed subclass spell grants whose published spell is DNI, replaced by a
 * suitable spell of the same rank in the grant's tradition (user direction
 * 2026-12-10: defaults must not include DNI options). Keyed by the schedule
 * name in psychic-mind-schedules.json / sorcerer-gift-schedules.json. */
const GRANT_SUBSTITUTES:Readonly<Record<string,Readonly<Record<number,string>>>>={
 'The Infinite Eye':{2:'See the Unseen',5:'Synesthesia'},
 'The Silent Whisper':{1:'Soothe',6:'Never Mind',9:'Overwhelming Presence'},
 'The Tangible Dream':{9:'Phantasmagoria'},
 'Diabolic (Divine)':{4:'Seal Fate'},
 'Draconic (Arcane)':{5:'Summon Dragon'},
 'Draconic (Divine)':{2:'See the Unseen'},
 'Fey (Primal)':{4:'Fey Form'},
 'Imperial (Arcane)':{5:'Banishment',7:'True Target'},
 'Undead (Divine)':{4:'Vampiric Maiden'},
};
export function withDniGrantSubstitutes<T extends Partial<Record<number,string>>>(schedule:string,gifts:T):T{
 const subs=GRANT_SUBSTITUTES[schedule];
 if(!subs)return gifts;
 return Object.fromEntries(Object.entries(gifts).map(([rank,name])=>[rank,name&&isDniSpell(name)?subs[Number(rank)]??name:name])) as T;
}
