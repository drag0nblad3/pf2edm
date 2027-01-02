import {guidedAidDegree} from './bellflowerCrop';
import {ancestryAidCheckModifiers} from '../../ancestryCombatPassives';
import {elementalWispAidDegree} from './lowLevelMonsterPassives';
import {familiarAid,spendFamiliarAid} from './familiarAid';
import {accompanist} from './familiarSupport';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import type {Combatant,DegreeOfSuccess,SkillKey,WeaponAttack} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {cannotAct,hasCondition,resolveCombatSkillCheck,statusPenalty} from '../../combatEngine';
import {degreeLabel,evaluateDegreeOfSuccess} from '../../pf2eRules';
import {resolveContextualFeatCheck} from '../imports/runtimeModifiers';
import {classFeatAidModifiers,classFeatAidDegree} from '../combat/classFeatPassives';
import {receivedAidBonus,inheritedActionCheckDegree,waivesAidFailurePenalty} from '../imports/inheritedCheckEffects';
import {resolveSkillAssurance} from '../exploration/medicineFeats';
import {recallsTeachings} from './psychicActions';
import {overtureForSkill,overtureAidDegree} from './bardComposition';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {hasScopedEffect,refreshScopedEffect} from '../effects/sourceScopedEffects';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {panacheAfterBravado} from '../../playerRules';

/** One for All (feats:bCizH4ByTwbLcYA1) marks its ally on the aider. */
export function oneForAllFor(aider:Combatant,helpedId:string):boolean{
 return aider.conditions.some(k=>k.name==='One for All'&&k.vsId===helpedId&&k.sourceId===aider.id);
}

/** Only skill checks already routed through the board's prepared Aid resolver. */
export const AID_ASSURANCE_SKILLS=['athletics','deception','intimidation'] as const;
export function preparedAidAssurance(actor:Combatant,skill?:SkillKey){
 const chosen=actor.preparedAidAssuranceSkill;
 if(!chosen||chosen!==skill||!AID_ASSURANCE_SKILLS.some(s=>s===chosen))return undefined;
 return resolveSkillAssurance(actor,chosen,15);
}


function eligible(aider:Combatant,helped:Combatant,skill?:SkillKey):boolean{
 return !!(aider.preparedAidForId===helped.id||overtureForSkill(aider,helped.id,skill)||recallsTeachings(aider,helped))&&
  aider.id!==helped.id&&aider.side===helped.side&&combatReactionEligible(aider)&&!cannotAct(aider)&&
  !hasCondition(aider,'Confused')&&!(aider.side==='pc'&&aider.reserveAid)&&
  (!aider.preparedAidAssuranceSkill||!!preparedAidAssurance(aider,skill));
}
export function findPreparedAider(state:readonly Combatant[],helped:Combatant,skill?:SkillKey,spent?:ReadonlySet<string>){
 return state.find(c=>!spent?.has(c.id)&&eligible(c,helped,skill));
}
/** Helpful Halfling: an expert's help counts as a master's, and a master's as a legend's. */
const helpful=(aider:Combatant)=>ownsPublishedFeat(aider,'feats:gWyCNTWUhxneOBne',['Ancestry']);
/** What the aider's own rules make of the roll. Cooperative Soul turns an expert's failed Aid to a skill check into a success. */
const aidDegree=(aider:Combatant,kind:SkillKey|'attack',rolled:DegreeOfSuccess,rank:number)=>{
 const degree=classFeatAidDegree(aider,inheritedActionCheckDegree(aider,'aid',kind,rolled).degree);
 return elementalWispAidDegree(aider,kind!=='attack'&&rank>=4&&(degree==='failure'||degree==='criticalFailure')&&ownsPublishedFeat(aider,'feats:Z2EiYMtGoNnwW6Tk',['Ancestry'])?'success':degree);
};
export const aidValue=(aider:Combatant,degree:DegreeOfSuccess,rank:number)=>
 degree==='criticalSuccess'?Math.min(4,(rank>=8?4:rank>=6?3:2)+(helpful(aider)&&rank>=4?1:0)):degree==='success'?1:degree==='criticalFailure'&&!waivesAidFailurePenalty(aider)&&!helpful(aider)?-1:0;
