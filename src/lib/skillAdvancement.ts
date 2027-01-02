import type { AttributeKey, CharacterSheet, ProficiencyRank, SkillKey } from '../types/pf2e';
import {atRank} from './skillRank';
import { classAdvancementEntitlements,classSourceFacts } from './characterSourceFacts';
import { swashbucklerStyleSkill } from './generalFeatSlots';
import { loreTooBroad } from './rules/exploration/loreSubjects';
import { advanceAdditionalLores, additionalLoreChoice, loreIdentity } from './rules/exploration/skillTrainingFeats';
import { ALL_SKILLS } from './pf2eRules';

// Expert is available on the first class-granted increase (level 2 for rogues
// and investigators). Master and legendary retain their universal level gates.
const skillRankCap = (level:number):ProficiencyRank => level>=15?8:level>=7?6:level>=2?4:2;
const proficiency = (rank:ProficiencyRank,level:number) => rank>0?rank+level:0;
// Direct mandatory skill floors from the pinned class feature edges. These
// do not consume an elective increase and do not lower an existing rank.
const fixedSkillGrants=[
 {sourceId:'class-features:YMKxN56w617BYwu4',skill:'crafting',rank:4},
 {sourceId:'class-features:SXv9bJFbntDOMRIL',skill:'crafting',rank:6},
] as const;
export function mandatoryClassSkillRank(className:string,skill:SkillKey,level:number,rank:ProficiencyRank):ProficiencyRank{
 const grants=classSourceFacts(className)?.grants??[];
 return Math.max(rank,...fixedSkillGrants.filter(row=>row.skill===skill&&grants.some(g=>g.level<=level&&g.acquisition?.sourceId===row.sourceId)).map(row=>row.rank)) as ProficiencyRank;
}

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
  const candidates=ALL_SKILLS.map(s=>s.key).filter(k=>Number.isSafeInteger(skills[k]?.profRank)&&[0,2,4,6].includes(skills[k].profRank)&&mandatoryClassSkillRank(className,k,level,skills[k].profRank)<skillRankCap(level));
  return entitlement.skillIncreases.map(slot=>slot.restriction==='stylish-tricks'
    ? {restriction:'stylish-tricks',candidates:candidates.filter(k=>k==='acrobatics'||k===styleSkill)}
    : {candidates:[...candidates]});
}

export type SkillAdvancementChoice = {kind:'skill';skill:SkillKey}|{kind:'lore';name:string};
type SkillIncreaseRecord={skill:SkillKey;fromRank:ProficiencyRank;toRank:ProficiencyRank};
type LoreIncreaseRecord={lore:string;fromRank:ProficiencyRank;toRank:ProficiencyRank};
type Failure={ok:false;reason:string};
export type ChosenSkillAdvancement =
  | {ok:true;skills:CharacterSheet['skills'];increases:SkillIncreaseRecord[]}
  | Failure;
export type CharacterSkillAdvancement =
  | {ok:true;skills:CharacterSheet['skills'];lores:CharacterSheet['lores'];increases:(SkillIncreaseRecord|LoreIncreaseRecord)[]}
  | Failure;

function resolveChoices(
  className:string,skills:CharacterSheet['skills'],lores:CharacterSheet['lores'],
  fromLevel:number,toLevel:number,attributeDeltas:Record<AttributeKey,number>,nextInt:number,
  choices:readonly SkillAdvancementChoice[],styleSkill?:SkillKey,
):CharacterSkillAdvancement {
  if(!Number.isSafeInteger(fromLevel)||fromLevel<1||toLevel!==fromLevel+1||toLevel>20)
    return {ok:false,reason:'Invalid advancement level'};
  const slots=skillIncreaseChoiceSlots(className,skills,toLevel,styleSkill);
  if(!slots)return {ok:false,reason:'Unknown class progression'};
  if(choices.length!==slots.length)return {ok:false,reason:'Choose exactly '+slots.length+' skill increase(s)'};
  const ranks=new Map<SkillKey,ProficiencyRank>();
  const updatedLores=lores.map(l=>({...l}));
  const increases:(SkillIncreaseRecord|LoreIncreaseRecord)[]=[];
  for(const [i,choice] of choices.entries()){
    if(choice.kind==='lore'){
      if(slots[i].restriction)return {ok:false,reason:'Lore is not eligible for restricted skill increase'};
      const id=additionalLoreChoice('Additional Lore',choice.name);
      if(!id)return {ok:false,reason:'Choose a specific Lore category'};
      const matches=updatedLores.filter(l=>loreIdentity(l.name)===id);
      if(matches.length>1)return {ok:false,reason:'Ambiguous Lore identity'};
      const broad=matches.length?undefined:loreTooBroad(choice.name);
      if(broad)return {ok:false,reason:broad};
      const existing=matches[0];
      const fromRank=existing?.profRank??0;
      if(![0,2,4,6].includes(fromRank)||fromRank>=skillRankCap(toLevel))return {ok:false,reason:'Lore rank cap exceeded'};
      const toRank=(fromRank+2) as ProficiencyRank;
      const name=existing?.name??id.replace(/(^|[ -])\p{L}/gu,s=>s.toUpperCase())+' Lore';
      if(existing){
        existing.profRank=toRank;
        existing.modifier+=proficiency(toRank,toLevel)-proficiency(fromRank,toLevel);
      }else updatedLores.push({name,profRank:toRank,modifier:nextInt+proficiency(toRank,toLevel)});
      increases.push({lore:name,fromRank,toRank});
      continue;
    }
    const skill=choice.skill;
    if(!slots[i].candidates.includes(skill))return {ok:false,reason:'Ineligible skill for slot '+(i+1)};
    const fromRank=ranks.get(skill)??mandatoryClassSkillRank(className,skill,toLevel,skills[skill].profRank);
    const toRank=(fromRank+2) as ProficiencyRank;
    if(toRank>skillRankCap(toLevel))return {ok:false,reason:'Skill rank cap exceeded'};
    ranks.set(skill,toRank);
    increases.push({skill,fromRank,toRank});
  }
  const updated=Object.fromEntries(
    (Object.entries(skills) as [SkillKey,CharacterSheet['skills'][SkillKey]][]).map(([skill,value])=>{
      const rank=ranks.get(skill)??mandatoryClassSkillRank(className,skill,toLevel,value.profRank);
      return [skill,{...value,profRank:rank,modifier:value.modifier+proficiency(rank,toLevel)-proficiency(value.profRank,fromLevel)+attributeDeltas[skillAbilities[skill]]}];
    }),
  ) as CharacterSheet['skills'];
  return {ok:true,skills:updated,lores:updatedLores,increases};
}

