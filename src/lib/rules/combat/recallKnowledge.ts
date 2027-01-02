import {ancestryRecallKnowledgeDegree} from '../../ancestryCombatPassives';
import {checkDegreeFor} from './unhurriedCheck';
import {lanternAdeptActive} from '../integration/implementAdept';
import {serpentineAdvice} from '../integration/sustainedGifts';
import {dedicatedLore,relinquishedLoreBonus} from '../../animistPractices';
import {strategistOffGuard} from '../integration/marshalFollowups';
import {combatWornLoreModifiers} from '../imports/wornLoreModifiers';
import {inspiredMemoryRecall} from '../integration/livingNexus';
import {recallSubjectCheckModifiers} from '../integration/ancestryRecallRewards';
import {investigationRecallDegreeAdjustments} from '../integration/investigatorFeatContributions';
import {investigationCheckModifier} from '../integration/investigatorLead';
import {tacticalAcumenLore,ownsLowLevelSource,loreMatchesSubject} from '../exploration/lowLevelSkillFeats';
import {familiarAid} from '../integration/familiarAid';
import {classFeatRecallModifiers} from './classFeatPassives';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {archetypeRecallDegreeAdjustments,archetypeCheckModifiers,ownedArchetypeGrant} from '../imports/archetypeGrants';
import {improvisedModifiers} from '../integration/skillSurge';
import {untrainedIn,combatTemporaryLores,projectCombatTemporarySkill} from '../integration/temporaryMutagenSkills';
import {timedConsumableSkillModifiers} from '../integration/timedConsumableEffects';
import {spellsenseDetects} from './visibility';
import {creatureDistanceFt} from './gridGeometry';
import {roundUseIssue,spendRoundUse,type AbilityClock} from '../integration/abilityResources';
import { heldImplementBonus, lanternActive } from '../integration/thaumaturge';
import type { Combatant, DegreeOfSuccess, EnemyKnowledge, RecalledFactEntry, RecallQuestionKey, SkillKey } from '../../../types/pf2e';
import {assuranceResult} from '../exploration/medicineFeats';
import {loreAssuranceResult,loreIdentity,automaticKnowledgeChoice} from '../exploration/skillTrainingFeats';
import {untrainedCheckBonus,keenRecollectionProficiency} from '../exploration/untrainedImprovisation';
import {evaluateCheckDegree,applyDegreeAdjustments} from '../resolution/checks';
import {skillOutcomeContributions} from '../exploration/skillOutcomeRules';
import { ALL_SKILLS, formatSecretRollText, rollSecretCheck } from '../../pf2eRules';
import { getEnemyKnowledge,updateCombatantsWithEnemyIntel } from './enemyDeduction';
import { buildTrueAnswer } from './recallAnswers';
import {borrowFalseCreatureFact} from './falseRecall';
import { outwitSkillBonus,activeSkillStratagem,skillGuidanceBonus,consumeSkillGuidance } from '../../playerRules';
import { resolveCombatSkillCheck } from './statistics';
import { bardicLoreModifier } from '../integration/bardFeatures';
import { stackModifiers } from '../resolution/modifiers';
import { combatConditionCandidates } from '../integration/combatConditionModifiers';
import { tapIntoBloodTradition } from '../integration/sorcererTapIntoBlood';

import {RECALL_QUESTIONS,PFS_RK_STAGE_ADJ} from './recallQuestions';
export {RECALL_QUESTIONS,PFS_RK_STAGE_ADJ,type RecallQuestionSpec} from './recallQuestions';
// ==================== PF2e Remastered / Organized Play Recall Knowledge ====================

export interface RecallSkillOption {
  id: string;
  label: string;
  modifier: number;
  fixedTotal?:number;
  dcAdjustment: 0 | -2 | -5;
  loreTier?: 'specific' | 'unspecific';
  notes?: string;
  allowedQuestions?: readonly RecallQuestionKey[];
}

export function getRecallEscalationInfo(intel: EnemyKnowledge): {
  stage: number;
  adjustment: number;
  label: string;
  exhausted: boolean;
} {
  if (intel.rkStage >= PFS_RK_STAGE_ADJ.length) {
    return { stage: intel.rkStage, adjustment: 10, label: 'Exhausted', exhausted: true };
  }
  const adj = PFS_RK_STAGE_ADJ[intel.rkStage];
  const labels = ['Standard (+0)', 'Hard (+2)', 'Very Hard (+5)', 'Incredibly Hard (+10)'];
  return {
    stage: intel.rkStage,
    adjustment: adj,
    label: labels[intel.rkStage] ?? 'Incredibly Hard (+10)',
    exhausted: false,
  };
}

/**
 * Evaluates all legal Recall Knowledge skills & Lores for a PC against a specific enemy,
 * applying PF2e Remastered Lore DC reductions (Specific -5, Unspecific -2) and Outwit Ranger +2 circ!
 */
