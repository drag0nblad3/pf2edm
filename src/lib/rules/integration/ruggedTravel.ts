import type {Combatant} from '../../../types/pf2e';
export const boneScavengerRootId='pathfinder-npc-core:8IVbWVMYUhBE4Yyc';
/** Exact pinned NPC Core occurrence OtnUBBBUXOYTXoxi. */
export function hasReviewedRuggedTravel(actor:Combatant):boolean{
 const root=actor.monsterSaveRoot;
 const abilities=actor.abilities??[];
 return actor.side==='enemy'&&root?.parentId===boneScavengerRootId&&
 root.revision==='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'&&root.actorId===actor.id&&
 root.placementId===actor.sourceEnemyId&&!!root.placementId&&
 abilities.filter(a=>a.name==='Rugged Travel').length===1&&
 abilities.some(a=>a.name==='Rugged Travel'&&a.type==='passive'&&a.actions==='free'&&a.traits?.length===0&&
 a.description==='Published rule (manual unless separately automated): A kholo ignores the first square of difficult terrain they move into each time they Step or Stride.');
}
