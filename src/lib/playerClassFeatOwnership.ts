import type { Combatant } from '../types/pf2e';
import { additionalArchetypeFeatRecords } from './archetypeClassFeatSources';
export type ClassFeatActor=Pick<Combatant,'side'|'className'|'level'|'feats'>;
export function acquiredClassFeat(actor:ClassFeatActor,className:string,name:string,level:number){
 if(actor.side==='pc'&&additionalArchetypeFeatRecords(actor,name).length)return true;
 return actor.side==='pc'&&actor.className?.trim().toLowerCase()===className&&actor.level>=level&&
  !!actor.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()===name&&f.level<=actor.level);
}
