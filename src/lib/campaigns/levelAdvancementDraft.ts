import {type FreeArchetypeRule} from '../rules/core/campaignArchetypePolicy';
import {heritageSkillChoice} from '../heritageChoices';
import {projectClassSkillFloors} from '../classSkillFloors';
import type { AttributeKey, CharacterSheet, ImportedFeat, SkillKey } from '../../types/pf2e';
import { classLevelFeatureRequirements, classSubclassGrantTargets, classLiteralActionGrantTargets, classSourceFacts, characterSourceRevision } from '../characterSourceFacts';
import { advanceCharacterSkillChoices, trainIntelligenceSkill, type SkillAdvancementChoice } from '../skillAdvancement';
import { advancementFeatSlots,settleAdvancementFeatChoices, type AdvancementFeatPick } from '../advancementFeatChoices';
import { swashbucklerStyleSkill } from '../generalFeatSlots';
import { acquiredClassFeatureEdges, passiveClassEdgeFeat } from '../compendium/classFeatureIdentity';
import { classLiteralFeatGrantRecords } from '../compendium/directClassFeatureGrants';
import {withFeatTotals} from '../characterStatistics';
import { advancementLanguageOptions, multilingualOptions, multilingualRankLanguages } from '../ancestryFeatSlots';
import { skillIncreaseChoiceSlots } from '../skillAdvancement';
import { mandatoryClassChoiceOptions, resolveClassAdvancementChoices, type ClassAdvancementChoice } from './classAdvancementChoices';
import {literalClassSkillGrant,literalClassActionChildren} from '../compendium/classLiteralGrants';
import {exemplarEpithetEdge,settleExemplarEpithet} from './exemplarEpithetAdvancement';
import {blessingChoiceEdge,settleChampionBlessing} from './championBlessingAdvancement';
import {kineticistThresholdEdge,settleKineticistFork} from './kineticistThresholdAdvancement';
import {secondImplementEdge,settleSecondImplement} from './secondImplementAdvancement';

import type {FormulaChoices} from './formulas';
import type {SkillKitChoices} from '../skillKits';
import type {OracleAccessChoice} from './oracleDivineAccess';
import type {PreparedBookChoices} from './preparedBookAdvancement';
import type {RepertoireAdvanceChoices} from './repertoireAdvancement';

import {classSaveChoiceEdge,settleClassSaveChoice} from '../classSaveChoices';

import {ensureDailyResources} from '../dailyResources';
import {expertTacticEdge,settleExpertTactics} from '../commanderTactics';
import {implementAdeptEdge,settleImplementAdept} from './implementAdeptAdvancement';

import {TOUGH_TO_KILL,stageGuardianDiehard} from '../rules/integration/guardianVitality';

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
  /** Learned by each Multilingual already owned when Society becomes master or legendary. */
  societyLanguages?:string[];
  classChoices?:ClassAdvancementChoice[];
  repertoireChoices?:RepertoireAdvanceChoices;
  preparedBookChoices?:PreparedBookChoices;
  oracleAccessChoice?:OracleAccessChoice;
  newApparition?:string;
  /** Formulas chosen from grants open at the new level, by grant. */
  formulaChoices?:FormulaChoices;
  /** Kits taken or declined for skills first trained at this level. */
  skillKits?:SkillKitChoices;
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
    draft.sourceRevision===expected.sourceRevision&&Array.isArray(draft.boosts)&&Array.isArray(draft.skillChoices)&&Array.isArray(draft.featChoices);
}

/** The skill a heritage lets the player choose (Skilled Human, Ancient Ash)
 * becomes expert at level 5 by itself, before
 * the level's own skill increase is chosen. */
export function skilledHumanAdvance(pc:CharacterSheet,toLevel:number):SkillKey|undefined{
 if(pc.source!=='builder'||toLevel!==5||!heritageSkillChoice(pc.ancestry,pc.heritage)?.expertAt5)return;
 const skill=pc.specials.find(s=>s.startsWith(pc.heritage+': '))?.slice(pc.heritage.length+2) as SkillKey|undefined;
 return skill&&pc.skills[skill]?.profRank===2?skill:undefined;
}
export function withSkilledHumanAdvance(pc:CharacterSheet,toLevel:number):CharacterSheet{
 const skill=skilledHumanAdvance(pc,toLevel);
 return skill?{...pc,skills:{...pc.skills,[skill]:{...pc.skills[skill],profRank:4,modifier:pc.skills[skill].modifier+2}}}:pc;
}
function classSkillBase(pc:CharacterSheet,draft:LevelAdvancementDraft){
 pc=withSkilledHumanAdvance(pc,draft.toLevel);
 const choice=resolveClassAdvancementChoices(pc,draft.toLevel,draft.classChoices);
 return projectClassSkillFloors(pc,draft.toLevel,choice.ok?[...choice.tagged.values()].flat():[]);
}

