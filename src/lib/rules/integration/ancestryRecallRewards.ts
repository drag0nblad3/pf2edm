import {shiftedSaveModifiers} from '../../ancestryReactions';
import type {Combatant,ConditionInstance,DegreeOfSuccess,SkillKey} from '../../../types/pf2e';
import {ownedFixedAncestrySource} from '../../ancestryAcquisition';
import {matchesAncestryFeat} from '../../ancestryFeatSlots';
import {heritageSourceFacts} from '../../characterSourceFacts';
import {effectiveCombatSkillRank,combatTemporaryLores} from './temporaryMutagenSkills';
import type {NumericModifier} from '../resolution/modifiers';
import type {AbilityClock} from './abilityResources';
import {DEVIL_YOU_KNOW,DEVIL_YOU_KNOW_LORES,ownsDevilYouKnow} from './loreInitiative';
import {loreIdentity} from '../exploration/skillTrainingFeats';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const puzzle={feat:'Puzzle Solver',sourceId:'feats:0Cc2oFLuwQ6DCQCu',trait:'minotaur'};
const kin={feat:'Kin Hunter',sourceId:'feats:AO3qHCGDU552NEIj',trait:'yaoguai'};
function owns(actor:Combatant,row:typeof puzzle){
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&!!actor.playerAncestry&&!!actor.playerHeritage&&
 matchesAncestryFeat([row.trait],actor.playerAncestry,actor.playerHeritage)&&
 (ownedFixedAncestrySource(actor.feats??[],actor.level,row,revision)?.level??0)>=5;
}
const avowed={feat:'Avowed Insight',sourceId:'feats:G0Iw8ltK3Dfav8B8'};
/** Only published vows with a creature-type confrontation edict qualify.
 * The two-type vow needs an explicit Lore choice, never a guessed default. */
export function avowedInsightSubject(actor:Combatant):string|undefined{
 if(actor.side!=='pc'||actor.masterCombatantId||!actor.sourceCharacterId||!actor.playerAncestry||!actor.playerHeritage||!matchesAncestryFeat(['yaksha'],actor.playerAncestry,actor.playerHeritage))return;
 const root=ownedFixedAncestrySource(actor.feats??[],actor.level,avowed,revision);
 if(!root)return;
 const vow=heritageSourceFacts(actor.playerAncestry,actor.playerHeritage)?.id;
 const selected=root.extra?.trim().toLowerCase().replace(/\s+lore$/,'');
 if(vow==='heritages:AWLcCe69nzxZzWQc')return !selected||selected==='fey'?'fey':undefined;
 if(vow==='heritages:YoDvQ5fvpbgcoG3V'&&(selected==='asura'||selected==='rakshasa'))return selected;
}
type RecallOrigin=Partial<Pick<Combatant,'id'|'traits'|'recallCreatureId'|'actionsRemaining'|'attacksThisTurn'|'reactionAvailable'>>;
const hasSubjectTrait=(origin:RecallOrigin,trait:string)=>origin.traits?.some(t=>t.trim().toLowerCase()===trait)===true;
/** An individual, one-round defensive benefit. Do not generalize a successful
 * check about one fey to every fey or turn the reward into an unconditional AC. */
export function avowedInsightDefenseModifiers(actor:Combatant,origin:RecallOrigin|undefined):NumericModifier[]{
 const subject=avowedInsightSubject(actor);
 return subject&&origin?.id&&hasSubjectTrait(origin,subject)&&actor.conditions.some(c=>c.name==='Avowed Insight'&&c.sourceId===actor.id&&c.vsId===origin.id&&c.expiresOnId===actor.id&&c.expiresAt==='start'&&c.durationRounds===1)?
 [{source:avowed.sourceId,type:'circumstance',value:1}]:[];
}
/** Read a subject-bound next-check benefit without consuming it during preview.
 * Only an actual individual target matches; creature names are never keys. */
export function recallSubjectCheckModifiers(actor:Combatant,targetId:string):NumericModifier[]{
 if(!targetId)return [];
 const devil=ownsDevilYouKnow(actor)&&actor.conditions.find(c=>c.name==='Devil You Know'&&c.sourceId===actor.id&&c.vsId===targetId&&[1,2].includes(c.value??0));
 if(devil)return [{source:DEVIL_YOU_KNOW,type:'circumstance',value:devil.value!}];
 if(!owns(actor,puzzle))return [];
 const grant=actor.conditions.find(c=>c.name==='Puzzle Solver'&&c.sourceId===actor.id&&c.vsId===targetId&&[1,2].includes(c.value??0));
 return grant?[{source:puzzle.sourceId,type:'circumstance',value:grant.value!}]:[];
}
/** Which condition carries the bonus against this creature. */
export const recallRewardCondition=(actor:Combatant,targetId:string)=>recallSubjectCheckModifiers(actor,targetId)[0]?.source===DEVIL_YOU_KNOW?'Devil You Know':'Puzzle Solver';
/** Spend only the subject-matched reward after an actual rolled skill check. */
export function consumeRecallSubjectCheck(actor:Combatant,targetId:string):Combatant['conditions']{
 if(!recallSubjectCheckModifiers(actor,targetId).length)return actor.conditions;
 return actor.conditions.filter(c=>!((c.name==='Puzzle Solver'||c.name==='Devil You Know')&&c.sourceId===actor.id&&c.vsId===targetId));
}
function rankFor(actor:Combatant,id:string){
 const key=id.replace(/^assurance:/,'');
 if(key.startsWith('skill:'))return effectiveCombatSkillRank(actor,key.slice(6) as SkillKey);
 const lores=combatTemporaryLores(actor).filter(l=>key==='lore:'+l.name);
 return lores.length===1?lores[0].profRank:undefined;
}
/** Called only after a real settled Recall Knowledge check, including a
 * failed check. Consume an earlier matching reward before granting another.
 * Hourly use requires the authoritative game-time clock, not wall time. */
