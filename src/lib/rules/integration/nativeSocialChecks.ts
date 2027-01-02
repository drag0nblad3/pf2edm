import {checkDegreeFor} from '../combat/unhurriedCheck';
import {skillFortune,spendCheckMisfortune} from '../combat/attackMisfortune';
import {agonizingRebuke} from './socialStyles';
import {markUnrelentingTerror} from './unrelentingTerror';
import {ownedSkillDegree} from '../imports/ownedCheckRules';
import {raisedSkillActivation} from './wornUses';
/**
 * One native plan and settlement for Feint and Demoralize, shared by players
 * and enemies. The plan owns skill choice (Performance substitutes, Assurance),
 * DC, every check modifier the board used to add, and the post-roll fortune
 * options (Hero Point, ancestry luck). Settlement owns resource use and the
 * outcome, including the Overextending/Goading Feint alternative, Scoundrel
 * and Distracting Feint, Terrified Retreat, Terrifying Resistance and Antagonize.
 */
import {shareCreatureLanguage} from '../combat/creatureContextClassFeats';
import type {Combatant,ConditionInstance,DegreeOfSuccess,SkillKey} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import type {StrikeGeometry} from './atomicStrike';
import {stanceFeintDefense} from '../../earlyClassFeatures';
import {resolveCombatPerceptionDC,resolveEffectiveSave,resolveTargetedCombatSkillCheck,resolveWillDefenseDC} from '../combat/statistics';
import {ENJOY_THE_SHOW_SOURCE} from './combatConditionModifiers';
import {refreshScopedEffect} from '../effects/sourceScopedEffects';
import {getTargetVisibilityState,checkCreatureLine} from '../combat/visibility';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {skillActionContributions} from '../combat/skillActionContributions';
import {recallSubjectCheckModifiers,consumeRecallSubjectCheck} from './ancestryRecallRewards';
import {consumeCriticalCooperation} from '../imports/archetypeGrants';
import {accompanist,threatDisplay} from './familiarSupport';
import {auraSaveModifiers} from './commanderBannerAura';
import {effectiveCombatSkillRank,untrainedIn,temporaryMutagenRolledDegree} from './temporaryMutagenSkills';
import {bardSkillForAction,bestBamboozlingSkill} from './bardFeatures';
import {resolveSkillAssurance} from '../exploration/medicineFeats';
import {tacticalSkillTrainingAllows} from '../exploration/skillTrainingFeats';
import {canAttemptSkillAction} from '../exploration/skillActionAccess';
import {planPreparedAid,settlePreparedAid} from './preparedAid';
import {stylishCombatantBonus} from './dedicationCombatEffects';
import {markDeed} from './conditionResponses';
import {ancestryLuckOptions,payAncestryLuck,type AncestryLuckName} from '../../ancestryReactions';
import {
 activeSkillStratagem,consumeSkillGuidance,demoralizeHasIntimidatingGlare,skillGuidanceBonus,outwitSkillBonus,
 panacheAfterBravado,recordScoundrelFeint,applyDistractingFeint,stylishBonus,swashbucklerBravado,
} from '../../playerRules';
import {spendAncestryDailyUse} from '../../ancestryReactions';
import {explicitConditionImmunity,explicitEffectTraitImmunities} from './creatureImmunity';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {recordTerrifyingResistance} from './terrifyingResistance';
import {recordBasicFeint,ownsOverextendingFeint,recordOverextendingFeint} from './feintAttackEffects';
import {paySocialStyle,socialStyle,socialStyleIssue,styleLoses,styleSkill} from './socialStyles';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {applyAntagonize} from './antagonize';
import {tapIntoBloodTradition} from './sorcererTapIntoBlood';
import {combatEffectClock} from './reviewedAuraBoundary';

/** enjoy-the-show: Perform with the Enjoy the Show results (PC2 swashbuckler L2). */
export type SocialKind='feint'|'demoralize'|'enjoy-the-show';
/** performance: use an authorized Performance substitute; assured: Assurance;
 * overextend: Overextending Feint or Goading Feint instead of the normal effects. */
