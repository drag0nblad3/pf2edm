import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {effectiveExplorationSkillRank} from '../integration/temporaryMutagenSkills';
import {conditionRestrictions} from '../effects/conditions';
import {sessionSkillModifiers} from '../../campaigns/challengeChecks';
import {projectCombatConditions} from '../integration/combatConditionProjection';
import {heritageSourceFacts} from '../../characterSourceFacts';
import {ownedFixedAncestrySource} from '../../ancestryAcquisition';
import {matchesAncestryFeat} from '../../ancestryFeatSlots';
import type {CharacterSheet,DegreeOfSuccess,SqueezePassage} from '../../../types/pf2e';
import {creatureSizeRank,defaultAncestrySize} from '../combat/gridGeometry';
import {evaluateDegreeOfSuccess} from '../../pf2eRules';
import {assuranceResult} from './medicineFeats';
import {distanceActivityTime,rankedSkillSourceRank} from './skillActivityTime';
import {canAttemptSkillAction,trainedActionAccessModifiers} from './skillActionAccess';
import {projectExplorationTemporarySkill} from '../integration/temporaryMutagenSkills';
import {explorationSkillModifier} from './untrainedImprovisation';

const amorphousAspect={feat:'Amorphous Aspect',sourceId:'feats:aZIdjtIYlLtJJP3g'};
function amorphousSqueeze(actor:CharacterSheet):boolean{
 return matchesAncestryFeat(['nephilim'],actor.ancestry,actor.heritage)&&(ownedFixedAncestrySource(actor.feats,actor.level,amorphousAspect,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?.level??0)>=5;
}
// Published outcome changes are applied once to the original check degree.
const squeezeDegreeSources=[
 {feat:'Lightless Litheness',sourceId:'feats:oqoftwLB6tvoLjnL',trait:'fetchling',level:5,from:'criticalFailure',to:'failure',rolledOnly:false},
 {feat:'Flexible Form',sourceId:'feats:u7FPgOjbSOmCTSD9',trait:'ghoran',level:1,from:'success',to:'criticalSuccess',rolledOnly:true},
 {feat:'Extra Squishy',sourceId:'feats:2bNd89jYmEO8wSay',trait:'goblin',level:1,from:'success',to:'criticalSuccess',rolledOnly:true},
 {feat:'Slither',sourceId:'feats:TW5TY7kSf50uaX71',trait:'kobold',level:1,from:'success',to:'criticalSuccess',rolledOnly:true},
 {feat:'Fluid Contortionist',sourceId:'feats:CdSWMqPOVWIEzyUA',trait:'undine',level:5,from:'success',to:'criticalSuccess',rolledOnly:true},
 {feat:'Fluid Contortionist',sourceId:'feats:CdSWMqPOVWIEzyUA',trait:'undine',level:5,from:'criticalFailure',to:'failure',rolledOnly:true},
] as const;
function squeezeDegree(actor:CharacterSheet,degree:DegreeOfSuccess,fixed:boolean):DegreeOfSuccess{
 if(degree==='criticalFailure'&&amorphousSqueeze(actor))return 'failure';
 // Cavernstalker Kobold (heritages:35k2aujXYvqUCSS1).
 if(degree==='success'&&!fixed&&heritageSourceFacts(actor.ancestry,actor.heritage)?.id==='heritages:35k2aujXYvqUCSS1')return 'criticalSuccess';
 return squeezeDegreeSources.find(row=>row.from===degree&&(!fixed||!row.rolledOnly)&&
  matchesAncestryFeat([row.trait],actor.ancestry,actor.heritage)&&
  (ownedFixedAncestrySource(actor.feats,actor.level,row,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?.level??0)>=row.level)?.to??degree;
}
export type SqueezeProgress={actorId:string;stuck:boolean;message:string};
export type SqueezeEligibility={ok:false;reason:string}|{ok:true;requiresCheck:boolean;modifier:number};
export function squeezeEligibility(actor:CharacterSheet,passage:SqueezePassage):SqueezeEligibility{
  if(!Number.isSafeInteger(passage.distanceFt)||passage.distanceFt<5||passage.distanceFt%5!==0||!Number.isSafeInteger(passage.dc)||passage.dc<0)return {ok:false,reason:'Invalid authored passage'};
  const effects=projectCombatConditions({conditions:actor.persistentConditions??[],side:'pc',className:actor.className,playerSubclass:actor.subclass,playerSpecials:actor.specials});
  if(actor.currentHp<=0||conditionRestrictions(effects,{id:'squeeze',traits:['move']}).length)return {ok:false,reason:'Cannot move in current condition'};
  const rank=creatureSizeRank(actor.size??defaultAncestrySize(actor.ancestry));
  if(passage.largestSqueezableSize&&rank>creatureSizeRank(passage.largestSqueezableSize))return {ok:false,reason:'Too large for this passage'};
  const skill=actor.skills?.acrobatics;
  if(passage.fitsWithoutCheckAtOrBelow&&rank<=creatureSizeRank(passage.fitsWithoutCheckAtOrBelow))return {ok:true,requiresCheck:false,modifier:skill?.modifier??0};
  if(!canAttemptSkillAction(actor,projectExplorationTemporarySkill(actor,'acrobatics')?.rank??skill?.profRank,passage.minimumRank??2))return {ok:false,reason:passage.minimumRank===6?'Requires master Acrobatics':'Requires trained Acrobatics'};
  const access=trainedActionAccessModifiers(actor,projectExplorationTemporarySkill(actor,'acrobatics')?.rank??skill?.profRank,passage.minimumRank??2);
  const extra=[...sessionSkillModifiers(actor,'acrobatics'),...access,...(amorphousSqueeze(actor)?[{source:amorphousAspect.sourceId,type:'circumstance' as const,value:1}]:[])];
  return {ok:true,requiresCheck:true,modifier:explorationSkillModifier(actor,'acrobatics','squeeze',{extra})};
}
export type SqueezeResolution={ok:false;reason:string}|{ok:true;crossed:boolean;stuck:boolean;minutes:number;degree?:DegreeOfSuccess;total?:number;rounds?:number};
/** One authored exploration attempt, or one one-minute check to get unstuck.
 * Ordinary failure has no movement; the initial failed attempt costs one
 * minute as an explicit campaign convention. Successful travel uses the
 * six-second session clock and the applicable source-owned rate. */
export function resolveSqueeze(actor:CharacterSheet,passage:SqueezePassage,previous:SqueezeProgress|undefined,natural?:number,useAssurance=false):SqueezeResolution{
  if(previous?.stuck&&previous.actorId!==actor.id)return {ok:false,reason:'The stuck creature must attempt to get free'};
  const eligible=squeezeEligibility(actor,passage);
  if(!eligible.ok)return eligible;
  if(!previous?.stuck&&!eligible.requiresCheck)return {ok:true,crossed:true,stuck:false,minutes:0};
  const fixed=useAssurance?assuranceResult(actor,'acrobatics',actor.level,projectExplorationTemporarySkill(actor,'acrobatics')?.rank??actor.skills?.acrobatics?.profRank??0):undefined;
  if(useAssurance?fixed===undefined:!Number.isInteger(natural)||natural!<1||natural!>20)return {ok:false,reason:useAssurance?'Acrobatics Assurance unavailable':'Invalid Acrobatics die'};
  const total=useAssurance?fixed!:natural!+eligible.modifier,rawDegree=evaluateDegreeOfSuccess(useAssurance?10:natural!,total,passage.dc);
  const degree=squeezeDegree(actor,rawDegree,useAssurance);
  if(previous?.stuck)return {ok:true,crossed:false,stuck:degree==='criticalFailure',minutes:1,degree,total};
  const crossed=degree==='success'||degree==='criticalSuccess';
  if(!crossed)return {ok:true,crossed:false,stuck:degree==='criticalFailure',minutes:1,degree,total};
  const contortionist=!!ownedArchetypeGrant({...actor,side:'pc'},'contortionist');
  // A fixed granted child does not survive loss of its parent. A separately
  // acquired Quick Squeeze feat remains valid.
  const ancestryQuick=[
    {feat:'Slither',sourceId:'feats:TW5TY7kSf50uaX71',trait:'kobold'},
    {feat:'Miresoul',sourceId:'feats:xruboxaTF6nw8l7M',trait:'oread'},
  ].some(row=>matchesAncestryFeat([row.trait],actor.ancestry,actor.heritage)&&!!ownedFixedAncestrySource(actor.feats,actor.level,row,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'));
  const independent={...actor,feats:actor.feats?.filter(f=>!['Granted by Contortionist','Granted by Slither','Slither grant','Granted by Miresoul','Miresoul grant'].includes(f.slot??''))??[]};
  const rank=contortionist||ancestryQuick?effectiveExplorationSkillRank(actor,'acrobatics'):rankedSkillSourceRank(independent,'acrobatics','feats:3G8xUlgCjRmRJNfP');
  const quick=ancestryQuick||rank!==undefined&&rank>=2;
  const fullSpeed=quick&&(rank===8||contortionist&&(rank??0)>=6);
  const ordinary=degree==='criticalSuccess'?10:5;
  if(fullSpeed&&(!Number.isFinite(actor.speedFt)||actor.speedFt<=0))return {ok:false,reason:'Full-Speed Squeeze requires a positive recorded land Speed'};
  const time=distanceActivityTime(passage.distanceFt,fullSpeed?actor.speedFt:ordinary,quick?1:10);
  return {ok:true,crossed:true,stuck:false,minutes:time.minutes,...(quick?{rounds:time.intervals}:{}),degree,total};
}
