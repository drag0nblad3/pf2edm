import type {Combatant, ConditionInstance, WeaponAttack, DegreeOfSuccess} from '../types/pf2e';
export type ClassFeatActor=Pick<Combatant,'side'|'className'|'level'|'feats'>;
export function acquiredClassFeat(actor:ClassFeatActor,className:string,name:string,level:number){
 return actor.side==='pc'&&actor.className?.trim().toLowerCase()===className&&actor.level>=level&&
  !!actor.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()===name&&f.level<=actor.level);
}
