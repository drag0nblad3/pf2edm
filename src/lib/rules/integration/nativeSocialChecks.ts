/**
 * One native plan and settlement for Feint and Demoralize, shared by players
 * and enemies. The plan owns skill choice (Performance substitutes, Assurance),
 * DC, every check modifier the board used to add, and the post-roll fortune
 * options (Hero Point, ancestry luck). Settlement owns resource use and the
 * outcome, including the Overextending/Goading Feint alternative, Scoundrel
 * and Distracting Feint, Terrified Retreat, Terrifying Resistance and Antagonize.
 */
import type {Combatant,ConditionInstance,DegreeOfSuccess,SkillKey} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import type {StrikeGeometry} from './atomicStrike';
import {stanceFeintDefense} from '../../earlyClassFeatures';
import {resolveCombatPerceptionDC,resolveTargetedCombatSkillCheck,resolveWillDefenseDC} from '../combat/statistics';
import {getTargetVisibilityState,checkCreatureLine} from '../combat/visibility';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {evaluateCheckDegree} from '../resolution/checks';
import {skillActionContributions} from '../combat/skillActionContributions';
import {recallSubjectCheckModifiers,consumeRecallSubjectCheck} from './ancestryRecallRewards';
import {consumeCriticalCooperation} from '../imports/archetypeGrants';
import {accompanist,threatDisplay} from './familiarSupport';
import {commanderBannerFearModifiers} from './commanderBannerAura';
import {temporaryMutagenRolledDegree} from './temporaryMutagenSkills';
import {bardSkillForAction,bestBamboozlingSkill} from './bardFeatures';
import {resolveSkillAssurance} from '../exploration/medicineFeats';
import {tacticalSkillTrainingAllows} from '../exploration/skillTrainingFeats';
import {findPreparedAider} from './preparedAid';
import {stylishCombatantBonus} from './dedicationCombatEffects';
import {ancestryLuckOptions,type AncestryLuckName} from '../../ancestryReactions';
import {
 activeSkillStratagem,consumeGuidance,demoralizeHasIntimidatingGlare,guidanceBonus,outwitSkillBonus,
 panacheAfterBravado,recordScoundrelFeint,applyDistractingFeint,stylishBonus,swashbucklerBravado,
} from '../../playerRules';
import {spendAncestryDailyUse} from '../../ancestryReactions';
import {explicitConditionImmunity,explicitEffectTraitImmunities} from './creatureImmunity';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {recordTerrifyingResistance} from './terrifyingResistance';
import {recordBasicFeint,ownsOverextendingFeint,recordOverextendingFeint} from './feintAttackEffects';
import {applyAntagonize} from './antagonize';
import {combatEffectClock} from './reviewedAuraBoundary';

export type SocialKind='feint'|'demoralize';
/** performance: use an authorized Performance substitute; assured: Assurance;
 * overextend: Overextending Feint or Goading Feint instead of the normal effects. */
export interface SocialChoice{readonly performance?:true;readonly assured?:true;readonly overextend?:true}
export type SocialFortune='hero-point'|AncestryLuckName;

export interface SocialPlan{
 actor:Combatant;target:Combatant;kind:SocialKind;skill:SkillKey;dc:number;modifier:number;
 fixed?:{total:number;degree:DegreeOfSuccess};bravado:boolean;stratagem:boolean;choice:SocialChoice;
 intimidation?:ReturnType<typeof skillActionContributions>;physicalMenace:boolean;
}

export function readSocialChoice(raw:unknown):SocialChoice|undefined{
 if(raw===undefined)return {};
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return undefined;
 const r=raw as Record<string,unknown>,keys=Object.keys(r);
 if(keys.some(k=>!['performance','assured','overextend'].includes(k))||keys.some(k=>r[k]!==true))return undefined;
 return r as SocialChoice;
}

function sharesLanguage(actor:Combatant,target:Combatant){
 const own=(actor.languages??(actor.side==='pc'?['Common']:[])).map(l=>l.toLowerCase());
 return !!target.languages?.some(l=>own.includes(l.toLowerCase()));
}

/** Pure: no roll, no resource use. Undefined when this native path cannot
 * settle the attempt (a prepared Aid reaction still lives on the board). */