export function settleAncestryRecallRewards(actor:Combatant,target:Combatant,optionId:string,degree:DegreeOfSuccess|undefined,clock:AbilityClock|undefined):Combatant{
 if(!degree||!target.id||!optionId)return actor;
 let conditions=consumeRecallSubjectCheck(actor,target.id);
 let daily=actor.daily;
 const now=clock?.nowSeconds,ready=daily?.actionReadyAt?.[puzzle.sourceId]??0;
 if(owns(actor,puzzle)&&Number.isSafeInteger(now)&&now!>=0&&Number.isSafeInteger(ready)&&ready>=0&&now!>=ready){
  const grant:ConditionInstance={name:'Puzzle Solver',sourceId:actor.id,vsId:target.id,value:(rankFor(actor,optionId)??0)>=6?2:1};
  conditions=[...conditions.filter(c=>!(c.name==='Puzzle Solver'&&c.sourceId===actor.id)),grant];
  daily={...daily,actionReadyAt:{...daily?.actionReadyAt,[puzzle.sourceId]:now!+3600}};
 }
 const skill=optionId.replace(/^assurance:/,'').toLowerCase();
 if(owns(actor,kin)&&['success','criticalSuccess'].includes(degree)&&['skill:occultism','lore:yaoguai lore'].includes(skill)&&target.recallCreatureId){
  const grant:ConditionInstance={name:'Kin Hunter',sourceId:actor.id,applicationId:target.recallCreatureId,durationRounds:10,expiresAt:'start',expiresOnId:actor.id};
  conditions=[...conditions.filter(c=>!(c.name==='Kin Hunter'&&c.sourceId===actor.id&&c.applicationId===target.recallCreatureId)),grant];
 }
 const known=skill.startsWith('lore:')?loreIdentity(skill.slice(5)):'';
 if(['success','criticalSuccess'].includes(degree)&&(DEVIL_YOU_KNOW_LORES as readonly string[]).includes(known)&&ownsDevilYouKnow(actor)){
  const master=DEVIL_YOU_KNOW_LORES.some(s=>combatTemporaryLores(actor).some(l=>loreIdentity(l.name)===s&&(l.profRank??0)>=6));
  conditions=[...conditions.filter(c=>!(c.name==='Devil You Know'&&c.sourceId===actor.id&&c.vsId===target.id)),{name:'Devil You Know',sourceId:actor.id,vsId:target.id,value:master?2:1,durationRounds:2,expiresAt:'end',expiresOnId:actor.id}];
 }
 const vowSubject=avowedInsightSubject(actor);
 if(vowSubject&&['success','criticalSuccess'].includes(degree)&&hasSubjectTrait(target,vowSubject)){
  const grant:ConditionInstance={name:'Avowed Insight',sourceId:actor.id,vsId:target.id,durationRounds:1,expiresAt:'start',expiresOnId:actor.id};
  conditions=[...conditions.filter(c=>!(c.name==='Avowed Insight'&&c.sourceId===actor.id&&c.vsId===target.id)),grant];
 }
 return conditions===actor.conditions&&daily===actor.daily?actor:{...actor,conditions,daily};
}
/** Source identity is the exact published creature type, not shared traits.
 * A live grant supplies both damage and saves; source-less saves get neither. */
function kinHunterActive(actor:Combatant,origin:Pick<Combatant,'recallCreatureId'>|undefined){
 return !!origin?.recallCreatureId&&owns(actor,kin)&&actor.conditions.some(c=>c.name==='Kin Hunter'&&c.sourceId===actor.id&&c.applicationId===origin.recallCreatureId&&c.expiresOnId===actor.id&&c.expiresAt==='start'&&Number.isSafeInteger(c.durationRounds)&&c.durationRounds!>0&&c.durationRounds!<=10);
}
export function kinHunterSaveModifiers(actor:Combatant,origin:Pick<Combatant,'recallCreatureId'>|undefined):NumericModifier[]{
 return kinHunterActive(actor,origin)?[{source:kin.sourceId,type:'circumstance',value:1}]:[];
}
export function ancestryRecallSaveModifiers(actor:Combatant,origin:RecallOrigin|undefined):NumericModifier[]{
 return [...shiftedSaveModifiers(actor,origin),...kinHunterSaveModifiers(actor,origin),...avowedInsightDefenseModifiers(actor,origin)];
}
/** Same exact published creature type, not broad traits, for Kin Hunter. */
export function kinHunterDamageModifiers(actor:Combatant,target:Combatant,weaponDice:number):NumericModifier[]{
 if(!Number.isSafeInteger(weaponDice)||weaponDice<1)return [];
 return kinHunterActive(actor,target)?
 [{source:kin.sourceId,type:'circumstance',value:weaponDice}]:[];
}