export const aidHelp=(aider:Combatant,helped:Combatant)=>[{source:'recipient:cooperation',type:'circumstance' as const,value:receivedAidBonus(helped)},...classFeatAidModifiers(aider),...ancestryAidCheckModifiers(aider,helped)];
/** Aid by an attack roll with this weapon, for a reaction that needs no preparation. */
export function planAttackAid(state:readonly Combatant[],aider:Combatant,helped:Combatant,weapon:WeaponAttack,extra:NumericModifier[],roll:()=>number){
 const mod=resolveContextualFeatCheck(aider,'aid','attack',weapon.attackBonus-statusPenalty(aider,weapon.isRanged?'attack-ranged':'attack-melee'),[...accompanist(state,aider,undefined),...aidHelp(aider,helped),...extra]).total;
 const natural=roll(),degree=guidedAidDegree(aider,helped,aidDegree(aider,'attack',evaluateDegreeOfSuccess(natural,natural+mod,15),0));
 const value=aidValue(aider,degree,aider.attackProfRank??2);
 return {degree,value,natural,detail:'Aids '+helped.name+': '+(natural+mod)+' vs DC 15 → '+degreeLabel(degree)+' ('+(value>=0?'+':'')+value+' circumstance).'};
}
/** Aid by a skill check, for a reaction that needs no preparation. */
export function planSkillAid(state:readonly Combatant[],aider:Combatant,helped:Combatant,skill:SkillKey,roll:()=>number){
 const mod=resolveCombatSkillCheck(aider,skill,[...accompanist(state,aider,skill),...aidHelp(aider,helped)],'aid').total;
 const rank=aider.skillRanks?.[skill]??0,natural=roll(),degree=guidedAidDegree(aider,helped,aidDegree(aider,skill,evaluateDegreeOfSuccess(natural,natural+mod,15),rank));
 const value=aidValue(aider,degree,rank);
 return {degree,value,natural,detail:'Aids '+helped.name+': '+(natural+mod)+' vs DC 15 → '+degreeLabel(degree)+' ('+(value>=0?'+':'')+value+' circumstance).'};
}
/** The caller supplies the check RNG and decides whether this action is
 * allowed to auto-use prepared Aid. This is the existing reserved-Aid policy. */
export function planPreparedAid(state:readonly Combatant[],helped:Combatant,roll:()=>number,skill?:SkillKey,spent?:ReadonlySet<string>){
 const support=familiarAid(state,helped,skill);
 if(support&&!spent?.has(support.aider.id)){
  const value=support.modifier.value;
  return {aider:support.aider,degree:value===2?'criticalSuccess' as const:'success' as const,value,natural:null,
    detail:support.ability.name+' helps '+helped.name+' (+'+value+')',label:'Aid ↺'};
 }
 const aider=findPreparedAider(state,helped,skill,spent);
 if(!aider)return;
 const overture=overtureForSkill(aider,helped.id,skill);
 const usual=overture?'performance':recallsTeachings(aider,helped)?'occultism':skill;
 const cooperationFor=(k:SkillKey|undefined)=>[...accompanist(state,aider,k),...aidHelp(aider,helped)];
 const fixed=usual===skill?preparedAidAssurance(aider,skill):undefined;
 const modFor=(k:SkillKey|undefined)=>k?resolveCombatSkillCheck(aider,k,cooperationFor(k),'aid').total:
   resolveContextualFeatCheck(aider,'aid','attack',Math.max(0,...aider.weapons.map(w=>w.attackBonus))-statusPenalty(aider,'attack-melee'),cooperationFor(k)).total;
 // One for All: Diplomacy may replace the usual check, which then has bravado.
 const bravado=!overture&&!fixed&&oneForAllFor(aider,helped.id)&&modFor('diplomacy')>=modFor(usual);
 const aidSkill:SkillKey|undefined=bravado?'diplomacy':usual;
 const mod=fixed?0:modFor(aidSkill);
 const rank=aidSkill?aider.skillRanks?.[aidSkill]??2:aider.attackProfRank??2;
 const natural=fixed||overture&&rank>=8?null:roll();
 const adjusted=guidedAidDegree(aider,helped,aidDegree(aider,aidSkill??'attack',fixed?fixed.degree:natural===null?'criticalSuccess':evaluateDegreeOfSuccess(natural,natural+mod,15),rank));
 const degree=overture?overtureAidDegree(adjusted,rank):adjusted;
 const value=aidValue(aider,degree,rank);
 const detail='Aids '+helped.name+': '+(fixed?'Assurance '+fixed.total+' vs DC 15':natural===null?'Legendary Performance':(natural+mod)+' vs DC 15')+' → '+degreeLabel(degree)+' ('+(value>=0?'+':'')+value+' circumstance).';
 return {aider,degree,value,natural,detail,bravado,label:overture?'Uplifting Overture · Aid ↺':bravado?'One for All · Aid ↺':'Aid ↺'};
}
export type AidTask={targetId:string;action:string};
type AidOutcome={task:AidTask;degree:string};
/** Only exact creature-targeted checks can be matched again. A generic skill
 * name cannot establish that two actions address the same task. */