export function planSocialCheck(state:readonly Combatant[],actor:Combatant,target:Combatant,kind:SocialKind,choice:SocialChoice,g:StrikeGeometry):SocialPlan|undefined{
 const ordinary:SkillKey=kind==='demoralize'?'intimidation':'deception';
 if(choice.assured&&choice.performance)return;
 if(choice.overextend&&(kind!=='feint'||!ownsOverextendingFeint(actor)))return;
 if(actor.side==='pc'&&!tacticalSkillTrainingAllows(actor,kind))return;
 const skill=choice.assured?ordinary:bestBamboozlingSkill(actor,kind,bardSkillForAction(actor,kind,ordinary,!!choice.performance));
 if(choice.performance&&skill!=='performance')return;
 if(actor.side==='pc'&&!choice.assured&&findPreparedAider(state,actor,skill))return;
 const banner=kind==='demoralize'?commanderBannerFearModifiers(state,target,'will',['fear'],g):[];
 const dc=kind==='demoralize'?resolveWillDefenseDC(target,'demoralize',banner):resolveCombatPerceptionDC(target,actor.id,stanceFeintDefense(target)).dc;
 if(!Number.isSafeInteger(dc))return;
 const fixed=choice.assured?resolveSkillAssurance(actor,skill,dc):undefined;
 if(choice.assured&&!fixed)return;
 const physicalMenace=kind==='demoralize'&&creatureDistanceFt(actor,target)<=5&&!checkCreatureLine(target,actor,g.tileMap).blocked&&
  getTargetVisibilityState(target,actor,g.encounter,g.tileMap,g.lightSources??[],g.darknessZones??[]).state==='observed';
 const intimidation=kind==='demoralize'?skillActionContributions(actor,{action:'demoralize',skill,physicalMenace,targetLevel:target.level}):undefined;
 const language=kind==='demoralize'&&!intimidation?.ignoreLanguagePenalty&&!demoralizeHasIntimidatingGlare(actor)&&
  !threatDisplay(state,actor,target)&&!sharesLanguage(actor,target)?-4:0;
 const bravado=swashbucklerBravado(actor,kind);
 const stratagem=!choice.assured&&activeSkillStratagem(actor,target.id);
 const extra:NumericModifier[]=[
  ...recallSubjectCheckModifiers(actor,target.id),
  ...accompanist(state,actor,skill),
  ...(intimidation?.modifiers??[]),
  {source:'No shared language',type:'circumstance',value:language},
  {source:'stylish',type:'circumstance',value:bravado?stylishCombatantBonus(actor,stylishBonus):0},
  {source:'Outwit',type:'circumstance',value:outwitSkillBonus(actor,target.id,skill)},
  {source:'skill-stratagem',type:'circumstance',value:stratagem?1:0},
  {source:'guidance',type:'status',value:guidanceBonus(actor.conditions)},
 ];
 const modifier=fixed?0:resolveTargetedCombatSkillCheck(actor,skill,target,kind,extra,combatEffectClock(state,g)).total;
 if(!Number.isSafeInteger(modifier))return;
 return {actor,target,kind,skill,dc,modifier,...(fixed?{fixed}:{}),bravado,stratagem,choice,intimidation,physicalMenace};
}

export function socialDegree(plan:SocialPlan,natural:number):DegreeOfSuccess{
 if(plan.fixed)return plan.fixed.degree;
 return temporaryMutagenRolledDegree(plan.actor.conditions,plan.skill,plan.kind,evaluateCheckDegree(natural,natural+plan.modifier,plan.dc));
}
export const socialTotal=(plan:SocialPlan,natural:number)=>plan.fixed?.total??natural+plan.modifier;

/** Post-roll fortune options, in the board's old order: Hero Point first. */
export function socialFortuneOptions(plan:SocialPlan,degree:DegreeOfSuccess):SocialFortune[]{
 if(plan.fixed||plan.actor.side!=='pc')return [];
 const failed=degree==='failure'||degree==='criticalFailure';
 const hero=failed&&Number.isSafeInteger(plan.actor.heroPoints)&&plan.actor.heroPoints>0?['hero-point' as const]:[];
 return [...hero,...ancestryLuckOptions(plan.actor,{kind:'skill',skill:plan.skill},degree)];
}

export function socialLabel(plan:SocialPlan){
 const base=plan.kind==='demoralize'?'Demoralize':plan.choice.overextend?(plan.actor.feats?.some(f=>f.name.trim().toLowerCase()==='goading feint')?'Goading Feint':'Overextending Feint'):'Feint';
 return plan.skill==='performance'?base+' (Performance)':base;
}

/** Applies the attempt. Hostility to Demoralize targets and the 10-minute
 * immunity are recorded on the actor; Frightened goes through ordinary grants. */
export function settleSocialCheck(state:readonly Combatant[],plan:SocialPlan,degree:DegreeOfSuccess,applicationId:string,fortune:SocialFortune|undefined,nowSeconds:number|undefined):Combatant[]{
 const {actor,target,kind,skill,fixed,bravado,stratagem}=plan;
 let next=state.map(c=>{
  if(c.id!==actor.id)return c;
  let conditions=c.conditions;
  if(!fixed)conditions=consumeGuidance(consumeCriticalCooperation({...c,conditions:consumeRecallSubjectCheck(c,target.id)},target.id,kind,skill));
  if(bravado)conditions=panacheAfterBravado(conditions,degree,c.id);
  return {...c,conditions,
   ...(stratagem?{devisedRoll:null}:{}),
   ...(fortune==='hero-point'?{heroPoints:c.heroPoints-1}:fortune?{daily:spendAncestryDailyUse(c.daily,fortune)}:{}),
   ...(kind==='demoralize'?{demoralizedTargetIds:[...new Set([...(c.demoralizedTargetIds??[]),target.id])]}:{})};
 });
 const succeeded=degree==='success'||degree==='criticalSuccess';
 if(kind==='demoralize'){
  if(!succeeded||explicitEffectTraitImmunities(target,['mental','emotion','fear']).length)return next;
  const frightened:ConditionInstance={name:'Frightened',value:degree==='criticalSuccess'?2:1};
  if(explicitConditionImmunity(target,frightened))return next;
  const grants=skillActionContributions(actor,{action:'demoralize',skill,physicalMenace:plan.physicalMenace,targetLevel:target.level,degree}).grants.map(k=>({...k,expiresOnId:target.id}));
  next=settleCombatConditionGrants(next,target.id,[frightened,...grants],{sourceId:actor.id,applicationId});
  next=applyAntagonize(next,actor.id,target.id);
  return next.map(c=>c.id===actor.id?recordTerrifyingResistance(c,target,degree,nowSeconds):c);
 }
 if(succeeded&&plan.choice.overextend)return next.map(c=>c.id===actor.id?recordOverextendingFeint(c,target.id,degree):c);
 const owner=next.find(c=>c.id===actor.id)!;
 if(succeeded&&recordScoundrelFeint(owner,target.id,degree)!==owner)
  return next.map(c=>c.id===actor.id?recordScoundrelFeint(c,target.id,degree):c.id===target.id?applyDistractingFeint(owner,c,degree):c);
 return next.map(c=>c.id===actor.id?recordBasicFeint(c,target.id,degree):c);
}
