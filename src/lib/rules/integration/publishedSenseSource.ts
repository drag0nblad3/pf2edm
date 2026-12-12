import type {Combatant} from '../../../types/pf2e';
import raw from '../../../data/compendium/creatures.json';
import catalog from '../../../data/compendium/runtime-monster-save-rules.json';

/** Ordinary sense authority from the generated bestiary. No dependence on
 * creature names, descriptions, action IDs, or a second saved sense ledger. */
type SenseSource={id:string;senses?:{type:string;range?:number;acuity?:string}[];abilities?:{name:string;action:string;actions:number|null;traits:string[];text:string;slug?:string}[]};
const sources=new Map((raw as unknown as SenseSource[]).map(c=>[c.id,c]));
export const publishedSenseSource=(id:string)=>sources.get(id);
export function ownedSenseSource(actor:Combatant):SenseSource|undefined{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||!root||root.revision!==catalog.revision||root.actorId!==actor.id||!root.placementId||root.placementId!==actor.sourceEnemyId)return;
 return publishedSenseSource(root.parentId);
}
export function impreciseRange(source:SenseSource|undefined,type:'scent'|'wavesense'|'tremorsense'):number|undefined{
 const rows=source?.senses?.filter(s=>s.type===type)??[];
 const s=rows[0];
 return rows.length===1&&s.acuity==='imprecise'&&Number.isSafeInteger(s.range)&&s.range!>0?s.range:undefined;
}

/** Source-owned, sightless published creatures with a single precise motion sense.
 * Keep other mixtures of senses outside this narrow projection. */
export function publishedMotionSenseRange(actor:Combatant):number|undefined{
 const senses=ownedSenseSource(actor)?.senses;
 if(senses?.length!==1)return;
 const sense=senses[0];
 return sense.type==='motion-sense'&&sense.acuity==='precise'&&Number.isSafeInteger(sense.range)&&sense.range!>0?sense.range:undefined;
}