export function keenRecollectionBonus(actor:Combatant,skill:SkillKey):number{
 if(actor.side!=='pc'||actor.masterCombatantId||actor.skills[skill]===undefined)return 0;
 const projected=projectCombatTemporarySkill(actor,skill);
 return keenRecollectionProficiency(actor,skill,projected?.rank??actor.skillRanks?.[skill],projected?.base??actor.skills[skill],actor.playerAttributes);
}

import {markRecall} from '../integration/conditionResponses';
import {normalizeLoreSubject,recallLoreTier} from './recallLoreIdentity';
import {warfareExpertiseRecallQuestions} from '../integration/commanderWarfareLore';
export {normalizeLoreSubject,recallLoreTier} from './recallLoreIdentity';
// A report is keyed to the published creature type, never a placement ID
// or the visible name. Freeze eligibility at encounter initialization.
function priorReport(actor:Combatant,target:Combatant){
 return !!target.recallCreatureId&&!!actor.priorCreatureReports?.includes(target.recallCreatureId)&&
  !!ownedArchetypeGrant(actor,'reports');
}
/** Scrollmaster improves the existing report candidate, not a second bonus.
 * Unknown proficiency cannot authorize the higher value. */
function reportModifiers(actor:Combatant,target:Combatant,rank:number|undefined){
 return priorReport(actor,target)?[{source:'Thorough Reports',type:'circumstance' as const,value:rank!==undefined&&rank>=4&&ownedArchetypeGrant(actor,'scrollmaster')?4:2}]:[];
}
/** The character identified this creature with a successful Recall Knowledge. */
export function identifiedByRecall(target:Combatant|undefined,actorId:string):boolean{
 return target?.side==='enemy'&&getEnemyKnowledge(target).identifiedByIds?.includes(actorId)===true;
}
export function applyRecallResult(state:Combatant[],actorId:string,target:Combatant,result:RecallResolutionResult){
 const updated=updateCombatantsWithEnemyIntel(state,target.id,result.applyToIntel);
 const spent=result.guidanceUsed?updated.map(a=>a.id===actorId?{...a,conditions:consumeSkillGuidance(a.conditions,result.untrained===true)}:a):updated;
 if(!['success','criticalSuccess'].includes(result.settledDegree??''))return spent;
 const next=result.skillModifier===undefined?spent:spent.map(a=>a.id===actorId?markRecall(a,target.id,result.skillModifier!):a);
 // Any successful Recall Knowledge identifies the creature (and its kind).
 const identified=strategistOffGuard(updateCombatantsWithEnemyIntel(next,target.id,intel=>intel.identifiedByIds?.includes(actorId)?intel:{...intel,identifiedByIds:[...intel.identifiedByIds??[],actorId]}),actorId,target.id);
 const key=target.recallCreatureId;
 if(!key)return identified;
 return identified.map(a=>a.id===actorId&&ownedArchetypeGrant(a,'reports')&&!a.daily?.reportedCreatureIds?.includes(key)
   ?{...a,daily:{...a.daily,reportedCreatureIds:[...a.daily?.reportedCreatureIds??[],key]}}:a);
}

/** Diabolic Certitude, for the check it grants only. */
const CERTAIN=[{source:'feats:WxL8NMW9JQ5igu0C',from:'success' as const,to:'criticalSuccess' as const},{source:'feats:WxL8NMW9JQ5igu0C',from:'criticalFailure' as const,to:'failure' as const}];
const assuredKnowledge={source:'feats:c6CS97Zs0DPmInaI',name:'Assured Knowledge',className:'bard',level:6};
/** Know-It-All: one more question on a success or a critical success. */
const knowItAll=(a:Combatant)=>['thaumaturge','bard'].some(className=>ownsReviewedClassFeat(a,{source:'feats:1qJCMbs3zcPMWDux',name:'Know-It-All',className,level:8},true));
const thoroughResearch={source:'feats:WjEwsu4kkexNvDcN',name:'Thorough Research',className:'investigator',level:6};

/** Assured Knowledge is an alternate fixed proficiency check, not a
 * permanent Assurance grant for unrelated actions. */
function assuredRecallTotal(actor:Combatant,rank:number|undefined){
 if(!ownsReviewedClassFeat(actor,assuredKnowledge,true)||actor.level>20||rank===undefined||![0,2,4,6,8].includes(rank))return;
 return 10+(rank===0?0:actor.level+rank);
}

/** Special Lore rank progression applies to the selected statistic, including
 * fixed checks and degree consumers. Never treat Gossip as a reduced-DC Lore. */
