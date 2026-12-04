import type {Combatant} from '../../../types/pf2e';
export const orcScrapperRoot='pathfinder-monster-core:YReM6QbqwUz3UTP7';
export const boneScavengerRoot='pathfinder-npc-core:8IVbWVMYUhBE4Yyc';
export const reviewedScrapperScavengerRoot=(id:string)=>id===orcScrapperRoot||id===boneScavengerRoot;
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const prefix='Published rule (manual unless separately automated): ';
export function ownsNpcProfile(a:Combatant,parentId:string){
 const r=a.monsterSaveRoot;
 return a.side==='enemy'&&r?.parentId===parentId&&r.revision===revision&&r.actorId===a.id&&r.placementId===a.sourceEnemyId&&!!r.placementId;
}
export function reviewedRuggedTravel(a:Combatant):boolean{
 return ownsNpcProfile(a,boneScavengerRoot)&&a.abilities?.filter(b=>b.name==='Rugged Travel'&&b.type==='passive'&&b.actions==='free'&&b.description===prefix+'A kholo ignores the first square of difficult terrain they move into each time they Step or Stride.'&&b.traits?.length===0).length===1;
}
export function reviewedScrapperFerocity(a:Combatant):boolean{
 return ownsNpcProfile(a,orcScrapperRoot)&&a.abilities?.filter(b=>b.name==='Ferocity'&&b.actions==='reaction'&&b.description===prefix+'[Reference: Ferocity]'&&b.traits?.length===0).length===1;
}
export function reviewedBoneArmor(a:Combatant):boolean{
 return ownsNpcProfile(a,boneScavengerRoot)&&a.abilities?.filter(b=>b.name==='Bone Armor'&&b.actions==='reaction'&&b.traits?.length===0&&b.description===prefix+'Trigger The bone scavenger takes bludgeoning damage\nEffect The bone scavenger angles their makeshift armor to absorb some of the blow, causing shards of bone to splinter outward. All adjacent creatures take @Damage[2d4[piercing]|options:area-damage] damage (@Check[reflex|dc:16|basic|options:area-effect] save).').length===1;
}
