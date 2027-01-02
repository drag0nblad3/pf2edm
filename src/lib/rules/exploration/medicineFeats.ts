import {reduceAfflictionStageCondition,persistentAfflictionCondition,persistentAfflictionIssue} from '../integration/afflictionConditions';
import {effectiveExplorationSkillRank} from '../integration/temporaryMutagenSkills';
import {ownsLowLevelSource} from './lowLevelSkillFeats';
import {reduceLiveCondition} from '../combat/conditionState';
import type {ConditionInstance} from '../../../types/pf2e';
import {freshIngredientsBonus,lowLevelSkillSources} from './lowLevelSkillFeats';
import {projectCombatTemporarySkill} from '../integration/temporaryMutagenSkills';
import {stackModifiers} from '../resolution/modifiers';
import type {NumericModifier} from '../resolution/modifiers';
import {isDniFeat} from '../../compendium/contentDni';
import {ownsActionSource} from './authoredSkillActions';
import type {CharacterSheet,Combatant,DegreeOfSuccess,ImportedFeat,SkillKey} from '../../../types/pf2e';
import {evaluateCheckDegree,resolveCheck,type DieRoller} from '../resolution/checks';
import {ALL_SKILLS} from '../../pf2eRules';
export const medicineFeatNames={"godlessHealing":"godless healing","robustHealth":"robust health","naturalMedicine":"natural medicine","riskySurgery":"risky surgery"} as const;

export const medicineSourceBindings={"naturalIngredients":"feats:WC4xLBGmBsdOdHWu"} as const;

type FeatOwner={feats?:readonly (Pick<ImportedFeat,'name'|'extra'>&Partial<Pick<ImportedFeat,'id'|'category'|'level'|'publishedFeatSourceId'|'sourceLink'>>)[]};
const normalize=(name:string)=>name.trim().toLowerCase().replace(/\s+/g,' ');
export function ownsMedicineFeat(owner:FeatOwner,name:string):boolean{
 return !!owner.feats?.some(f=>normalize(f.name)===normalize(name));
}
/** Never infer a chosen skill from an unparameterized feat. Pathbuilder stores
 * its choice separately; explicit parenthetical names are also supported. */
