import type {ProficiencyRank,SkillKey} from '../types/pf2e';
import {ALL_SKILLS} from './pf2eRules';
import {classAdvancementEntitlements} from './characterSourceFacts';
import {mandatoryClassSkillRank} from './skillAdvancement';
import {swashbucklerStyleSkill} from './generalFeatSlots';

/** One skill increase a character above level 1 has already earned. `id` keys the draft's answer. */
export interface BuilderSkillIncrease {id:string;level:number;label:string;only?:readonly SkillKey[]}
export function builderSkillIncreases(className:string,subclassName:string,level:number):BuilderSkillIncrease[]{
 const slots:BuilderSkillIncrease[]=[];
 for(let at=2;at<=Math.min(20,level);at++)for(const slot of classAdvancementEntitlements(className,at)?.skillIncreases??[]){
  if(!slot.restriction){slots.push({id:String(at),level:at,label:'Level '+at});continue;}
  const style=swashbucklerStyleSkill(subclassName);
  slots.push({id:at+':stylish-tricks',level:at,label:'Level '+at+' (Stylish Tricks)',only:['acrobatics',...(style?[style]:[])]});
 }
 return slots;
}
export const skillIncreaseCap=(level:number):ProficiencyRank=>level>=15?8:level>=7?6:4;

export interface SkillIncreaseDraft {className:string;subclassName:string;level:number;skillIncreases?:Readonly<Record<string,SkillKey>>}
/** Ranks after the chosen increases, in level order, stopping before the slot `before`. An increase that is
 * not legal at its level changes nothing. `expertAt5` is a heritage's fixed increase. */
export function skillIncreaseRanks(draft:SkillIncreaseDraft,trained:Iterable<SkillKey>,expertAt5?:SkillKey,before?:string){
 const start=new Set(trained),used=new Set<string>();
 const ranks=Object.fromEntries(ALL_SKILLS.map(s=>[s.key,start.has(s.key)?2:0])) as Record<SkillKey,ProficiencyRank>;
 const slots=builderSkillIncreases(draft.className,draft.subclassName,draft.level);
 for(let level=1;level<=draft.level;level++){
  for(const s of ALL_SKILLS)ranks[s.key]=mandatoryClassSkillRank(draft.className,s.key,level,ranks[s.key]);
  if(level===5&&expertAt5&&ranks[expertAt5]===2)ranks[expertAt5]=4;
  for(const slot of slots.filter(s=>s.level===level)){
   if(slot.id===before)return {ranks,used};
   const pick=draft.skillIncreases?.[slot.id];
   if(!pick||ranks[pick]===undefined||slot.only&&!slot.only.includes(pick)||ranks[pick]>=skillIncreaseCap(level))continue;
   ranks[pick]=(ranks[pick]+2) as ProficiencyRank;used.add(slot.id);
  }
 }
 return {ranks,used};
}
/** Quick start: raise the class's own skills first, then the other trained ones. */
export function suggestedSkillIncreases(draft:SkillIncreaseDraft,preferred:readonly SkillKey[]):Record<string,SkillKey>{
 const skillIncreases:Record<string,SkillKey>={};
 for(const slot of builderSkillIncreases(draft.className,draft.subclassName,draft.level)){
  const {ranks}=skillIncreaseRanks({...draft,skillIncreases},preferred,undefined,slot.id);
  const pick=(slot.only??preferred).find(k=>ranks[k]<skillIncreaseCap(slot.level));
  if(pick)skillIncreases[slot.id]=pick;
 }
 return skillIncreases;
}
