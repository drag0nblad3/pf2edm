import type { AttributeKey, CharacterSheet, ProficiencyRank, SkillKey } from '../types/pf2e';
import { classAdvancementEntitlements } from './characterSourceFacts';
import { ALL_SKILLS } from './pf2eRules';

const skillRankCap = (level:number):ProficiencyRank => level>=15?8:level>=7?6:level>=3?4:2;
const proficiency = (rank:ProficiencyRank,level:number) => rank>0?rank+level:0;
const skillAbilities = Object.fromEntries(ALL_SKILLS.map(s => [s.key, s.ability])) as Record<SkillKey, AttributeKey>;

/** Preserve automatic specialization preference, but spend an otherwise unusable
 * increase on becoming trained. Untrained proficiency is zero, not level + zero.
 */
export function advanceSkills(
  skills: CharacterSheet['skills'],
  keyAbility: AttributeKey,
  fromLevel: number,
  toLevel: number,
  attributeDeltas: Record<AttributeKey, number>,
  grantIncrease: boolean,
  preferred: readonly SkillKey[] = [],
): { skills: CharacterSheet['skills']; promotedSkill: SkillKey | null; increase: number } {
  const cap = skillRankCap(toLevel);
  const candidates = (Object.keys(skills) as SkillKey[]).filter(k => skills[k].profRank < cap);
  const preference = (key: SkillKey) => { const index = preferred.indexOf(key); return index < 0 ? preferred.length : index; };
  candidates.sort((a, b) =>
    Number(skills[b].profRank > 0) - Number(skills[a].profRank > 0) ||
    preference(a) - preference(b) ||
    Number(skillAbilities[b] === keyAbility) - Number(skillAbilities[a] === keyAbility) ||
    skills[b].modifier - skills[a].modifier
  );
  const promotedSkill = grantIncrease ? candidates[0] ?? null : null;
  let increase = 0;
  const updated = Object.fromEntries(
    (Object.entries(skills) as [SkillKey, CharacterSheet['skills'][SkillKey]][]).map(([key, value]) => {
      const rank = key === promotedSkill ? (value.profRank + 2) as ProficiencyRank : value.profRank;
      const delta = proficiency(rank, toLevel) - proficiency(value.profRank, fromLevel);
      if (key === promotedSkill) increase = rank === 2 ? toLevel + 2 : 2;
      return [key, { ...value, profRank: rank, modifier: value.modifier + delta + attributeDeltas[skillAbilities[key]] }];
    })
  ) as CharacterSheet['skills'];
  return { skills: updated, promotedSkill, increase };
}

export interface SkillIncreaseChoiceSlot {
  restriction?: 'stylish-tricks';
  candidates: SkillKey[];
}

/** Normal skill choices only. Lore is a separate acquired skill pool and must
 * be offered by the caller before this contract is used for all choices. */
export function skillIncreaseChoiceSlots(
  className:string,skills:CharacterSheet['skills'],level:number,styleSkill?:SkillKey,
):SkillIncreaseChoiceSlot[]|undefined {
  const entitlement=classAdvancementEntitlements(className,level);
  if(!entitlement)return undefined;
  const candidates=ALL_SKILLS.map(s=>s.key).filter(k=>Number.isSafeInteger(skills[k]?.profRank)&&[0,2,4,6].includes(skills[k].profRank)&&skills[k].profRank<skillRankCap(level));
  return entitlement.skillIncreases.map(slot=>slot.restriction==='stylish-tricks'
    ? {restriction:'stylish-tricks',candidates:candidates.filter(k=>k==='acrobatics'||k===styleSkill)}
    : {candidates:[...candidates]});
}

export type ChosenSkillAdvancement =
  | {ok:true;skills:CharacterSheet['skills'];increases:{skill:SkillKey;fromRank:ProficiencyRank;toRank:ProficiencyRank}[]}
  | {ok:false;reason:string};

/** Validate all entitlements and choices atomically. No silent substitutions,
 * partial application, or training in an unrecognized skill. */
export function advanceChosenSkills(
  className:string,skills:CharacterSheet['skills'],fromLevel:number,toLevel:number,
  attributeDeltas:Record<AttributeKey,number>,choices:readonly SkillKey[],styleSkill?:SkillKey,
):ChosenSkillAdvancement {
  if(!Number.isSafeInteger(fromLevel)||fromLevel<1||toLevel!==fromLevel+1||toLevel>20)
    return {ok:false,reason:'Invalid advancement level'};
  const slots=skillIncreaseChoiceSlots(className,skills,toLevel,styleSkill);
  if(!slots)return {ok:false,reason:'Unknown class progression'};
  if(choices.length!==slots.length)return {ok:false,reason:'Choose exactly '+slots.length+' skill increase(s)'};
  const ranks=new Map<SkillKey,ProficiencyRank>();
  const increases:Extract<ChosenSkillAdvancement,{ok:true}>['increases']=[];
  for(const [i,skill] of choices.entries()){
    if(!slots[i].candidates.includes(skill))return {ok:false,reason:'Ineligible skill for slot '+(i+1)};
    const fromRank=ranks.get(skill)??skills[skill].profRank;
    const toRank=(fromRank+2) as ProficiencyRank;
    if(toRank>skillRankCap(toLevel))return {ok:false,reason:'Skill rank cap exceeded'};
    ranks.set(skill,toRank);
    increases.push({skill,fromRank,toRank});
  }
  const updated=Object.fromEntries(
    (Object.entries(skills) as [SkillKey,CharacterSheet['skills'][SkillKey]][]).map(([skill,value])=>{
      const rank=ranks.get(skill)??value.profRank;
      return [skill,{...value,profRank:rank,modifier:value.modifier+proficiency(rank,toLevel)-proficiency(value.profRank,fromLevel)+attributeDeltas[skillAbilities[skill]]}];
    }),
  ) as CharacterSheet['skills'];
  return {ok:true,skills:updated,increases};
}