export function assuranceSkill(name:string,extra?:string):SkillKey|undefined{
 const n=normalize(name),e=normalize(extra??'');
 const choice=n==='assurance'?e:/^assurance\s*\(([^)]+)\)$/.exec(n)?.[1]??/^assurance\s*[:\-]\s*(.+)$/.exec(n)?.[1];
 if(!choice||(e&&e!==choice))return undefined;
 return ALL_SKILLS.find(s=>s.key===choice)?.key;
}
export function hasSkillAssurance(owner:FeatOwner,skill:SkillKey):boolean{
 return !!owner.feats?.some(f=>assuranceSkill(f.name,f.extra)===skill);
}
export function assuranceResult(owner:FeatOwner,skill:SkillKey,level:number,rank:number):number|undefined{
 if(!Number.isSafeInteger(level)||level<1||level>20||![2,4,6,8].includes(rank)||!hasSkillAssurance(owner,skill))return undefined;
 return 10+level+rank;
}
export function godlessHealingBonus(patient:FeatOwner,degree:DegreeOfSuccess):number{
 return (degree==='success'||degree==='criticalSuccess')&&ownsMedicineFeat(patient,medicineFeatNames.godlessHealing)?5:0;
}
export function hasRobustHealth(patient:FeatOwner&{level?:number}):boolean{
 const source='feats:yTLGclKtWVFZLKIz';
 if(!Number.isSafeInteger(patient.level)||patient.level!<3||patient.level!>20||isDniFeat(undefined,source))return false;
 return patient.feats?.some(f=>{
  if(f.category!==undefined&&f.category!=='General'||f.level!==undefined&&(f.level<3||f.level>patient.level!))return false;
  // Old name-only rows remain valid, but an explicit source cannot masquerade
  // as the canonical feat. Pinned links must also match the active revision.
  if(f.sourceLink||f.publishedFeatSourceId||f.id?.startsWith('feats:'))return ownsActionSource({level:patient.level!,feats:[{...f,level:f.level??3} as ImportedFeat]},source,3);
  return normalize(f.name)===medicineFeatNames.robustHealth;
 })===true;
}
export const MAGIC_HANDS_ID='feats:Su4nbNnR0mjgusTT';
export function ownsMagicHands(owner:FeatOwner&{level?:number}):boolean{
 return (owner.level??0)>=6&&!!owner.feats?.some(f=>(f as Pick<ImportedFeat,'publishedFeatSourceId'>).publishedFeatSourceId===MAGIC_HANDS_ID||normalize(f.name)==='magic hands');
}
export function treatWoundsHealDice(practitioner:FeatOwner&{level?:number},degree:DegreeOfSuccess,skill:'medicine'|'nature'='medicine'):{formula:string;statusBonus:number}{
 if(degree!=='success'&&degree!=='criticalSuccess')return {formula:'',statusBonus:0};
 const magic=skill==='medicine'&&ownsMagicHands(practitioner);
 return {formula:(degree==='criticalSuccess'?'4':'2')+(magic?'d10':'d8'),statusBonus:magic?(practitioner.level??0):0};
}
export function medicineHealingBonus(patient:FeatOwner&{level?:number},degree:DegreeOfSuccess,otherCircumstance=0):number{
 if(degree!=='success'&&degree!=='criticalSuccess')return 0;
 return godlessHealingBonus(patient,degree)+Math.max(otherCircumstance,hasRobustHealth(patient)?patient.level!:0);
}
export function shortBattleMedicineImmunity(patient:FeatOwner&{level?:number}):boolean{
 return ownsMedicineFeat(patient,medicineFeatNames.godlessHealing)||hasRobustHealth(patient);
}
export function canUseNaturalMedicine(owner:FeatOwner,rank:number):boolean{
 return [2,4,6,8].includes(rank)&&ownsMedicineFeat(owner,medicineFeatNames.naturalMedicine);
}
/** Add the authored fresh ingredient bonus to the same typed stack as
 * conditions, never to ordinary Medicine or an Assurance result. */
export function naturalMedicineIngredientDelta(pc:CharacterSheet,rank:number,mode:TreatWoundsMode,fresh:boolean,existing:readonly NumericModifier[],wilderness=false){
 if(mode!=='nature'||rank<2||!ownsActionSource(pc,medicineSourceBindings.naturalIngredients))return 0;
 const improved=freshIngredientsBonus(pc,wilderness);
 const value=Math.max(fresh?2:0,improved);
 if(!value)return 0;
 return stackModifiers([...existing,{source:improved?lowLevelSkillSources.fresh:medicineSourceBindings.naturalIngredients,type:'circumstance',value}]).total-stackModifiers(existing).total;
}
export type TreatWoundsMode='normal'|'assurance'|'risky-surgery'|'nature'|'nature-assurance'|'blood';
/** The current session HP state cannot represent a surgery-induced dying
 * transition. Restrict this adapter to a single patient who cannot drop to 0
 * from the maximum surgery damage. The check rule itself has no HP minimum. */
export function canUseRiskySurgery(owner:FeatOwner,rank:number,hp:number):boolean{
 return rank>=2&&hp>8&&ownsMedicineFeat(owner,medicineFeatNames.riskySurgery);
}
export function treatWoundsDegree(mode:TreatWoundsMode,baseModifier:number,dc:number,natural?:number,fixedTotal?:number,/** How the healer's own rules read a die. */readDegree=evaluateCheckDegree){
 if(mode==='assurance'||mode==='nature-assurance'){
  if(!Number.isSafeInteger(fixedTotal))throw Error('Missing Assurance result');
  const total=fixedTotal!;
  // Assurance has no natural roll and ignores other modifiers.
  const degree=evaluateCheckDegree(10,total,dc);
  return {total,degree};
 }
 if(!Number.isSafeInteger(natural)||natural!<1||natural!>20)throw Error('Missing Medicine roll');
 const total=natural!+baseModifier+(mode==='risky-surgery'?2:0);
 const raw=readDegree(natural!,total,dc);
 const degree=mode==='risky-surgery'&&raw==='success'?'criticalSuccess':raw;
 return {total,degree};
}