/** Recompute requirements from the current actor and pinned source on resume.
 * A draft can be incomplete; this view never advances the character. */
export function levelAdvancementRequirements(pc:CharacterSheet,draft:LevelAdvancementDraft,freeArchetype:FreeArchetypeRule=false){
  if(!levelDraftMatchesActor(pc,draft))return undefined;
  const style=pc.className.trim().toLowerCase()==='swashbuckler'?swashbucklerStyleSkill(pc.subclass??''):undefined;
  return {
    boostCount:draft.toLevel%5===0?4:0,
    intelligenceGrant: draft.toLevel%5===0&&draft.boosts.includes('int')&&(pc.attributes.int<4||!!pc.iconicPartialBoosts?.includes('int')),
    intelligenceLanguageOptions:advancementLanguageOptions(pc.ancestry,pc.heritage,pc.languages,Array.isArray(pc.creationRecord?.classChoices?.['Language Access'])?pc.creationRecord.classChoices['Language Access']:[]),
    skillSlots:skillIncreaseChoiceSlots(pc.className,classSkillBase(pc,draft).skills,draft.toLevel,style)!,
    featSlots:advancementFeatSlots(pc.className,draft.toLevel,freeArchetype)!.map((slot,index)=>({...slot,index})),
    classFeatures:classLevelFeatureRequirements(pc.className,draft.toLevel)!.map(g=>({...g,
      subclassTargets:g.sourceId?classSubclassGrantTargets(pc.className,pc.subclass??'',draft.toLevel,g.sourceId):undefined,
      actionTargets:g.sourceId?classLiteralActionGrantTargets(pc.className,draft.toLevel,g.sourceId):undefined})),
    classChoices:mandatoryClassChoiceOptions(pc,draft.toLevel),
  };
}

/** How many languages Multilingual adds with the Society increases chosen so far. */
export function societyLanguageCount(pc:CharacterSheet,draft:LevelAdvancementDraft):number{
  const from=pc.skills.society.profRank,raised=classSkillBase(pc,draft).skills.society.profRank+2*draft.skillChoices.filter(c=>c.kind==='skill'&&c.skill==='society').length;
  return multilingualRankLanguages(pc.feats,pc.level,from,Math.min(8,raised) as typeof from);
}
function withSocietyLanguages<T extends {ok:true;skills:CharacterSheet['skills']}>(pc:CharacterSheet,draft:LevelAdvancementDraft,settled:T,known:readonly string[]){
  const count=multilingualRankLanguages(pc.feats,pc.level,pc.skills.society.profRank,settled.skills.society.profRank),picks=draft.societyLanguages??[],open=multilingualOptions(known);
  if(picks.length!==Math.min(count,open.length)||new Set(picks).size!==picks.length||picks.some(l=>!open.includes(l)))
    return {ok:false as const,reason:count?'Choose '+Math.min(count,open.length)+' new '+(count===1?'language':'languages')+' for Multilingual':'No language from Multilingual at this level'};
  return {...settled,languages:[...known,...picks]};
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
  pc=classSkillBase(pc,draft);
  if(delta.int===0){
    if(draft.intelligenceTraining||draft.intelligenceLanguage)return {ok:false as const,reason:'No full Intelligence increase at this level'};
    const settled=advanceCharacterSkillChoices(pc,draft.toLevel,delta,draft.skillChoices);
    return settled.ok?withSocietyLanguages(pc,draft,settled,pc.languages):settled;
  }
  if(!draft.intelligenceTraining||typeof draft.intelligenceLanguage!=='string')
    return {ok:false as const,reason:'Choose an additional trained skill or Lore and language for Intelligence'};
  const language=requirements.intelligenceLanguageOptions.find(n=>n.toLowerCase()===draft.intelligenceLanguage!.trim().toLowerCase());
  if(!language)return {ok:false as const,reason:'Language is already known or access is unverified'};
  const training=trainIntelligenceSkill(pc,draft.intelligenceTraining);
  if(!training.ok)return training;
  const settled=advanceCharacterSkillChoices(training.character,draft.toLevel,delta,draft.skillChoices);
  if(!settled.ok)return settled;
  return withSocietyLanguages(pc,draft,{...settled,increases:[training.trained,...settled.increases]},[...pc.languages,language]);
}