function recallLores(actor:Combatant){
 const gossip=ownedArchetypeGrant(actor,'gossipLore'),loremaster=ownedArchetypeGrant(actor,'loremaster');
 return combatTemporaryLores(actor).filter(l=>{
  if(dedicatedLore(actor,l))return false;
  const subject=normalizeLoreSubject(l.name);
  return subject==='gossip'?!!gossip:subject==='loremaster'?!!loremaster:true;
 }).map(l=>{
  const subject=normalizeLoreSubject(l.name);
  const legendary=subject==='gossip'&&gossip&&actor.skillRanks?.society===8||
   subject==='loremaster'&&loremaster&&(['arcana','occultism','religion','society'] as const).some(s=>actor.skillRanks?.[s]===8);
  return legendary&&l.profRank===2?{...l,profRank:4 as const,modifier:l.modifier+2}:l;
 });
}
export function getRecallSkillOptions(actor: Combatant, target: Combatant, assessmentBonusOrState:number|readonly Combatant[]=0, state:readonly Combatant[]=[actor],tiles?:Map<string,import('../../../types/pf2e').GridTile>,clueBonus=0,lift?:import('../resolution/modifiers').NumericModifier): RecallSkillOption[] {
  const assessmentBonus=typeof assessmentBonusOrState==='number'?assessmentBonusOrState:0;
  if(typeof assessmentBonusOrState!=='number')state=assessmentBonusOrState;
  const options: RecallSkillOption[] = [];
  const outwitBonus =
    outwitSkillBonus(actor,target.id,'recall-knowledge',true);

  const investigation=investigationCheckModifier(actor,target.id);
  const stratagemBonus=activeSkillStratagem(actor,target.id)?1:0;
  const investigationModifiers=[{source:investigation?'Pursue a Lead':'Skill Stratagem',type:'circumstance' as const,value:investigation+stratagemBonus}];
  const coreSkills: SkillKey[] =
    target.recallKnowledgeSkills && target.recallKnowledgeSkills.length > 0
      ? target.recallKnowledgeSkills
      : ['arcana', 'society'];

  const subjectModifiers=[{source:'guidance',type:'status' as const,value:skillGuidanceBonus(actor.conditions)},...recallSubjectCheckModifiers(actor,target.id),...inspiredMemoryRecall(actor,target.id),...archetypeCheckModifiers(actor,'recall-knowledge',{target:target.traits}),...classFeatRecallModifiers(actor,target.traits),{source:'Clue In',type:'circumstance' as const,value:clueBonus}];
  if(lift)subjectModifiers.push(lift);
  if(tiles&&spellsenseDetects(actor,target,tiles))subjectModifiers.push({source:'Tactile Magic Feedback',type:'circumstance',value:2});
  if(actor.side==='pc'&&actor.className?.trim().toLowerCase()==='magus'&&actor.level>=1&&actor.conditions.some(c=>c.name==='Shield Raised')&&actor.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()==='raise a tome'&&(!f.publishedFeatSourceId||f.publishedFeatSourceId==='feats:JoxEspM0kbCop7og')))subjectModifiers.push({source:'Raise a Tome',type:'circumstance',value:1});
  const tomeBonus=heldImplementBonus(actor,'tome');
  const lanternBonus=state.some(c=>c.side===actor.side&&lanternActive(c)&&[actor,target].every(o=>creatureDistanceFt(c,o)<=(lanternAdeptActive(c)?30:20)))?1:0;
  for (const sk of coreSkills) {
    const keen = keenRecollectionBonus(actor,sk);
    const temporary=projectCombatTemporarySkill(actor,sk);
    const improvised=actor.side==='pc'&&actor.skills[sk]!==undefined?untrainedCheckBonus(actor,sk,temporary?.rank??actor.skillRanks?.[sk],temporary?.base??actor.skills[sk],actor.playerAttributes):0;
    const aid=familiarAid(state,actor,sk,true);
    const mod = resolveCombatSkillCheck(actor,sk,[...(aid?[aid.modifier]:[]),...subjectModifiers,...reportModifiers(actor,target,temporary?.rank??actor.skillRanks?.[sk]),{source:'Outwit',type:'circumstance',value:outwitBonus},{source:keen>=improvised?'Keen Recollection':'Untrained Improvisation',type:'untyped',value:Math.max(keen,improvised)},...investigationModifiers,{source:'Combat Assessment',type:'circumstance',value:assessmentBonus},{source:'Tome implement',type:'circumstance',value:tomeBonus},{source:'Lantern implement',type:'status',value:lanternBonus}],'recall-knowledge').total;
    options.push({
      id: `skill:${sk}`,
      label: sk.charAt(0).toUpperCase() + sk.slice(1),
      modifier: mod,
      dcAdjustment: 0,
      notes: [outwitBonus>0?'+2 Outwit Prey':'',keen>0?'+'+keen+' Keen Recollection':'',investigation?'+'+(investigation+stratagemBonus)+' Investigation'+(stratagemBonus?' (Skill Stratagem)':''):stratagemBonus?'+1 Skill Stratagem':'',assessmentBonus>0?'+'+assessmentBonus+' Combat Assessment (circumstance)':'',tomeBonus>0?'+1 Tome implement':'',lanternBonus>0?'+1 Lantern implement':''].filter(Boolean).join(' · ')||undefined,
    });
  }
  if (tapIntoBloodTradition(actor) === 'arcane') {
    const sk: SkillKey = 'arcana';
    const keen = keenRecollectionBonus(actor, sk);
    const temporary = projectCombatTemporarySkill(actor, sk);
    const improvised = actor.side === 'pc' && actor.skills[sk] !== undefined ? untrainedCheckBonus(actor, sk, temporary?.rank ?? actor.skillRanks?.[sk], temporary?.base ?? actor.skills[sk], actor.playerAttributes) : 0;
    const aid = familiarAid(state, actor, sk, true);
    const mod = resolveCombatSkillCheck(actor, sk, [...(aid ? [aid.modifier] : []), ...subjectModifiers, ...reportModifiers(actor, target, temporary?.rank ?? actor.skillRanks?.[sk]), { source: 'Outwit', type: 'circumstance', value: outwitBonus }, { source: keen >= improvised ? 'Keen Recollection' : 'Untrained Improvisation', type: 'untyped', value: Math.max(keen, improvised) }, ...investigationModifiers, { source: 'Combat Assessment', type: 'circumstance', value: assessmentBonus }, { source: 'Tome implement', type: 'circumstance', value: tomeBonus }, { source: 'Lantern implement', type: 'status', value: lanternBonus }], 'recall-knowledge').total;
    options.push({
      id: 'tap-into-blood:arcana',
      label: 'Arcana (Tap into Blood)',
      modifier: mod,
      dcAdjustment: 0,
      notes: 'Tap into Blood: Arcana for any subject; critical failure becomes failure',
    });
  }

  const loremaster=ownedArchetypeGrant(actor,'loremaster');
  const gossip=ownedArchetypeGrant(actor,'gossipLore');
  const bardic=bardicLoreModifier(actor);
  if(bardic!==undefined){
    const bardicRows=actor.lores?.filter(l=>l.name.trim().toLowerCase()==='bardic lore')??[];
    const mods=stackModifiers([...subjectModifiers,...reportModifiers(actor,target,bardicRows.length===1?bardicRows[0].profRank:undefined),{source:'Loremaster',type:'circumstance',value:loremaster?1:0},...combatConditionCandidates(actor,'skill-mental','int'),...timedConsumableSkillModifiers(actor.conditions,'lore','recall-knowledge'),{source:'Outwit',type:'circumstance',value:outwitBonus},...investigationModifiers]);
    options.push({id:'lore:Bardic Lore',label:'Bardic Lore',modifier:bardic+mods.total,dcAdjustment:0,notes:'Any topic; standard DC'});
  }

  // Lore subjects are explicit encounter facts or exact taxonomy matches.
  // An evocative creature display name, subtitle, or arbitrary word overlap
  // cannot authorize a reduced DC.
  for (const lore of recallLores(actor)) {
    const subject=normalizeLoreSubject(lore.name);
    if(!subject||subject==='bardic')continue;
    const universal=subject==='loremaster'&&!!loremaster||subject==='gossip'&&!!gossip||subject==='esoteric'&&actor.className?.trim().toLowerCase()==='thaumaturge';
    const tier=recallLoreTier(target,lore.name)??(subject!=='warfare'&&loreMatchesSubject(actor,lore,'warfare')?recallLoreTier(target,'Warfare Lore'):undefined)??(tacticalAcumenLore(actor,lore,target.traits)?'unspecific':undefined);
    const warfareQuestions=!tier&&!universal&&loreMatchesSubject(actor,lore,'warfare')?warfareExpertiseRecallQuestions(actor):undefined;
    if(universal||tier||warfareQuestions){
      const isSpecific=!universal&&tier==='specific';
      const dcAdj: 0 | -5 | -2 = universal||warfareQuestions?0:isSpecific?-5:-2;
      options.push({
        id: `lore:${lore.name}`,
        label: lore.name,
        modifier: lore.modifier+stackModifiers([...combatWornLoreModifiers(actor,subject,lore),...subjectModifiers,...reportModifiers(actor,target,lore.profRank),...combatConditionCandidates(actor,'skill-mental','int'),...timedConsumableSkillModifiers(actor.conditions,'lore','recall-knowledge'),
          {source:'Outwit',type:'circumstance',value:outwitBonus},...investigationModifiers,
          {source:'Relinquish Control',type:'circumstance',value:relinquishedLoreBonus(actor,lore.name)},{source:'Combat Assessment',type:'circumstance',value:assessmentBonus},{source:'Tome implement',type:'circumstance',value:tomeBonus},
          {source:'Lantern implement',type:'status',value:lanternBonus}]).total,
        dcAdjustment: dcAdj,
        loreTier: universal||warfareQuestions?undefined:isSpecific?'specific':'unspecific',
        allowedQuestions: warfareQuestions,
        notes: `${warfareQuestions?'Warfare Expertise (offense and weakest save; standard DC)':universal?lore.name+' (standard DC)':isSpecific ? 'Specific Lore (-5 DC)' : 'Unspecific Lore (-2 DC)'}${outwitBonus > 0 ? ' · +2 Outwit' : stratagemBonus ? ' · +1 Skill Stratagem' : ''}${assessmentBonus>0?' · +'+assessmentBonus+' Combat Assessment (circumstance)':''}${tomeBonus>0?' · +1 Tome implement':''}${lanternBonus>0?' · +1 Lantern implement':''}`,
      });
    }
  }

  // Fixed choices use the same applicable skill/Lore and DC adjustment, never
  // the rolled modifier. Keep normal choices first (no hidden DC-based default).
  const fixedOptions=options.flatMap(opt=>{
    const skill=opt.id.startsWith('skill:')?opt.id.slice(6) as SkillKey:undefined;
    const lores=recallLores(actor);
    const matches=skill?[]:lores.filter(l=>l.name===opt.label);
    const rank=skill?(projectCombatTemporarySkill(actor,skill)?.rank??actor.skillRanks?.[skill]):matches.length===1?matches[0].profRank:undefined;
    const ordinary=skill?assuranceResult(actor,skill,actor.level,rank??0):loreAssuranceResult({...actor,lores},opt.label);
    const fixedTotal=ordinary??assuredRecallTotal(actor,rank);
    return fixedTotal===undefined?[]:[{...opt,id:'assurance:'+opt.id,label:opt.label+' · '+(ordinary===undefined?'Assured Knowledge':'Assurance'),modifier:0,fixedTotal,notes:undefined}];
  });
  // Sort by effective advantage: modifier - dcAdjustment (higher is better!)
  options.sort((a, b) => b.modifier - b.dcAdjustment - (a.modifier - a.dcAdjustment));
  return [...options,...fixedOptions];
}

