import type {Combatant} from '../../../types/pf2e';
import {creatureSourceFacts} from '../../../data/compendium/creature-facts';
import catalog from '../../../data/compendium/runtime-monster-save-rules.json';

/** Unconditional alternate Speed from the pinned creature source facts.
 * Conditional or ambiguous source rows must not become permanent Speeds. */
export function publishedMonsterSwimSpeed(rootId:string):number|undefined{
 const rows=creatureSourceFacts[rootId]?.alternateSpeeds.filter(s=>s.type==='swim')??[];
 const row=rows[0];
 return rows.length===1&&Object.keys(row).every(k=>k==='type'||k==='value')&&Number.isSafeInteger(row.value)&&row.value>0?row.value:undefined;
}
export function isPublishedMonsterSwimRoot(rootId:string):boolean{
 return publishedMonsterSwimSpeed(rootId)!==undefined;
}
export function ownedMonsterSwimSpeed(actor:Combatant):number|undefined{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||!root||root.revision!==catalog.revision||root.actorId!==actor.id||!root.placementId||root.placementId!==actor.sourceEnemyId)return;
 return publishedMonsterSwimSpeed(root.parentId);
}