/** tapIntoBlood: primal Tap into Blood, Demoralize using Nature (PC2 sorcerer). */
/** style: a class feat that changes how the check is made (socialStyles.ts); weaponId: the
 * weapon it uses; allyId: the ally who gets the opening instead of you. */
export interface SocialChoice{readonly style?:string;readonly weaponId?:string;readonly allyId?:string;readonly performance?:true;readonly assured?:true;readonly overextend?:true;readonly tapIntoBlood?:true;readonly raisedItemActivation?:true}
/** Squawk! changes the result it follows; the others roll again. */
export type SocialFortune='hero-point'|typeof SQUAWK|AncestryLuckName;

import type {DurationClockContext} from '../effects/durations';
import {acumenForCheck,spendAcumen} from './theoreticalAcumen';
import {SQUAWK,canSquawk} from './squawk';
export interface SocialPlan{
 /** Theoretical Acumen stands in for the skill. */
 acumen?:true;
 actor:Combatant;target:Combatant;kind:SocialKind;skill:SkillKey;dc:number;modifier:number;
 fixed?:{total:number;degree:DegreeOfSuccess};bravado:boolean;stratagem:boolean;choice:SocialChoice;
 intimidation?:ReturnType<typeof skillActionContributions>;physicalMenace:boolean;
 /** The prepared Aid reaction rolled before this check (aid die first, as for Strikes). */
 aid?:{aiderId:string;natural:number|null;value:number;degree:DegreeOfSuccess;bravado:boolean};
}

export function readSocialChoice(raw:unknown):SocialChoice|undefined{
 if(raw===undefined)return {};
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return undefined;
 const r=raw as Record<string,unknown>,keys=Object.keys(r).filter(k=>!['style','weaponId','allyId'].includes(k));
 if(['style','weaponId','allyId'].some(k=>r[k]!==undefined&&(typeof r[k]!=='string'||r.style===undefined)))return undefined;
 if(keys.some(k=>!['performance','assured','overextend','tapIntoBlood','raisedItemActivation'].includes(k))||keys.some(k=>r[k]!==true))return undefined;
 return r as SocialChoice;
}

function sharesLanguage(actor:Combatant,target:Combatant){
 return shareCreatureLanguage({...actor,languages:actor.languages??(actor.side==='pc'?['Common']:[])},target);
}

/** Pure apart from aidRoll: with it, a prepared ally's Aid reaction (or a
 * familiar's support) is rolled and included, as the check is attempted. */
