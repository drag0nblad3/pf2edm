import type {CharacterSheet,ExplorationHotspot,SkillKey} from '../../../types/pf2e';
import {resolveCheck,type DieRoller,type DegreeAdjustment} from '../resolution/checks';
import {ownsLowLevelSource} from './lowLevelSkillFeats';
import {effectiveExplorationSkillRank} from '../integration/temporaryMutagenSkills';
import {explorationSkillModifier} from './untrainedImprovisation';
import {sessionSkillModifiers} from '../../campaigns/challengeChecks';

const glad='feats:cc8O47KFsODReoBe', critique='feats:CwGMDf0akn0VbNPb';
type Sequence={kind:'quick-retry';source:string;initialMinutes:number;retryMinutes:number}|{kind:'preliminary';source:string;dc:number;modifier:number;failureModifier:number;criticalFailureModifier:number};
/** Bound action sequences share the ordinary check resolver. The author supplies
 * context-specific DCs; a feat never creates wares or a social opportunity. */
export function socialCheckSequence(h:ExplorationHotspot,actor:CharacterSheet,skill:SkillKey,_dc:number,_modifier:number,penalized:(value:number,source:string)=>number):Sequence|undefined{
 if(h.checkAction==='make-impression'&&skill==='diplomacy'&&!h.animalEmpathy&&!h.undeadEmpathy&&!h.elementalEmpathy&&h.timeMinutes===undefined&&
  (effectiveExplorationSkillRank(actor,'diplomacy')??0)>=4&&ownsLowLevelSource(actor,glad,2,'Skill'))
  return {kind:'quick-retry',source:glad,initialMinutes:.1,retryMinutes:1};
 if(h.checkAction==='coerce'&&skill==='intimidation'&&Number.isSafeInteger(h.waresCritiqueDc)&&h.waresCritiqueDc!>0&&
  (effectiveExplorationSkillRank(actor,'crafting')??0)>=2&&(effectiveExplorationSkillRank(actor,'intimidation')??0)>=2&&ownsLowLevelSource(actor,critique,1,'Skill')){
  const modifier=explorationSkillModifier(actor,'crafting','critique-wares',{extra:sessionSkillModifiers(actor,'crafting')});
  if(Number.isSafeInteger(modifier))return {kind:'preliminary',source:critique,dc:h.waresCritiqueDc!,modifier,failureModifier:penalized(-1,critique),criticalFailureModifier:penalized(-2,critique)};
 }
}
export function resolveSocialCheckSequence(sequence:Sequence|undefined,base:number,dc:number,roll:DieRoller,minimumDieResult?:number){
 let modifier=base,minutes:number|undefined,note:string|undefined;
 const adjustments:DegreeAdjustment[]=[];
 if(sequence?.kind==='preliminary'){
  const pre=resolveCheck({baseModifier:sequence.modifier,dc:sequence.dc},roll);
  if(pre.degree==='success'||pre.degree==='criticalSuccess')adjustments.push({source:sequence.source,from:'success',to:'criticalSuccess'});
  if(pre.degree==='criticalSuccess')adjustments.push({source:sequence.source,from:'criticalFailure',to:'failure'});
  if(pre.degree==='failure')modifier=sequence.failureModifier;
  if(pre.degree==='criticalFailure')modifier=sequence.criticalFailureModifier;
  note='Vicious Critique: '+pre.degree+'.';
 }
 let check=resolveCheck({baseModifier:modifier,dc,minimumDieResult},roll);
 if(sequence?.kind==='quick-retry'){
  minutes=sequence.initialMinutes;note='Glad-Hand: quick introduction.';
  if(check.degree==='failure'||check.degree==='criticalFailure'){
   check=resolveCheck({baseModifier:modifier,dc,minimumDieResult},roll);minutes+=sequence.retryMinutes;note='Glad-Hand: followed up with a minute of conversation.';
  }
 }
 return {check,modifier,minutes,note,adjustments};
}
