import type {CharacterSheet,ProficiencyRank,SkillKey} from '../types/pf2e';

type Trained={modifier:number;profRank:ProficiencyRank};
/** A skill or Lore at a new rank. Becoming trained also adds the level. */
export function atRank<T extends Trained>(entry:T,rank:ProficiencyRank,level:number):T{
 const worth=(r:ProficiencyRank)=>r?level+r:0;
 return {...entry,profRank:rank,modifier:entry.modifier+worth(rank)-worth(entry.profRank)};
}
/** Trains a skill, or makes a trained one expert where that is allowed. */
export function trainOrExpert(pc:Pick<CharacterSheet,'skills'|'level'>,skill:SkillKey,allowExpert:boolean):CharacterSheet['skills']{
 const current=pc.skills[skill];
 if(!current||current.profRank>2||current.profRank===2&&!allowExpert)return pc.skills;
 return {...pc.skills,[skill]:atRank(current,current.profRank===0?2:4,pc.level)};
}