export function planSocialCheck(state:readonly Combatant[],actor:Combatant,target:Combatant,kind:SocialKind,choice:SocialChoice,g:StrikeGeometry,aidRoll?:()=>number,lift?:NumericModifier):SocialPlan|undefined{
 const ordinary:SkillKey=kind==='demoralize'?'intimidation':kind==='feint'?'deception':'performance';
 if(choice.raisedItemActivation&&!raisedSkillActivation(actor,kind))return;
 const style=choice.style===undefined?undefined:socialStyle(choice.style);
 if(choice.style!==undefined&&(!style||socialStyleIssue(state,actor,target,kind,choice,g)))return;
 if(choice.assured&&choice.performance)return;
 if(choice.overextend&&(kind!=='feint'||!ownsOverextendingFeint(actor)))return;
 if(choice.performance&&kind==='enjoy-the-show')return;
 // A style that rolls another skill needs training in that skill instead.
 const ownSkill=styleSkill(actor,style);
 if(actor.side==='pc'&&(ownSkill?!canAttemptSkillAction(actor,effectiveCombatSkillRank(actor,ownSkill),style?.program?0:2):kind==='feint'&&!tacticalSkillTrainingAllows(actor,kind)))return;
 if(choice.tapIntoBlood&&(kind!=='demoralize'||choice.assured||choice.performance||tapIntoBloodTradition(actor)!=='primal'))return;
 const skill=choice.tapIntoBlood?'nature':ownSkill?ownSkill:choice.assured||kind==='enjoy-the-show'?ordinary:bestBamboozlingSkill(actor,kind,bardSkillForAction(actor,kind,ordinary,!!choice.performance));
 if(choice.performance&&skill!=='performance')return;
 const banner=kind==='demoralize'?auraSaveModifiers(state,target,'will',['fear'],g):[];
 const dc=kind==='demoralize'?resolveWillDefenseDC(target,'demoralize',banner):kind==='feint'&&style?.program?.against!=='will'?resolveCombatPerceptionDC(target,actor.id,stanceFeintDefense(target),'deception').dc:10+resolveEffectiveSave(target,'will').total;
 if(!Number.isSafeInteger(dc))return;
 const fixed=choice.assured?resolveSkillAssurance(actor,skill,dc):undefined;
 if(choice.assured&&!fixed)return;
 const physicalMenace=kind==='demoralize'&&creatureDistanceFt(actor,target)<=5&&!checkCreatureLine(target,actor,g.tileMap).blocked&&
  getTargetVisibilityState(target,actor,g.encounter,g.tileMap,g.lightSources??[],g.darknessZones??[]).state==='observed';
 const intimidation=kind==='demoralize'?skillActionContributions(actor,{action:'demoralize',skill,physicalMenace,targetLevel:target.level}):undefined;
 const language=kind==='demoralize'&&!style?.ignoresLanguage&&!intimidation?.ignoreLanguagePenalty&&!demoralizeHasIntimidatingGlare(actor)&&
  !threatDisplay(state,actor,target)&&!sharesLanguage(actor,target)?-4:0;
 // Enjoy the Show gives this Perform the bravado trait.
 const bravado=kind==='enjoy-the-show'||swashbucklerBravado(actor,kind);
 const stratagem=kind!=='enjoy-the-show'&&!choice.assured&&activeSkillStratagem(actor,target.id);
 const prepared=aidRoll&&!choice.assured?planPreparedAid(state,actor,aidRoll,skill):undefined;
 const aid=prepared?{aiderId:prepared.aider.id,natural:prepared.natural,value:prepared.value,degree:prepared.degree,bravado:prepared.bravado===true}:undefined;
 const acumen=fixed||kind==='enjoy-the-show'?[]:acumenForCheck(actor,target.id,()=>resolveTargetedCombatSkillCheck(actor,skill,target,kind,[],combatEffectClock(state,g)).total);
 const extra:NumericModifier[]=[
  ...(aid?[{source:'prepared-aid',type:'circumstance' as const,value:aid.value}]:[]),
  ...recallSubjectCheckModifiers(actor,target.id),
  ...accompanist(state,actor,skill),
  ...(intimidation?.modifiers??[]),
  {source:'No shared language',type:'circumstance',value:language},
  {source:'stylish',type:'circumstance',value:bravado?stylishCombatantBonus(actor,stylishBonus):0},
  {source:'Outwit',type:'circumstance',value:outwitSkillBonus(actor,target.id,skill)},
  {source:'skill-stratagem',type:'circumstance',value:stratagem?1:0},
  {source:'guidance',type:'status',value:skillGuidanceBonus(actor.conditions)},
  ...(lift?[lift]:[]),
  ...acumen,
 ];
 const modifier=fixed?0:resolveTargetedCombatSkillCheck(actor,skill,target,kind==='enjoy-the-show'?'perform':kind,extra,combatEffectClock(state,g)).total;
 if(!Number.isSafeInteger(modifier))return;
 return {actor,target,kind,skill,dc,modifier,...(fixed?{fixed}:{}),bravado,stratagem,choice,intimidation,physicalMenace,...(aid?{aid}:{}),...(acumen.length?{acumen:true as const}:{})};
}

export function socialDegree(plan:SocialPlan,natural:number,fortune?:SocialFortune):DegreeOfSuccess{
 const degree=rolledSocialDegree(plan,natural);
 return fortune===SQUAWK&&degree==='criticalFailure'?'failure':degree;
}
function rolledSocialDegree(plan:SocialPlan,natural:number):DegreeOfSuccess{
 if(plan.fixed)return plan.fixed.degree;
 const action=plan.kind==='enjoy-the-show'?'perform':plan.kind,rolled=checkDegreeFor(plan.actor,natural,natural+plan.modifier,plan.dc);
 return ownedSkillDegree(plan.actor,plan.skill,action,rolled,temporaryMutagenRolledDegree(plan.actor.conditions,plan.skill,action,rolled),plan.target);
}
export const socialTotal=(plan:SocialPlan,natural:number)=>plan.fixed?.total??natural+plan.modifier;