/** Compatibility helper for callers that offer only ordinary named skills. */
export function advanceChosenSkills(
  className:string,skills:CharacterSheet['skills'],fromLevel:number,toLevel:number,
  attributeDeltas:Record<AttributeKey,number>,choices:readonly SkillKey[],styleSkill?:SkillKey,
):ChosenSkillAdvancement {
  const result=resolveChoices(className,skills,[],fromLevel,toLevel,attributeDeltas,0,choices.map(skill=>({kind:'skill',skill})),styleSkill);
  return result.ok?{ok:true,skills:result.skills,increases:result.increases.filter((r):r is SkillIncreaseRecord=>'skill' in r)}:result;
}

/** Full elective skill/Lore transaction. Automatic Additional Lore increases
 * are projected first; style eligibility comes from the owning character. The
 * caller must not repeat automatic Lore projection after applying this result. */
export function advanceCharacterSkillChoices(
  pc:CharacterSheet,toLevel:number,attributeDeltas:Record<AttributeKey,number>,
  choices:readonly SkillAdvancementChoice[],
):CharacterSkillAdvancement {
  if(!Number.isSafeInteger(pc.level)||pc.level<1||toLevel!==pc.level+1||toLevel>20)
    return {ok:false,reason:'Invalid advancement level'};
  const lores=advanceAdditionalLores(pc,toLevel,attributeDeltas.int);
  const style=pc.className.trim().toLowerCase()==='swashbuckler'?swashbucklerStyleSkill(pc.subclass??''):undefined;
  return resolveChoices(pc.className,pc.skills,lores,pc.level,toLevel,attributeDeltas,pc.attributes.int+attributeDeltas.int,choices,style);
}

export interface IntelligenceTrainingResult {
  ok:true;
  character:CharacterSheet;
  trained:SkillIncreaseRecord|LoreIncreaseRecord;
}

/** Train on the old-level base, before normal elective increases. This makes
 * the new trained skill eligible for a same-level expert increase without
 * counting the new level or Intelligence modifier twice. */
export function trainIntelligenceSkill(pc:CharacterSheet,choice:SkillAdvancementChoice):IntelligenceTrainingResult|Failure {
  if(choice.kind==='skill'){
    const skill=choice.skill;
    if(!ALL_SKILLS.some(s=>s.key===skill)||pc.skills[skill]?.profRank!==0)
      return {ok:false,reason:'Intelligence training requires an untrained skill'};
    const value=pc.skills[skill];
    return {ok:true,character:{...pc,skills:{...pc.skills,[skill]:atRank(value,2,pc.level)}},
      trained:{skill,fromRank:0,toRank:2}};
  }
  if(choice.kind!=='lore')return {ok:false,reason:'Invalid Intelligence skill choice'};
  const id=additionalLoreChoice('Additional Lore',choice.name);
  if(!id)return {ok:false,reason:'Choose a specific Lore category'};
  const matches=pc.lores.filter(l=>loreIdentity(l.name)===id);
  if(matches.length>1||matches.some(l=>l.profRank!==0))return {ok:false,reason:'Intelligence training requires an untrained, unambiguous Lore'};
  const broad=matches.length?undefined:loreTooBroad(choice.name);
  if(broad)return {ok:false,reason:broad};
  const existing=matches[0];
  const name=existing?.name??id.replace(/(^|[ -])\p{L}/gu,s=>s.toUpperCase())+' Lore';
  const trained={name,profRank:2 as const,modifier:(existing?.modifier??pc.attributes.int)+pc.level+2};
  return {ok:true,character:{...pc,lores:existing?pc.lores.map(l=>l===existing?{...l,...trained}:l):[...pc.lores,trained]},
    trained:{lore:name,fromRank:0,toRank:2}};
}
