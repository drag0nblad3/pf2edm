import type {Combatant} from '../../../types/pf2e';
import raw from '../../../data/compendium/creatures.json';
import dni from '../../../data/compendium/content-dni.json';
import {publishedSenseSource,ownedSenseSource} from './publishedSenseSource';

type TravelName='Forest Passage'|'Rugged Travel';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const ruggedText='A kholo ignores the first square of difficult terrain they move into each time they Step or Stride.';
const forestText=/^The [a-z -]+ ignores (?:any )?difficult terrain caused by plants, such as bushes, vines, and undergrowth\.(?: Even plants manipulated by magic don't impede their progress\.)?$/;
const ordinaryRoots=new Set((raw as unknown as readonly {id:string;traits:readonly string[];strikes:readonly unknown[]}[])
 .filter(c=>c.strikes.length&&!c.traits.includes('troop')).map(c=>c.id));
/** Complete published terrain clauses only. No name-only grant or guessed
 * terrain cause. Troop movement and fungi-specific terrain remain separate. */
function travelSource(id:string,name:TravelName){
 if(!ordinaryRoots.has(id)||dni.archiveRevision!==revision||
    dni.entries.some(e=>e.status==='DNI'&&(e.id===id||('root' in e&&e.root===id&&'ability' in e&&e.ability===name))))return;
 const rows=publishedSenseSource(id)?.abilities?.filter(a=>a.name===name)??[];
 if(rows.length!==1)return;
 const a=rows[0];
 return a.action==='passive'&&a.actions===null&&!a.traits.length&&
   (name==='Rugged Travel'?a.text===ruggedText:forestText.test(a.text))?a:undefined;
}
export function isPublishedTerrainTravelRoot(id:string):boolean{
 return !!(travelSource(id,'Forest Passage')||travelSource(id,'Rugged Travel'));
}
export function ownsPublishedTerrainTravel(actor:Combatant,name:TravelName):boolean{
 const root=ownedSenseSource(actor);
 const source=root&&travelSource(root.id,name),owned=actor.abilities?.filter(a=>a.name===name)??[];
 return !!source&&owned.length===1&&owned[0].type==='passive'&&owned[0].actions==='free'&&
  owned[0].traits?.length===0&&owned[0].description==='Published rule (manual unless separately automated): '+source.text;
}