/** Post-roll fortune options, in the board's old order: Hero Point first. */
export function socialFortuneOptions(plan:SocialPlan,degree:DegreeOfSuccess,clock?:DurationClockContext,natural?:number):SocialFortune[]{
 if(plan.fixed||plan.actor.side!=='pc')return [];
 const failed=degree==='failure'||degree==='criticalFailure';
 const hero=failed&&!skillFortune(plan.actor)&&Number.isSafeInteger(plan.actor.heroPoints)&&plan.actor.heroPoints>0?['hero-point' as const]:[];
 // A critically failed Demoralize only costs more than a failed one when bravado is at stake.
 const squawk=(plan.kind==='feint'||plan.bravado)&&canSquawk(plan.actor,plan.target,plan.skill,degree,clock)?[SQUAWK]:[];
 return [...hero,...squawk,...ancestryLuckOptions(plan.actor,{kind:'skill',skill:plan.skill},degree,false,natural===undefined?undefined:{natural,modifier:plan.modifier})];
}

export function socialLabel(plan:SocialPlan){
 const style=plan.choice.style===undefined?undefined:socialStyle(plan.choice.style);
 if(style)return style.name+(plan.kind==='demoralize'?' (Demoralize)':' (Feint)');
 if(plan.kind==='enjoy-the-show')return 'Perform (Enjoy the Show)';
 const base=plan.kind==='demoralize'?'Demoralize':plan.choice.overextend?(plan.actor.feats?.some(f=>f.name.trim().toLowerCase()==='goading feint')?'Goading Feint':'Overextending Feint'):'Feint';
 return plan.skill==='performance'?base+' (Performance)':plan.choice.tapIntoBlood?base+' (Tap into Blood, Nature)':base;
}

/** Applies the attempt. Hostility to Demoralize targets and the 10-minute
 * immunity are recorded on the actor; Frightened goes through ordinary grants. */