// A selected expert knowledge skill and its owned Assurance are required.
const automaticKnowledgeSource='feats:H3I2X0f7v4EzwxuN';
const automaticKnowledgeKey=automaticKnowledgeSource;
function ownsAutomaticKnowledge(actor:Combatant,choice:string,kind:'skill'|'lore'){
 return actor.level>=2&&actor.feats?.some(f=>{
  if(f.level<2||f.level>actor.level)return false;
  if(f.sourceLink?(f.sourceLink.documentId!==automaticKnowledgeSource||f.sourceLink.revision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'||!!f.publishedFeatSourceId&&f.publishedFeatSourceId!==automaticKnowledgeSource):(f.publishedFeatSourceId??f.id)!==automaticKnowledgeSource)return false;
  const selected=automaticKnowledgeChoice(f.name,f.extra);
  return !!selected&&(kind==='skill'?'skill' in selected&&selected.skill===choice:'lore' in selected&&selected.lore===loreIdentity(choice));
 })===true;
}
export function automaticRecallOption(actor:Combatant,option:RecallSkillOption,clock:AbilityClock):boolean{
 if(actor.side!=='pc'||option.fixedTotal===undefined||roundUseIssue(actor,automaticKnowledgeKey,clock))return false;
 if(option.id.startsWith('assurance:skill:')){
  const skill=option.id.slice('assurance:skill:'.length) as SkillKey,rank=projectCombatTemporarySkill(actor,skill)?.rank??actor.skillRanks?.[skill]??0;
  return rank>=4&&ownsAutomaticKnowledge(actor,skill,'skill')&&(assuranceResult(actor,skill,actor.level,rank)??assuredRecallTotal(actor,rank))===option.fixedTotal;
 }
 if(option.id.startsWith('assurance:lore:')){
  const name=option.id.slice('assurance:lore:'.length),lores=recallLores(actor).filter(l=>l.name===name);
  return lores.length===1&&(lores[0].profRank??0)>=4&&ownsAutomaticKnowledge(actor,name,'lore')&&(loreAssuranceResult({...actor,lores:recallLores(actor)},name)??assuredRecallTotal(actor,lores[0].profRank))===option.fixedTotal;
 }
 return false;
}
export function automaticRecallOptions(actor:Combatant,target:Combatant,clock:AbilityClock){
 return getRecallSkillOptions(actor,target).filter(option=>automaticRecallOption(actor,option,clock));
}
export function spendAutomaticRecall(actor:Combatant,option:RecallSkillOption,clock:AbilityClock){
 if(!automaticRecallOption(actor,option,clock))throw Error('Automatic Knowledge unavailable');
 return spendRoundUse(actor,automaticKnowledgeKey,clock);
}

export function hasDubiousKnowledge(actor: Combatant): boolean {
  return ownsLowLevelSource(actor,'feats:1Bt7uCW2WI4sM84P',1,'Skill')||serpentineAdvice(actor);
}

export interface RecallResolutionResult {
  logText: string;
  entriesAdded: RecalledFactEntry[];
  applyToIntel: (intel: EnemyKnowledge) => EnemyKnowledge;
  /** True only when a visible Failure occurred (or retry after secret crit-fail) */
  visiblyFailed: boolean;
  /** Raw secret roll + DC + true outcome, for DM Mode only */
  gmDetail?: string;
  /** Internal settled degree; undefined when no check was made. Never display in player logs. */
  settledDegree?: DegreeOfSuccess;
  /** The modifier of the skill that was used. */
  skillModifier?: number;
  /** An actual rolled check used the armed Guidance effect. */
  guidanceUsed?:boolean;
  untrained?:boolean;
}

/** Optional deterministic ports for encounter-start exploration replay. */
export interface RecallRandomPorts {roll:()=>number;next:()=>number;factId:(index:number)=>string}
const trainingId='feats:YhclkX1nfyUU8RtO';
export function trainingAvailable(a:Combatant){
 return !!ownedArchetypeGrant(a,'rememberTraining')&&!a.daily?.classFeatureDailyUses?.includes(trainingId);
}
export function spendTraining(a:Combatant):Combatant{
 if(!trainingAvailable(a))throw Error('Remember Your Training unavailable');
 return {...a,daily:{...a.daily,classFeatureDailyUses:[...a.daily?.classFeatureDailyUses??[],trainingId]}};
}
export function resolveOrganizedPlayRecallKnowledge(
  actor: Combatant,
  target: Combatant,
  primaryQuestion: RecallQuestionKey,
  bonusQuestion: RecallQuestionKey | null,
  skillOption: RecallSkillOption,
  fortune=false, random?:RecallRandomPorts,training=false
): RecallResolutionResult {
  const gm: { detail?: string; degree?: DegreeOfSuccess; guidanceUsed?:boolean; untrained?:boolean; modifier?:number } = {};
  const res = resolveRecallKnowledgeInner(actor, target, primaryQuestion, bonusQuestion, skillOption, gm,fortune,random,training);
  return { ...res, gmDetail: gm.detail, settledDegree: gm.degree,...(gm.modifier!==undefined?{skillModifier:gm.modifier}:{}),...(gm.guidanceUsed?{guidanceUsed:true}:{}),...(gm.untrained?{untrained:true}:{}) };
}

function resolveRecallKnowledgeInner(
  actor: Combatant,
  target: Combatant,
  primaryQuestion: RecallQuestionKey,
  bonusQuestion: RecallQuestionKey | null,
  skillOption: RecallSkillOption,
  gm: { detail?: string; degree?: DegreeOfSuccess; guidanceUsed?:boolean; untrained?:boolean; modifier?:number },
  fortune:boolean,random?:RecallRandomPorts,training=false
): RecallResolutionResult {
  const currentIntel = getEnemyKnowledge(target);
  const esc = getRecallEscalationInfo(currentIntel);
  const qSpec = RECALL_QUESTIONS.find((q) => q.key === primaryQuestion) ?? RECALL_QUESTIONS[0];
  const bonusSpec =
    bonusQuestion && bonusQuestion !== primaryQuestion
      ? RECALL_QUESTIONS.find((q) => q.key === bonusQuestion) ?? null
      : null;

  // If this PC previously crit-failed secretly, a follow-up attempt yields nothing and visibly locks them out (PF2e RAW!)
  if (currentIntel.rkSecretFailedPcIds.includes(actor.id) || esc.exhausted) {
    gm.detail = esc.exhausted
      ? 'No roll: Recall Knowledge on this foe is exhausted.'
      : `No roll: ${actor.name} critically failed earlier and is locked out.`;
    return {
      logText: `${target.name} (${qSpec.label}): Nothing further springs to mind about this foe.`,
      entriesAdded: [],
      visiblyFailed: true,
      applyToIntel: (intel) => ({
        ...intel,
        rkFailedPcIds: Array.from(new Set([...intel.rkFailedPcIds, actor.id])),
      }),
    };
  }

  const baseDC = target.recallKnowledgeDC ?? 16;
  // Re-derive the choice from the current actor and target to validate any
  // fixed (Assurance) total; the caller's situational modifier is kept.
  const current=getRecallSkillOptions(actor,target).find(o=>o.id===skillOption.id);
  if(!current){gm.detail='No roll: invalid or stale Recall Knowledge selection.';return {logText:'No eligible Recall Knowledge skill selected.',entriesAdded:[],visiblyFailed:true,applyToIntel:intel=>intel};}
  if(current.allowedQuestions&&!current.allowedQuestions.includes(primaryQuestion)){gm.detail='No roll: question is outside the selected Lore scope.';return {logText:'Select a question permitted by this Lore.',entriesAdded:[],visiblyFailed:true,applyToIntel:intel=>intel};}
  const effectiveDC = baseDC + esc.adjustment + current.dcAdjustment;
  const fixed=current.fixedTotal;
  gm.untrained=fixed===undefined&&untrainedIn(actor,current.id.replace(/^assurance:/,''));
  gm.guidanceUsed=fixed===undefined&&(skillGuidanceBonus(actor.conditions)>0||gm.untrained&&improvisedModifiers(actor,current.id).length>0);
  const rolled=fixed===undefined?rollSecretCheck(skillOption.modifier,effectiveDC,fortune,random?.roll):undefined;
  const secretRoll=rolled&&{...rolled,degree:checkDegreeFor(actor,rolled.natural,rolled.total,effectiveDC)};
  const initialDegree=fixed===undefined?secretRoll!.degree:evaluateCheckDegree(10,fixed,effectiveDC);
  const selectedId=current.id.replace(/^assurance:/,'');
  gm.modifier=fixed===undefined?skillOption.modifier:getRecallSkillOptions(actor,target).find(o=>o.id===selectedId)?.modifier;
  const loreName=selectedId.startsWith('lore:')?selectedId.slice(5):undefined;
  const matchingLore=loreName===undefined?[]:recallLores(actor).filter(l=>l.name===loreName);
  const tapIntoBloodArcane=current.id==='tap-into-blood:arcana';
  const selectedSkill=tapIntoBloodArcane?'arcana':selectedId.startsWith('skill:')?ALL_SKILLS.find(s=>s.key===selectedId.slice(6))?.key:undefined;
  const effectiveRank=selectedSkill?projectCombatTemporarySkill(actor,selectedSkill)?.rank??actor.skillRanks?.[selectedSkill]:matchingLore.length===1?matchingLore[0].profRank:undefined;
  const contributions=skillOutcomeContributions(actor,'recall-knowledge',selectedSkill??(loreName===undefined?'skill':'lore'),effectiveRank,{loreName,rolled:fixed===undefined});
  // The Agent proficiency is already included by untrainedCheckBonus.
  // Only an actual rolled failure qualifies, never a downgraded critical failure.
  const trainingAdjustment=training&&trainingAvailable(actor)&&fixed===undefined&&initialDegree==='failure'
    ?[{source:trainingId,from:'failure' as const,to:'success' as const}]:[];
  const tapAdjustment=tapIntoBloodArcane?[{source:'feats:nA1yG3NJFK6pFE0a',from:'criticalFailure' as const,to:'failure' as const}]:[];
  const ownKin=ancestryRecallKnowledgeDegree(actor,'criticalFailure',target.traits)==='failure'?[{source:'feats:o4LycqplO14zn6It',from:'criticalFailure' as const,to:'failure' as const}]:[];
  const degree=applyDegreeAdjustments(initialDegree,[...trainingAdjustment,...tapAdjustment,...ownKin,...contributions.degreeAdjustments,...(fixed===undefined?investigationRecallDegreeAdjustments(actor,investigationCheckModifier(actor,target.id)>0):[]),...archetypeRecallDegreeAdjustments(actor,target.traits),...(actor.combatAssessmentOffer?.certain&&actor.combatAssessmentOffer.targetId===target.id?CERTAIN:[])]).degree;
  gm.degree=degree;
  gm.detail = `${skillOption.label}${fortune&&fixed===undefined?' (fortune: higher of two dice)':''}: ${fixed===undefined?formatSecretRollText(secretRoll!):'fixed '+fixed+' vs DC '+effectiveDC+' → '+degree}${
    degree === 'criticalFailure' ? ' (the recalled fact is FALSE)' : degree!==initialDegree?' (adjusted to '+degree+')':''
  }`;

  let factIndex=0;
  const nowId = () => random?random.factId(factIndex++):`rk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const report=priorReport(actor,target);
  const further=[report,ownsReviewedClassFeat(actor,thoroughResearch,true),knowItAll(actor)].filter(Boolean).length;
  if (degree === 'criticalSuccess'||further&&degree==='success') {
    const primaryRes = buildTrueAnswer(target, primaryQuestion, degree==='criticalSuccess');
    const entries: RecalledFactEntry[] = [
      {
        id: nowId(),
        question: primaryQuestion,
        questionLabel: qSpec.label,
        askedByName: actor.name,
        skillUsed: skillOption.label,
        text: primaryRes.text,
      },
    ];

    // Organized Play answers one additional question on a critical success;
    // source-owned outcome contributions can increase that information budget.
    const bonusKeys:RecallQuestionKey[]=[];
    const budget=(degree==='criticalSuccess'?1+contributions.extraCriticalFacts:0)+further;
    if(bonusSpec&&(!current.allowedQuestions||current.allowedQuestions.includes(bonusSpec.key))&&bonusSpec.key!==primaryQuestion&&!currentIntel.rkAskedQuestions.includes(bonusSpec.key))bonusKeys.push(bonusSpec.key);
    for(const q of RECALL_QUESTIONS){
      if(bonusKeys.length>=budget)break;
      if((!current.allowedQuestions||current.allowedQuestions.includes(q.key))&&q.key!==primaryQuestion&&!bonusKeys.includes(q.key)&&!currentIntel.rkAskedQuestions.includes(q.key))bonusKeys.push(q.key);
    }
    const bonuses=bonusKeys.map(key=>({key,answer:buildTrueAnswer(target,key,false),label:RECALL_QUESTIONS.find(q=>q.key===key)!.label}));
    for(const bonus of bonuses)entries.push({id:nowId(),question:bonus.key,questionLabel:bonus.label,
      askedByName:actor.name,skillUsed:skillOption.label,text:bonus.answer.text});
    const logDetail=[`${target.name} — ${qSpec.label}: ${primaryRes.text}`,
      ...bonuses.map(b=>`Also recalled (${b.label}): ${b.answer.text}`)].join(' ');

    return {
      logText:logDetail,entriesAdded:entries,visiblyFailed:false,
      applyToIntel:(intel)=>{
        let next=primaryRes.applyIntel(intel);
        for(const bonus of bonuses)next=bonus.answer.applyIntel(next);
        return {...next,rkStage:next.rkStage+1,
          rkAskedQuestions:[...new Set([...next.rkAskedQuestions,primaryQuestion,...bonusKeys])],
          recalledFacts:[...next.recalledFacts,...entries]};
      },
    };
  }

  if (degree === 'success') {
    const primaryRes = buildTrueAnswer(target, primaryQuestion, false);
    const entry: RecalledFactEntry = {
      id: nowId(),
      question: primaryQuestion,
      questionLabel: qSpec.label,
      askedByName: actor.name,
      skillUsed: skillOption.label,
      text: primaryRes.text,
    };
    return {
      logText: `${target.name} — ${qSpec.label}: ${primaryRes.text}`,
      entriesAdded: [entry],
      visiblyFailed: false,
      applyToIntel: (intel) => {
        const next = primaryRes.applyIntel(intel);
        return {
          ...next,
          rkStage: next.rkStage + 1,
          rkAskedQuestions: Array.from(new Set([...next.rkAskedQuestions, primaryQuestion])),
          recalledFacts: [...next.recalledFacts, entry],
        };
      },
    };
  }

  if (degree === 'failure') {
    // Dubious Knowledge feat (PF2e RAW): on a failure, get 1 true and 1 false fact!
    const falseFact=hasDubiousKnowledge(actor)||loreName!==undefined&&normalizeLoreSubject(loreName)==='gossip'&&!!ownedArchetypeGrant(actor,'gossipLore')?borrowFalseCreatureFact(target,primaryQuestion):undefined;
    if (falseFact) {
      const trueRes = buildTrueAnswer(target, primaryQuestion, false);
      const falseText = falseFact.text;
      gm.detail+=' · False alternative source: '+falseFact.donorId;
      const pair =
        (random?.next()??Math.random()) < 0.5
          ? `${trueRes.text} Alternatively, you half-remember: ${falseText}`
          : `${falseText} Alternatively, you half-remember: ${trueRes.text}`;
      const entry: RecalledFactEntry = {
        id: nowId(),
        question: primaryQuestion,
        questionLabel: `${qSpec.label} (Dubious)`,
        askedByName: actor.name,
        skillUsed: skillOption.label,
        text: pair,
      };
      return {
        logText: `${target.name} — ${qSpec.label} (Dubious Knowledge): ${pair}`,
        entriesAdded: [entry],
        visiblyFailed: true,
        applyToIntel: (intel) => ({
          ...intel,
          rkFailedPcIds: Array.from(new Set([...intel.rkFailedPcIds, actor.id])),
          recalledFacts: [...intel.recalledFacts, entry],
        }),
      };
    }

    return {
      logText: `${target.name} (${qSpec.label}): Nothing further springs to mind about this foe.`,
      entriesAdded: [],
      visiblyFailed: true,
      applyToIntel: (intel) => ({
        ...intel,
        rkFailedPcIds: Array.from(new Set([...intel.rkFailedPcIds, actor.id])),
      }),
    };
  }

  // Critical Failure: believable false fact, secretly locks out this PC (does NOT reveal they failed!)
  const falseFact=borrowFalseCreatureFact(target,primaryQuestion);
  if(!falseFact){
    gm.detail+=' · No contradictory comparable source available; withheld misinformation.';
    return {logText:`${target.name} (${qSpec.label}): Nothing further springs to mind about this foe.`,entriesAdded:[],visiblyFailed:false,
      applyToIntel:intel=>({...intel,rkSecretFailedPcIds:[...new Set([...intel.rkSecretFailedPcIds,actor.id])]})};
  }
  gm.detail+=' · False information source: '+falseFact.donorId;
  const falseText = falseFact.text;
  const falseEntry: RecalledFactEntry = {
    id: nowId(),
    question: primaryQuestion,
    questionLabel: qSpec.label,
    askedByName: actor.name,
    skillUsed: skillOption.label,
    text: falseText,
    isFalse: true,
  };
  return {
    logText: `${target.name} — ${qSpec.label}: ${falseText}`,
    entriesAdded: [falseEntry],
    visiblyFailed: false,
    applyToIntel: (intel) => ({
      ...intel,
      rkSecretFailedPcIds: Array.from(new Set([...intel.rkSecretFailedPcIds, actor.id])),
      recalledFacts: [...intel.recalledFacts, falseEntry],
    }),
  };
}

