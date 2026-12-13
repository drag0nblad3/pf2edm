import type {Combatant} from '../../../types/pf2e';
import creatures from '../../../data/compendium/creatures.json';
import catalog from '../../../data/compendium/runtime-creature-action-rules.json';
import dni from '../../../data/compendium/content-dni.json';

/** Monster Core's standard All-Around Vision reference prevents flanking.
 * Derive membership from exact archived passive references, not names or
 * anatomy. It does not prevent off-guard from independent sources. */
type Source={id:string;abilities:readonly {name:string;slug?:string;action:string;actions:number|null;text:string;traits:readonly string[]}[]};
const name='All-Around Vision',slug='all-around-vision',reference='[Reference: AllAroundVision]';
const excluded=new Set((dni.entries as readonly {id:string;root?:string;ability?:string}[]).filter(e=>e.ability===name||!e.ability).map(e=>e.ability?e.root:e.id));
const roots=new Set((creatures as unknown as readonly Source[]).filter(c=>{
 if(dni.archiveRevision!==catalog.revision||excluded.has(c.id))return false;
 const matches=c.abilities.filter(a=>a.name===name||a.slug===slug);
 return matches.length===1&&matches[0].name===name&&matches[0].slug===slug&&matches[0].action==='passive'&&matches[0].actions===null&&matches[0].text===reference&&matches[0].traits.length===0;
}).map(c=>c.id));
export const isPublishedAllAroundVisionRoot=(id:string)=>roots.has(id);
export function publishedAllAroundVision(actor:Combatant):boolean{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||!root||!roots.has(root.parentId)||root.revision!==catalog.revision||root.actorId!==actor.id||!root.placementId||root.placementId!==actor.sourceEnemyId)return false;
 const matches=actor.abilities?.filter(a=>a.name===name||a.ruleSlug===slug)??[];
 return matches.length===1&&matches[0].name===name&&matches[0].ruleSlug===slug&&matches[0].type==='passive'&&matches[0].actions==='free'&&matches[0].traits?.length===0&&matches[0].description==='Published rule (manual unless separately automated): '+reference;
}
