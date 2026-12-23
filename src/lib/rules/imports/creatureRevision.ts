import dni from '../../../data/compendium/content-dni.json';
import type {Combatant} from '../../../types/pf2e';

/** Revision of the pinned archive every published creature is read from. */
export const creatureRevision:string=dni.archiveRevision;
/** Text the bestiary puts in front of a published ability's own text. */
export const PUBLISHED_PREFIX='Published rule (manual unless separately automated): ';
type Placed=Partial<Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'>>;
/** The published creature this combatant was placed as, by its own placement. */
export function publishedRoot(actor:Placed):string|undefined{
 const root=actor.monsterSaveRoot;
 return actor.side==='enemy'&&root&&root.revision===creatureRevision&&root.actorId===actor.id&&root.placementId&&root.placementId===actor.sourceEnemyId?root.parentId:undefined;
}
