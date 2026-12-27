import type {Combatant} from '../../../types/pf2e';
import {hasScopedEffect,refreshScopedEffect} from '../effects/sourceScopedEffects';

/** Keep up Appearances (human 1, feats:pQQhrcj1u6hUUc8L): a creature that
 * believes you shook off an emotion effect gets nothing from it. */
export const KEEP_UP_APPEARANCES='feats:pQQhrcj1u6hUUc8L';
/** What a success leaves, apart from the mark that asks for the reaction. */
export const FOOLED='feats:pQQhrcj1u6hUUc8L:fooled';
export const foolObservers=(actor:Combatant,observerIds:readonly string[]):Combatant=>!observerIds.length?actor:{...actor,sourceScopedEffects:observerIds.reduce((effects,targetId)=>
 refreshScopedEffect(effects,{ownerId:actor.id,targetId,sourceId:FOOLED,option:'unshaken'},{kind:'turns',actorId:actor.id,boundary:'start',remaining:10}),actor.sourceScopedEffects??[])};
/** Whether this creature thinks `actor` is not frightened. */
export const believesUnafraid=(observerId:string,actor:Pick<Combatant,'id'|'sourceScopedEffects'>):boolean=>
 !!actor.sourceScopedEffects?.length&&hasScopedEffect(actor.sourceScopedEffects,{ownerId:actor.id,targetId:observerId,sourceId:FOOLED,option:'unshaken'});
