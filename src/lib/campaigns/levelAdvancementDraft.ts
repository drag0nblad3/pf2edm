import type { AttributeKey, CharacterSheet } from '../../types/pf2e';
import { classAdvancementEntitlements, classLevelFeatureRequirements, classSourceFacts, characterSourceRevision } from '../characterSourceFacts';
import { advanceCharacterSkillChoices, trainIntelligenceSkill, type SkillAdvancementChoice } from '../skillAdvancement';
import { settleAdvancementFeatChoices, type AdvancementFeatPick } from '../advancementFeatChoices';
import { swashbucklerStyleSkill } from '../generalFeatSlots';
import { advancementLanguageOptions } from '../ancestryFeatSlots';
import { skillIncreaseChoiceSlots } from '../skillAdvancement';

const attributes:readonly AttributeKey[]=['str','dex','con','int','wis','cha'];

/** Serializable player intent. No derived totals, authoritative source objects,
 * or claims of resolved grants are stored in the draft. The campaign owns
 * persistence and must authorize the final transaction independently. */
export interface LevelAdvancementDraft {
  version:1;
  actorId:string;
  classId:string;
  fromLevel:number;
  toLevel:number;
  sourceRevision:string;
  boosts:AttributeKey[];
  skillChoices:SkillAdvancementChoice[];
  featChoices:AdvancementFeatPick[];
  intelligenceTraining?:SkillAdvancementChoice;
  intelligenceLanguage?:string;
}

export function createLevelAdvancementDraft(pc:CharacterSheet):LevelAdvancementDraft|undefined {
  const source=classSourceFacts(pc.className);
  if(!source||!Number.isSafeInteger(pc.level)||pc.level<1||pc.level>=20)return undefined;
  return {version:1,actorId:pc.id,classId:source.id,fromLevel:pc.level,toLevel:pc.level+1,
    sourceRevision:characterSourceRevision,boosts:[],skillChoices:[],featChoices:[]};
}

export function levelDraftMatchesActor(pc:CharacterSheet,draft:LevelAdvancementDraft):boolean {
  const expected=createLevelAdvancementDraft(pc);
  return !!expected&&draft.version===expected.version&&draft.actorId===expected.actorId&&
    draft.classId===expected.classId&&draft.fromLevel===expected.fromLevel&&draft.toLevel===expected.toLevel&&
    draft.sourceRevision===expected.sourceRevision;
}

/** Recompute requirements from the current actor and pinned source on resume.
 * A draft can be incomplete; this view never advances the character. */
export function levelAdvancementRequirements(pc:CharacterSheet,draft:LevelAdvancementDraft){
  if(!levelDraftMatchesActor(pc,draft))return undefined;
  const entitlements=classAdvancementEntitlements(pc.className,draft.toLevel)!;
  const style=pc.className.trim().toLowerCase()==='swashbuckler'?swashbucklerStyleSkill(pc.subclass??''):undefined;
  return {
    boostCount:draft.toLevel%5===0?4:0,
    intelligenceGrant: draft.toLevel%5===0&&draft.boosts.includes('int')&&(pc.attributes.int<4||!!pc.iconicPartialBoosts?.includes('int')),
    intelligenceLanguageOptions:advancementLanguageOptions(pc.ancestry,pc.heritage,pc.languages),
    skillSlots:skillIncreaseChoiceSlots(pc.className,pc.skills,draft.toLevel,style)!,
    featSlots:entitlements.featSlots.map((slot,index)=>({...slot,index})),
    classFeatures:classLevelFeatureRequirements(pc.className,draft.toLevel)!,
  };
}

/** Phase one: validate boost selections and the skill/Lore transaction. The
 * existing mandatory-stat caller still applies the actual attribute boosts,
 * class ranks, and mandatory grants. Deltas are computed from its projection,
 * never accepted as a player-controlled payload. */
export function stageLevelSkillChoices(
  pc:CharacterSheet,draft:LevelAdvancementDraft,projectedAttributes:CharacterSheet['attributes'],
){
  const requirements=levelAdvancementRequirements(pc,draft);
  if(!requirements)return {ok:false as const,reason:'Stale or mismatched advancement draft'};
  if(!Array.isArray(draft.boosts)||draft.boosts.length!==requirements.boostCount||
    new Set(draft.boosts).size!==requirements.boostCount||draft.boosts.some(k=>!attributes.includes(k)))
    return {ok:false as const,reason:'Invalid attribute boost choices'};
  const delta=Object.fromEntries(attributes.map(k=>[k,projectedAttributes[k]-pc.attributes[k]])) as Record<AttributeKey,number>;
  // Reject a projection that contradicts the requested boost or invents a
  // full increase. Partial boost accounting remains with the existing caller.
  if(attributes.some(k=>!Number.isSafeInteger(delta[k])||delta[k]<0||delta[k]>1||
    delta[k]!== (draft.boosts.includes(k)&&(pc.attributes[k]<4||pc.iconicPartialBoosts?.includes(k))?1:0)))
    return {ok:false as const,reason:'Attribute projection does not match the boost choices'};
  if(delta.int===0){
    if(draft.intelligenceTraining||draft.intelligenceLanguage)return {ok:false as const,reason:'No full Intelligence increase at this level'};
    const settled=advanceCharacterSkillChoices(pc,draft.toLevel,delta,draft.skillChoices);
    return settled.ok?{...settled,languages:[...pc.languages]}:settled;
  }
  if(!draft.intelligenceTraining||typeof draft.intelligenceLanguage!=='string')
    return {ok:false as const,reason:'Choose an additional trained skill or Lore and language for Intelligence'};
  const language=requirements.intelligenceLanguageOptions.find(n=>n.toLowerCase()===draft.intelligenceLanguage!.trim().toLowerCase());
  if(!language)return {ok:false as const,reason:'Language is already known or access is unverified'};
  const training=trainIntelligenceSkill(pc,draft.intelligenceTraining);
  if(!training.ok)return training;
  const settled=advanceCharacterSkillChoices(training.character,draft.toLevel,delta,draft.skillChoices);
  if(!settled.ok)return settled;
  return {...settled,increases:[training.trained,...settled.increases],languages:[...pc.languages,language]};
}

/** Phase two: settle the source-bound feats on a mandatory target-level
 * projection after skill and ability changes. The shared caller must complete
 * all mandatory feature/spell/resource choices and run final reconciliation. */
export function stageLevelFeatChoices(
  pc:CharacterSheet,draft:LevelAdvancementDraft,staged:CharacterSheet,
){
  if(!levelDraftMatchesActor(pc,draft)||staged.id!==pc.id||staged.className!==pc.className||
    staged.level!==draft.toLevel)return {ok:false as const,reason:'Stale or mismatched advancement projection'};
  return settleAdvancementFeatChoices(staged,draft.featChoices);
}