export function settleSocialCheck(state:readonly Combatant[],plan:SocialPlan,degree:DegreeOfSuccess,applicationId:string,fortune:SocialFortune|undefined,nowSeconds:number|undefined,turnOwnerId?:string):Combatant[]{
 const settled=settleSocialOutcome(state,plan,degree,applicationId,fortune,nowSeconds,turnOwnerId);
 if(!plan.aid)return settled;
 const next=settlePreparedAid(settled,plan.actor.id,plan.aid.aiderId,plan.skill,{task:{targetId:plan.target.id,action:plan.kind},degree},plan.aid.bravado?plan.aid.degree:undefined);
 if(!next)throw Error('Prepared Aid unavailable');
 return next;
}
function settleSocialOutcome(state:readonly Combatant[],plan:SocialPlan,degree:DegreeOfSuccess,applicationId:string,fortune:SocialFortune|undefined,nowSeconds:number|undefined,turnOwnerId?:string):Combatant[]{
 const {actor,target,kind,skill,fixed,bravado,stratagem}=plan;
 let next=state.map(c=>{
  if(c.id!==actor.id)return c;
  let conditions=c.conditions;
  if(!fixed)conditions=consumeSkillGuidance(consumeCriticalCooperation({...c,conditions:consumeRecallSubjectCheck(c,target.id)},target.id,kind,skill),untrainedIn(c,skill));
  if(plan.acumen)conditions=spendAcumen(conditions);
  if(bravado)conditions=panacheAfterBravado(conditions,degree,c.id);
  return {...c,conditions:fixed?conditions:spendCheckMisfortune({conditions}).conditions,
   ...(stratagem?{devisedRoll:null}:{}),
   ...paySocialStyle(c,plan.choice,nowSeconds),
   ...(fortune==='hero-point'?{heroPoints:c.heroPoints-1}:fortune&&fortune!==SQUAWK?(({daily,reactionAvailable})=>({daily,reactionAvailable}))(payAncestryLuck(c,fortune)):{}),
   ...(kind==='demoralize'&&!socialStyle(plan.choice.style??'')?.many?{demoralizedTargetIds:[...new Set([...(c.demoralizedTargetIds??[]),target.id])]}:{})};
 });
 const succeeded=degree==='success'||degree==='criticalSuccess';
 if(kind==='enjoy-the-show'){
  // Lasts until the end of the target's next turn; the reference is the performer.
  if(degree==='failure')return next;
  const remaining=turnOwnerId===target.id?2:1;
  return next.map(c=>c.id!==target.id?c:{...c,sourceScopedEffects:refreshScopedEffect((c.sourceScopedEffects??[]).filter(e=>e.sourceId!==ENJOY_THE_SHOW_SOURCE||e.targetId!==actor.id),
   {ownerId:target.id,targetId:actor.id,sourceId:ENJOY_THE_SHOW_SOURCE,option:degree},{kind:'turns',actorId:target.id,boundary:'end',remaining})});
 }
 if(kind==='demoralize'){
  if(!succeeded||explicitEffectTraitImmunities(target,['mental','emotion','fear'].filter(t=>!styleLoses(actor,plan.choice.style).includes(t)),'limited',actor).length)return next;
  const frightened:ConditionInstance={name:'Frightened',value:degree==='criticalSuccess'?2:1};
  if(explicitConditionImmunity(target,frightened))return next;
  const grants=skillActionContributions(actor,{action:'demoralize',skill,physicalMenace:plan.physicalMenace,targetLevel:target.level,degree}).grants.map(k=>({...k,expiresOnId:target.id}));
  next=settleCombatConditionGrants(next,target.id,[frightened,...grants,...agonizingRebuke(actor)],{sourceId:actor.id,applicationId});
  next=markDeed(applyAntagonize(next,actor.id,target.id),'demoralizes',actor.id,target.id).map(c=>c.id===actor.id?markUnrelentingTerror(c,target.id):c);
  return next.map(c=>c.id===actor.id?recordTerrifyingResistance(c,target,degree,nowSeconds):c);
 }
 const activation=plan.choice.raisedItemActivation?raisedSkillActivation(actor,kind):undefined;
 if(activation){
  next=next.map(c=>c.id===actor.id?{...c,daily:{...c.daily,actionReadyAt:{...c.daily?.actionReadyAt,[activation.key]:Number.MAX_SAFE_INTEGER}}}:c);
  if(succeeded)next=settleCombatConditionGrants(next,target.id,[{name:activation.condition,durationRounds:1,expiresOnId:actor.id,expiresAt:'start'}],{sourceId:actor.id,applicationId:applicationId+':shield-skill'});
 }
 if(plan.choice.allyId&&succeeded)return next.map(c=>c.id===plan.choice.allyId?recordBasicFeint(c,target.id,degree,{turnOf:actor.id}):c);
 // Devrin's Dazzling Diversion: a success dazzles until the end of the turn, a critical success until your next turn.
 if(succeeded&&['rogue','swashbuckler'].some(c=>acquiredClassFeat(actor,c,"devrin's dazzling diversion",4))&&!explicitConditionImmunity(target,{name:'Dazzled'}))
  next=settleCombatConditionGrants(next,target.id,[{name:'Dazzled',sourceId:actor.id,durationRounds:1,expiresOnId:actor.id,expiresAt:degree==='criticalSuccess'?'start':'end'}],{sourceId:actor.id,applicationId:applicationId+':dazzled'});
 const bothRanges=plan.choice.style!==undefined&&!!socialStyle(plan.choice.style)?.bothRanges;
 if(succeeded&&plan.choice.overextend)return next.map(c=>c.id===actor.id?recordOverextendingFeint(c,target.id,degree):c);
 const owner=next.find(c=>c.id===actor.id)!;
 if(succeeded&&recordScoundrelFeint(owner,target.id,degree)!==owner)
  return next.map(c=>c.id===actor.id?recordScoundrelFeint(c,target.id,degree):c.id===target.id?applyDistractingFeint(owner,c,degree):c);
 return next.map(c=>c.id===actor.id?recordBasicFeint(c,target.id,degree,{bothRanges}):c);
}