/** Phase two: settle the source-bound feats on a mandatory target-level
 * projection after skill and ability changes. The shared caller must complete
 * all mandatory feature/spell/resource choices and run final reconciliation. */
export function stageLevelFeatChoices(
  pc:CharacterSheet,draft:LevelAdvancementDraft,staged:CharacterSheet,freeArchetype:FreeArchetypeRule=false,
){
  if(!levelDraftMatchesActor(pc,draft)||staged.id!==pc.id||staged.className!==pc.className||
    staged.level!==draft.toLevel)return {ok:false as const,reason:'Stale or mismatched advancement projection'};
  return settleAdvancementFeatChoices(staged,draft.featChoices,freeArchetype);
}

/** Append a complete, source-bound feature acquisition batch. An existing
 * correct record is retained; conflicting IDs, identities or choices reject
 * the whole parent/child batch before any effect is projected. */
function addMandatoryFeatures(pc:CharacterSheet,records:readonly ImportedFeat[]):CharacterSheet|undefined{
 const additions:ImportedFeat[]=[];
 const batchIds=new Set(records.map(r=>r.publishedFeatSourceId));
 for(const record of records){
  const owned=pc.feats.filter(f=>(f.sourceLink?.documentId??f.publishedFeatSourceId)===record.publishedFeatSourceId);
  if(owned.length===1&&owned[0].category===record.category&&owned[0].level===record.level&&
    (!record.extra||owned[0].extra===record.extra)&&
    (!owned[0].sourceLink||owned[0].sourceLink.revision===characterSourceRevision))continue;
  if(owned.length||[...pc.feats,...additions].some(f=>f.id===record.id||
    f.category==='Feature'&&f.name.trim().toLowerCase()===record.name.trim().toLowerCase()&&!batchIds.has(f.sourceLink?.documentId??f.publishedFeatSourceId)))return undefined;
  additions.push(record);
 }
 if(!additions.length)return pc;
 const next={...pc,feats:[...pc.feats,...additions]};
 return withFeatTotals(pc,next);
}

/** Resolve mandatory class progression parents and supported nested literal
 * subclass grants. Unknown choices, predicates and grant forms remain
 * explicit obligations; no general rule automation is claimed. */