/** The investigator methodology and patient feats independently shorten immunity. */
export function forensicMedicine(actor:{className?:string;playerSubclass?:string}):boolean{
 return actor.className?.trim().toLowerCase()==='investigator'&&actor.playerSubclass?.trim().toLowerCase()==='forensic medicine';
}
/** One hour is 600 six-second encounter rounds. */
export const GODLESS_BATTLE_MEDICINE_ROUNDS=600;
type MedicineImmunityOwner={className?:string;playerSubclass?:string;battleMedicineUsedOn?:readonly string[];battleMedicineUntilRound?:Readonly<Record<string,number>>};
export function battleMedicineImmune(medic:MedicineImmunityOwner,patientId:string,round:number):boolean{
 return !!medic.battleMedicineUsedOn?.includes(patientId)||(medic.battleMedicineUntilRound?.[patientId]??0)>round;
}
export function recordBattleMedicineImmunity(medic:MedicineImmunityOwner,patient:FeatOwner&{id:string;level?:number},round:number){
 if(!Number.isSafeInteger(round)||round<1||!patient.id)throw Error('Invalid Battle Medicine immunity');
 const battleMedicineUsedOn=[...(medic.battleMedicineUsedOn??[])];
 const battleMedicineUntilRound={...medic.battleMedicineUntilRound};
 if(!battleMedicineImmune(medic,patient.id,round)){
   if(shortBattleMedicineImmunity(patient)||forensicMedicine(medic))battleMedicineUntilRound[patient.id]=round+GODLESS_BATTLE_MEDICINE_ROUNDS;
   else {delete battleMedicineUntilRound[patient.id];battleMedicineUsedOn.push(patient.id);}
 }
 return {battleMedicineUsedOn,battleMedicineUntilRound};
}

/** Fixed skill checks never roll a die; 10 is only a neutral degree evaluator
 * argument, not an actual natural result or eligible fortune reroll. */
export function resolveSkillAssurance(owner:FeatOwner&{level:number;skillRanks?:Partial<Record<SkillKey,number>>}&Partial<Pick<Combatant,'id'|'conditions'|'skills'|'playerAttributes'|'sourceCharacterId'>>,skill:SkillKey,dc:number){
 const projected=owner.id&&owner.conditions&&owner.skills?projectCombatTemporarySkill({id:owner.id,level:owner.level,conditions:owner.conditions,skills:owner.skills,skillRanks:owner.skillRanks,playerAttributes:owner.playerAttributes,sourceCharacterId:owner.sourceCharacterId},skill):undefined;
 const total=assuranceResult(owner,skill,owner.level,projected?.rank??owner.skillRanks?.[skill]??0);
 if(total===undefined||!Number.isSafeInteger(dc))return undefined;
 return {total,degree:evaluateCheckDegree(10,total,dc)};
}

