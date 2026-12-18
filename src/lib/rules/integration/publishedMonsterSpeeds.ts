import type {Combatant} from '../../../types/pf2e';
import {creatureSourceFacts} from '../../../data/compendium/creature-facts';
import catalog from '../../../data/compendium/runtime-monster-save-rules.json';

/** Unconditional alternate Speed from the pinned creature source facts.
 * Conditional or ambiguous source rows must not become permanent Speeds. */
export function publishedMonsterSpeed(rootId:string,type:'swim'|'climb'|'fly'|'burrow'):number|undefined{
 const rows=creatureSourceFacts[rootId]?.alternateSpeeds.filter(s=>s.type===type)??[];
 const row=rows[0];
 return rows.length===1&&Object.keys(row).every(k=>k==='type'||k==='value')&&Number.isSafeInteger(row.value)&&row.value>0?row.value:undefined;
}
export const publishedMonsterSwimSpeed=(rootId:string)=>publishedMonsterSpeed(rootId,'swim');
export function isPublishedMonsterSwimRoot(rootId:string):boolean{
 return publishedMonsterSwimSpeed(rootId)!==undefined;
}
export const isPublishedMonsterClimbRoot=(rootId:string)=>publishedMonsterSpeed(rootId,'climb')!==undefined;
function ownedMonsterSpeed(actor:Combatant,type:'swim'|'climb'|'fly'|'burrow'):number|undefined{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||!root||root.revision!==catalog.revision||root.actorId!==actor.id||!root.placementId||root.placementId!==actor.sourceEnemyId)return;
 return publishedMonsterSpeed(root.parentId,type);
}
export const ownedMonsterSwimSpeed=(actor:Combatant)=>ownedMonsterSpeed(actor,'swim');
/** A source-owned published climb Speed, used by the shared climb allowance. */
export const ownedMonsterClimbSpeed=(actor:Combatant)=>ownedMonsterSpeed(actor,'climb');

/** Unconditional published Fly Speed; the common horizontal flight owner applies it. */
export const ownedMonsterFlySpeed=(actor:Combatant)=>ownedMonsterSpeed(actor,'fly');

/** A permanent fly-only creature uses flight for movement requiring Speed. */
export const ownedFlyOnlySpeed=(actor:Combatant)=>actor.speedFt===0?ownedMonsterFlySpeed(actor):undefined;

export const ownedMonsterBurrowSpeed=(actor:Combatant)=>ownedMonsterSpeed(actor,'burrow');