export function stageDirectClassFeatures(pc:CharacterSheet,staged:CharacterSheet,draft?:LevelAdvancementDraft){
  const requirements=classLevelFeatureRequirements(pc.className,staged.level);
  if(staged.id!==pc.id||staged.className!==pc.className||staged.level!==pc.level+1||!requirements)
    return {ok:false as const,reason:'Mismatched mandatory class advancement'};
  const selected=draft?resolveClassAdvancementChoices(pc,staged.level,draft.classChoices):undefined;
  if(selected&&!selected.ok)return selected;
  if(selected?.ok&&selected.fighterGroup!==staged.fighterWeaponGroup)return {ok:false as const,reason:'Class choice projection mismatch'};
  const edges=acquiredClassFeatureEdges(pc.className,staged.level);
  let character=staged;
  const highlights:string[]=[];
  const unresolved:typeof requirements=[];
  for(const grant of requirements){
    const edge=edges.find(e=>e.edge===grant.edge&&e.id===grant.sourceId&&e.classId===grant.classId&&e.level===grant.level);
    const extra=grant.sourceId&&selected?.ok?selected.resolved.get(grant.sourceId):undefined;
    const targets=draft&&grant.sourceId&&grant.grants.length
      ?classSubclassGrantTargets(pc.className,pc.subclass??'',staged.level,grant.sourceId):undefined;
    const actionChildren=draft?literalClassActionChildren(pc.className,grant):undefined;
    const skillChild=draft?literalClassSkillGrant(pc.className,grant):undefined;
    const blessing=extra&&blessingChoiceEdge(grant)?settleChampionBlessing(pc,character,extra):undefined;
    const fork=extra&&kineticistThresholdEdge(grant)?settleKineticistFork(pc,character,extra):undefined;
    const second=extra&&secondImplementEdge(grant)?settleSecondImplement(pc,character,extra):undefined;
    const adept=extra&&implementAdeptEdge(grant)?settleImplementAdept(pc,character,extra):undefined;
    const commander=extra&&expertTacticEdge(grant)?settleExpertTactics(pc,character,extra):undefined;
    const epithetFlag=exemplarEpithetEdge(grant);
    const epithet=extra&&epithetFlag?settleExemplarEpithet(pc,character,epithetFlag,extra):undefined;
    const guardian=grant.sourceId===TOUGH_TO_KILL&&draft?stageGuardianDiehard(character):undefined;
    const featTargets=draft&&grant.sourceId&&grant.grants.length?classLiteralFeatGrantRecords(pc.className,staged.level,grant.sourceId):undefined;
    const taggedTargets=grant.sourceId&&selected?.ok?selected.tagged.get(grant.sourceId):undefined;
    // Tagged choices have already been validated against the live owner and
    // pinned source. They fulfill the same mandatory edge as legacy choices.
    if(!edge||grant.choices.length&&!extra&&!taggedTargets?.length||grant.grants.length&&!targets&&!actionChildren&&!skillChild&&!blessing&&!fork&&!second&&!adept&&!guardian&&!commander&&!epithet&&!featTargets?.length&&!taggedTargets?.length){unresolved.push(grant);continue;}
    const saveChoice=classSaveChoiceEdge(grant)&&extra?settleClassSaveChoice(pc,character,extra):undefined;
    if(classSaveChoiceEdge(grant)&&!saveChoice){unresolved.push(grant);continue;}
    const parent=passiveClassEdgeFeat(edge);
    if(!parent){unresolved.push(grant);continue;}
    const parentId='class-edge:'+edge.classId+':'+edge.edge;
    const embedded=taggedTargets?.find(t=>t.id===parentId&&t.publishedFeatSourceId===grant.sourceId);
    const record:ImportedFeat={...parent,id:parentId,
      ...(embedded?.extra?{extra:embedded.extra}:extra?{extra}:{}),summary:'Mandatory class feature acquired at level '+edge.level};
    const children:ImportedFeat[]=(targets??[]).flatMap(target=>target?[{
      id:record.id+':grant:'+target.childId,name:target.childName,category:'Feature' as const,level:edge.level,
      actions:'passive' as const,ruleStatus:'resolved' as const,publishedFeatSourceId:target.childId,sourceBook:target.childBook,
      summary:'Granted by '+edge.sourceName+' from '+target.ownerName,
    }]:[]);
    children.push(...(actionChildren??[]));
    if(skillChild)children.push(skillChild);
    if(epithet)children.push(epithet.child);
    if(blessing)children.push(blessing.child);
    if(fork)children.push(...fork.children);
    if(second)children.push(...second.children);
    if(adept)children.push(adept.child);
    if(guardian&&!featTargets)children.push(...guardian);
    if(commander&&!taggedTargets)children.push(...commander.children);
    children.push(...(featTargets??[]),...(taggedTargets??[]).filter(t=>t.id!==parentId));
    const updated=addMandatoryFeatures(epithet?.character??blessing?.character??fork?.character??second?.character??(adept?adept.character:undefined)??saveChoice??character,[record,...children]);
    if(!updated){unresolved.push(grant);continue;}
    if(updated!==character)highlights.push('Class feature: '+edge.sourceName+(saveChoice?' — '+extra+' mastery':children.length?' — '+children.map(c=>c.name).join(', '):'')+(adept&&adept.child.summary.includes('manually')?' (manual benefit)':''));
    character=commander||taggedTargets&&pc.className==='Commander'?{...updated,daily:ensureDailyResources(updated)}:updated;
  }
  return {ok:true as const,character,highlights,unresolved};
}

/** Save inert player intent on the owning actor without granting anything. */
export function saveLevelAdvancementDraft(pc:CharacterSheet,draft:LevelAdvancementDraft):CharacterSheet {
  if(!levelDraftMatchesActor(pc,draft))return pc;
  return {...pc,levelAdvancementDraft:structuredClone(draft)};
}
export function resumeLevelAdvancementDraft(pc:CharacterSheet):LevelAdvancementDraft|undefined {
  const draft=pc.levelAdvancementDraft;
  return draft&&levelDraftMatchesActor(pc,draft)?structuredClone(draft):createLevelAdvancementDraft(pc);
}
export function discardLevelAdvancementDraft(pc:CharacterSheet):CharacterSheet {
  return pc.levelAdvancementDraft?{...pc,levelAdvancementDraft:undefined}:pc;
}