export const VASODILATION_SOURCE='feats:X4T7pO25YgW5lHWJ';
export const UNUSUAL_TREATMENT_SOURCE='feats:rLwzwcrLh1qaN4pk';
export function vasodilationItemBonus(actor:CharacterSheet){
 const rank=effectiveExplorationSkillRank(actor,'medicine')??0;
 return rank>=2&&ownsLowLevelSource(actor,VASODILATION_SOURCE,2,'Skill')?rank>=8?3:rank>=6?2:1:0;
}
// Until session vitality supports interruption at zero HP, do not offer a
// blood-funded treatment that would incapacitate the practitioner mid-action.
export function canUseVasodilation(actor:CharacterSheet,hp=actor.currentHp){return hp>1&&vasodilationItemBonus(actor)>0;}
export type UnusualTreatmentCondition='Clumsy'|'Enfeebled'|'Stupefied'|'Drained';
/** Both ordinary and affliction-owned values use their respective lifecycle owners. */
function reducedTreatmentConditions(conditions:readonly ConditionInstance[],name:UnusualTreatmentCondition,amount:number,recipientId?:string){
 const ordinary=reduceLiveCondition(conditions.filter(c=>!persistentAfflictionCondition(c)),name,amount);
 const combined=[...ordinary,...conditions.filter(persistentAfflictionCondition)];
 return recipientId&&!persistentAfflictionIssue(combined,recipientId)?reduceAfflictionStageCondition(combined,recipientId,name,amount):combined;
}
export function unusualTreatmentChoices(actor:CharacterSheet,conditions:readonly ConditionInstance[],recipientId?:string):{name:UnusualTreatmentCondition;dc:number;amount:number}[]{
 const rank=effectiveExplorationSkillRank(actor,'medicine')??0;
 if(rank<4||!ownsLowLevelSource(actor,UNUSUAL_TREATMENT_SOURCE,2,'Skill')||conditions.some(c=>c.name==='Dead'))return [];
 const names:UnusualTreatmentCondition[]=['Clumsy','Enfeebled','Stupefied',...(rank>=6?['Drained' as const]:[])];
 return names.flatMap(name=>{
   if(conditions.some(c=>c.name===name&&c.recoveryLocked)||recipientId&&persistentAfflictionIssue(conditions,recipientId))return [];
   const before=Math.max(0,...conditions.filter(c=>c.name===name).map(c=>c.value??1));
   const amount=rank>=8?2:1;
   const next=reducedTreatmentConditions(conditions,name,amount,recipientId);
   const after=Math.max(0,...next.filter(c=>c.name===name).map(c=>c.value??1));
   return after<before?[{name,dc:name==='Drained'?30:20,amount}]:[];
 });
}
export function settleUnusualTreatment(actor:CharacterSheet,conditions:readonly ConditionInstance[],name:UnusualTreatmentCondition,dc:number,degree:DegreeOfSuccess,available:boolean,recipientId?:string){
 const choice=unusualTreatmentChoices(actor,conditions,recipientId).find(c=>c.name===name);
 return available&&choice&&dc>=choice.dc&&(degree==='success'||degree==='criticalSuccess')?reducedTreatmentConditions(conditions,name,choice.amount,recipientId):undefined;
}

export const PERFORMER_TREATMENT_SOURCE='feats:nxq9hFyIPR2jRi6G';
/** An optional beneficial follow-up to a critical failure of an eligible
 * Medicine action. The caller supplies the live Performance modifier and
 * patient Perception DC; neither is a second Medicine roll. */
export function performerTreatmentDegree(owner:{level:number;side?:string;feats?:readonly ImportedFeat[]},degree:DegreeOfSuccess,medicineRank:number,performanceRank:number,statistics:()=>{modifier:number;dc:number},roll:DieRoller):DegreeOfSuccess{
 if(!performerTreatmentEligible(owner,degree,medicineRank,performanceRank))return degree;
 const {modifier,dc}=statistics();
 if(!Number.isSafeInteger(modifier)||!Number.isSafeInteger(dc)||dc<=0)return degree;
 const check=resolveCheck({baseModifier:modifier,dc},roll);
 return check.degree==='success'||check.degree==='criticalSuccess'?'failure':degree;
}

export function performerTreatmentEligible(owner:{level:number;side?:string;feats?:readonly ImportedFeat[]},degree:DegreeOfSuccess,medicineRank:number,performanceRank:number){
 return degree==='criticalFailure'&&[4,6,8].includes(medicineRank)&&[4,6,8].includes(performanceRank)&&ownsLowLevelSource(owner,PERFORMER_TREATMENT_SOURCE,2,'Skill');
}
