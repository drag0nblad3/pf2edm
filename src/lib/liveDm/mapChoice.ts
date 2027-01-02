import {ALL_BATTLEMAP_ENTRIES,searchBattlemaps,type BattlemapIndexEntry} from '../../data/battlemapIndexMetadata';
import {words} from './notebook';

/** Picks a battlemap by description, from the index alone. Whether a map can really be used is for the caller to say. */
const DEFAULT_MAP='staple3-open-plains-road';
/** Words that say nothing about which map is meant. */
const FILLER=new Set(['map','battlemap','battle','fight','ambush','scene','place','area','dark','night','day','old','small','large','lower','upper','inner','outer']);
const asked=(text:string)=>words(text).filter(w=>!FILLER.has(w));
/** Best first. A word in a map's title or tags says more than one in its description, and a reusable map, which has its own terrain, wins a tie. */
function ranked(entries:readonly BattlemapIndexEntry[],said:readonly string[],least:{words?:number;named?:number}={}):string[] {
  return entries.map(e=>{
    const name=words([e.title,...e.tags].join(' ')),all=new Set([...name,...words([e.id,e.description,e.biome,e.setting,...e.features].join(' '))]);
    const hits=said.filter(w=>all.has(w)).length,named=said.filter(w=>name.includes(w)).length;
    return {id:e.id,hits,named,score:2*(hits+named)+Number(e.source==='staple')};
  }).filter(x=>x.hits>=(least.words??0)&&x.named>=(least.named??0)).sort((a,b)=>b.score-a.score).map(x=>x.id);
}
/** The map the DM described: one that answers every word, or failing that the closest that answers at least half of them. */
export function findMap(text:string,usable:(id:string)=>boolean):string|undefined {
  const said=asked(text);
  if(!said.length)return;
  return ranked(searchBattlemaps(said),said).find(usable)??ranked(ALL_BATTLEMAP_ENTRIES,said,{words:Math.ceil(said.length/2)}).find(usable);
}
/** A map for trouble in a scene that has none of its own. */
export function mapForPlace(place:string,tags:readonly string[],usable:(id:string)=>boolean):string|undefined {
  const staples=ALL_BATTLEMAP_ENTRIES.filter(e=>e.source==='staple'),here=asked(place);
  return [...ranked(staples,here,{named:1}),...ranked(staples,here,{words:1}),...ranked(ALL_BATTLEMAP_ENTRIES,here,{named:1}),
    ...ranked(staples,asked(tags.join(' ')),{named:1}),DEFAULT_MAP,...staples.map(e=>e.id)].find(usable);
}