function reward(a:Combatant,skill?:SkillKey,outcome?:AidOutcome):Combatant{
 if(!outcome||!['success','criticalSuccess'].includes(outcome.degree)||!ownedArchetypeGrant(a,'deftCooperation'))return a;
 const {targetId,action}=outcome.task;
 if(!targetId||!action||(!skill&&action!=='strike'))return a;
 const applicationId=JSON.stringify(['deft',targetId,action,skill]);
 const conditions=a.conditions.filter(c=>c.name!=='Deft Cooperation'||c.applicationId!==applicationId);
 conditions.push({name:'Deft Cooperation',vsId:targetId,sourceId:a.id,applicationId,expiresOnId:a.id,expiresAt:'end',durationRounds:1,
   ...(skill?{cooperationTask:{action,skill,waiting:true}}:{}),
   ...(outcome.degree==='criticalSuccess'&&ownedArchetypeGrant(a,'swordmaster')?{cooperationCritical:true as const}:{})});
 return {...a,conditions};
}
/** One reaction payment and preparation consumption, independent of UI or RNG. */
/** bravadoDegree: the aider's own Aid result when the Aid had bravado (One for All with Diplomacy). */
export function settlePreparedAid(state:readonly Combatant[],helpedId:string,aiderId:string,skill?:SkillKey,outcome?:AidOutcome,bravadoDegree?:DegreeOfSuccess):Combatant[]|undefined{
 const aider=state.find(c=>c.id===aiderId),helped=state.find(c=>c.id===helpedId);
 const support=helped&&familiarAid(state,helped,skill);
 if(support?.aider.id===aiderId)return spendFamiliarAid(state,aiderId,support.ability.id);
 if(!aider||!helped||!eligible(aider,helped,skill))return;
 const overture=overtureForSkill(aider,helpedId,skill);
 return state.map(c=>{
  if(c.id!==aiderId)return c;
  const kept=overture?c.conditions.filter(k=>k.name!=='Uplifting Overture'||k.sourceId!==c.id):c.conditions.filter(k=>k.name!=='One for All');
  return reward({...spendCombatReaction(c),
  preparedAidForId:overture?c.preparedAidForId:undefined,
  preparedAidAssuranceSkill:overture?c.preparedAidAssuranceSkill:undefined,
  conditions:bravadoDegree?panacheAfterBravado(kept,bravadoDegree,c.id):kept},skill,outcome);
 });
}

/** Aid to an ally's save. The ally is encouraged with an action first, and the aider rolls when the save comes:
 * Graceful Guidance (catfolk) shows them how to twist away, Loyal Empath (shoony) gives them courage. */
export const SAVE_AIDS={'feats:2IO2W09IvwGHvatH':{save:'reflex',name:'Reflex',skill:'acrobatics'},'feats:VK2vAl1SfI4Qrtkt':{save:'will',name:'Will',skill:'diplomacy'}} as const;
type SaveAidId=keyof typeof SAVE_AIDS;
const aidIds=Object.keys(SAVE_AIDS) as SaveAidId[];
export const SAVE_AID='reaction:save-aid';
const guides=(aider:Combatant,helpedId:string,id:SaveAidId)=>({ownerId:aider.id,sourceId:id,targetId:helpedId,option:'prepared'});
const SAVE_AID_ACTION={id:SAVE_AID,traits:[],reaction:true};
/** Everyone who encouraged this creature and can still react to its save. */
const readyAid=(a:Combatant,helped:Combatant,save:string)=>aidIds.find(id=>SAVE_AIDS[id].save===save&&hasScopedEffect(a.sourceScopedEffects??[],guides(a,helped.id,id))&&ownsPublishedFeat(a,id,['Ancestry']));
export const saveAiders=(state:readonly Combatant[],helped:Combatant,save:string):Combatant[]=>state.filter(a=>a.id!==helped.id&&a.side===helped.side&&!a.defeated&&a.currentHp>0&&
 !!readyAid(a,helped,save)&&!cannotAct(a)&&!hasCondition(a,'Confused')&&combatReactionEligible(a,SAVE_AID_ACTION));
export const saveAidSkill=(aider:Combatant,helped:Combatant,save:string):SkillKey=>SAVE_AIDS[readyAid(aider,helped,save)!].skill;
const unprepared=(a:Combatant)=>a.sourceScopedEffects?.filter(e=>!aidIds.some(id=>id===e.sourceId));
export const prepareSaveAid=(aider:Combatant,helpedId:string,id:SaveAidId):Combatant=>({...aider,sourceScopedEffects:refreshScopedEffect(unprepared(aider)??[],guides(aider,helpedId,id),{kind:'turns',actorId:aider.id,boundary:'start',remaining:1})});
export function paySaveAid(state:readonly Combatant[],aiderId:unknown,helpedId:string,save:string):Combatant[]{
 const helped=state.find(a=>a.id===helpedId),aider=helped&&saveAiders(state,helped,save).find(a=>a.id===aiderId);
 if(!aider)throw Error('Aid to this save is unavailable');
 return state.map(a=>a.id===aider.id?{...spendCombatReaction(a,SAVE_AID_ACTION),sourceScopedEffects:unprepared(a)}:a);
}
